// Construct a fictitious workout screen locally. The guide runs it through the real reader.
export const example={km:10,time:2953,hr:158,cad:176,effort:6,detected:6}
export const prior={km:10,time:2939,hr:165,cad:174}
export function exampleScreen(before=false){
 const c=document.createElement('canvas')
 c.width=1170;c.height=1900
 const g=c.getContext('2d')
 function text(value,x,y,size,color='#fff',weight=500){
   g.font=weight+' '+size+'px -apple-system, BlinkMacSystemFont, Arial, sans-serif'
   g.fillStyle=color;g.fillText(value,x,y)
 }
 function card(x,y,w,h,r,color){
   g.fillStyle=color;g.beginPath()
   if(g.roundRect)g.roundRect(x,y,w,h,r)
   else g.rect(x,y,w,h)
   g.fill()
 }
 const r=before?prior:example
 card(0,0,1170,1900,0,'#000')
 text('실외 달리기',68,135,74,'#fff',700)
 text('페이스 노트  ·  연습용 화면',72,216,41,'#b5b5bd')
 text('운동 세부사항',68,366,57,'#fff',700)
 card(48,414,1074,1035,58,'#1c1c1f')
 const cells=[['운동 시간',before?'0:48:59':'0:49:13','','#ffdd00'],['거리','10.00','KM','#00cffb'],
 ['활동 킬로칼로리','624','KCAL','#ff386a'],['총 킬로칼로리','706','KCAL','#ff386a'],
 ['등반 고도','24','M','#9ef252'],['평균 파워','227','W','#a9fa51'],
 ['평균 케이던스',r.cad,'SPM','#44dbd4'],['평균 페이스',before?'4′54″':'4′55″','/KM','#44dbd4'],
 ['평균 심박수',r.hr,'BPM','#ff4833']]
 cells.forEach(([label,n,unit,color],i)=>{
   const x=i%2===0?98:610,y=490+Math.floor(i/2)*202
   text(label,x,y,41)
   text(String(n),x,y+93,88,color)
   const end=x+g.measureText(String(n)).width
   text(unit,end+6,y+93,48,color,600)
   if(i%2===1)card(98,y+134,970,2,0,'#37373a')
 })
 if(!before){
   card(48,1485,1074,239,58,'#1c1c1f')
   text('운동 강도',98,1560,41)
   card(102,1588,80,80,40,'#482f54')
   g.textAlign='center'
   text(String(r.effort),142,1648,58,'#d06cf6',700)
   g.textAlign='left'
   text('보통',214,1654,72,'#d06cf6')
   for(let i=0;i<4;i++)card(908+i*38,1657-(i+1)*20,31,(i+1)*20,6,i<2?'#d06cf6':'#48414b')
   return c
 }
 text('심박수',68,1554,57,'#fff',700)
 card(48,1602,1074,255,58,'#1c1c1f')
 for(let i=0;i<80;i++)card(102+i*12,1768-74*(1-Math.exp(-i/18))+Math.sin(i/4)*14+Math.sin(i*4)*9,6,24,3,'#ff4833')
 return c
}
