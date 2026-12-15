// The first run stays at the original key. Extra runs live beside it, in the same atomic write.
const esc = value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const validDay = d=>typeof d==='string' && /^\d{4}-\d\d-\d\d$/.test(d) && Number.isFinite(Date.parse(d)) && shiftPlanDate(d,0)===d;
const dayOf = d=>(new Date(d+'T00:00:00Z').getUTCDay()+6)%7;
const dayText = d=>Number(d.slice(5,7))+'월 '+Number(d.slice(8))+'일 '+planDays[dayOf(d)]+'요일';
const isRating=n=>Number.isInteger(n)&&n>=1&&n<=10;
const feelForRating=n=>n<=3?'여유':n<=6?'보통':'힘듦';
const ratingText=n=>n+' · '+(n<=3?'쉬움':n<=6?'보통':n<=8?'어려움':'전력');
const effortText=r=>isRating(r.effort)?'강도 '+r.effort:r.feel||'';
const metricText = r=>kmText(r.km)+' km'+(r.elapsed?' · '+time(r.elapsed):'')+(effortText(r)?' · '+effortText(r):'');
const feelList=['여유','보통','힘듦'];
const newId=()=>globalThis.crypto?.randomUUID?.() || String(Date.now())+'-'+Math.random().toString(36).slice(2);
const sessionName=s=>s.type+(s.km||s.minutes?' '+sessionDose(s):'');
function readDay(date){
  const raw=localStorage.getItem(journalPrefix+date);
  if(raw===null)return [];
  const {more=[],...first}=JSON.parse(raw);
  const rows=[first,...more];
  if(rows.some(r=>!r || !Number.isFinite(r.km)||r.km<=0))throw Error('기록 확인 필요');
  return rows.map((r,i)=>({...r,id:r.id||'old-'+date+'-'+i,type:r.type||'자유주'}));
}
function runsOn(date){try{return readDay(date)}catch{return []}}
function runOn(date){return runsOn(date)[0]||null}
function dayPayload(rows){
  return rows.length?JSON.stringify(rows.length>1?{...rows[0],more:rows.slice(1)}:rows[0]):null;
}
function allRuns(today=planToday(),strict=false){
  const list=[];
  try{
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);
      if(!key?.startsWith(journalPrefix))continue;
      const date=key.slice(journalPrefix.length);
      if(!validDay(date)||date>today)continue;
      for(const r of (strict?readDay(date):runsOn(date)))list.push({...r,date});
    }
  }catch(e){if(strict)throw e;}
  return list.sort((a,b)=>b.date.localeCompare(a.date));
}
function loggedRuns(today){return allRuns(today)}
function writeBatch(changes){
  const before=new Map();
  const write=(k,v)=>v===null?localStorage.removeItem(k):localStorage.setItem(k,v);
  try{
    for(const [k,value] of changes){
      const old=localStorage.getItem(k);
      if(old===value)continue;
      write(k,value);
      before.set(k,old);
    }
  }catch(e){for(const [k,v] of [...before].reverse())write(k,v);throw e;}
  return ()=>{
    for(const k of before.keys())if(localStorage.getItem(k)!==changes.get(k))throw Error('기록이 바뀌었습니다.');
    writeBatch(before);
  };
}
let toastTimeout;
function notify(msg,undo){
  const n=$('#notice');clearTimeout(toastTimeout);
  n.textContent=msg;n.hidden=false;
  if(undo){
    const b=document.createElement('button');b.textContent='되돌리기';
    b.onclick=()=>{try{undo();display();notify('변경 전으로 되돌렸습니다.')}catch{notify('이후 변경된 내용이 있어 되돌릴 수 없습니다.')}};
    n.append(b);
  }
  toastTimeout=setTimeout(()=>n.hidden=true,undo?12000:3600);
}
function popup(title,content){
  const d=document.createElement('dialog');
  d.className='sheet';d.setAttribute('aria-label',title);
  d.innerHTML='<div class="pair"><h2>'+esc(title)+'</h2><button type="button" class="close" aria-label="닫기">×</button></div>'+content;
  $('#screen').append(d);
  d.querySelector('.close').onclick=()=>d.close();
  d.addEventListener('close',()=>d.remove());
  d.showModal();
  return d;
}
function recordList(date,refresh=display){
  const entries=runsOn(date);
  if(!entries.length) return editRun(date,null,refresh);
  if(entries.length===1)return editRun(date,entries[0],refresh);
  const d=popup(dayText(date),'<div class="day-runs"></div><button class="primary wide">러닝 추가</button>');
  for(const r of entries){
    const b=document.createElement('button');b.textContent=r.type+' · '+metricText(r);
    b.onclick=()=>{d.close();editRun(date,r,refresh)};
    d.querySelector('.day-runs').append(b);
  }
  d.querySelector('.primary').onclick=()=>{d.close();editRun(date,null,refresh)};
}
function sameRecord(rows,item){
  return rows.some(r=>r.km===item.km&&r.type===item.type&&(r.elapsed||0)===(item.elapsed||0));
}
// A short bare number in a run entry denotes whole minutes. Keep compact mmss / hmmss.
function runDuration(input,allowHours=true){
  const value=String(input).normalize('NFKC').trim();
  if(/^\d{1,2}$/.test(value))return Number(value)*60;
  return duration(value,allowHours);
}
function editRun(date,original=null,refresh=display,proposed=null){
  const d=popup(original?'기록 수정':'러닝 기록하기',`<form id="run-log">
    <label>러닝 날짜<input type="date" name="runDate" required max="${planToday()}" value="${date}"></label>
    <p class="hint" id="plan-ref"></p>
    <div class="layout"><label>달린 거리 (km)<input name="km" type="number" step=".01" min=".01" required inputmode="decimal" placeholder="예) 3.50"></label>
    <label>러닝 종류<select name="type" required></select></label></div>
    <div class="layout"><label>운동 시간 (선택)<input name="elapsed" aria-describedby="time-guide" inputmode="numeric" placeholder="예) 21:00" maxlength="10"></label>
    <label>페이스 (분/km)<input name="pace" placeholder="직접 입력 가능" inputmode="numeric" maxlength="8"></label></div>
    <small id="time-guide" role="status"></small>
    <label>운동 강도 또는 느낌<select name="feel"><option value="">나중에 선택</option><option>여유</option><option>보통</option><option>힘듦</option><optgroup label="운동 강도">${Array.from({length:10},(_,i)=>'<option value="'+(i+1)+'">'+ratingText(i+1)+'</option>').join('')}</optgroup></select></label>
    <details><summary>운동 요약 사진으로 입력</summary><label>이 기기에서 읽을 사진<input name="photo" type="file" accept="image/*"></label></details><small class="photo-status" role="status"></small>
    <p role="alert"></p><button class="primary wide" type="submit">${original?'수정 저장':'기록 저장'}</button>
    ${original?'<div class="pair"><button type="button" class="link" id="log-another">이날 기록 추가</button><button type="button" class="link danger" id="delete-run">기록 삭제</button></div>':''}
    </form>`);
  const form=d.querySelector('form'),f=form.elements,err=form.querySelector('[role=alert]');
  const reset=mountScreenshotImport(form);d.addEventListener('close',reset);
  let plan,wasAuto=false,chosenType=false;
  f.type.onchange=()=>{chosenType=true};
  const sync=()=>{
    const dest=f.runDate.value;
    if(!validDay(dest))return;
    const count=runsOn(dest).filter(x=>x.id!==original?.id).length;
    plan=dest===date && original && Object.hasOwn(original,'planned')?original.planned:
      count?null:(dest===date && proposed?proposed:chosenSession(dest));
    if(plan?.type==='휴식')plan=null;
    const extra=count&&(!original||dest!==date);
    $('#plan-ref').textContent=extra?'이미 '+count+'건이 있어 별도 기록으로 추가됩니다.':plan?'계획 · '+sessionName(plan)+'　실제로 달린 거리를 입력하세요.':'거리와 러닝 종류만으로도 기록할 수 있어요.';
    if(!original&&!chosenType)setRunTypeOptions(f.type,plan?.type||'자유주');
  };
  setRunTypeOptions(f.type,original?.type);
  sync();f.runDate.onchange=sync;
  f.km.value=original?.km??'';
  f.elapsed.value=original?.elapsed?time(original.elapsed):'';
  f.pace.value=original?.pace?formatDuration(original.pace,false):'';
  f.feel.value=isRating(original?.effort)?String(original.effort):original?.feel||'';
  const snapshot=()=>[f.runDate.value,f.km.value,f.type.value,f.elapsed.value,f.pace.value,f.feel.value].join('|');
  const hint=$('#time-guide');
  let manual=f.pace.value;
  function recalc(event){
    const sec=runDuration(f.elapsed.value),km=f.km.valueAsNumber;
    if(event?.target===f.pace&&!wasAuto)manual=f.pace.value;
    if(event?.target===f.elapsed||event?.target===f.pace)err.textContent='';
    const raw=f.elapsed.value.trim();
    const words=sec?[Math.floor(sec/3600)?Math.floor(sec/3600)+'시간':'',Math.floor(sec/60)%60?Math.floor(sec/60)%60+'분':'',sec%60?sec%60+'초':''].filter(Boolean).join(' '):'';
    hint.textContent=sec?words+(km>0?' · 거리와 시간으로 페이스를 계산했어요.':' · 거리를 입력하면 페이스가 계산돼요.'):
      raw?'시간을 확인해 주세요. 21분 30초라면 2130으로 입력하세요.':'21분은 21, 21분 30초는 2130으로 입력하세요.';
    f.elapsed.setAttribute('aria-invalid',String(!!raw&&!sec));
    f.pace.disabled=sec>0&&km>0;
    if(f.pace.disabled)f.pace.value=formatDuration(Math.max(1,sec/km),false);
    else if(wasAuto)f.pace.value=manual;
    wasAuto=f.pace.disabled;
  }
  form.addEventListener('input',recalc);recalc();
  for(const k of ['pace','elapsed'])f[k].onblur=()=>{
    const sec=runDuration(f[k].value,k==='elapsed');
    if(sec)f[k].value=formatDuration(sec,k==='elapsed');
  };
  const initial=snapshot();
  const mayLeave=()=>snapshot()===initial||window.confirm('저장하지 않은 입력을 지우고 닫을까요?');
  d.querySelector('.close').onclick=()=>{if(mayLeave())d.close()};
  d.addEventListener('cancel',e=>{if(!mayLeave())e.preventDefault()});
  function commit(run){
    try{
      const dest=run?f.runDate.value:date;
      const current=readDay(date),target=date===dest?current:readDay(dest);
      const idx=original?current.findIndex(r=>r.id===original.id):-1;
      if(original && (idx<0 || JSON.stringify(current[idx])!==JSON.stringify(original))){
        err.textContent='다른 화면에서 기록이 바뀌었습니다. 다시 열어 주세요.';return;
      }
      if(run && !original && target.length && sameRecord(target,run) && !confirm('같은 날에 종류와 거리, 시간이 같은 기록이 있습니다. 한 번 더 추가할까요?'))return;
      if(run && date!==dest && target.length && !confirm(dayText(dest)+'에 기록이 있습니다. 기존 기록을 유지하고 추가할까요?'))return;
      if(run && idx>=0 && dest===date)current[idx]=run;
      else{if(idx>=0)current.splice(idx,1);if(run)target.push(run)}
      const changes=new Map([[journalPrefix+dest,dayPayload(target)]]);
      if(date!==dest && original)changes.set(journalPrefix+date,dayPayload(current));
      const undo=writeBatch(changes);
      d.close();refresh(dest,run);
      notify(run?dayText(dest)+' · '+kmText(run.km)+' km 저장':'기록을 삭제했습니다.',undo);
    }catch{err.textContent='저장하지 못했습니다. 저장 공간이나 기존 기록을 확인해 주세요.';}
  }
  if(original){
    $('#log-another').onclick=()=>{if(!mayLeave())return;d.close();editRun(date,null,refresh)};
    $('#delete-run').onclick=()=>{if(confirm(dayText(date)+' · '+kmText(original.km)+' km 기록을 삭제할까요?'))commit(null)};
  }
  form.onsubmit=e=>{
    e.preventDefault();
    const km=f.km.valueAsNumber,elapsed=runDuration(f.elapsed.value)||null,pace=elapsed?Math.max(1,Math.round(elapsed/km)):runDuration(f.pace.value,false)||null;
    if(f.elapsed.value.trim()&&!elapsed){err.textContent='운동 시간을 확인해 주세요. 예) 21분은 21, 1시간 5분은 10500';f.elapsed.focus();return;}
    if(f.pace.value.trim()&&!pace){err.textContent='페이스를 확인해 주세요. 예) 1km당 5분 30초는 530';f.pace.focus();return;}
    const type=f.type.value;
    const run={...original,id:original?.id||newId(),type,km,elapsed,pace,feel:f.feel.value,planned:plan||null,different:differsFromPlan(type,plan)};
    const rating=Number(f.feel.value);
    if(isRating(rating)){run.effort=rating;run.feel=feelForRating(rating)}
    else delete run.effort;
    if(original?.feel!==run.feel||original?.effort!==run.effort)delete run.nextDecision;
    commit(run);
  };
  if(!matchMedia('(max-width: 670px)').matches)f.km.focus();
}
function backupData(){
  return {format:'pace-note/runs/1',created:new Date().toISOString(),records:allRuns(planToday(),true)};
}
function parseRecords(data){
  if(data?.format!=='pace-note/runs/1'||!Array.isArray(data.records))throw Error('형식');
  const records=data.records,ids=new Set(),types=[...runTypes,'첫 러닝','지속주','빌드업주','LSD','대회'];
  for(const r of records){
    if(!validDay(r.date)||r.date>planToday()||!Number.isFinite(r.km)||r.km<=0||
      typeof r.id!=='string'||!r.id||ids.has(r.id)||!types.includes(r.type)||
      (r.feel&&!feelList.includes(r.feel))||(r.effort!=null&&!isRating(r.effort))||
      [r.pace,r.elapsed].some(n=>n!=null&&(!Number.isFinite(n)||n<0))||
      (r.planned&&(!types.includes(r.planned.type)||!Number.isFinite(Number(r.planned.km??r.planned.minutes))))||
      /[<>]/.test(JSON.stringify(r)))throw Error('기록 형식');
    ids.add(r.id);
  }
  return records;
}
function restoreChanges(records){
  const existing=allRuns(planToday(),true),byId=new Map(existing.map(r=>[r.id,r]));
  const days=new Map();let added=0,conflicts=0;
  for(const {date,...r} of records){
    const current=byId.get(r.id);
    if(current){
      if(current.date!==date||['km','type','pace','elapsed','feel','effort'].some(k=>(current[k]||null)!==(r[k]||null)))conflicts++;
      continue;
    }
    if(!days.has(date))days.set(date,readDay(date));
    days.get(date).push(r);added++;
  }
  return {added,conflicts,changes:new Map([...days].map(([date,rows])=>[journalPrefix+date,dayPayload(rows)]))};
}
function mountBackup(host,refresh){
  host.insertAdjacentHTML('beforeend',`<details id="backup"><summary>기록 백업 및 복원</summary>
  <p>러닝 기록은 이 브라우저에 저장됩니다. 다른 기기로 옮기거나 브라우저 데이터를 지우기 전에 파일로 보관하세요.</p>
  <small>거리, 시간, 종류, 느낌과 기록 당시의 계획이 포함됩니다. 현재 훈련 일정과 내 정보는 포함되지 않습니다.</small>
  <button id="export" class="wide">기록 내려받기</button>
  <label>백업 파일 열기<input type="file" id="import" accept=".json,application/json"></label>
  <p role="status"></p><button id="restore" hidden>없는 기록만 추가</button></details>`);
  const msg=$('#backup [role=status]'),restore=$('#restore'),file=$('#import');
  $('#export').onclick=()=>{
    try{
      const data=backupData();parseRecords(data);
      const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
      const a=document.createElement('a');a.download='pace-note-'+planToday()+'.json';a.href=url;host.append(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(url),60000);msg.textContent=data.records.length+'건이 담긴 파일을 준비했습니다.';
    }catch{msg.textContent='기록을 읽지 못했습니다. 기존 기록을 확인해 주세요.';}
  };
  file.onchange=async()=>{
    restore.hidden=true;msg.textContent='';
    const input=file.files[0];if(!input)return;
    try{
      if(input.size>15000000)throw Error();
      const records=parseRecords(JSON.parse(await input.text()));
      if(file.files[0]!==input)return;
      const {added,conflicts}=restoreChanges(records);
      msg.textContent='총 '+records.length+'건 중 '+added+'건을 추가합니다. '+(conflicts?'변경된 '+conflicts+'건은 현재 기록을 유지합니다.':'중복 기록은 건너뜁니다.');
      restore.hidden=!added;
      restore.onclick=()=>{
        try{
          const next=restoreChanges(records),undo=writeBatch(next.changes);
          refresh();notify(next.added+'건을 복원했습니다.',undo);
        }catch{msg.textContent='복원하지 못했습니다. 브라우저 저장 공간을 확인해 주세요.'}
      };
    }catch{msg.textContent='올바른 페이스 노트 기록 파일을 선택해 주세요.'}
  };
}
