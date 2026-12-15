import {effortName,validEffort} from './effort.js?v=32ef7f06ae'
import {clock,duration,fmt,per,pace} from './numbers.js?v=d66a77e461'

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
export function withEffort(r,b,goal,fallback){
  const n=r.effort
  if(!validEffort(n))return fallback
  const label=`운동 강도는 ${n}단계(${effortName(n)})였어요.`
  const easy=n<=3,hard=n>=7
  if(b||goal){
    let note=hard?'다음에는 편하게 달려 보세요.':easy?'여유 있게 달린 날이에요.':'적당히 힘을 쓴 날이에요.'
    if(goal)note=r.time<=goal?(hard?'목표를 이뤘으니 다음에는 회복에 집중해 보세요.':'목표를 달성한 날의 강도를 다음 도전의 기준으로 삼아 보세요.'):
      hard?'회복 후 짧은 구간부터 속도를 올려 보세요.':easy?'여유롭게 달렸으니 이번 기록을 한계로 볼 필요는 없어요.':'먼저 짧은 구간에서 목표 속도에 가까워져 보세요.'
    else if(validEffort(b.effort))note=n===b.effort?'지난번과 같은 강도로 달렸어요.':`지난번은 강도 ${b.effort}였어요. 두 날의 강도가 달라 속도만으로 실력 변화를 판단하기는 어려워요.`
    return {...fallback,detail:fallback.detail+` ${label} `+note}
  }
  const d=fmt(r.km),metric=`${duration(r.time)} 동안 평균 ${pace(r.applePace??per(r))}/km로 달렸어요.`
  const title=easy?'여유 있게 달렸어요':hard?n>=9?'전력을 다했어요':'힘을 많이 썼어요':'적당히 힘을 썼어요'
  const tip=easy?'가볍게 달리는 게 목표였다면 잘 해냈어요. 다음에도 이 강도에서 페이스를 비교해 보세요.':hard?'다음 러닝은 회복에 초점을 두세요. 목표 시간을 입력하면 몸이 가벼운 날 해볼 연습을 알려드려요.':'같은 강도에서 페이스가 어떻게 달라지는지 지난 기록과 비교해 보세요.'
  return {heading:`${d}km · 강도 ${n}<br><em>${title}</em>`,detail:metric+' '+tip}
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
