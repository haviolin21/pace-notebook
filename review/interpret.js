import {clock,duration,fmt,per,pace,compare} from './numbers.js?v=4a6801b573'

export function relevant(rows,r,date){
  if(!r)return []
  return rows.filter(item=>item.date<date&&Math.abs(item.km-r.km)<=r.km*.1+1e-6)
    .sort((x,y)=>y.date.localeCompare(x.date))
}
export const dayLabel=date=>date?Number(date.slice(5,7))+'월 '+Number(date.slice(8))+'일':''
export const num=n=>Number(Math.abs(n).toFixed(1))
export function recent(r,rows){
  const list=rows.slice(0,5)
  if(list.length<2)return ''
  const sorted=list.map(per).sort((a,b)=>a-b),middle=sorted.length>>1
  const median=sorted.length%2?sorted[middle]:(sorted[middle-1]+sorted[middle])/2
  const delta=per(r)-median
  const diff=num(delta)
  const label=diff===0?'오늘과 같아요.':`이번 기록이 1km당 ${diff}초 ${delta>0?'느려요':'빨라요'}.`
  const span=Math.max(Math.abs(delta),...sorted.map(x=>Math.abs(x-median)),5)*1.25
  const bars=list.slice().reverse().concat([r]).map((x,i)=>{
    const point=i===list.length
    return `<div class="${point?'current':''}"><b>${pace(per(x))}</b><div><i style="height:${50+(median-per(x))*49/span}%"></i></div><span>${point?'이번':Number(x.date.slice(5,7))+'/'+Number(x.date.slice(8))}</span></div>`
  })
  return `<section class="panel recent"><h2>평소와 비교하면</h2><p>거리가 비슷한 최근 ${list.length}회 페이스의 중앙값은 ${pace(median)}/km예요. ${label}</p><div class="trend">${bars.join('')}</div><div class="note">거리 차이가 10% 이내인 기록만 골랐어요. 위로 갈수록 빠르고, 점선은 지난 기록의 중앙값이에요.</div></section>`
}
export function byFeel(r,feel,b,goal,fallback){
  if(!feel)return fallback
 if(goal||b){
  const note=feel==='easy'?'편하게 대화할 수 있었다면, 기록이 느려도 가벼운 러닝의 목적에는 잘 맞아요.':feel==='steady'?'짧게만 대화할 수 있었다면, 다음에도 비슷한 강도로 뛴 날과 비교해 보세요.':'대화하기 어려울 만큼 힘을 쓴 날이에요. 가볍게 뛴 날과 기록만 놓고 비교하지 마세요.'
  return {...fallback,detail:fallback.detail+' '+note}
 }
  const metric=`${duration(r.time)} 동안 평균 ${pace(per(r))}/km로 달렸어요.`
  if(feel==='easy'){
    const side=b&&compare(r,b).comparable?per(r)>per(b)+2?'지난번보다 느려도 편하게 달리는 게 목적이었다면 잘 해낸 거예요.':'오늘의 페이스를 다음에 편하게 뛸 때 참고해 보세요.':
     '속도를 더 높이지 않아도 돼요. 가볍게 달리는 게 목표였다면 오늘은 그 목적에 잘 맞아요.'
    return {heading:'대화를 이어가며<br><em>'+fmt(r.km)+'km를 달렸어요</em>',detail:metric+' '+side}
  }
  if(feel==='steady')return {heading:'짧게 말할 여유만 남긴<br><em>'+duration(r.time)+' 러닝</em>',detail:`오늘의 ${pace(per(r))}/km는 편안한 대화가 어려운 속도였어요. 비슷한 날과 비교할 때는 같은 체감 강도에서 페이스가 어떻게 달라지는지 보세요.`}
  return {heading:'오늘은 <em>힘을 많이 쓴</em><br>러닝이었어요',detail:metric+' '+(goal?'목표와의 시간 차이뿐 아니라 끝까지 이 강도를 유지할 수 있었는지도 떠올려 보세요.':'기록 도전이었다면 목표 시간과 비교해 보세요. 가볍게 뛰려던 날이었다면 오늘보다 느린 페이스로 대화가 가능한지 살펴보세요.')}
}
export function benchmark(r,goal){
  const d=fmt(r.km),pp=per(r)
  // A symmetric pace scale: nearest half-minute per km, not a made-up personal goal.
  const pt=goal?goal/r.km:Math.round(pp/30)*30
  const target=goal||Math.round(r.km*pt),delta=target-r.time
  const diff=num(pp-pt),diffText=diff?diff+'초':'0.1초 미만'
  let heading,detail
  if(goal){
    heading=delta<0?`${d}km 목표까지<br><em>${duration(delta)}</em> 남았어요`:
      !delta?`${d}km 목표에<br><em>정확히 맞췄어요</em>`:`목표보다 <em>${duration(delta)}</em><br>일찍 도착했어요`
    detail=delta?`${duration(target)}에 들어오려면 평균 ${pace(pt)}/km가 필요해요. 이번에는 1km당 평균 ${diffText} ${delta>0?'빨랐어요.':'더 걸렸어요.'}`:`${d}km를 목표한 대로 ${duration(r.time)}에 마쳤어요. 평균 페이스는 ${pace(pp)}/km예요.`
  }else{
    heading=delta===0?`${d}km를 <em>1km당 ${duration(pp)}</em><br>페이스로 달렸어요`:
      `${duration(pt)} 페이스보다<br><em>1km당 ${diffText} ${delta>0?'빨랐어요':'더 걸렸어요'}</em>`
    detail=delta?`${d}km를 매 킬로미터 ${duration(pt)}씩 달리면 ${duration(target)}이 걸려요. 이번 기록은 그보다 총 ${duration(delta)} ${delta>0?'빨라요.':'차이가 나요.'}`:
      `${duration(r.time)} 동안 달린 기록이에요. 이 거리에서는 1km당 1초가 전체 기록에서 약 ${d}초의 차이를 만들어요.`
  }
  return {heading,detail,pt,delta,target,diffText}
}
