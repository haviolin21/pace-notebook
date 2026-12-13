// Session comparisons use the choice for that date, captured at the time of the run.
function compareWorkout(plan,run){
  if(!run)return '기록 없음';
  if(!plan)return '계획 외 러닝';
  const parts=[];
  if(differsFromPlan(run.type,plan))parts.push(plan.type+' 대신 '+run.type);
  if(plan.km){
    const delta=Math.round((run.km-plan.km)*1000),m=Math.abs(delta);
    if(delta)parts.push((m<1000?m+'m':kmText(m/1000)+'km')+(delta>0?' 더':' 덜'));
  }else if(plan.minutes&&run.elapsed){
    const delta=Math.round(run.elapsed-plan.minutes*60),t=Math.abs(delta);
    if(delta)parts.push([t>=60?Math.floor(t/60)+'분':'',t%60?t%60+'초':''].filter(Boolean).join(' ')+(delta>0?' 더':' 덜'));
  }else if(plan.minutes)parts.push('시간 미입력');
  return parts.join(' · ')||'계획대로 완료';
}
function trainingSteps(s){
  const mins=s.minutes!=null,mult=mins?60:1000,amount=Math.round((s.minutes??s.km)*mult);
  if(!(amount>0))return [];
  const step=(name,value,second=null,repeat=1)=>({name,value,second,repeat});
  const walk=s.type==='걷기·달리기';
  if(walk&&mins){
    if(amount<210)return [step('편하게 걷기',amount)];
    const warm=Math.min(300,Math.floor(amount/4)), n=Math.max(1,Math.floor((amount-2*warm)/150));
    const rest=amount-150*n,head=Math.floor(rest/2);
    return [step('걷기',head),step('천천히 달리기',60,90,n),step('걷기',rest-head)];
  }
  if(!['인터벌','템포런','걷기·달리기'].includes(s.type)||amount<8)return [step(dayPurpose[s.type]||s.type,amount)];
  const warm=Math.round(amount/4),mid=amount-warm*2,interval=s.type!=='템포런';
  const n=interval?Math.max(1,Math.min(30,Math.round(mid/(mins?300:600)))):1;
  const lap=Math.floor(mid/n),hard=interval?Math.round(lap*(walk?.4:.6)):lap;
  return [step(walk?'걷기':'준비',warm),step(walk?'천천히 달리기':interval?'빠르게':'템포',hard,interval?lap-hard:null,n),step('마무리',amount-warm-n*lap)];
}
function stepLabel(s,k){
  if(s.minutes)return [(k>=60?Math.floor(k/60)+'분':''),k%60?k%60+'초':''].filter(Boolean).join(' ');
  return k%1000?k+'m':k/1000+'km';
}
function stepsMarkup(s){
  const steps=trainingSteps(s);
  if(steps.length<2)return '';
  let bars='',list='';
  for(const [i,t] of steps.entries()){
    for(let j=0;j<t.repeat;j++){
      bars+='<i class="phase-'+i+'" style="flex:'+t.value+'"></i>';
      if(t.second)bars+='<i class="recover" style="flex:'+t.second+'"></i>';
    }
    list+='<li><span>'+t.name+(t.second?' '+stepLabel(s,t.value)+' + '+(s.type==='걷기·달리기'?'걷기':'회복')+' '+stepLabel(s,t.second):'')+'</span><b>'+(t.second?t.repeat+'회':stepLabel(s,t.value))+'</b></li>';
  }
  return '<div class="steps"><div class="phase" aria-hidden="true">'+bars+'</div><ol>'+list+'</ol></div>';
}
function chosenSession(date){
  const s=plannedOn(date);
  const legacy=readTodayRun(date);
  if(legacy && !s?.custom && !s?.race){
    const old=JSON.parse(localStorage.getItem(todayRunKey));
    if(legacy==='휴식')return {type:'휴식',day:dayOf(date)};
    return {day:dayOf(date),type:legacy==='첫 러닝'?'걷기·달리기':legacy,...(old.minutes?{minutes:old.minutes}:s?.km?{km:s.km}:{minutes:s?.minutes||20})};
  }
  return s;
}
function replaceOneDay(date,value){
  const book=readPlanBook(),week=planMonday(date),day=dayOf(date);
  const sessions=effectivePlan(book,week)||[];
  let next=sessions.filter(s=>s.day!==day);
  if(value)next.push({...value,day});
  if(!validSessions(next))throw Error('운동량 확인');
  book.weeks[week]=next.sort((a,b)=>a.day-b.day);
  if(!value&&!next.length&&!book.hasRoutine&&!book.campaign?.weeks[week])delete book.weeks[week];
  const changes=new Map([[weekPlanKey,JSON.stringify(book)]]);
  if(readTodayRun(date))changes.set(todayRunKey,null);
  return changes;
}
function sessionChanges(date,base,choice){
  const actual=plannedOn(date);
  if(JSON.stringify(actual)!==JSON.stringify(base))throw Error('일정 변경');
  const initial=base&&Object.hasOwn(base,'initial')?base.initial:base;
  return replaceOneDay(date,choice?{...choice,initial:initial||null,custom:true}:initial);
}
function customSession(date,base,apply,initialChoice=base){
  const today=date===planToday(),active=initialChoice?.type!=='휴식'?initialChoice:null;
  const d=popup(today?'오늘 훈련 변경':'훈련 조정',`<form id="adjust">
    <small>${dayText(date)} 하루만 바뀝니다. 반복 일정은 유지돼요.</small>
    <label>훈련 종류<select name="kind"></select></label>
    <div class="layout"><label>운동량<input type="number" min=".001" step="any" required name="amount" inputmode="decimal"></label>
    <label>단위<select name="unit"><option value="minutes">분</option><option value="km">km</option></select></label></div>
    <div class="chips"><button type="button" data-shift="-1"></button><button type="button" data-shift="1"></button></div>
    <div id="preview"></div><button type="submit" class="primary wide">${today?'오늘만 적용':'이날만 적용'}</button>
    ${today?'<button id="rest" type="button" class="link wide">오늘은 쉬기</button>':''}</form>`);
  const form=d.querySelector('form'),f=form.elements;
  runTypes.forEach(t=>f.kind.add(new Option(t,t)));
  f.kind.value=active?.type||'이지런';f.unit.value=active?.km?'km':'minutes';
  f.amount.value=active?.km||active?.minutes||30;
  const read=()=>({type:f.kind.value,[f.unit.value]:f.amount.valueAsNumber});
  function preview(){
    const min=f.unit.value==='minutes',s=read();
    for(const b of form.querySelectorAll('[data-shift]'))b.textContent=(b.dataset.shift==='1'?'+':'−')+(min?'5분':'1km');
    $('#preview').innerHTML=form.checkValidity()?'<b>'+sessionName(s)+'</b><small>'+todayRunTips[s.type]+'</small>'+stepsMarkup(s):'<small>운동량을 입력해 주세요.</small>';
  }
  let lastUnit=f.unit.value;
  const values={minutes:30,km:5};
  f.unit.onchange=()=>{values[lastUnit]=f.amount.value;lastUnit=f.unit.value;f.amount.value=values[lastUnit];preview()};
  form.oninput=preview;
  for(const b of form.querySelectorAll('[data-shift]'))b.onclick=()=>{const step=f.unit.value==='minutes'?5:1;f.amount.value=Math.max(1,Number(((Number(f.amount.value)||0)+step*Number(b.dataset.shift)).toFixed(2)));preview()};
  form.onsubmit=e=>{e.preventDefault();d.close();apply(read())};
  if(today)$('#rest').onclick=()=>{d.close();apply({type:'휴식'})};
  preview();
}
const iconPaths={
  today:'M3 11 12 3l9 8v9H3z M9 20v-7h6v7',
  plan:'M4 6h16v15H4z M8 3v5m8-5v5M4 11h16m-11 5 2 2 4-4',
  records:'M4 20v-6m7 6V5m7 15V9M2 21h20',
  pace:'M3 17a9 9 0 1 1 18 0M12 16l5-6M5 17h2m10 0h2M12 8V6',
  plus:'M5 12h14M12 5v14', check:'M4 12l5 5L20 6',edit:'M4 16 16 4l4 4L8 20H4z M14 6l4 4'
};
const icon=name=>'<svg width="21" height="21" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+iconPaths[name]+'"/></svg>';
const englishType={'이지런':'EASY RUN','걷기·달리기':'RUN & WALK','회복런':'RECOVERY RUN','긴 이지런':'LONG RUN','인터벌':'INTERVALS','템포런':'TEMPO RUN','휴식':'REST DAY','자유주':'FREE RUN','대회':'RACE DAY'};
function showGuide(){
  const sheet=popup('페이스 노트 사용법',`<div class="guide">
    <p>달리기 전에 계획을 고르고, 달린 뒤에 실제 기록을 남기는 러닝 노트예요.</p>
    <section><h3>오늘 얼마나 달릴까요?</h3><p>오늘 탭에서 시간이나 거리를 누르세요. 17분처럼 원하는 값은 ‘직접 입력’으로 정해요. 매주 반복하는 일정은 ‘훈련’에서 만들어요.</p></section>
    <section><h3>달린 거리는 어떻게 재나요?</h3><p>시계나 운동 앱으로 거리와 시간을 재세요. 페이스 노트에서는 GPS나 타이머가 작동하지 않아요.</p></section>
    <section><h3>다 뛰었다면 기록하세요</h3><p>‘달린 뒤 기록하기’에서 거리를 넣으세요. 시간까지 입력하면 1km를 달리는 데 걸린 시간인 페이스가 나와요. ‘기록’ 탭에서 날짜를 누르면 수정하거나 삭제할 수 있어요.</p></section>
    <small>기록은 지금 쓰는 브라우저에 저장돼요. 기기를 바꾸기 전에는 ‘기록’ 탭의 ‘기록 백업 및 복원’에서 파일을 받아 두세요.</small>
    <button class="primary wide" type="button">확인</button></div>`);
  sheet.querySelector('.primary').onclick=()=>sheet.close();
}
function todayRunning(){
  const date=planToday(),week=planMonday(date),entries=runsOn(date),done=entries.at(-1);
  const original=plannedOn(date),chosen=chosenSession(date),record=readRaceRecord();
  const paces=coachProfile().mode==='beginner'?null:trainingPaces(record.d,record.t);
  const starter=coachProfile().mode==='beginner';
  let hasSchedule=false;
  try{const book=readPlanBook();hasSchedule=!!effectivePlan(book,week)?.length||book.hasRoutine||!!book.campaign?.weeks[week]}catch{}
  const suggested=starter?{type:'걷기·달리기',minutes:20}:{type:'이지런',minutes:30};
  const s=chosen||(hasSchedule?{type:'휴식'}:suggested),rest=s.type==='휴식';
  const upcoming=nextScheduledRun(shiftPlanDate(date,1));
  const runs=loggedRuns(date),weekStats=periodStats(runs,week,date),month=periodStats(runs,monthStart(date),date);
  const firstVisit=!runs.length&&!record.t&&!hasSchedule&&!chosen;
  const goal=savedRaceGoal(),target=goal?.date>=date?goal:null;
  const comparison=done?compareWorkout(done.planned,done):'';
  const pace=s.type==='대회'?(goal?.clock&&raceGoals[goal.name].distance===s.km?time(duration(goal.clock)/raceGoals[goal.name].distance)+' /km':null):
    paces&&paceChoices(s.type,paces).length?todayPace(s.type,paces).value:null;
  const dayStrip=planDays.map((label,i)=>{
    const key=shiftPlanDate(week,i),logged=runOn(key),scheduled=plannedOn(key);
    return `<button data-day="${key}" aria-label="${dayText(key)} ${logged?'기록 보기':key<date?'기록 추가':scheduled?sessionName(scheduled):'훈련 선택'}" ${key===date?'aria-current="date"':''} class="${logged?'logged':scheduled&&scheduled.type!=='휴식'?'scheduled':''}">${label}<b>${Number(key.slice(8))}</b></button>`;
  }).join('');
  const dayAmount=rest?'':Number(s.minutes??s.km),type=done?.type||s.type;
  const amount=done?kmText(done.km):dayAmount;
  const before=`<p class="purpose">${firstVisit&&s.type==='이지런'?'이지런은 대화를 나눌 수 있을 만큼 편하게 달리는 훈련이에요.':todayRunTips[s.type]||dayPurpose[s.type]||''}</p>
    ${rest?'':`<div class="stats"><a href="${s.type==='대회'?'#goal':'#training'}"><small>${pace?'참고 페이스':'훈련 강도'}</small><b>${pace||({인터벌:'빠르게 · 회복',템포런:'일정한 속도',대회:'목표 페이스'}[s.type]||'대화할 수 있게')}</b></a>
    <a href="#weather"><small id="weather-location">현재 날씨</small><b id="weather-note">예보 확인 중</b></a></div>`}
    <div class="pair option-label"><b>${rest?'오늘 달리고 싶다면':s.km?'오늘 가능한 거리':'오늘 가능한 시간'}</b>
    ${original?.custom||readTodayRun(date)?'<button id="reset-today" class="link">변경 취소</button>':!chosen&&!rest?'<small>추천 운동</small>':''}</div>
    <div class="chips">
      ${(s.km?[3,5,8]:[15,20,30]).map(n=>`<button data-dose="${n}" aria-pressed="${n===dayAmount}">${n}${s.km?'km':'분'}</button>`).join('')}
      <button id="custom-dose" aria-pressed="${!rest&&!(s.km?[3,5,8]:[15,20,30]).includes(dayAmount)}">직접 입력</button>
    </div>
    ${original?.custom?'<small class="changed">'+(original.initial?'오늘만 변경 · 원래 '+sessionName(original.initial):'오늘 일정에만 적용했어요.')+'</small>':''}
    ${stepsMarkup(s)}
    <button class="primary wide" id="open-run">${icon('plus')}달린 뒤 기록하기</button>
    ${firstVisit?'<small class="starter-hint">시계나 운동 앱으로 거리를 잰 뒤 여기에 남겨요.</small>':''}
    <div class="pair under"><button class="link" id="past-entry">지난 러닝 기록하기</button><button class="link" id="first-run">${s.type==='걷기·달리기'?'이지런으로 바꾸기':'처음이라면 걷기부터'}</button></div>
    <div id="today-move"></div>`;
  const after=done?`<div class="stats"><div><small>운동 시간</small><b>${done.elapsed?time(done.elapsed):'미입력'}</b></div><div><small>평균 페이스</small><b>${done.pace?formatDuration(done.pace,false)+' /km':'미입력'}</b></div></div>
    <p class="done-note">${done.planned?'계획 '+esc(sessionName(done.planned))+' · ':''}${esc(comparison)}</p>
    <div class="pair option-label"><b>달리고 난 느낌</b><button id="edit-today" class="link">기록 수정</button></div>
    <div class="chips">${feelList.map(f=>'<button data-feel="'+f+'" aria-pressed="'+(done.feel===f)+'">'+f+'</button>').join('')}</div>
    <div class="next-card"><small>다음 훈련${upcoming?' · '+dayText(upcoming.date):''}</small>
    ${upcoming?`<h3>${sessionName(upcoming.session)}</h3>
    ${done.feel==='힘듦'&&!done.nextDecision?'<p>오늘은 힘들었군요. 다음 운동량을 조정할까요?</p><div class="pair"><button id="go-on" class="link">'+sessionDose(upcoming.session)+' 유지</button><button id="lighter">운동량 조정</button></div>':'<a href="#plan">'+(done.nextDecision==='change'?'조정한 일정 확인':'주간 일정 확인')+'</a>'}`:'<p>다음에 달릴 날을 정해 보세요.</p><a href="#plan">훈련 계획 만들기</a>'}</div>
    <div class="pair under"><button class="link" id="open-run">오늘 기록 추가</button><button class="link" id="past-entry">지난 러닝 기록하기</button></div>`:'';
  $('#screen').innerHTML=`<div class="home-grid">
    <section class="run-panel">
      <div class="pair date-title"><h1>${dayText(date)}</h1><div class="date-links"><button class="link" id="guide-button" aria-label="사용법">사용법</button><a href="#plan">주간 계획</a></div></div>
      <div class="strip">${dayStrip}</div>
      <div class="run-face ${String(amount).length>3?'long':''} ${type.length>=5?'lengthy':''}"><i class="lanes" aria-hidden="true"></i>
        <span class="eyebrow">${done?'RUN COMPLETE':englishType[type]||'TODAY'}</span>
        <div class="face-type"><h2>${esc(type)}${done?' 완료':''}</h2>${done?'':'<button id="switch" class="link" aria-label="훈련 변경">'+icon('edit')+' 변경</button>'}</div>
        ${!done&&rest?'':`<div class="metric"><strong style="--digits:${String(amount).length}">${amount}</strong> ${done||s.km?'km':'분'}</div>`}
      </div>
      ${done?after:before}
    </section>
    <aside>
      <section class="side-panel"><div class="pair"><h3>이번 주 러닝</h3><a href="#records">기록 보기</a></div>
      <div class="week-metrics"><strong>${kmText(weekStats.km)} <span>km</span></strong><b>${weekStats.count}회</b></div>
      <div class="mini-chart">${planDays.map((day,i)=>{const items=runsOn(shiftPlanDate(week,i)),km=items.reduce((sum,r)=>sum+r.km,0);return '<div><i style="height:'+(km?Math.max(7,Math.round(56*km/Math.max(.01,weekStats.km))):3)+'px" class="'+(km?'ran':'')+'"></i><small>'+day+'</small></div>'}).join('')}</div>
      <div class="pair month-sub"><small>이번 달 누적</small><b>${kmText(month.km)} km</b></div>
      ${entries.length>1?'<div id="todays-entries"></div>':''}
      </section>
      ${target?`<a class="goal-banner" href="#goal"><span>${target.name} · ${target.date}</span><b>${countdown(target.date)}</b></a>`:''}
      ${done?'':`<section class="side-panel"><div class="pair"><h3>출발 전 확인</h3><a href="#weather">지역 설정</a></div>
        <div id="weather-summary"></div><div id="windows"></div><p id="clothes-tip"></p>
        <button id="retry" hidden>다시 불러오기</button>
      </section>`}
      <div class="quick-links"><a href="#pace">페이스 계산기</a><a href="#training">내 훈련 페이스</a><a href="#stretch">스트레칭</a></div>
    </aside></div>`;
  $('#guide-button').onclick=showGuide;
  function apply(choice){
    try{
      const undo=writeBatch(sessionChanges(date,original,choice));display();notify(choice?'오늘 훈련 · '+sessionName(choice):'원래 일정으로 돌아왔습니다.',undo);
    }catch{notify('저장하지 못했습니다. 운동량을 확인해 주세요.')}
  }
  function finish(dest){
    display();window.scrollTo(0,0);
  }
  for(const b of document.querySelectorAll('[data-day]'))b.onclick=()=>{
    const dt=b.dataset.day;
    if(dt<date||runOn(dt))recordList(dt,finish);
    else if(dt===date)customSession(date,original,apply,s);
    else if(!plannedOn(dt))customSession(dt,null,choice=>{
      try{const undo=writeBatch(replaceOneDay(dt,choice));display();notify(dayText(dt)+' · '+sessionName(choice),undo)}catch{notify('일정을 저장하지 못했습니다.')}
    },suggested);
    else{plannerFocus=dt;location.hash='plan'}
  };
  $('#past-entry').onclick=()=>editRun(shiftPlanDate(date,-1),null,finish);
  $('#open-run').onclick=()=>editRun(date,null,finish,!done&&!rest?s:null);
  if(done){
    const planLink=$('.next-card a');
    if(planLink)planLink.onclick=()=>{
      plannerFocus=upcoming?.date||shiftPlanDate(date,1);
      requestPlanSetup=!upcoming;
    };
    const decide=(props,choice)=>{
      try{
        const rows=readDay(date),idx=rows.findIndex(r=>r.id===done.id);
        if(idx<0||JSON.stringify(rows[idx])!==JSON.stringify(done))throw Error();
        rows[idx]={...rows[idx],...props};
        const changes=choice?sessionChanges(upcoming.date,upcoming.session,choice):new Map();
        changes.set(journalPrefix+date,dayPayload(rows));
        const undo=writeBatch(changes);display();
        if(choice)notify('다음 훈련 변경 · '+sessionName(choice),undo);
        else if(props.nextDecision)notify('다음 훈련을 유지합니다.',undo);
      }catch{notify('저장하지 못했습니다. 다시 열어 주세요.')}
    };
    $('#edit-today').onclick=()=>editRun(date,done,finish);
    for(const b of document.querySelectorAll('[data-feel]'))b.onclick=()=>decide({feel:b.dataset.feel,nextDecision:null});
    if($('#lighter')){
      $('#lighter').onclick=()=>customSession(upcoming.date,upcoming.session,choice=>decide({nextDecision:'change'},choice));
      $('#go-on').onclick=()=>decide({nextDecision:'keep'});
    }
    if(entries.length>1)for(const r of entries){
      const b=document.createElement('button');b.textContent=r.type+' · '+metricText(r);
      b.onclick=()=>editRun(date,r,finish);$('#todays-entries').append(b);
    }
    return;
  }
  for(const b of document.querySelectorAll('[data-dose]'))b.onclick=()=>apply({type:rest?'이지런':s.type,[s.km?'km':'minutes']:Number(b.dataset.dose)});
  $('#switch').onclick=$('#custom-dose').onclick=()=>customSession(date,original,apply,s);
  $('#first-run').onclick=()=>customSession(date,original,apply,s.type==='걷기·달리기'?{type:'이지런',minutes:s.minutes||30}:{type:'걷기·달리기',minutes:20});
  if($('#reset-today'))$('#reset-today').onclick=()=>apply(null);
  if(original&&!rest)mountMove($('#today-move'),date,original,dest=>{display();notify(dayText(dest)+'로 이동했습니다.')});
  mountHomeWeather(s.type);
}
let lastForecast;
function homeForecast(place){
  const now=Date.now(),key=JSON.stringify(place)+'/'+Math.floor(now/3600000);
  if(lastForecast?.key===key&&now-lastForecast.at<300000)return lastForecast.pending;
  const pending=fetchRunningForecast(place);
  lastForecast={key,at:now,pending};
  pending.catch(()=>{if(lastForecast?.pending===pending)lastForecast=null});
  return pending;
}
function mountHomeWeather(type){
  const places=readWeatherFavorites();
  if(!places.length)places.push({city:'서울',area:''});
  const target=$('#weather-summary'),windows=$('#windows'),tip=$('#clothes-tip'),note=$('#weather-note'),where=$('#weather-location'),retry=$('#retry');
  const region=document.createElement('select');region.setAttribute('aria-label','날씨 지역');
  places.forEach(p=>region.add(new Option(weatherLocationLabel(p.city,p.area))));
  if(places.length>1)target.before(region);
  let request=0;
  async function load(){
    const current=++request,place=places[region.selectedIndex],label=weatherLocationLabel(place.city,place.area);
    retry.hidden=true;tip.textContent='';windows.replaceChildren();
    target.textContent=label+' 예보를 확인하고 있어요.';
    if(note){where.textContent=label;note.textContent='예보 확인 중'}
    try{
      const forecast=await homeForecast(place);
      if(!target.isConnected||current!==request)return;
      if(note)note.textContent='체감 '+forecast.feelsLike+'°C';
      target.textContent=label+' '+forecast.hour.slice(11)+' · 체감 '+forecast.feelsLike+'°C · 강수 '+forecast.rain+'mm';
      renderWindows(windows,forecast.windows);
      tip.textContent=[outfitAdvice(forecast.feelsLike),runningNote(type,forecast).replace(todayRunTips[type]||'','')].join(' ');
      try{const entry=readOutfits().find(e=>Math.abs(e.temp-forecast.feelsLike)<=2);if(entry)tip.textContent+=' 비슷한 날 입은 옷 · '+entry.clothes+' ('+entry.feel+')'}catch{}
    }catch{
      if(!target.isConnected||current!==request)return;
      if(note)note.textContent='날씨 보기';
      target.textContent=label+' 예보를 불러오지 못했어요.';retry.hidden=false;
    }
  }
  retry.onclick=region.onchange=load;load();
}
