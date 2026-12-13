let screenshotEngine;
function loadScreenshotEngine(){
  if(!screenshotEngine){
    screenshotEngine = new Promise((resolve,reject)=>{
      const script = document.createElement('script');
      script.src = 'ocr/tesseract.min.js';
      script.onload = resolve;
      script.onerror = reject;
      document.head.append(script);
    }).catch(error=>{screenshotEngine=null;throw error});
  }
  return screenshotEngine;
}

function mountScreenshotImport(form){
  const picker = form.elements.photo;
  const status = form.querySelector('.photo-status');
  let generation = 0;
  function reset(){
    generation++;
    picker.value = '';
    status.textContent = '';
    form.querySelector('button[type=submit]').disabled = false;
  }
  picker.onchange = async () => {
    const file = picker.files[0];
    if(!file)return;
    const current = ++generation;
    const active = () => current===generation && form.isConnected && !form.hidden;
    const save = form.querySelector('button[type=submit]');
    save.disabled = true;
    status.textContent = '이 기기에서 사진을 읽고 있습니다…';
    let worker;
    const url = URL.createObjectURL(file);
    try{
      const image = new Image();
      image.src = url;
      await image.decode();
      if(!active())return;
      const scale = Math.min(1,2600/Math.max(image.width,image.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1,Math.round(image.width*scale));
      canvas.height = Math.max(1,Math.round(image.height*scale));
      const ctx = canvas.getContext('2d');
      ctx.drawImage(image,0,0,canvas.width,canvas.height);
      // Fitness uses saturated numbers on black. Preserve the brightest channel.
      const pixels = ctx.getImageData(0,0,canvas.width,canvas.height);
      const data = pixels.data;
      let dark = 0, samples = 0;
      for(let i=0;i<data.length;i+=256){
        dark += Math.max(data[i],data[i+1],data[i+2])<100;
        samples++;
      }
      for(let i=0;i<data.length;i+=4){
        const value = Math.max(data[i],data[i+1],data[i+2]);
        data[i]=data[i+1]=data[i+2]=dark>samples/2 ? 255-value : value;
      }
      ctx.putImageData(pixels,0,0);
      await loadScreenshotEngine();
      if(!active())return;
      worker = await window.Tesseract.createWorker('eng',1,{
        workerPath:new URL('ocr/worker.min.js',document.baseURI).href,
        corePath:new URL('ocr/tesseract-core-lstm.wasm.js',document.baseURI).href,
        langPath:new URL('ocr/',document.baseURI).href,
        workerBlobURL:false
      });
      if(!active())return;
      await worker.setParameters({tessedit_pageseg_mode:'11'});
      const result = await worker.recognize(canvas);
      if(!active())return;
      const {km,elapsed,pace} = readWorkoutMetrics(result.data.text);
      form.elements.km.value = km ?? '';
      form.elements.elapsed.value = elapsed ? time(elapsed) : '';
      form.elements.pace.value = pace ? time(pace) : '';
      form.elements.elapsed.dispatchEvent(new Event('input',{bubbles:true}));
      status.textContent = km && elapsed && pace ? '인식한 값을 사진과 비교한 뒤 저장하세요.' : '확실하게 읽은 값만 채웠습니다. 빈칸은 사진을 보고 입력해 주세요.';
    }catch{
      if(active())status.textContent='사진을 읽지 못했습니다. PNG 또는 JPEG로 다시 선택하거나 직접 입력해 주세요.';
    }finally{
      URL.revokeObjectURL(url);
      if(active())save.disabled = false;
      if(worker)await worker.terminate();
    }
  };
  return reset;
}

const journalPrefix = 'pace-note.run.v1.';
function paceChoices(type,paces){
  if(!paces || !type || type==='휴식' || type==='첫 러닝')return [];
  if(type==='걷기·달리기')return [];
  if(type==='템포런')return [paces.tempo];
  if(type==='인터벌')return [paces.interval];
  if(type==='긴 이지런'||type==='회복런')return [paces.easySlow];
  return [paces.easyFast,(paces.easyFast+paces.easySlow)/2,paces.easySlow];
}
function currentRunType(){
  const seoul = new Date(Date.now()+9*3600000);
  const override = chosenSession(seoul.toISOString().slice(0,10))?.type;
  if(override)return override;
  try{return readWeeklyPlan()?.find(s=>s.day===(seoul.getUTCDay()+6)%7)?.type || ''}catch{return ''}
}

const todayRunKey = 'pace-note.today-run.v1';
const todayRunTips = {
  대회:'목표 기록에 맞춘 구간별 통과 시간을 확인하세요.',
  '첫 러닝':'천천히 1분 달리고 90초 걸으며 시작하세요.',
  이지런:'대화를 이어갈 수 있는 강도로 달리세요.',
  템포런:'가볍게 몸을 푼 뒤, 짧은 문장을 말할 수 있는 정도로 템포 구간을 시작하세요.',
  인터벌:'가볍게 몸을 풀고 빠른 구간을 시작하세요. 반복 사이에는 걷거나 천천히 뛰며 회복하세요.',
  '긴 이지런':'초반부터 편하게 달리고, 익숙한 거리 안에서 일정한 강도를 유지하세요.',
  '걷기·달리기':'편하게 걷다가 짧게 달리고, 숨이 차면 다시 걸으세요.',
  회복런:'평소 이지런보다 여유 있게 달리세요.',
  자유주:'페이스는 몸 상태에 맞춰 고르고 처음에는 천천히 출발하세요.',
  휴식:'달리기를 쉬어가는 날입니다.'
};

function runningNote(type, forecast){
  if(!type) return '훈련을 선택하면 오늘 참고할 강도가 표시됩니다.';
  const tip = todayRunTips[type];
  if(type === '휴식') return tip;
  const fast = type === '템포런' || type === '인터벌';
  const adjustments = [];
  if(forecast && forecast.rain > 0){
    adjustments.push(fast ? '강수 예보가 있어 빠른 구간은 실내 트레드밀을 고려하세요.' : '강수 예보가 있어 미끄러운 구간을 피하고 보폭을 줄이세요.');
  }
  if(forecast && forecast.wind >= 8){
    adjustments.push('바람이 강한 편입니다. 맞바람에서는 평소 페이스보다 체감 강도를 기준으로 달리세요.');
  }
  if(forecast && forecast.feelsLike >= 28){
    adjustments.push(fast ? '체감온도가 높아 서늘한 시간이나 실내에서 강도 훈련을 하는 편이 좋습니다.' : '체감온도가 높습니다. 평소보다 천천히 달리고 수분을 챙기세요.');
  }
  if(forecast && forecast.feelsLike <= 0){
    adjustments.push('체감온도가 낮습니다. 초반에는 충분히 몸을 풀고 노면 상태를 확인하세요.');
  }
  return [tip, ...adjustments].join(' ');
}

function todayPace(type, paces){
  if(type === '템포런') return {value:time(paces.tempo)+' /km', detail:'템포 구간'};
  if(type === '인터벌') return {value:time(paces.interval)+' /km', detail:'빠른 반복 구간'};
  if(type === '회복런') return {value:time(paces.easySlow)+' /km 또는 더 느리게', detail:'회복하기 편한 강도'};
  if(type === '긴 이지런') return {value:time(paces.easySlow)+' /km 부근', detail:'이지런 범위의 느린 쪽'};
  return {value:paceRange(paces), detail:type === '자유주' ? '편하게 달릴 때의 참고 범위' : '대화가 가능한 강도'};
}

function readTodayRun(date){
  try{
    const saved = JSON.parse(localStorage.getItem(todayRunKey) || 'null');
    if(saved?.date === date && Object.hasOwn(todayRunTips, saved.type)) return saved.type;
  }catch{}
  return '';
}
