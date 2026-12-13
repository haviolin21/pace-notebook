function countdown(date){
  const diff=(Date.parse(date)-Date.parse(planToday()))/86400000;
  return diff===0?'D-DAY':diff>0?'D−'+diff:'대회 종료';
}
function mountRaceGoal(){
  const target=savedRaceGoal(),section=document.createElement('a');
  section.className='goal-banner';section.href='#goal';
  section.innerHTML='<span>'+(target?target.name+' 준비 '+(target.date?'· '+countdown(target.date):''):'대회를 준비하고 있나요?')+'</span><b>'+(target?'목표와 일정 보기':'대회 계획 짜기')+'</b>';
  $('#planner').after(section);
}
// A campaign fills weeks without explicit overrides. Existing edited weeks always win.
function buildCampaign(goal,today,book){
  const end=planMonday(goal.date),start=planMonday(today),weeks={},labels={};
  for(let week=start;week<=end;week=shiftPlanDate(week,7)){
    const left=Math.round((Date.parse(end)-Date.parse(week))/604800000);
    const index=Math.round((Date.parse(week)-Date.parse(start))/604800000);
    let phase=left===0?'대회 주간':left===1?'운동량 줄이기':index<2?'리듬 만들기':index%4===3?'가볍게 달리기':'거리 익히기';
    const list=[];
    for(const [i,day] of goal.days.entries()){
      const date=shiftPlanDate(week,day);
      if(date<today||date>=goal.date||runOn(date))continue;
      const long=left>1&&index>=2&&index%4!==3&&goal.days.length>1&&i===goal.days.length-1;
      const factor=left===0?.5:left===1||index%4===3?.75:1;
      const minutes=Math.max(1,Math.round((long&&!goal.walk?(goal.longMinutes||goal.minutes):goal.minutes)*factor));
      const type=goal.walk?'걷기·달리기':long?'긴 이지런':'이지런';
      list.push({day,minutes,type,goal:'regular'});
    }
    if(week===end)list.push({day:dayOf(goal.date),km:raceGoals[goal.name].distance,type:'대회',race:true});
    if(book.weeks[week])phase='기존 일정 유지';
    weeks[week]=list;labels[week]=phase;
  }
  return {weeks,labels};
}
function mountGoalPage(){
  const today=planToday(),saved=savedRaceGoal(),runs=loggedRuns(),stats=periodStats(runs,shiftPlanDate(today,-27),today);
  let book;
  try{book=readPlanBook()}catch{$('#screen').append('저장한 계획을 확인해 주세요.');return}
  const hint=stats.km>=160&&stats.longest>=16?'풀코스':stats.km>=80&&stats.longest>=8?'하프':stats.longest>=5&&stats.count>=3?'10km':'5km';
  const defaultDays=saved?.days||book.routine.filter(s=>s.type!=='휴식').map(s=>s.day);
  const checked=new Set(defaultDays?.length?defaultDays:[1,3,6]);
  const maxDate=shiftPlanDate(today,730);
  tool('대회까지의 훈련 계획',`<p>날짜와 평소 달릴 수 있는 시간을 정하면 대회 주간까지 일정을 미리 볼 수 있어요.</p>
    <p class="hint">최근 28일 · ${stats.count}회 · ${kmText(stats.km)} km · 최장 ${kmText(stats.longest)} km</p>
    <form id="event-goal">
      <div class="layout"><label>목표 거리<select id="goal-distance"></select></label>
      <label>목표 기록 (선택)<input id="target-clock" placeholder="예) 48:00" inputmode="numeric" maxlength="10"></label></div>
      <div class="layout"><label>대회 날짜<input id="goal-date" type="date" min="${today}" max="${maxDate}" required></label>
      <label>한 번에 달릴 시간 (분)<input id="event-mins" type="number" min="1" step="1" required inputmode="numeric"></label></div>
      <label id="long-label">긴 이지런 시간 (분) <input id="long-mins" type="number" min="1" step="1" inputmode="numeric" placeholder="비우면 평소 시간과 동일"></label>
      <small id="long-description"></small>
      <b>달릴 수 있는 요일</b><div class="plan-days"></div>
      <label><input type="checkbox" id="event-walk"> 걷기와 달리기를 섞어서 시작</label>
      <div id="split-hint"></div>
      <details><summary>거리별 참고 자료</summary><p id="goal-comparison"></p><a id="goal-guide">참고 훈련 계획</a> · <a href="#races" id="goal-events">대회 정보</a></details>
      <div id="campaign-preview"></div>
      <button type="submit" id="goal-start" class="primary wide">계획 적용하기</button>
      <p role="alert"></p>
    </form>
    ${saved?'<button type="button" class="link wide" id="remove-goal">대회 목표와 자동 일정 해제</button>':''}`);
  const distance=$('#goal-distance'),date=$('#goal-date'),clock=$('#target-clock'),minutes=$('#event-mins'),walk=$('#event-walk');
  for(const name of Object.keys(raceGoals))distance.add(new Option(name,name));
  distance.value=saved?.name||hint;date.value=saved?.date>=today?saved.date:'';
  clock.value=saved?.clock||'';minutes.value=saved?.minutes||30;walk.checked=saved?.walk??(coachProfile().mode==='beginner');
  $('#goal-events').onclick=()=>raceListFilter=distance.value;
  const longMinutes=$('#long-mins');
  longMinutes.value=saved?.longMinutes||'';
  const preview=$('#campaign-preview'),form=$('#event-goal');
  function read(){
    return {name:distance.value,date:date.value,clock:duration(clock.value)?time(duration(clock.value)):'',days:[...checked].sort((a,b)=>a-b),minutes:minutes.valueAsNumber,longMinutes:longMinutes.disabled?null:longMinutes.valueAsNumber||null,walk:walk.checked};
  }
  function show(){
    longMinutes.disabled=walk.checked||checked.size<2;
    $('#long-label').hidden=longMinutes.disabled;
    $('#long-description').textContent=longMinutes.disabled?'':('거리 익히기 주간에는 '+planDays[Math.max(...checked)]+'요일에 긴 이지런을 배치해요.');
    const goal=read(),info=raceGoals[goal.name],total=duration(goal.clock);
    $('#goal-comparison').textContent=info.guide;$('#goal-guide').href=info.url;
    const validClock=!clock.value.trim()||(total/info.distance>=60&&total/info.distance<=3600);
    clock.setCustomValidity(validClock?'':'분:초 또는 시:분:초로 목표 기록을 확인해 주세요.');
    $('#split-hint').innerHTML=total&&validClock?'<div class="goal-pace"><b>목표 페이스 '+time(total/info.distance)+' /km</b><details><summary>1km별 통과 시간</summary><div class="split-list">'+checkpoints(info.distance,total).map(([km,t])=>row(km+'km',time(t))).join('')+'</div></details></div>':validClock?'':'<small>목표 시간을 확인해 주세요. 예) 48분은 4800</small>';
    const valid=date.validity.valid&&minutes.validity.valid&&longMinutes.validity.valid&&checked.size>0;
    $('#goal-start').disabled=!valid||!validClock;
    if(!valid){
      preview.textContent=!checked.size?'한 개 이상의 요일을 선택하세요.':!date.validity.valid?'오늘부터 2년 이내의 대회 날짜를 선택하세요.':'달릴 시간을 확인하세요.';return;
    }
    const {weeks,labels}=buildCampaign(goal,today,book);
    preview.innerHTML='<h3>'+countdown(date.value)+' · '+Object.keys(weeks).length+'주 일정</h3><small>직접 수정한 주는 그대로 둡니다. 그 외의 주는 대회 기간에 이 일정을 따릅니다. 원하는 날은 적용 후 훈련 계획에서 바꿀 수 있어요.</small>';
    const deck=document.createElement('div');deck.className='campaign-list';
    for(const [week,items] of Object.entries(weeks)){
      const events=book.weeks[week]||items,box=document.createElement('details');
      const summary=document.createElement('summary');summary.textContent=week.slice(5).replace('-','.')+' · '+labels[week]+' · '+events.filter(s=>s.type!=='휴식').length+'회';
      box.append(summary);
      for(const s of events){const p=document.createElement('p');p.textContent=dayText(shiftPlanDate(week,s.day))+' · '+sessionName(s);box.append(p);}
      if(!events.length)box.append('예정된 훈련이 없습니다.');
      if(week===planMonday(date.value)&&!events.some(s=>s.race))box.append('대회 주에 기존 일정이 있어 대회일은 자동 추가되지 않아요.');
      deck.append(box);
    }
    deck.firstElementChild.open=true;preview.append(deck);
    if(book.weeks[planMonday(date.value)])preview.insertAdjacentHTML('beforeend','<small>대회 주의 기존 일정이 유지됩니다. 대회일은 훈련 계획에서 직접 설정해 주세요.</small>');
  }
  planDays.forEach((label,i)=>{
    const b=document.createElement('button');b.type='button';b.textContent=label;b.setAttribute('aria-pressed',checked.has(i));
    b.onclick=()=>{if(checked.has(i))checked.delete(i);else checked.add(i);b.setAttribute('aria-pressed',checked.has(i));show()};
    $('.plan-days').append(b);
  });
  form.oninput=show;show();
  function save(goal){
    try{
      const latest=readPlanBook();
      if(JSON.stringify(latest)!==JSON.stringify(book))throw Error();
      if(goal)latest.campaign=buildCampaign(goal,today,book);else delete latest.campaign;
      const undo=writeBatch(new Map([[weekPlanKey,JSON.stringify(latest)],[raceGoalKey,goal?JSON.stringify(goal):null]]));
      if(goal?.clock){splitState.distance=String(raceGoals[goal.name].distance);splitState.goal=goal.clock;}
      else{splitState.distance='10';splitState.goal='48:00'}
      plannerFocus=today;location.hash='plan';notify(goal?'대회 준비 일정을 저장했습니다.':'대회 목표를 해제했습니다.',undo);
    }catch{form.querySelector('[role=alert]').textContent='저장하지 못했습니다. 다른 화면에서 일정이 변경됐는지 확인해 주세요.';}
  }
  form.onsubmit=e=>{e.preventDefault();if(checked.size)save(read())};
  if($('#remove-goal'))$('#remove-goal').onclick=()=>{if(confirm('목표와 자동으로 만든 일정을 해제할까요? 직접 수정한 주와 러닝 기록은 남습니다.'))save(null)};
}
