const planDays = ['월','화','수','목','금','토','일'];
const runTypes = ['걷기·달리기','이지런','회복런','긴 이지런','템포런','인터벌','자유주','대회'];
const weekPlanKey = 'pace-note.weekly-plan.v2';
const legacyPlanKey = 'pace-note.weekly-plan.v1';
function shiftPlanDate(date,days){
  const value = new Date(date+'T00:00:00Z');
  value.setUTCDate(value.getUTCDate()+days);
  return value.toISOString().slice(0,10);
}
function planToday(){return new Date(Date.now()+9*3600000).toISOString().slice(0,10);}
function planMonday(date=planToday()){
  return shiftPlanDate(date,-((new Date(date+'T00:00:00Z').getUTCDay()+6)%7));
}
function validSessions(list){
  return Array.isArray(list) && list.length<=7 && new Set(list.map(s=>s?.day)).size===list.length &&
    list.every(s=>s && Number.isInteger(s.day) && s.day>=0 && s.day<7 && (s.type==='휴식' || (runTypes.includes(s.type) &&
      Number.isFinite(Number(s.minutes ?? s.km)) && Number(s.minutes ?? s.km)>0)));
}
function readPlanBook(){
  const raw = localStorage.getItem(weekPlanKey);
  if(raw){
    const book=JSON.parse(raw);
    if(!book || !Array.isArray(book.routine) || !validSessions(book.routine) || !book.weeks ||
       !Object.values(book.weeks).every(validSessions) || (book.campaign&&!Object.values(book.campaign.weeks).every(validSessions))) throw Error('Invalid plan');
    return book;
  }
  const old=JSON.parse(localStorage.getItem(legacyPlanKey) || 'null');
  if(old!==null && !validSessions(old)) throw Error('Invalid legacy plan');
  return {routine:old || [],weeks:{},hasRoutine:old!==null};
}
function effectivePlan(book,week){
  return book.weeks[week] ?? book.campaign?.weeks?.[week] ?? (book.hasRoutine ? book.routine : null);
}
function readWeeklyPlan(){return effectivePlan(readPlanBook(),planMonday());}
function plannedOn(date){
  const day=(new Date(date+'T00:00:00Z').getUTCDay()+6)%7;
  try{return effectivePlan(readPlanBook(),planMonday(date))?.find(session=>session.day===day) || null;}
  catch{return null;}
}
function sessionDose(s){if(s.type==='휴식')return '';return s.minutes!=null ? Number(s.minutes)+'분' : Number(s.km)+'km';}
const dayPurpose = {대회:'목표에 맞춰 달리기',휴식:'오늘은 쉬어가기',
  '걷기·달리기':'걷기 사이에 짧은 달리기 넣기',이지런:'대화할 수 있는 속도로',
  회복런:'평소보다 여유롭게', '긴 이지런':'편한 속도를 오래 유지하기',
  템포런:'준비 · 일정한 템포 · 마무리',인터벌:'준비 · 빠르게 뛰고 회복하기 · 마무리',자유주:'컨디션에 맞춰 자유롭게'
};
function proposeWeek(days,goal,unit,amount,frequency){
  const length=days.length;
  const types=days.map(()=>goal==='begin'?'걷기·달리기':'이지런');
  if(goal!=='begin' && length>=2) types[length-1]='긴 이지런';
  if(goal==='improve' && length>=2 && frequency!=='1'){
    const quality=days.findIndex((day,i)=>i<length-1 && (days[length-1]-day)>1 && (7-days[length-1]+day)>1);
    if(quality>=0) types[quality]='템포런';
  }
  if(goal!=='begin' && length>=3){
    days.forEach((d,i)=>{if(i>0 && d-days[i-1]===1 && types[i]==='이지런')types[i]='회복런';});
  }
  const weights=types.map(t=>t==='긴 이지런'?1.35:t==='회복런'?.75:1);
  const sum=weights.reduce((a,b)=>a+b,0);
  let allocated=0,weight=0;
  return days.map((day,i)=>{
    if(unit==='min')return {day,type:types[i],goal,minutes:amount};
    weight+=weights[i];
    const end=Math.round(amount*10*weight/sum);
    const km=(end-allocated)/10;
    allocated=end;
    return {day,type:types[i],goal,km};
  });
}
function sessionGuidance(s,paces){
  if(s.type==='휴식')return '';
  const timed=s.minutes!=null, amount=Number(s.minutes ?? s.km), unit=timed?'분':'km';
  const quality=s.type==='템포런'||s.type==='인터벌';
  const pace=paces && s.type!=='걷기·달리기'&&s.type!=='대회' ? todayPace(s.type,paces).value : '';
  const parts=[];
  const sequence=stepsMarkup(s);
  parts.push(todayRunTips[s.type]);
  if(pace)parts.push('PB 기준 '+(quality?'빠른 구간 ':'')+'페이스 '+pace);
  if(!timed && pace){
    const easy=(paces.easyFast+paces.easySlow)/2;
    let sec=easy;
    if(s.type==='템포런')sec=(easy+paces.tempo)/2;
    if(s.type==='인터벌')sec=(3*easy+paces.interval)/4;
    if(s.type==='회복런'||s.type==='긴 이지런')sec=paces.easySlow;
    parts.push('예상 약 '+Math.max(1,Math.round(amount*sec/60))+'분');
  }
  return sequence+parts.join('<br>');
}
function nextScheduledRun(today){
  let book;
  try{book=readPlanBook();}catch{return null;}
  for(let i=0;i<366;i++){
    const date=shiftPlanDate(today,i),day=(new Date(date+'T00:00:00Z').getUTCDay()+6)%7;
    const session=effectivePlan(book,planMonday(date))?.find(s=>s.day===day);
    if(session && session.type!=='휴식' && !runOn(date))return {date,session};
  }
  return null;
}
function planOutcome(session,run){return compareWorkout(session,run);}
function mountMove(host,date,session,after){
  if(!session || runOn(date))return;
  const today=planToday(),week=planMonday(date);
  const box=document.createElement('details');
  box.innerHTML='<summary>다른 날로 이동</summary><form><label>옮길 날짜<input name="date" type="date" required></label><button type="submit">이번 훈련만 이동</button><small>다음 주 반복 일정은 기존 요일을 따릅니다.</small><small role="status"></small></form>';
  host.append(box);
  const form=box.querySelector('form'),input=form.elements.date,msg=box.querySelector('[role=status]');
  input.oninput=()=>{msg.textContent=input.value?dayText(date)+' → '+dayText(input.value):'';};
  input.min=today;
  form.onsubmit=e=>{
    e.preventDefault();
    const dest=input.value,toWeek=planMonday(dest),day=(new Date(dest+'T00:00:00Z').getUTCDay()+6)%7;
    try{
      const book=readPlanBook(),from=effectivePlan(book,week)||[],to=effectivePlan(book,toWeek)||[];
      if(runOn(date)||!from.some(s=>JSON.stringify(s)===JSON.stringify(session))){msg.textContent='원래 일정이 변경되었습니다. 다시 열어 주세요.';return;}
      if(dest===date||runOn(dest)||to.some(s=>s.day===day)){msg.textContent='훈련이나 기록이 없는 다른 날짜를 골라 주세요.';return;}
      book.weeks[week]=from.filter(s=>s.day!==session.day);
      book.weeks[toWeek]=[...(week===toWeek?book.weeks[week]:to),{...session,day}].sort((a,b)=>a.day-b.day);
      const changes=new Map([[weekPlanKey,JSON.stringify(book)]]);if(readTodayRun(date))changes.set(todayRunKey,null);writeBatch(changes);after(dest);
    }catch{msg.textContent='일정을 저장하지 못했습니다.';}
  };
}
function planReason(s){
  const reason={begin:'첫 러닝에 익숙해지기',regular:'꾸준히 달리기',improve:'기록 향상'};
  return [reason[s.goal],dayPurpose[s.type]].filter(Boolean).join(' · ');
}
let plannerFocus='',requestPlanSetup=false;
function mountPlanner(){
  const base=$('#planner');
  const today=planToday(),focus=plannerFocus,createNext=requestPlanSetup;
  plannerFocus='';requestPlanSetup=false;
  let week=planMonday(focus||today);
  const dateLabel=d=>d.slice(5).replace('-','.');
  const record=readRaceRecord(), paces=trainingPaces(record.d,record.t);
  let book;
  try{book=readPlanBook();}catch{base.textContent='저장한 계획을 불러오지 못했습니다. 브라우저 저장 상태를 확인해 주세요.';return;}
  let saved=effectivePlan(book,week), draft=[], editing=false, scope='week', note='';
  let openDay=createNext?'':focus,fromSetup=false;
  const existingRuns=loggedRuns(today);
  const hasActivity=()=>existingRuns.some(r=>planMonday(r.date)===week);
  function previewWeek(){
    if(saved===null&&!hasActivity())setup();
    else draw();
  }
  const checked=new Set();
  let goal=coachProfile().mode==='beginner' || !record.t?'begin':'regular';
  let unit=goal==='begin'?'min':'km', amount=20;
  const order=(a,b)=>a.day-b.day;
  const target=savedRaceGoal();
  function navigate(delta){
    week=delta===0?planMonday():shiftPlanDate(week,delta*7);
    book=readPlanBook();saved=effectivePlan(book,week);
    checked.clear();note='';editing=false;
    previewWeek();
  }
  function navWeek(){
    if(editing)return;
    const el=document.createElement('div');el.className='pair week-nav';
    el.innerHTML='<button type="button" aria-label="지난주">‹</button><button type="button" class="link">'+dateLabel(week)+' – '+dateLabel(shiftPlanDate(week,6))+(week===planMonday()?' · 이번 주':' · 오늘로')+'</button><button type="button" aria-label="다음 주">›</button>';
    [...el.children].forEach((b,i)=>b.onclick=()=>navigate(i-1));base.prepend(el);
  }
  function setup(){
    fromSetup=true;
    base.innerHTML=`<section class="runner-tool"><h3>${target?target.name+' 준비 · ':''}언제 달릴 수 있나요?</h3><p>달릴 요일과 운동량을 고르면 일정을 추천해 드려요. 저장하기 전에 하루씩 바꿀 수 있습니다.</p>
      <p class="plan-date">${dateLabel(week)}–${dateLabel(shiftPlanDate(week,6))}</p>
      <div class="plan-days" role="group" aria-label="달릴 수 있는 요일"></div>
      <div class="layout"><label>훈련 목적<select id="week-goal"><option value="begin">처음 시작하기</option><option value="regular">꾸준히 달리기</option><option value="improve">기록 향상</option></select></label>
      <label>운동량 기준<select id="week-unit"><option value="min">시간으로</option><option value="km">거리로</option></select></label></div>
      <label><span id="dose-label"></span><input id="week-dose" type="number" inputmode="decimal" required></label>
      <small id="days-summary"></small><div class="actions"><button class="primary" id="propose">내 일정으로 추천받기</button><button id="manual">직접 구성하기</button></div>
      ${saved!==null||hasActivity()?'<button id="keep-plan" class="link wide">주간 일정으로 돌아가기</button>':''}</section>`;
    navWeek();
    const dose=$('#week-dose'), goalInput=$('#week-goal'), unitInput=$('#week-unit');
    function validate(){
      const valid=checked.size>0 && dose.valueAsNumber>0 && dose.validity.valid && (unit==='min'||dose.valueAsNumber>=checked.size*.2);
      $('#propose').disabled=!valid;
      $('#days-summary').textContent=checked.size&&unit==='km'&&!valid?'하루 평균 0.2km 이상 입력하세요.':checked.size?'선택한 요일 · 주 '+checked.size+'회':'달릴 수 있는 요일을 선택하세요.';
    }
    function showUnit(){
      $('#dose-label').textContent=unit==='min'?'한 번에 달릴 시간 (분)':'원하는 주간 총 거리 (km)';
      dose.min='1';dose.step=unit==='min'?'1':'0.1';dose.value=amount;validate();
    }
    planDays.forEach((name,i)=>{
      const b=document.createElement('button');b.textContent=name;b.setAttribute('aria-label',name+'요일');b.setAttribute('aria-pressed',String(checked.has(i)));
      b.onclick=()=>{if(checked.has(i))checked.delete(i);else checked.add(i);b.setAttribute('aria-pressed',String(checked.has(i)));validate();};
      $('.plan-days').append(b);
    });
    goalInput.value=goal;goalInput.onchange=()=>{goal=goalInput.value;};
    unitInput.value=unit;unitInput.onchange=()=>{unit=unitInput.value;amount=20;showUnit();};
    dose.oninput=()=>{amount=dose.valueAsNumber;validate();};showUnit();
    $('#propose').onclick=()=>{draft=proposeWeek([...checked].sort((a,b)=>a-b),goal,unit,amount,record.frequency);startDraft();};
    if($('#keep-plan'))$('#keep-plan').onclick=()=>{editing=false;note='';draw();};
    $('#manual').onclick=()=>{
      draft=[];
      startDraft();
    };
  }
  function startDraft(){
    editing=true;
    scope=fromSetup&&!book.hasRoutine&&week===planMonday()?'routine':'week';
    note='';draw();
    base.scrollIntoView({block:'start'});
  }
  function draw(){
    const sessions=editing?draft:(saved||[]);
    const dated=planDays.map((_,i)=>shiftPlanDate(week,i));
    const done=dated.map(d=>runOn(d));
    const upcoming=editing||week<planMonday()?null:nextScheduledRun(week>planMonday()?week:today);
    const plannedCount=sessions.filter(s=>s.type!=='휴식').length;
    const canSuggest=!!saved?.some(s=>!s.custom&&s.type!=='휴식')||book.hasRoutine;
    const mins=sessions.reduce((a,s)=>a+Number(s.minutes||0),0);
    const kms=sessions.reduce((a,s)=>a+Number(s.km||0),0);
    const total=[kms?Number(kms.toFixed(1))+'km':'',mins?Number(mins.toFixed(1))+'분':''].filter(Boolean).join(' + ');
    base.innerHTML=`<section class="runner-tool">
      ${upcoming?`<header class="next-session"><small>다음 훈련 · ${dateLabel(upcoming.date)}</small><p>${planDays[upcoming.session.day]}요일</p><h2>${upcoming.session.type} ${sessionDose(upcoming.session)}</h2><div id="next-move"></div></header>`:''}
      <div class="week-heading"><h3>${editing?(saved===null?'내 계획 초안':'주간 일정 수정'):week===planMonday()?'이번 주 일정':'주간 일정'}</h3>${editing?'':'<button id="edit-plan">훈련 수정</button>'}</div>
      <p class="plan-date">${dateLabel(week)}–${dateLabel(dated[6])} · 주 ${sessions.filter(s=>s.type!=='휴식').length}회${total?' · '+total:''}</p>
      ${editing?'<small class="week-help">바꿀 요일을 누르면 훈련을 수정할 수 있어요. 마지막에 아래에서 계획을 저장하세요.</small>':!canSuggest?'<button id="make-week" class="primary wide">주간 훈련 계획 만들기</button>':''}
      <ol class="week-list"></ol>
      ${editing?`<label>저장 범위<select id="plan-scope"><option value="week">선택한 주만 적용</option><option value="routine">이 주와 기본 루틴에 적용</option></select></label>
      <small>기본 루틴은 직접 수정한 주와 대회 준비 기간을 제외하고 같은 요일에 반복됩니다. 하루만 바꾼 일정은 반복되지 않습니다.</small>
      <div class="actions"><button class="primary" id="commit-plan">${saved===null?'이 계획으로 시작':'변경 저장'}</button><button id="cancel-plan">${fromSetup?'조건 다시 선택':'취소'}</button></div>`:
      canSuggest?'<div class="actions"><button id="restart-plan">추천 다시 받기</button></div>':''}
      <p role="status" id="week-note"></p></section>`;
    navWeek();
    $('#week-note').textContent=note;
    if(!editing){
      const stats=periodStats(loggedRuns(),week,dated[6]);
      const summary=base.querySelector('.plan-date');
      const phase=book.campaign?.labels?.[week];
      if(phase&&phase!=='기존 일정 유지'){
        const tag=document.createElement('span');tag.className='phase-tag';
        tag.textContent=(target?.name||'대회')+' · '+phase;summary.before(tag);
      }
      summary.textContent='계획 '+plannedCount+'회'+(total?' · '+total:'')+'　실제 '+stats.count+'회 · '+kmText(stats.km)+'km';

    }
    function moved(dest){
      book=readPlanBook();week=planMonday(dest);saved=effectivePlan(book,week);openDay=dest;
      draw();notify(dayText(dest)+' 일정을 저장했습니다.');
    }
    if(upcoming&&$('#next-move'))mountMove($('#next-move'),upcoming.date,upcoming.session,moved);
    planDays.forEach((name,day)=>{
      const scheduled=sessions.find(s=>s.day===day);
      const session=!editing && done[day] && Object.hasOwn(done[day],'planned')?done[day].planned:scheduled, li=document.createElement('li');
      const title=session?sessionName(session):done[day]&&!editing?done[day].type:'휴식';
      const badge=done[day]?kmText(runsOn(dated[day]).reduce((n,r)=>n+r.km,0))+' km':dated[day]<today && session&&session.type!=='휴식'?'기록 없음':dated[day]===today?'오늘':'';
      li.innerHTML=`<details><summary class="plan-day-summary"><span>${Number(dated[day].slice(8))} (${name})</span><span><b>${esc(title)}</b></span><span>${editing?(session?'편집':'추가'):(badge || (session?'예정':''))}</span></summary><div class="plan-day-body"></div></details>`;
      const body=li.querySelector('.plan-day-body');
      if(session){
        const p=document.createElement('div');p.className='session-guide';
        p.innerHTML=(session.custom?'<small>이날만 변경'+(session.initial?' · 원래 '+esc(sessionName(session.initial)):'')+'</small>':'')+planReason(session)+'<br>'+sessionGuidance(session,paces);body.append(p);
      }
      if(dated[day]===today)li.classList.add('today-row');
      if(openDay===dated[day]&&!editing){
        li.querySelector('details').open=true;
        li.classList.add('focused-day');
        openDay='';
        requestAnimationFrame(()=>{if(li.isConnected)li.scrollIntoView({block:'nearest'});});
      }
      if(!editing&&done[day]){
        for(const run of runsOn(dated[day])){
          const b=document.createElement('button');b.className='actual-result';
          b.textContent=run.type+' · '+metricText(run)+' · '+planOutcome(run.planned,run);
          b.onclick=()=>editRun(dated[day],run,()=>{plannerFocus=dated[day];display()});body.append(b);
        }
      }
      if(!editing&&session&&session.type!=='휴식'&&!done[day]&&dated[day]>=today){
        const panel=document.createElement('details');panel.innerHTML='<summary>이 훈련 수정</summary><div></div>';body.append(panel);
        quickEditor(panel.querySelector('div'),session);
        if(!upcoming||upcoming.date!==dated[day])mountMove(body,dated[day],session,moved);
      }
      if(editing)dayEditor(body,day,session?.type==='휴식'?null:session);
      else if(!done[day]&&dated[day]<=today){
        const b=document.createElement('button');b.textContent='러닝 기록하기';b.onclick=()=>editRun(dated[day],null,()=>{plannerFocus=dated[day];display()});body.append(b);
      }else if(!done[day]&&(!session||session.type==='휴식')){
        const b=document.createElement('button');b.textContent='훈련 추가';b.onclick=()=>customSession(dated[day],session,choice=>{try{writeBatch(replaceOneDay(dated[day],choice));moved(dated[day]);}catch{notify('저장에 실패했습니다.')}});body.append(b);
      }
      $('.week-list').append(li);
    });
    if(!editing){
      const restart=$('#restart-plan')||$('#make-week');
      restart.onclick=()=>{
        checked.clear();
        if(canSuggest)for(const s of saved||[])if(s.type!=='휴식')checked.add(s.day);
        setup();base.scrollIntoView({block:'start'});
      };
      $('#edit-plan').onclick=()=>{fromSetup=false;draft=(saved||[]).map(s=>({...s}));startDraft();};
      return;
    }
    $('#plan-scope').value=scope;
    const scopeHelp=$('#plan-scope').closest('label').nextElementSibling;
    function explainScope(){
      const days=fromSetup&&week===planMonday()?draft.filter(s=>dated[s.day]<today||done[s.day]).map(s=>planDays[s.day]):[];
      scopeHelp.textContent=(days.length?days.join('·')+'요일은 이미 지났거나 기록이 있어 이번 주 일정에 추가하지 않아요. ':'')+
        (scope==='routine'?'직접 수정한 주와 대회 준비 기간을 제외하고 매주 같은 요일에 반복돼요.':'선택한 주에만 적용합니다. 다른 주의 계획은 유지돼요.');
    }
    explainScope();
    $('#plan-scope').onchange=e=>{scope=e.target.value;explainScope();};
    $('#cancel-plan').onclick=()=>{editing=false;note='';if(fromSetup)setup();else draw();base.scrollIntoView({block:'start'});};
    $('#commit-plan').onclick=()=>{
      if(!draft.length&&!saved?.length){$('#week-note').textContent='요일을 눌러 첫 훈련을 추가해 주세요.';return;}
      if(!validSessions(draft)){$('#week-note').textContent='각 훈련의 요일과 운동량을 확인해 주세요.';return;}
      try{
        const latest=readPlanBook();
        if(JSON.stringify(effectivePlan(latest,week))!==JSON.stringify(saved)){
          $('#week-note').textContent='다른 화면에서 계획이 변경됐습니다. 새로고침해 최신 일정을 확인하세요.';return;
        }
        const selected=draft.slice().sort(order);
        latest.weeks[week]=selected;
        if(fromSetup&&week===planMonday()){
          // Recurring days can start next week. Never assign a newly created session retroactively.
          const passed=day=>dated[day]<today||!!runOn(dated[day]);
          latest.weeks[week]=[...(saved||[]).filter(s=>passed(s.day)),...selected.filter(s=>!passed(s.day))].sort(order);
          if(scope==='week'&&selected.length&&!selected.some(s=>!passed(s.day))){
            $('#week-note').textContent='선택한 날이 모두 지났거나 기록이 있습니다. 반복 일정으로 저장하거나 다른 날을 골라 주세요.';return;
          }
        }
        if(scope==='routine'){
          latest.routine=selected.map(s=>s.custom?s.initial:s).filter(s=>s&&!s.race&&s.type!=='휴식');
          if(!validSessions(latest.routine)){$('#week-note').textContent='반복할 요일이 겹칩니다. 이 주에만 적용하거나 요일을 조정하세요.';return;}
          latest.hasRoutine=true;
        }
        const undo=writeBatch(new Map([[weekPlanKey,JSON.stringify(latest)]]));
        book=latest;saved=effectivePlan(book,week);editing=false;note='';
        const next=nextScheduledRun(today);
        draw();base.scrollIntoView({block:'start'});
        notify('계획 저장'+(next?' · 다음 훈련 '+dayText(next.date):''),undo);
      }catch{$('#week-note').textContent='저장하지 못했습니다. 변경한 초안은 이 화면에 남아 있습니다.';}
    };
  }
  function quickEditor(body,session){
    const form=document.createElement('form');
    form.className='day-editor';
    form.innerHTML='<label>훈련 종류<select name="type"></select></label><div class="layout"><label>운동량<input type="number" min=".001" step="any" inputmode="decimal" name="amount" required></label><label>단위<select name="unit"><option value="minutes">분</option><option value="km">km</option></select></label></div><label><input type="checkbox" name="repeat"> 매주 '+planDays[session.day]+'요일에도 적용</label><button type="submit">이 훈련 저장</button><small role="status"></small>';
    const f=form.elements;
    runTypes.forEach(type=>f.type.add(new Option(type,type)));
    f.type.value=session.type;f.unit.value=session.km!=null?'km':'minutes';f.amount.value=session[f.unit.value];
    form.onsubmit=e=>{
      e.preventDefault();
      const updated={...session,type:f.type.value};
      delete updated.minutes;delete updated.km;delete updated.initial;delete updated.custom;delete updated.race;
      updated[f.unit.value]=f.amount.valueAsNumber;
      const replaceDay=list=>[...list.filter(s=>s.day!==session.day),updated].sort(order);
      try{
        const latest=readPlanBook(),current=effectivePlan(latest,week)||[];
        if(JSON.stringify(current.find(s=>s.day===session.day))!==JSON.stringify(session)){
          form.querySelector('small').textContent='일정이 변경됐습니다. 화면을 다시 열어 주세요.';return;
        }
        latest.weeks[week]=replaceDay(current);
        if(f.repeat.checked){latest.routine=replaceDay(latest.routine);latest.hasRoutine=true;}
        localStorage.setItem(weekPlanKey,JSON.stringify(latest));
        book=latest;saved=latest.weeks[week];note=planDays[session.day]+'요일 '+updated.type+' '+sessionDose(updated)+' 저장했습니다.';draw();
      }catch{form.querySelector('small').textContent='저장하지 못했습니다. 다시 시도해 주세요.';}
    };
    body.prepend(form);
  }
  function dayEditor(body,day,session){
    const form=document.createElement('form');form.className='day-editor';
    form.innerHTML=`<div class="layout"><label>요일<select name="day"></select></label><label>훈련 종류<select name="type"></select></label></div>
      <div class="layout"><label>단위<select name="unit"><option value="min">분</option><option value="km">km</option></select></label>
      <label>운동량<input type="number" name="amount" min=".001" step="any" required inputmode="decimal"></label></div>
      <div class="actions"><button type="submit">초안에 반영</button>${session?'<button type="button" data-remove>휴식으로 변경</button>':''}</div>`;
    const f=form.elements;
    planDays.forEach((n,i)=>{const occupied=draft.some(s=>s.day===i && i!==day);if(session||!occupied)f.day.add(new Option(n+'요일'+(occupied?' (일정 교환)':''),i));});
    runTypes.forEach(t=>f.type.add(new Option(t,t)));
    f.day.value=day;f.type.value=session?.type || (goal==='begin'?'걷기·달리기':'이지런');
    f.unit.value=session?(session.minutes!=null?'min':'km'):unit;
    f.amount.value=session?(session.minutes ?? session.km):(unit==='min'?20:5);
    form.oninput=()=>{
      $('#commit-plan').disabled=true;
      $('#week-note').textContent='편집 중인 일정을 초안에 반영해 주세요.';
    };
    form.onsubmit=e=>{
      e.preventDefault();
      const target=Number(f.day.value),other=draft.find(s=>s.day===target && target!==day);
      draft=draft.filter(s=>s.day!==day);
      if(other)other.day=day;
      draft.push({day:target,type:f.type.value,goal:session?.goal||goal,[f.unit.value==='min'?'minutes':'km']:f.amount.valueAsNumber});
      note='초안에 반영했습니다. 계획을 저장하면 적용됩니다.';draw();
    };
    if(session)form.querySelector('[data-remove]').onclick=()=>{draft=draft.filter(s=>s.day!==day);note='휴식으로 변경했습니다.';draw();};
    body.append(form);
  }
  if(createNext)setup();else previewWeek();
  mountRaceGoal();
}
