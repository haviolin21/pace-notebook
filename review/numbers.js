const pad=n=>String(n).padStart(2,'0')
export function clock(v){
  const s=Math.round(v)
  return (s>=3600?Math.floor(s/3600)+':'+pad(Math.floor(s/60)%60):Math.floor(s/60))+':'+pad(s%60)
}
export function duration(v){
  const s=Math.round(Math.abs(v))
  return [s>=3600?Math.floor(s/3600)+'시간':'',s%3600>=60?Math.floor(s/60)%60+'분':'',s%60||!s?s%60+'초':''].filter(Boolean).join(' ')
}
export function seconds(raw,shortcuts=false){
  let t=String(raw).trim().replaceAll('：',':')
  if(shortcuts&&/^\d{1,6}$/.test(t)){
    if(t.length<=2)t+=':00'
    else t=t.replace(/(\d\d)$/,':$1').replace(/^(\d{1,2})(\d\d):/,'$1:$2:')
  }
  if(!/^(?:\d{1,2}:[0-5]\d|\d{1,3}):[0-5]\d$/.test(t))return null
  const n=t.split(':').reduce((a,b)=>a*60+Number(b),0)
  return n>0&&n<86400?n:null
}
export const pace=s=>clock(s).replace(':','′')+'″'
export const fmt=n=>Number(n.toFixed(2))
export const per=r=>r.time/r.km
export function validate(r){
  if(!Number.isFinite(r.km)||r.km<0.05||r.km>250)return '거리를 km 단위로 확인해 주세요. 예) 10.02'
  if(!Number.isInteger(r.time)|| r.time<=0 || r.time>=86400)return '운동 시간을 확인해 주세요. 예) 49:13 또는 1:02:15'
  if(per(r)<105||per(r)>2400)return '계산한 페이스가 달리기 범위를 벗어나요. 거리의 소수점과 운동 시간을 확인해 주세요.'
  if(r.hr!=null&&(!Number.isInteger(r.hr)||r.hr<25||r.hr>250))return '평균 심박수를 확인하거나 비워 주세요.'
  if(r.cad!=null&&(!Number.isInteger(r.cad)||r.cad<35||r.cad>300))return '평균 케이던스를 확인하거나 비워 주세요.'
  return ''
}
export function readText(raw){
  const t=raw.normalize('NFKC').replace(/[’′‘´]/g,"'").replace(/[“”″]/g,'"').replace(/(\d)\s*[,\.]\s*(?=\d)/g,'$1.').replace(/\s*[:：]\s*/g,':').replace(/(\d)\s*[oO](?=\d)/g,'$10').replace(/(\d)\s*[|lI](?=\d)/g,'$11')
  const km=t.match(/(?:^|[^\d:/.'"])(\d{1,3}(?:\.\d{1,3})?)\s*(?:k\s*m\b|킬로미터)/i)
  const mi=t.match(/(?:^|[^\d:/.'"])(\d{1,3}(?:\.\d+)?)\s*(?:mi\b|miles?\b|마일)/i)
  const p=t.match(/(?:^|[^\d:])(\d{1,2})\s*[':]\s*([0-5]\d)\s*["']{0,2}\s*(?:\/|per)\s*(?:km|킬로미터)/i)
  const run={km:km?+km[1]:null,pace:p?Number(p[1])*60+Number(p[2]):null,
    hr:+(t.match(/(?:^|\D)(\d{2,3})\s*(?:bpm\b|회\/분)/i)?.[1])||null,
    cad:+(t.match(/(?:^|\D)(\d{2,3})\s*spm\b/i)?.[1])||null,
    miles:!!mi&&!km}
  const noPace=p?t.replace(p[0],' '):t
  const all=[...noPace.matchAll(/(?<![\d:])(?:\d{1,2}:)?\d{1,2}:[0-5]\d(?![\d:])/g)]
  let selected=all.find(c=>/(workout\s*time|운동\s*시간)[\s:]*$/i.test(noPace.slice(0,c.index)))||
    all.find(c=>run.km&&run.pace&&Math.abs(seconds(c[0])/run.km-run.pace)<3)||
    all.find(c=>c[0].split(':').length===3)
  run.time=selected?seconds(selected[0]):null
  if(run.hr<25||run.hr>250)run.hr=null
  if(run.cad<35||run.cad>300)run.cad=null
  return run
}
export function resolveRun(text,lines){
  const page=readText(text),r={...page}
  if(r.miles)return {...r,km:null,time:null}
  const valid=(s,l,h)=>/^\d{2,3}$/.test(s)&&+s>=l&&+s<=h
  const times=[],dotted=[],kms=[],rates=[]
  let red,teal
  for(const {color,value} of lines){
    const s=value.replace(/\s/g,'').replaceAll(',','.').replace(/^[.,]+|[.,]+$/g,'')
    if(color==='yellow'){
      const t=seconds(s.replaceAll('.',':'))
      // The lime distance header can share the time colour. Only fall
      // back to a dotted clock after checking real clocks and distance.
      if(t&&s.includes(':'))times.push(t)
      else if(t)dotted.push({n:Number(s),t})
    }
    if(color==='blue'||color==='cyan'){
      const d=s.match(/^(\d{1,3}\.\d{1,3})$/)
      if(d&&+d[1])kms.push(+d[1])
      const p=s.match(/^(\d{1,2})[':](\d{2})["']*$/)
      if(p&&+p[2]<60)rates.push(+p[1]*60+Number(p[2]))
      if(color==='cyan'&&valid(s,60,240)&&!teal)teal=+s
    }
    if(color==='red'&&valid(s,40,230)&&!red)red=+s
  }
  r.km=kms[0]??r.km
  const fallback=dotted.find(x=>x.n!==r.km)
  r.time=times[0]??r.time??fallback?.t??null
  const matched=[...rates,page.pace].find(n=>n&&r.km&&r.time&&Math.abs(n-per(r))<=2)
  r.pace=matched??rates[0]??r.pace
  if(r.km&&r.time){
    // SPM and BPM can both be shown in Korean. Keep them separate by ink color.
    r.hr=red??r.hr
    r.cad=teal??(r.cad!==red?r.cad:null)
  }
  r.conflict=Boolean(r.km&&r.time&&r.pace&&Math.abs(per(r)-r.pace)>Math.max(3,r.pace*.02))
  r.ambiguous=!matched&&!!((kms[0]&&page.km&&page.km!==kms[0]) ||
    (times[0]&&page.time&&times[0]!==page.time))
  return r
}
export function reference(r){
  // A round time just above the actual result, never called a personal goal.
  const step=r.time>=7200?600:r.time>=1200?300:60
  return Math.ceil(r.time/step)*step
}
export function compare(a,b){
  const km=fmt(a.km-b.km),time=a.time-b.time
  const paceDiff=Number((per(a)-per(b)).toFixed(1))
  const hr=a.hr&&b.hr?a.hr-b.hr:null
  const cad=a.cad&&b.cad?a.cad-b.cad:null
  const same=km===0,comparable=Math.abs(a.km-b.km)<=a.km*.1+1e-6
  return {km,time,paceDiff,hr,cad,same,comparable}
}
