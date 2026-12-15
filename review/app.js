import {chooseRating,effortName,validEffort} from './effort.js?v=32ef7f06ae'
import {relevant} from './interpret.js?v=a083300634'

import {clock,seconds,per,pace,validate,reference,fmt} from './numbers.js?v=d66a77e461'
import {report,photo,close,glyph} from './report.js?v=b9a42b1082'
import {exampleScreen,example,prior} from './samples.js?v=c51ff26ebf'
import {decode,scan} from './reader.js?v=3ee9f9e9ab'
const $=s=>document.querySelector(s)
const app=$('#app'),sheet=$('#sheet'),picker=$('#file')
const book=window.PaceBook
let a,b,goal,demo,pair,slot,task,auto,undoSave
const scanIcon=glyph('<path d="M3 8V5a2 2 0 0 1 2-2h3m8 0h3a2 2 0 0 1 2 2v3m0 8v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3M3 12h18"/>',18)
function reset(){
  undoSave=null;auto=false;a=b=goal=null;demo=pair=false;slot='now'
}
function render(jump=true){
 const stored=!!(a&&book&&!demo&&book.has(a.date||book.today(),a))
 app.innerHTML=a?report(a,pair?b:null,pair?null:goal,demo,{book,stored,saved:!!undoSave,rows:matches(),auto,pastAvailable:!!b||demo}):
 `<section class="hero">
    <div class="intro"><div class="eyebrow">${scanIcon} 러닝 분석</div>
    <h1>오늘 러닝,<br>얼마나 <em>잘 달렸을까요?</em></h1>
    <p>Apple 피트니스 운동 화면을 올려주세요.<br>목표에 맞는 다음 훈련을 알려드려요.</p>
    </div>
    <button class="art" data-action="select" tabindex="-1" aria-label="운동 상세 스크린샷 고르기">
    <svg viewBox="0 0 500 600" fill="none" class="lanes" aria-hidden="true"><g stroke="white" stroke-width="2">
    ${Array.from({length:10},(_,i)=>`<ellipse cx="484" cy="440" rx="${i*35+130}" ry="${i*39+151}" transform="rotate(-28 484 440)"/>`).join('')}</g></svg>
    <img src="review/art.svg" alt="" width="500" height="480" draggable="false"></button>
    <div class="actions"><button class="primary" data-action="select">${photo}스크린샷으로 분석하기</button>
     <button class="secondary" data-action="demo">${glyph('<path d="M5 19V9m7 10V4m7 15v-7" stroke-width="2.8"/>')}예시 리포트 보기</button>
     <div class="formats">PNG · JPEG · WebP <span>파일을 여기에 끌어다 놓아도 돼요</span></div>
    </div></section>`
 if(jump){app.focus({preventScroll:true});window.scrollTo(0,0)}
}
function dismiss(){
 task?.abort()
 task=null
 if(sheet.open)sheet.close()
 sheet.replaceChildren()

}
function modal(title,body,wide=false){
 sheet.className=wide?'wide':''
 sheet.innerHTML=`<div class="between dialog-title"><h2 id="sheet-title">${title}</h2><button data-action="close" class="x" aria-label="닫기">${close}</button></div>${body}`
 if(!sheet.open)sheet.showModal()
 sheet.scrollTop=0
 sheet.querySelector('.x').focus({preventScroll:true})
}
function guide(){
 modal('어떤 화면을 올리나요?',`<p>아이폰의 <b>피트니스</b> 앱에서 달리기 운동을 선택하세요. <b>운동 시간과 거리(km)</b>가 보이도록 한 장만 캡처해 주세요.</p>
 <div class="guide-pic"></div><p class="note">모양을 보여주기 위한 예시예요. 심박수와 케이던스, 보라색 운동 강도 숫자까지 보이면 함께 읽어요. 지도나 이름은 잘라도 돼요.</p>
 <div class="stack">${a&&!demo?'<button class="primary" data-action="close">분석으로 돌아가기</button>':`<button class="primary" data-action="select">${photo}내 스크린샷 선택하기</button>
 <button class="secondary" data-action="test">이 예시 화면으로 인식해 보기</button>`}</div>`)
 $('.guide-pic').append(exampleScreen())
}
function choose(which='now'){
 slot=which
 picker.value='';picker.click()
}
function finish(r,which,isDemo){
 if(which==='past'){b=r;pair=true;auto=false}
 else{
  if(which==='now'){reset();demo=isDemo}
  if(a&&a.km!==r.km)goal=null
  const changed=a&&a.km!==r.km
  a=r
  if(which==='now'||(changed&&auto))nearest()
 }
 dismiss();render()
}
function edit(run,which,message='',isDemo=demo){
 const original=run.image

 if(which==='edit'&&undoSave){
   modal('저장한 기록 수정','<p>이미 러닝 노트에 저장했어요. 저장을 되돌리면 이 화면에서 수치를 다시 고칠 수 있어요.</p><button class="primary" data-action="undoEdit">저장 되돌리고 수정</button><button class="textbtn" data-action="close">닫기</button>')
   return
 }
 modal(which==='past'?'지난 러닝 확인':'오늘의 기록 확인',
  `<p class="${message?'warn':'note'}">${message||'사진과 다른 숫자를 고쳐 주세요. 페이스는 거리와 시간으로 다시 계산해요.'}</p>
  <div class="confirm-grid">
   ${original?'<div class="preview"></div>':''}
   <form id="metrics" novalidate>
    <div class="inputs">
     <label>거리 (km)<input name="km" inputmode="decimal" required maxlength="7" value="${run.km||''}" placeholder="10.00"></label>
     <label>운동 시간<input name="time" inputmode="numeric" required maxlength="8" value="${run.time?clock(run.time):''}" placeholder="49:13"></label>
    </div>
    <div class="hint">숫자만 넣어도 돼요. 4913은 49분 13초예요.</div>
    <div class="calc" role="status"></div>
    <div class="inputs">
     <label>심박수 (bpm)<input name="hr" inputmode="numeric" maxlength="3" placeholder="선택" value="${run.hr||''}"></label>
     <label>케이던스 (spm)<input name="cad" inputmode="numeric" maxlength="3" placeholder="선택" value="${run.cad||''}"></label>
    </div>
    <p role="alert"></p>
    <button class="primary">리포트 보기</button>
    ${isDemo?'':`<button class="textbtn" type="button" data-action="${which==='past'?'other':'select'}">다른 사진 선택</button>`}
   </form>
  </div>`,Boolean(original))
 if(original){
   const pic=document.createElement('img')
   pic.src=original;pic.alt='선택한 스크린샷'
   $('.preview').append(pic)
 }
 const form=$('#metrics'),f=form.elements
 f.time.onfocus=()=>f.time.select()
 const read=()=>({...run,km:Number(f.km.value.trim().replace(',','.')),time:seconds(f.time.value,true),
   hr:f.hr.value.trim()?Number(f.hr.value):null,cad:f.cad.value.trim()?Number(f.cad.value):null,image:original})
 form.oninput=()=>{
   const r=read()
   $('.calc').textContent=!validate({...r,hr:null,cad:null})?clock(r.time)+' · 평균 '+pace(per(r))+'/km':'거리와 운동 시간을 확인해 주세요.'
   $('[role=alert]').textContent=''
 }
 form.oninput()
 form.onsubmit=e=>{
   e.preventDefault()
   const r=read(),err=validate(r)
   if(err){$('[role=alert]').textContent=err;return}
   if(r.time!==run.time||r.km!==run.km)delete r.applePace
   finish(r,which,isDemo)
 }
}
async function processFile(source,which,isDemo=false){
 dismiss()
 const job=new AbortController()
 task=job
 modal('러닝 기록 읽는 중',`<div class="reading"><div id="sample"></div><progress value=".02" max="1"></progress><b role="status">사진을 여는 중이에요</b><p class="note">처음에는 인식 도구를 불러오는 데 시간이 조금 걸려요.</p><button class="textbtn" data-action="close">취소</button></div>`)
 let image
 try{
   const src=source instanceof HTMLCanvasElement?source:await decode(source)
   if(job!==task)return
   image=src.toDataURL('image/jpeg',.9)
   $('#sample').append(src)
   const r=await scan(src,(label,p)=>{if(task===job){$('progress').value=p;$('.reading b').textContent=label}},job.signal)
   if(job!==task)return
   task=null
   const message=r.miles?'현재는 km 화면을 지원해요. km로 바꾼 거리를 입력해 주세요.':
    !r.km||!r.time?'거리나 운동 시간을 읽지 못했어요. 운동 세부사항 화면을 다시 고르거나 빈칸을 채워 주세요.':
    r.conflict?'거리와 시간으로 계산한 페이스가 사진과 달라요. 특히 거리의 소수점과 운동 시간을 확인해 주세요.':
    r.ambiguous?'두 번 읽은 숫자가 서로 달라요. 원본과 비교해 확인해 주세요.':validate(r)
   const level=validEffort(r.effort)?r.effort:null
   const data={km:r.km,time:r.time,hr:r.hr,cad:r.cad,image,detected:level,effort:level}
   if(r.pace&&r.km&&r.time&&Math.abs(per(r)-r.pace)<=1)data.applePace=r.pace
   if(message)edit(data,which,message,isDemo)
   else finish(data,which,isDemo)
 }catch(error){
   if(job!==task)return
   task=null
   if(image)edit({image},which,'자동 인식을 마치지 못했어요. 사진을 보며 거리와 운동 시간을 입력해 주세요.',isDemo)
   else modal('사진을 확인해 주세요',`<p role="alert"></p><button class="primary" data-action="${which==='past'?'other':'select'}">다른 사진 선택하기</button>`)
   if(!image)$('dialog [role="alert"]').textContent=error.message
 }
}
function chooseGoal(){
 modal('목표 시간과 훈련 방법',`<p>오늘과 같은 <b>${fmt(a.km)}km</b>를 얼마 만에 달리고 싶으세요?</p>
 <form id="goal"><label>목표 시간<input name="target" value="${clock(goal||reference(a))}" inputmode="numeric" maxlength="8"></label>
 <div class="hint">예를 들어 45분은 45, 1시간 5분은 10500으로 입력해요.</div><div class="calc" role="status"></div><p role="alert"></p>
 <button class="primary">비교하고 훈련 보기</button>${goal?'<button type="button" class="textbtn" data-action="default">기본 기준으로 돌아가기</button>':''}</form>`)
 const form=$('#goal'),field=form.elements.target
 field.onfocus=()=>field.select()
 form.oninput=()=>{
  const t=seconds(field.value,true)
  $('.calc').textContent=t?clock(t)+' · 평균 '+pace(t/a.km)+'/km':'목표 시간을 입력해 주세요.'
  $('[role=alert]').textContent=''
 }
 form.oninput()
 form.onsubmit=e=>{
   e.preventDefault()
   const t=seconds(field.value,true)
   if(validate({km:a.km,time:t})){$('[role=alert]').textContent='거리와 목표 시간이 맞는지 확인해 주세요.';return}
   goal=t;pair=false;dismiss();render()
 }
}
function comparePicker(){
 if(pair&&!demo){choosePast();return}
 if(!b&&demo)b={...prior,image:exampleScreen(true).toDataURL()}
 if(b){pair=true;render();return}
 choosePast()
}
function home(){
 if(a&&!demo&&!undoSave){
  modal('이번 분석을 마칠까요?',`<p>현재 사진과 분석 결과는 화면을 닫으면 사라져요. 이미 저장한 기록은 유지돼요.</p><button class="primary" data-action="clear">분석 마치기</button><button class="textbtn" data-action="close">계속 보기</button>`)
 }else {dismiss();reset();render()}
}
function pickEffort(){
 if(undoSave){
  modal('저장한 강도 수정','<p>저장한 기록을 되돌린 뒤 운동 강도를 바꿀 수 있어요. 수정 후 다시 저장해 주세요.</p><button class="primary" data-action="reviseEffort">저장 되돌리고 수정</button><button class="textbtn" data-action="close">닫기</button>')
  return
 }
 modal('운동 강도',chooseRating(a))
 sheet.querySelectorAll('[data-level]').forEach(el=>el.onclick=()=>{
   const n=Number(el.dataset.level)
   a.effort=validEffort(n)?n:null
   dismiss();render(false)
   $('.effort-pick').focus({preventScroll:true})
 })
}
const actions={
 effort:pickEffort,reviseEffort(){dismiss();undoRun();if(!sheet.open)pickEffort()},
 practice(){const section=$('#practice');section.focus({preventScroll:true});section.scrollIntoView({block:'start'})},
 home,guide,save:saveRun,undo:undoRun,undoEdit(){dismiss();undoRun();if(!sheet.open)edit(a,"edit")},switchPast:choosePast,close:dismiss,clear(){dismiss();reset();render()},
 select:()=>choose(),own:()=>choose(),other:()=>choose('past'),
 test:()=>processFile(exampleScreen(),'now',true),
 demo(){reset();a={...example,image:exampleScreen().toDataURL()};demo=true;b={...prior,image:exampleScreen(true).toDataURL()};pair=true;render()},
 edit:()=>edit(a,'edit'),editPast:()=>edit(b,'past'),manualPast:()=>edit({},'past','거리와 운동 시간만 입력해도 비교할 수 있어요.',false),
 goal:chooseGoal,default(){goal=null;pair=false;dismiss();render()},
 single(){pair=false;goal=null;render()},pair:comparePicker,remove(){pair=false;b=null;auto=false;goal=null;render()}
}
document.addEventListener('click',e=>{
 const action=e.target.closest('button[data-action]')?.dataset.action
 if(action)actions[action]()
})
picker.addEventListener('change',()=>{const f=picker.files[0];picker.value='';if(f)processFile(f,slot)})
sheet.oncancel=e=>{e.preventDefault();dismiss()}
function receive(file){
 if(!file||sheet.open)return
 if(a&&!demo){
   modal('사진을 어떻게 사용할까요?',`<div class="stack"><button class="primary" id="asPast">지난 러닝으로 비교</button><button class="secondary" id="asNow">새 러닝으로 분석</button></div>`)
   $('#asPast').onclick=()=>processFile(file,'past')
   $('#asNow').onclick=()=>processFile(file,'now')
 }else processFile(file,'now')
}
document.addEventListener('dragover',e=>{e.preventDefault();if(!sheet.open&&e.dataTransfer.types.includes('Files'))$('#drop').hidden=false})
document.addEventListener('dragleave',e=>{if(!e.relatedTarget)$('#drop').hidden=true})
document.addEventListener('drop',e=>{e.preventDefault();$('#drop').hidden=true;receive(e.dataTransfer.files[0])})
document.addEventListener('paste',e=>{const f=e.clipboardData.files[0];if(f?.type.startsWith('image/'))receive(f)})
reset();render(false)


// Keep the report independent from the notebook. A demo can never read or write personal data.
function matches(){
 if(!book||demo||!a)return []
 return relevant(book.read(),a,a.date||book.today())
}
function nearest(){
 const rows=matches()
 b=rows[0]||null;auto=pair=!!b
}
function choosePast(){
 if(demo)return
 const list=matches()
 modal('비교할 러닝 선택',`<p>${fmt(a.km)}km와 비슷한 거리에서 같은 목적으로 달린 기록을 골라 보세요.</p>
 ${list.length?`<div class="history">${list.map((item,index)=>`<button type="button" data-pick="${index}"><span>${item.date.replaceAll('-','.')} <b>${fmt(item.km)}km</b></span><span>${clock(item.time)} · ${pace(per(item))}/km</span></button>`).join('')}</div>`:''}
 <button class="primary" data-action="other">${photo}지난 스크린샷 선택</button>
 <button class="textbtn" data-action="manualPast">지난 기록 직접 입력</button>`)
 sheet.querySelectorAll('[data-pick]').forEach(el=>el.onclick=()=>{
   b=list[Number(el.dataset.pick)];auto=false;pair=true;dismiss();render()
 })
}
function saveRun(){
 if(!book||demo||!a)return
 const today=book.today()
 modal('러닝 노트에 저장',`<p><b>${fmt(a.km)}km · ${clock(a.time)} · ${pace(per(a))}/km</b>${a.effort?`<br>운동 강도 ${a.effort} · ${effortName(a.effort)}`:""}</p>
 <form id="save-run">
 <label>달린 날짜<input type="date" name="day" value="${a.date||today}" required max="${today}"></label>
 <label>러닝 종류<select name="kind">${book.types.map(type=>`<option>${type}</option>`).join('')}</select></label>
 <p class="calc" role="status"></p>
 <p class="note">거리와 시간, 인식한 심박수·케이던스, 운동 강도를 이 브라우저에 저장해요. 사진은 남기지 않아요.</p>
 <p role="alert"></p>
 <button class="primary" type="submit">저장하기</button></form>`)
 const form=$('#save-run'),f=form.elements
 let picked=false
 f.kind.onchange=()=>picked=true
 const update=()=>{
   const date=f.day.value,plan=book.scheduled(date),has=book.has(date,a)
   if(!picked)f.kind.value=plan?.type||'자유주'
   form.querySelector('button').disabled=has
   form.querySelector('[role=status]').textContent=has?'이날 같은 거리와 시간이 이미 있어요. 중복으로 저장하지 않아요.':
     book.count(date)?'같은 날에 기존 기록을 유지하고 새 러닝을 추가해요.':
     plan?'러닝 노트의 훈련 계획에 맞춰 종류를 골랐어요.':'날짜를 확인해 주세요. 처음에는 오늘 날짜로 표시해요.'
 }
 update();f.day.onchange=update
 form.onsubmit=e=>{
  e.preventDefault()
  const date=f.day.value
  try{
    const result=book.save(date,f.kind.value,a,a.effort)
    if(result.duplicate){update();return}
    undoSave=result.undo
    a.date=date
    if(auto||!b){
      const onPair=pair||(!b&&!goal)
      nearest();pair=Boolean(onPair&&b)
    }
    dismiss();render()
  }catch{form.querySelector('[role=alert]').textContent='기록을 저장할 수 없어요. 날짜와 브라우저의 저장 공간을 확인해 주세요.'}
 }
}
function undoRun(){
 if(!undoSave)return
 try{
   undoSave();undoSave=null;delete a.date
   if(auto)nearest()
   render()
 }catch{
  undoSave=null;render()
  modal('저장된 기록이 바뀌었어요','<p>기존 기록을 보호하기 위해 되돌리지 않았어요. 러닝 노트의 기록 탭에서 확인해 주세요.</p><button class="primary" data-action="close">확인</button>')
 }
}
