// This adapter runs only on the analysis page of the combined app. Use the same
// day keys and atomic append operation as the planner. Never persist image data.
window.PaceBook=(()=>{
  const scheduled=date=>{
    if(!validDay(date)||date>planToday()||runsOn(date).length)return null
    const p=chosenSession(date)
    return p&&p.type!=='휴식'&&runTypes.includes(p.type)?p:null
  }
  const has=(rows,r)=>rows.some(x=>Math.abs(x.km-r.km)<.00001&&x.elapsed===r.time)
  function read(){
    const rows=allRuns().filter(x=>Number.isInteger(x.elapsed)&&x.elapsed>0&&x.km>=.05&&x.km<=250&&x.elapsed<86400&&x.elapsed/x.km>=105&&x.elapsed/x.km<=2400)
    return rows.map(x=>({
      date:x.date,km:x.km,time:x.elapsed,effort:isRating(x.effort)?x.effort:null,
      hr:Number.isInteger(x.hr)&&x.hr>=25&&x.hr<=250?x.hr:null,
      cad:Number.isInteger(x.cad)&&x.cad>=35&&x.cad<=300?x.cad:null
    }))
  }
  function save(date,type,r,effort=r.effort){
    if(!validDay(date)||date>planToday()||!runTypes.includes(type))throw Error('날짜와 러닝 종류를 확인해 주세요.')
    if(!Number.isFinite(r.km)||r.km<.05||r.km>250||!Number.isInteger(r.time)||r.time<1||r.time>=86400||r.time/r.km<105||r.time/r.km>2400)throw Error('거리와 운동 시간을 확인해 주세요.')
    const current=readDay(date)
    if(has(current,r))return {duplicate:true}
    const plan=scheduled(date),run={id:newId(),km:r.km,elapsed:r.time,pace:Math.round(r.time/r.km),
      feel:({easy:'여유',steady:'보통',hard:'힘듦'})[effort]||'',type,planned:plan,different:differsFromPlan(type,plan)}
    if(isRating(effort)){run.effort=effort;run.feel=feelForRating(effort)}
    if(Number.isInteger(r.hr)&&r.hr>=25&&r.hr<=250)run.hr=r.hr
    if(Number.isInteger(r.cad)&&r.cad>=35&&r.cad<=300)run.cad=r.cad
    const undo=writeBatch(new Map([[journalPrefix+date,dayPayload([...current,run])]]))
    return {duplicate:false,undo}
  }
  return {read,save,today:planToday,types:runTypes.slice(),scheduled,has:(date,r)=>has(runsOn(date),r),count:date=>runsOn(date).length}
})()
