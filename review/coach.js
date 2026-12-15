import {clock,duration,fmt,pace,per} from './numbers.js?v=d66a77e461'
import {effortName} from './effort.js?v=32ef7f06ae'

// These are optional practice examples. The next pace is capped relative to
// this run; a distant goal never sets the speed for the first session.
export function plan(r,goal){
 const pp=per(r),target=goal/r.km,gap=pp-target,n=r.effort
 const hard=n>=7,easy=n>0&&n<=3,max=n>=9
 const short=r.km<3||r.time<900,long=r.km>=18||r.time>=6000
 const rest=max?'먼저 쉬고, 피로가 풀린 뒤 짧게 걸어 보세요.':hard||long?'피로가 남았다면 쉬세요. 괜찮다면 속도에 신경 쓰지 말고 대화가 편할 정도로 달려 보세요.':'다음에도 평소 편한 속도로 가볍게 시작하세요.'
 const context=n?`강도 ${n} · ${effortName(n)}`:'강도 미입력'
 const first=long?'긴 거리 뒤에는 회복부터':max?'충분히 쉬어 주세요':hard?'다음 러닝은 가볍게':'몸 상태부터 확인하세요'
 const recovery=!n&&!long?'지난 러닝이 힘들었다면 먼저 쉬세요. 편안했다면 몸이 가벼운 날 아래 연습을 해보세요.':rest
 if(gap<=0)return {context,first,recovery,title:'목표 기록을 유지하려면',link:'목표 기록을 유지하는 방법',
   workout:`다음에 같은 거리를 달릴 때 전반부는 평균 ${pace(target)}/km 안팎으로 시작해 보세요. 중간 지점 기준은 ${clock(goal/2)}예요.`,
   progress:`비슷한 코스에서 ${clock(goal)} 이내로 마쳤을 때 ${n?'강도가 '+n+'보다 높아지지 않았는지':'힘이 얼마나 남았는지'} 기록해 보세요. 여유가 생기면 목표 시간을 조금 줄여 보세요.`}
 if(gap<1.5||r.time-goal<=4)return {context,first,recovery,title:'작은 차이는 구간 기록으로',link:'목표에 맞춰 달리는 방법',
   workout:`차이가 총 ${duration(r.time-goal)}예요. 같은 거리에서 중간 지점을 약 ${clock(goal/2)}에 통과하는 연습을 해보세요.`,
   progress:'평균 페이스는 초 단위로 반올림돼요. 다음에는 전반과 후반에 걸린 시간을 비교하고, 여유가 있을 때만 후반을 조금 앞당겨 보세요.'}
 const far=gap/pp>.10
 const step=Math.max(1,Math.min(easy?8:5,Math.round(pp*.025),Math.round(gap/(easy?2:3))))
 const practice=Math.max(Math.round(target),Math.round(pp)-step)
 const next=practice-step-Math.round(target)<=1?Math.round(target):practice-step
 const delta=practice-next
 const aim=pace(practice)+'/km',targetText=pace(target)+'/km'
 const title=far?'첫 목표는 '+aim:`${duration(goal)} 도전 연습`
 const link=`${duration(goal)} 목표 훈련 보기`
 let workout,progress
 if(short){
   workout=`걷거나 천천히 달려 몸을 푼 뒤, 짧은 구간에서 ${aim} 정도의 리듬을 두 번만 느껴 보세요. 사이에는 호흡이 편해질 때까지 걸어요.`
   progress='두 번째에도 여유가 있다면 다음에는 같은 속도로 달리는 구간을 조금 늘려 보세요. 속도와 거리는 한 번에 하나씩만 바꿔요.'
 }else{
   const rep=long?'5분':r.km>=8&&pp<=450&&!far?'1km':r.km>=5?'3분':'1분'
   const count=max||long||far||r.time<1500?2:3
   workout=`10분 가볍게 달린 뒤 <b>${aim}로 ${rep}씩 ${count}회</b> 달려 보세요. 사이에는 2분씩 천천히 뛰거나 걷고, 끝나면 5분간 가볍게 몸을 풀어요.`
   const improve=delta?`다음 연습에서는 <b>${pace(next)}/km</b>로 1km당 ${delta}초 줄여 보세요.`:'같은 속도로 달리는 구간을 조금 늘려 보세요.'
   progress=`마지막 구간까지 속도가 일정하고 여유가 남으면 ${improve} 버겁다면 횟수를 줄이고 같은 속도로 더 연습하세요.`
 }
 return {context,first,recovery,title,link,workout,progress,practice,next,
   reason:far?`목표인 ${targetText}까지 차이가 커요. 이번보다 1km당 약 ${Math.round(pp)-practice}초만 줄여 짧게 연습해 보세요.`:
   ''}
}

export function coaching(r,goal){
 const p=plan(r,goal)
 const target=Math.round(goal/r.km)
 const stages=p.practice?[['첫 연습',p.practice],...p.next!==target&&p.next!==p.practice?[['다음 연습',p.next]]:[],['목표',target]]:[]
 const path=stages.length&&p.practice!==target?`<div class="pace-path" aria-label="연습 페이스, 1km당 시간">${stages.map(([name,sec])=>`<div><small>${name}</small><b>${pace(sec)}</b></div>`).join('<span aria-hidden="true">→</span>')}</div>`:''
 const step=(name,text)=>`<li><b>${name}</b><p>${text}</p></li>`
 const checkpoints=r.km>=4?[.25,.5,.75]:[.5]
 const splits=[...checkpoints,1].map(f=>`<div><small>${f===1?'완주':Math.round(f*100)+'% 지점'}</small><strong>${clock(goal*f)}</strong></div>`).join('')
 return `<section class="panel coach" id="practice" tabindex="-1">
 <div class="between"><h2>${p.title}</h2><button class="link" data-action="goal">목표 수정</button></div>
 <p class="context">${p.context} · ${fmt(r.km)}km 기준</p>${path}
 <ol>${step(p.first,p.recovery)}${step(r.time>goal?'몸이 가벼운 날':'다시 도전하는 날',(p.reason?p.reason+' ':'')+p.workout)}${step('다음 단계로 넘어갈 때',p.progress)}</ol>
 <div class="split-label">목표 속도로 달릴 때 누적 시간</div>
 <div class="targets">${splits}</div>
 <p class="note">이번 기록을 바탕으로 만든 연습 예시예요. 피로가 남아 있으면 쉬고, 불편하면 멈추세요.</p></section>`
}
