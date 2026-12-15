export const validEffort=n=>Number.isInteger(n)&&n>=1&&n<=10
export const bands=[
 {name:'쉬움',hint:'가볍고 여유로웠어요',levels:[1,2,3]},
 {name:'보통',hint:'적당히 힘을 썼어요',levels:[4,5,6]},
 {name:'어려움',hint:'힘들었어요',levels:[7,8]},
 {name:'전력',hint:'거의 모든 힘을 썼어요',levels:[9,10]}
]
export const effortName=n=>bands.find(row=>row.levels.includes(n))?.name||''
export function reflection(r){
 const n=r.effort,seen=validEffort(n),fromImage=seen&&n===r.detected
 const source=fromImage?'자동 인식':seen?'직접 입력':'선택 사항'
 const icon='<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><rect x="2" y="15" width="4" height="6" rx="1"/><rect x="8" y="11" width="4" height="10" rx="1"/><rect x="14" y="6" width="4" height="15" rx="1"/><rect x="20" y="2" width="3" height="19" rx="1"/></svg>'
 return `<div class="feel-line"><b>운동 강도</b><small>${source}</small></div>
 <button class="effort-pick" data-action="effort" aria-label="운동 강도 ${seen?n+' '+effortName(n)+' 수정':'직접 입력'}">
 <span class="rating">${seen?n:icon}</span><strong>${seen?effortName(n):'얼마나 힘드셨나요?'}</strong>
 <span>${seen?'수정':'직접 입력'} <svg aria-hidden="true" width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 3 5 5-5 5"/></svg></span></button>
 <p class="note">${fromImage?'사진에서 읽은 강도예요. 다르게 느꼈다면 수정하세요.':seen?'입력한 강도를 분석에 반영했어요.':r.detected?'자동 인식한 강도를 제외했어요.':'사진에 강도가 없으면 1~10 중 직접 고를 수 있어요.'}</p>`
}
export function chooseRating(r){
 return `<p>달리기 전체를 떠올리며 1~10 중 골라 주세요.</p>
 <div class="rating-list">${bands.map(({name,hint,levels})=>`<div><div><b>${name}</b><small>${hint}</small></div>
 <div>${levels.map(n=>`<button data-level="${n}" aria-label="${n}단계 ${name}" aria-pressed="${r.effort===n}">${n}</button>`).join('')}</div></div>`).join('')}</div>
 <div class="rating-tail">${validEffort(r.detected)&&r.detected!==r.effort?`<button class="link" data-level="${r.detected}">사진의 강도 복원 (${r.detected}단계)</button>`:''}
 ${r.effort?'<button class="textbtn" data-level="0">강도 선택 해제</button>':''}</div>`
}
