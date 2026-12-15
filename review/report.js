import {coaching,plan} from './coach.js?v=331b727d44'
import {withEffort,benchmark,dayLabel,recent} from './interpret.js?v=a083300634'
import {reflection} from './effort.js?v=32ef7f06ae'

import {clock,duration,fmt,per,pace,compare,reference} from './numbers.js?v=d66a77e461'
export const glyph=(s,w=20)=>`<svg aria-hidden="true" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24">${s}</svg>`
export const photo=glyph('<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="9" cy="9" r="1.6"/><path d="M3.5 17.5l4-4 3 3 5.5-6 5 5"/>',22)
export const plus=glyph('<path d="M12 4v16M4 12h16"/>')
export const close=glyph('<path d="m6 6 12 12M18 6 6 18"/>',24)
const pen=glyph('<path d="m5 14 11-11 5 5-11 11-6 1 1-6ZM14 5l5 5"/>',16)
const wave=glyph('<path d="M2 12h4l3-8 5 16 3-8h5"/>')
const flag=glyph('<path d="M5 21V4c5-5 9 5 15 0v10c-6 5-10-5-15 0"/>')
const value=(n,unit)=>n==null?'—':`${n}<small>${unit}</small>`
const signed=(n,unit)=>n==null?'—':n===0?'같음':(n>0?'+':'−')+Math.abs(n)+unit
function summary(r){
 return `<div class="numbers">
  <div>거리<b>${value(r.km.toFixed(2),'km')}</b></div>
  <div>운동 시간<b>${clock(r.time)}</b></div>
  <div>평균 페이스<b>${value(pace(r.applePace??per(r)),'/km')}</b></div>
 </div>
 ${r.applePace&&Math.round(per(r))!==r.applePace?`<small class="quiet">피트니스에 표시된 페이스예요. 거리와 운동 시간으로 계산하면 ${pace(per(r))}/km예요.</small>`:''}
 ${r.hr||r.cad?`<div class="more">${r.hr?`<span>평균 심박수 <strong>${r.hr} bpm</strong></span>`:''}${r.cad?`<span>케이던스 <strong>${r.cad} spm</strong></span>`:''}</div>`:''}`
}
function goalReport(r,goal){
 const {target,delta,pt,heading,detail,diffText}=benchmark(r,goal),pp=per(r)
 const desc=goal?'목표':'페이스 기준'
 const distance=fmt(r.km)+'km'
 const next=Math.floor((r.time-1)/60)*60
 const cut=r.time-next
 const unit=Number((cut/r.km).toFixed(1))
 const title=next>0&&next/r.km>=105&&delta>=0?`${duration(next)}에 들어오려면?`:delta<0?'기준 페이스로 달린다면?':'페이스를 읽는 법'
 const tip=delta<0?`이번과 같은 거리에서 총 ${duration(delta)} 더 빨리 도착하려면 1km당 걸리는 시간을 평균 ${diffText} 줄여야 해요. ${distance} 전체를 같은 속도로 달린다고 가정한 계산이에요.`:
   next>0&&next/r.km>=105?`이번 기록과는 총 ${duration(cut)}, 1km당 평균 ${unit?unit+'초':'0.1초 미만'} 차이예요. 같은 거리를 평균 ${pace(next/r.km)}/km로 달리면 약 ${duration(next)}에 도착해요.`:
   `평균 페이스는 1km에 걸린 시간이에요. 이번에는 1km당 평균 ${duration(pp)}이 걸렸어요.`
 const ratio=Math.max(pp,pt)
 const row=(name,v)=>`<div class="prow"><span>${name}</span><div><i style="width:${Math.max(.5,Math.min(100,v/ratio*100))}%"></i></div><strong>${pace(v)}</strong></div>`
 return {
  heading,detail,
  body:`${goal?coaching(r,goal):''}<section class="panel chart"><div class="between"><h2>${flag}${goal?'목표와 비교':'페이스 비교'}</h2>${goal?'':'<button class="link" data-action="goal">내 목표로 비교</button>'}</div>
    <div class="comparison"><div class="between"><span>${desc} · ${distance} ${clock(target)}</span><span>분 / km</span></div>
    ${row('이번',pp)}${row(goal?'목표':'기준',pt)}</div>
    <p class="note">${goal?'같은 거리에서 운동 시간을 기준으로 비교해요. 차이는 페이스를 반올림하기 전 값으로 계산해요.':'내 평균 페이스와 가장 가까운 30초 단위를 기준으로 삼았어요. 실제 목표가 있다면 위에서 바꿔 보세요.'}</p>
   </section>
   ${goal?'':`<section class="panel"><h2>${title}</h2><p>${tip}</p></section>`}`
 }
}
function compareReport(a,b){
 const {km,time,paceDiff:d,hr,cad,same,comparable}=compare(a,b)
 const change=Math.abs(d),similar=change<=2
 const direction=d<0?'빨랐어요':'더 걸렸어요'
 const head=!comparable?`지난번보다 <em>${Math.abs(km)}km</em><br>${km>0?'더 길게':'더 짧게'} 달렸어요`:
  similar&&hr!==null&&hr!==0?`비슷한 페이스로 달렸는데<br>심박수는 <em>${Math.abs(hr)}bpm ${hr<0?'낮았어요':'높았어요'}</em>`:
  similar?`지난번과 <em>비슷한 페이스</em>로<br>달렸어요`:
  `1km마다 평균 <em>${change}초</em><br>${direction}`
 let detail=same?`같은 ${fmt(a.km)}km를 ${time===0?'지난번과 정확히 같은 시간에 달렸어요.':(time>0?'지난번보다 '+duration(time)+' 늦게':'지난번보다 '+duration(time)+' 일찍')+' 마쳤어요.'}`:
   `이번에는 ${fmt(a.km)}km, 지난번은 ${fmt(b.km)}km를 달렸어요. 거리가 달라 1km당 시간을 비교했어요.`
 if(d===0)detail+=' 평균 페이스도 같아요.'
 else if(!comparable||similar)detail+=` 1km당 차이는 평균 ${change}초${similar?'에 불과해요.':'예요.'}`
 else if(hr!=null)detail+=hr===0?' 평균 심박수는 같았어요.':` 평균 심박수는 ${Math.abs(hr)}bpm ${hr<0?'낮아졌어요.':'높아졌어요.'}`
 let insight,tip
 if(!comparable){
   insight='두 러닝의 거리가 꽤 달라요'
   tip='긴 거리를 편하게 달린 날과 짧게 속도를 낸 날은 목적이 달라요. 이번 거리의 10% 이내인 기록을 골라 비교해 보세요.'
 }else if(hr===null){
   insight='속도는 비교할 수 있어요'
   tip='두 기록 중 평균 심박수가 없는 사진이 있어요. 같은 노력을 들였는지까지는 알기 어려워요. 이번과 비슷한 코스와 강도로 뛴 날을 고르면 해석에 도움이 돼요.'
 }else if((similar||d<0)&&hr<0){
   insight=similar?'비슷한 속도에서 심박수가 낮았어요':'더 빠른데 심박수도 낮았어요'
   tip=`지난번의 ${b.hr}bpm에서 이번에는 ${a.hr}bpm으로 내려갔어요. 코스와 날씨, 몸 상태가 비슷했다면 이전보다 효율적으로 달렸을 가능성이 있어요. 비슷한 기록이 반복되는지 살펴보세요.`
 }else if(d< -2&&hr>0){
   insight='더 빠르게, 심박수도 더 높게'
   tip=`평균 심박수가 ${hr}bpm 높았어요. 기록이 빨라진 데에는 이번에 더 힘을 쓴 영향도 있을 수 있어요. 비슷한 심박수로 달린 날과도 비교해 보세요.`
 }else if(d>2&&hr<0){
   insight='회복이 목적이었나요?'
   tip=`페이스가 느려지면서 평균 심박수도 ${Math.abs(hr)}bpm 낮아졌어요. 편하게 달리는 날이었다면 기록이 느려진 것만으로 아쉬워할 필요는 없어요.`
 }else if(hr>0){
   insight='이번 코스와 환경을 살펴보세요'
   tip=`지난번보다 평균 심박수가 ${hr}bpm 높았어요. 오르막이나 더운 날씨 등 조건이 달랐을 수 있어요. 이 차이만으로 실력이 떨어졌다고 볼 수는 없어요.`
 }else{
   insight=d< -2?'같은 평균 심박수로 더 빨리 달렸어요':'평균 심박수는 같았어요'
   tip=`두 날 모두 평균 ${a.hr}bpm이에요. 평균값이 같아도 중간에 쉬거나 구간마다 속도를 바꿨다면 체감 강도가 다를 수 있어요.`
 }
 if(comparable&&a.effort&&b.effort&&a.effort!==b.effort){
   insight='강도가 다른 두 번의 러닝이에요'
   tip=`지난번 강도 ${b.effort}에서 이번에는 ${a.effort}로 바뀌었어요. ${a.effort<b.effort&&d<=2?'비슷하거나 더 빠른 속도에 힘을 덜 썼어요. 비슷한 코스에서 같은 변화가 이어지는지 살펴보세요.':'이번과 같은 강도에서 뛴 기록을 골라 페이스를 비교해 보세요.'}`
 }
 const tableRow=(label,x,y,v)=>`<tr><th scope="row">${label}</th><td>${x??'—'}</td><td>${y??'—'}</td><td>${v}</td></tr>`
 return {heading:head,detail,body:`<section class="panel"><div class="between"><h2>${wave}지난 러닝과 비교</h2>${b.date?'<button class="link" data-action="switchPast">비교 기록 변경</button>':'<button class="link" data-action="editPast">지난 수치 수정</button>'}</div>
   <table><thead><tr><th>항목</th><th>지난번</th><th>이번</th><th>차이</th></tr></thead><tbody>
   ${tableRow('거리',fmt(b.km),fmt(a.km),signed(km,'km'))}
   ${tableRow('시간',clock(b.time),clock(a.time),time===0?'같음':(time<0?'−':'+')+clock(Math.abs(time)))}
   ${tableRow('페이스',pace(per(b)),pace(per(a)),signed(d,'초'))}
   ${a.hr||b.hr?tableRow('심박수',b.hr,a.hr,signed(hr,'')):''}
   ${a.effort||b.effort?tableRow('운동 강도',b.effort,a.effort,signed(a.effort&&b.effort?a.effort-b.effort:null,'')):''}
   ${a.cad||b.cad?tableRow('케이던스',b.cad,a.cad,signed(cad,'')):''}
   </tbody></table><p class="note">페이스는 1km당 걸린 시간이에요. 차이는 반올림하기 전의 값으로 계산해요. 심박수와 케이던스는 분당 횟수예요.</p></section>
   <section class="panel"><h2>${insight}</h2><p>${tip}</p>
   <div class="aside"><b>한 번 더 확인할 점</b><p>${same?'후반에 속도가 떨어졌는지는 평균값만으로 알기 어려워요. 피트니스 앱의 스플릿에서 첫 1km와 마지막 1km가 얼마나 차이 났는지 확인해 보세요.':'거리 차이가 있을 때는 전체 시간보다 페이스를 먼저 비교하세요. 두 번의 러닝이 같은 목적이었는지도 중요해요.'}</p></div>
   </section>`}
}
export function report(a,b,goal,demo,options={}){
 const {book,stored=false,saved=false,rows=[],auto=false,pastAvailable=false}=options
 const v=b?compareReport(a,b):goalReport(a,goal)
 const {heading,detail}=withEffort(a,b,goal,v)
 const history=!demo&&book&&auto&&b?.date&&rows.length>=2?recent(a,rows):''
 const label=b?.date?`${dayLabel(b.date)} · ${fmt(b.km)}km와 비교${auto?' · 자동 선택':''}`:b?'지난 러닝과 비교':goal?'내 목표와 비교':'이번 러닝 분석'
 const saveControl=book&&!demo?(stored?
   `<div class="kept"><span>${saved?'러닝 노트에 저장했어요':'러닝 노트에 같은 기록이 있어요'}</span>${saved?'<button class="link" data-action="undo">되돌리기</button>':'<button class="link" data-action="save">날짜 확인</button>'}</div>`:
   `<button class="remember" data-action="save">${plus}러닝 노트에 저장</button>`):''
 return `<article class="report">
  <div class="between report-top"><div class="eyebrow">${demo?'예시 리포트 · 가상 기록':'러닝 리포트'}</div><button class="textbtn" data-action="${demo?'own':'home'}">${demo?'내 기록 분석하기':'새로 분석하기'}</button></div>
  <section class="lead">
    <div class="verdict"><div class="eyebrow">${label}</div><div aria-live="polite"><h1>${heading}</h1><p>${detail}</p></div>
    ${goal?`<button class="jump" data-action="practice">${plan(a,goal).link} <span aria-hidden="true">↓</span></button>`:'<button class="jump" data-action="goal">목표 시간으로 훈련 방법 보기 <span aria-hidden="true">→</span></button>'}
    ${b?.date&&auto?'<small class="quiet">거리 차이가 10% 이내인 이전 기록 중 가장 최근 기록이에요.</small>':''}
    </div>
    <div class="stats"><div class="between"><b>${a.date?dayLabel(a.date)+' 기록':'이번 기록'}</b><button class="link" data-action="edit">${pen} 수치 확인·수정</button></div>${summary(a)}${saveControl}</div>
  </section>
  <section class="choices">
    <div id="effort">${reflection(a)}</div>
    <div class="modes"><b>무엇과 비교할까요?</b>
    <div class="tabs">
      <button data-action="single" aria-pressed="${!b&&!goal}">페이스</button>
      <button data-action="goal" aria-pressed="${!!goal&&!b}">${goal?'목표 '+clock(goal):'내 목표'}</button>
      <button data-action="pair" aria-pressed="${!!b}">지난 러닝</button>
    </div><p class="note">${goal?'목표 시간을 바꾸면 연습 방법도 달라져요.':b?'비슷한 코스와 강도로 달렸던 기록을 고르면 비교하기 좋아요.':pastAvailable?'지난 러닝을 누르면 이전 기록과 바로 비교해요.':'지난 러닝은 스크린샷 한 장을 더 선택해 비교해요.'}</p></div>
  </section>
  ${history}
  <div class="insights ${b?'duo':goal?'with-goal':''}">${v.body}</div>
  ${b?`<div class="row-actions">${demo?'':'<button class="link" data-action="switchPast">다른 기록과 비교</button>'}<button class="link" data-action="remove">비교 해제</button></div>`:''}
  <button class="primary end" data-action="${demo?'own':'home'}">${demo?photo+'내 스크린샷으로 분석하기':'분석 끝내기'}</button>
  <p class="note center">사진에서 읽은 숫자와 입력한 내용을 바탕으로 분석해요.<br>구간별 속도나 다른 러너 사이의 순위는 추정하지 않아요.</p>
 </article>`
}
