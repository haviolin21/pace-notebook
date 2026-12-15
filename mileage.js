function setRunTypeOptions(select,value){
  const types=[...new Set([...runTypes,'지속주','빌드업주','LSD',...(value?[value]:[])])];
  select.replaceChildren(new Option('종류 선택',''),...types.map(type=>new Option(type,type)));
  select.value=value || '';
}
function differsFromPlan(type,plan){
  return !!plan && (type==='첫 러닝'?'걷기·달리기':type)!==plan.type;
}
const kmText=n=>Number(n.toFixed(2)).toLocaleString('ko-KR');
function periodStats(runs,start,end){
  const list=runs.filter(r=>r.date>=start && r.date<=end);
  return {count:list.length,km:list.reduce((s,r)=>s+r.km,0),longest:list.reduce((v,r)=>Math.max(v,r.km),0)};
}
function monthStart(day){return day.slice(0,7)+'-01';}
function shiftMonth(first,offset){
  const date=new Date(first+'T00:00:00Z');
  date.setUTCMonth(date.getUTCMonth()+offset,1);
  return date.toISOString().slice(0,10);
}
const raceGoals={
  '5km':{distance:5,guide:'NHS 첫 5K는 주 3회 걷기와 달리기로 시작해 9주 동안 연속 30분 달리기를 목표로 합니다.',url:'https://www.nhs.uk/better-health/get-active/get-running-with-couch-to-5k/couch-to-5k-running-plan/'},
  '10km':{distance:10,guide:'B.A.A. 첫 10K 계획의 첫 주에는 20–25분의 편안한 달리기가 포함됩니다.',url:'https://www.baa.org/races/boston-10k/info-for-athletes/b-a-a-10k-training/'},
  '하프':{distance:21.0975,guide:'B.A.A. 하프 초급 계획의 첫 주 긴 러닝은 약 8km입니다. 최근 최장 거리와 비교해 보세요.',url:'https://www.baa.org/races/boston-half/info-for-athletes/boston-half-training/'},
  '풀코스':{distance:42.195,guide:'B.A.A. 보스턴 풀코스 초급 계획은 주 약 40km에서 시작하며, 후반 긴 러닝은 약 26–29km입니다.',url:'https://www.baa.org/races/boston-marathon/info-for-athletes/boston-marathon-training/'}
};
const raceGoalKey='pace-note.race-goal.v1';
function savedRaceGoal(){
  try{const x=JSON.parse(localStorage.getItem(raceGoalKey));return x && Object.hasOwn(raceGoals,x.name)?x:null;}catch{return null;}
}
let raceListFilter='';
function mountMileage(today){
  const yesterday=shiftPlanDate(today,-1),thisMonth=monthStart(today);
  let month=thisMonth;
  tool('월별 마일리지',`<div id="months"><div class="records-layout"><div><div class="month-heading"><button type="button" id="prev-month" aria-label="이전 달">‹</button><h4 id="month-label"></h4><button type="button" id="next-month" aria-label="다음 달">›</button></div>
    <strong id="month-total"></strong><p id="month-compare"></p><div id="month-bars" aria-label="월별 거리 비교"></div>
    <div id="monthly-insight"></div><button id="log-today" class="primary wide" type="button" hidden>오늘 러닝 기록하기</button></div><div><small>날짜를 눌러 기록을 추가하거나 수정·삭제하세요. 거리는 km로 표시합니다.</small><div class="month-grid" id="month-days"></div><small id="other-totals"></small></div></div></div><div class="pair record-header"><h3>달린 날</h3><button type="button" id="jump-log">지난 러닝 기록하기</button></div><div class="layout"><label>종류<select id="kind"></select></label><label>느낌<select id="effort"><option value="">모든 느낌</option><option>여유</option><option>보통</option><option>힘듦</option></select></label></div><ul id="month-runs" aria-label="날짜별 기록"></ul>
    <details id="past-runs"><summary>여러 날짜 입력</summary><form id="past-form"><div id="past-rows"></div>
    <div class="actions"><button type="button" id="past-add">다른 날짜 추가</button><button type="submit">기록 저장</button></div></form></details>
    <p role="status" id="past-status"></p>
    <div id="record-backup"></div>`);
  const form=$('#past-form');
  const dateTitle=date=>Number(date.slice(0,4))+'년 '+Number(date.slice(5,7))+'월';
  const refresh=date=>{if(validDay(date))month=monthStart(date);render();};
  const openDate=date=>recordList(date,refresh);
  $('#log-today').onclick=()=>editRun(today,null,refresh);
  $('#jump-log').onclick=()=>editRun(yesterday,null,refresh);
  $('#kind').onchange=$('#effort').onchange=render;
  mountBackup($('#record-backup'),refresh);
  function showMonth(first){month=first;render();}
  $('#prev-month').onclick=()=>showMonth(shiftMonth(month,-1));
  $('#next-month').onclick=()=>showMonth(shiftMonth(month,1));
  function render(){
    const runs=loggedRuns(today),next=shiftMonth(month,1),last=shiftPlanDate(next,-1);
    const stats=periodStats(runs,month,last),prior=shiftMonth(month,-1),priorLast=shiftPlanDate(month,-1);
    const partial=month===thisMonth;
    const priorEnd=partial?prior.slice(0,8)+(today.slice(8)<priorLast.slice(8)?today.slice(8):priorLast.slice(8)):priorLast;
    const previous=periodStats(runs,prior,priorEnd);
    $('#log-today').hidden=!partial||!!runOn(today);
    $('#month-label').textContent=dateTitle(month);$('#next-month').disabled=partial;
    $('#month-total').textContent=kmText(stats.km)+' km';
    const diff=Number((stats.km-previous.km).toFixed(2));
    $('#month-compare').textContent=!previous.count?(stats.count?'지난달에 비교할 기록이 없어요.':'아직 이달의 기록이 없어요.'):(partial?'전월 1–'+Number(priorEnd.slice(8))+'일':'전월 전체')+
      (previous.count?(stats.count?' 대비 '+kmText(Math.abs(diff))+' km '+(diff<0?'감소':diff>0?'증가':'차이'):' · '+kmText(previous.km)+' km'):' · 기록 없음');
    const bars=$('#month-bars');bars.replaceChildren();
    const end=month<shiftMonth(thisMonth,-5)?month:thisMonth;
    const months=Array.from({length:6},(_,i)=>shiftMonth(end,i-5));
    const totals=months.map(m=>periodStats(runs,m,shiftPlanDate(shiftMonth(m,1),-1)));
    const max=Math.max(1,...totals.map(s=>s.km));
    months.forEach((m,i)=>{
      const b=document.createElement('button'),s=totals[i];
      b.type='button';b.setAttribute('aria-pressed',String(m===month));
      b.setAttribute('aria-label',dateTitle(m)+' '+(s.count?kmText(s.km)+' km':'기록 없음'));
      b.innerHTML='<small>'+ (s.count?kmText(s.km):'—')+'</small><i></i><span>'+Number(m.slice(5,7))+'월</span>';
      b.style.setProperty('--height',Math.max(s.count?4:0,Math.round(64*s.km/max))+'px');if(m===thisMonth)b.className='partial';b.onclick=()=>showMonth(m);bars.append(b);
    });

    const monthRuns=runs.filter(r=>r.date>=month && r.date<next);
    const days=new Set(monthRuns.map(r=>r.date)).size;
    const priorDays=new Set(runs.filter(r=>r.date>=prior&&r.date<=priorEnd).map(r=>r.date)).size;
    const insight=$('#monthly-insight');
    insight.innerHTML='<div class="pair"><b>'+days+'일 · '+stats.count+'회</b><button class="link" type="button" '+(!stats.count?'disabled':'')+'>최장 '+kmText(stats.longest)+' km</button></div><small>'+(previous.count?'지난달 비교 기간은 '+priorDays+'일 · 최장 '+kmText(previous.longest)+' km였어요.':'날짜를 누르면 운동을 기록할 수 있어요.')+'</small>';
    insight.querySelector('button').onclick=()=>{const r=monthRuns.find(r=>r.km===stats.longest);editRun(r.date,readDay(r.date).find(item=>item.id===r.id),refresh)};
    const kind=$('#kind'),effort=$('#effort'),current=kind.value;
    kind.replaceChildren(new Option('모든 종류',''),...[...new Set(runs.map(r=>r.type))].map(t=>new Option(t,t)));
    kind.value=[...kind.options].some(o=>o.value===current)?current:'';
    const list=$('#month-runs');list.replaceChildren();
    for(const run of monthRuns.filter(r=>(!kind.value||r.type===kind.value)&&(!effort.value||r.feel===effort.value))){
      const item=document.createElement('li'), button=document.createElement('button');
      button.innerHTML='<span><small>'+dayText(run.date)+'</small>'+esc(run.type)+'</span><span>'+kmText(run.km)+' km<small>'+[run.elapsed?time(run.elapsed):'',run.pace?formatDuration(run.pace,false)+'/km':'',esc(effortText(run))].filter(Boolean).join(' · ')+'</small></span>';
      button.onclick=()=>editRun(run.date,readDay(run.date).find(item=>item.id===run.id),refresh);
      item.append(button);list.append(item);
    }
    if(!list.children.length)list.textContent=monthRuns.length?'조건에 맞는 기록이 없습니다.':'달리기를 기록하면 여기에 날짜순으로 보여요.';
    $('#kind').closest('.layout').hidden=!monthRuns.length;
    const grid=$('#month-days');grid.replaceChildren();
    for(const day of planDays){const label=document.createElement('small');label.textContent=day;grid.append(label);}
    const offset=(new Date(month+'T00:00:00Z').getUTCDay()+6)%7;
    for(let i=0;i<offset;i++)grid.append(document.createElement('span'));
    for(let date=month;date<next;date=shiftPlanDate(date,1)){
      const dayRuns=runsOn(date),run=dayRuns.length?{km:dayRuns.reduce((s,r)=>s+r.km,0)}:null,b=document.createElement('button');
      b.type='button';b.dataset.date=date;b.disabled=date>today;
      b.innerHTML='<span>'+Number(date.slice(8))+'</span>'+(run?'<small>'+kmText(run.km)+'</small>':'');
      b.setAttribute('aria-label',date+' '+(run?kmText(run.km)+' km 수정':'기록 추가'));
      if(date===today)b.setAttribute('aria-current','date');
      if(run)b.className='logged';b.onclick=()=>openDate(date);grid.append(b);
    }
    $('#other-totals').textContent='이번 주 '+kmText(periodStats(runs,planMonday(today),today).km)+' km · 올해 '+kmText(periodStats(runs,today.slice(0,4)+'-01-01',today).km)+' km';
  }
  const rows=$('#past-rows'),status=$('#past-status');form.prepend(status);
  function addRow(date){
    const row=document.createElement('fieldset');
    row.innerHTML='<legend>지난 러닝</legend><div class="actions"><button type="button" data-days="1">어제</button><button type="button" data-days="2">그제</button></div><div class="layout"><label>날짜<input type="date" name="date" required></label><label>달린 거리 (km)<input type="number" name="km" min="0.01" step="0.01" inputmode="decimal" required></label></div><label>러닝 종류<select name="type" required></select></label><small></small><button type="button" class="remove-row">입력 줄 삭제</button>';
    rows.append(row);
    const day=row.elements.date,km=row.elements.km;
    day.max=yesterday;
    function load(value){
      day.value=value;
      const existing=runOn(value);
      const plannedType=value?plannedOn(value)?.type:null;
      if(!row.elements.type.value||row.elements.type.value===row.dataset.originalType){
        setRunTypeOptions(row.elements.type,plannedType==='휴식'?null:plannedType);
      }
      row.dataset.originalType=plannedType==='휴식'?'':plannedType||'';

      row.querySelector('small').textContent=existing?'기존 기록이 있습니다. 달력에서 수정하거나 추가하세요.':'';
      status.textContent='';
    }
    day.onchange=()=>load(day.value);
    for(const button of row.querySelectorAll('[data-days]')){
      button.onclick=()=>{load(shiftPlanDate(today,-Number(button.dataset.days)));km.focus();};
    }
    row.querySelector('.remove-row').onclick=()=>{
      row.remove();
      if(!rows.children.length)addRow(yesterday);
    };
    load(date);
    return row;
  }
  $('#past-add').onclick=()=>{
    let date=rows.lastElementChild.elements.date.value||today;
    const dates=new Set(Array.from(rows.children,r=>r.elements.date.value));
    do{date=shiftPlanDate(date,-1);}while(dates.has(date));
    addRow(date).elements.km.focus();
  };
  form.onsubmit=e=>{
    e.preventDefault();
    if(!form.reportValidity())return;
    const entries=new Map(),written=[];
    try{
      for(const row of rows.children){
        const date=row.elements.date.value,km=row.elements.km.valueAsNumber;
        if(entries.has(date)){status.textContent='같은 날짜가 두 번 있습니다. 날짜를 확인해 주세요.';row.elements.date.focus();return;}
        const key=journalPrefix+date,old=runOn(date);
        if(old||localStorage.getItem(key)){status.textContent=date+'에 기록이 있습니다. 달력에서 추가하세요.';return;}
        const run={km,id:newId(),planned:plannedOn(date)};
        run.type=row.elements.type.value;
        run.different=differsFromPlan(run.type,run.planned);
        entries.set(date,{key,previous:localStorage.getItem(key),run});
      }
      for(const entry of entries.values()){
        localStorage.setItem(entry.key,JSON.stringify(entry.run));written.push(entry);
      }
    }catch{
      for(const {key,previous} of written.reverse()){
        if(previous===null)localStorage.removeItem(key);else localStorage.setItem(key,previous);
      }
      status.textContent='저장하지 못했습니다. 브라우저 저장 설정을 확인해 주세요.';return;
    }
    const next=shiftPlanDate([...entries.keys()].sort()[0],-1);
    month=monthStart([...entries.keys()].sort().at(-1));render();rows.replaceChildren();addRow(next);
    $('#past-runs').open=false;notify(entries.size+'건을 저장했습니다.');
    status.textContent=Array.from(entries,([date,{run}])=>date+' · '+kmText(run.km)+' km').join(' / ')+' 저장했습니다.';
  };
  addRow(yesterday);render();
}
