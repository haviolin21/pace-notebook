export function reflection(r,choice=''){
 return `<div class="feel-line"><b>뛸 때 대화하기 어땠나요?</b><small>선택</small></div>
 <div class="feel">${Object.entries({easy:'편했어요',steady:'짧게만요',hard:'힘들었어요'}).map(([k,v])=>`<button aria-pressed="${choice===k}" data-action="feel" data-feel="${k}">${v}</button>`).join('')}</div>
 <p class="note">${choice?'답을 반영해 위의 해석을 바꿨어요. 한 번 더 누르면 원래 분석을 볼 수 있어요.':'달릴 때 느낀 강도를 고르면 그에 맞게 해석해 드려요.'}</p>`
}
