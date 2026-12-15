import {violet,locate,readBadge} from './badge.js?v=7edfae9f91'
import {resolveRun} from './numbers.js?v=d66a77e461'
const canvas=(w,h)=>{
  const c=document.createElement('canvas')
  c.width=Math.round(w);c.height=Math.round(h)
  return c
}
export async function decode(file){
  if(!file||file.size>24*1024*1024)throw Error('24MB 이하의 스크린샷 한 장을 선택해 주세요.')
  const img=new Image(), url=URL.createObjectURL(file)
  try{
    img.src=url
    await img.decode()
    const w=img.naturalWidth,h=img.naturalHeight
    if(!w||!h||w*h>48000000)throw Error()
    const factor=Math.min(1160/w,3000/h,3)
    const c=canvas(Math.max(1,w*factor),Math.max(1,h*factor))
    c.getContext('2d').drawImage(img,0,0,c.width,c.height)
    return c
  }catch{throw Error('사진을 열 수 없어요. PNG 또는 JPEG 스크린샷으로 다시 시도해 주세요.')}
  finally{URL.revokeObjectURL(url)}
}
function ranges(hist,threshold,gap){
  let a=-1,b=0,out=[]
  for(let i=0;i<hist.length;i++){
    if(hist[i]>=threshold){if(a<0)a=i;b=i}
    if(a>=0&&(i-b>gap||i===hist.length-1)){out.push([a,b+1]);a=-1}
  }
  return out
}
function tone(r,g,b){
  if(Math.max(r,g,b)<105||Math.max(r,g,b)-Math.min(r,g,b)<62)return 0
  if(violet(r,g,b))return 5
  if(g>r*.69&&r>g*.72&&b<g*.65)return 1
  if(b>=g*1.04&&b>r*1.22&&g>r*1.18)return 2
  if(g>=b*.92&&g>r*1.32&&b>=g*.62)return 3
  if(r>g*1.38&&r>b*1.7&&g>b*.82)return 4
  return 0
}
// Apple Fitness uses different accent colors for time, distance, pace and heart rate.
// Isolate each numerical row and trim its smaller localized unit suffix before OCR.
function preprocess(src){
  const w=src.width,h=src.height
  const mono=canvas(w,h),ctx=mono.getContext('2d',{willReadFrequently:true})
  ctx.drawImage(src,0,0)
  const im=ctx.getImageData(0,0,w,h),d=im.data,ink=new Uint8Array(w*h)
  const hist=Array.from({length:6},()=>new Uint32Array(h))
  let dark=0
  for(let k=0;k<d.length;k+=80)if(d[k]+d[k+1]+d[k+2]<370)dark++
  const negative=dark>d.length/160
  for(let y=0,n=0;y<h;y++)for(let x=0;x<w;x++,n++){
    const i=n*4,r=d[i],g=d[i+1],b=d[i+2],color=tone(r,g,b)
    ink[n]=color
    if(color&&(color!==5||x<w*.62))hist[color][y]++
    const v=negative?255-Math.max(r,g,b):Math.min(r,g,b)
    d[i]=d[i+1]=d[i+2]=Math.max(0,Math.min(255,(v-115)*1.6+115))
    d[i+3]=255
  }
  ctx.putImageData(im,0,0)
  const boxes=[]
  for(let c=1;c<=4;c++)for(const [top,end] of ranges(hist[c],Math.max(3,w*.005),2)){
    const height=end-top
    if(height<w*.027||height>w*.148)continue
    const col=new Uint32Array(w)
    for(let y=top;y<end;y++)for(let x=0;x<w;x++)if(ink[y*w+x]===c)col[x]++
    for(let [left,right] of ranges(col,2,height*.68)){
      if(right-left<1.16*height||right-left>height*9)continue
      const digits=ranges(col.subarray(left,right),2,0)
      let count=0,parts=[]
      for(const [a,b] of digits){
        let lo=end,hi=top
        for(let y=top;y<end;y++)for(let x=left+a;x<left+b;x++)if(ink[y*w+x]===c){lo=Math.min(lo,y);hi=Math.max(hi,y)}
        if(count>=2&&hi-lo+1<height*.77&&b-a>height*.26&&hi>top+height*.73){right=left+a;break}
        if(hi-lo>=height*.75){
          count++
          parts.push([left+a,left+b])
        }
      }
      if(count<2)continue
      const ratio=46/height
      const sample=canvas((right-left)*ratio+48,84),p=sample.getContext('2d')
      p.fillStyle='#fff';p.fillRect(0,0,sample.width,84)
      p.drawImage(mono,left,top,right-left,height,24,19,(right-left)*ratio,46)
      // Read the tall digits a second time. Quotes and units are often read as 1.
      let digitsOnly
      const isRate=(c===3||c===2)&&parts.length>=3&&parts.length<=4&&
        parts.at(-2)[0]-parts.at(-3)[1]>height*.2
      if(isRate){
        digitsOnly=canvas(48+parts.length*38,80)
        const g=digitsOnly.getContext('2d')
        g.fillStyle='#fff';g.fillRect(0,0,digitsOnly.width,80)
        parts.forEach(([a,b],i)=>{
          const width=(b-a)*ratio
          g.drawImage(mono,a,top,b-a,height,24+i*38+(38-width)/2,17,width,46)
        })
      }
      boxes.push({top,left,sample,digitsOnly,color:['','yellow','blue','cyan','red'][c]})
    }
  }
  return {mono,badge:locate(ink,w,h,hist[5]),boxes:boxes.sort((a,b)=>Math.abs(a.top-b.top)<w*.018?a.left-b.left:a.top-b.top).slice(0,12)}
}
const url=path=>new URL('../ocr/'+path,import.meta.url).href
export async function scan(src,update,signal){
  let worker,timeout,expired=false,abort
  const fail=new Promise((_,reject)=>{
    abort=()=>reject(Error('인식을 중지했어요.'))
    signal.addEventListener('abort',abort,{once:true})
    timeout=setTimeout(()=>reject(Error('인식에 시간이 오래 걸려요. 사진 속 수치를 직접 확인해 주세요.')),50000)
  })
  async function read(){
    update('인식 도구를 준비하고 있어요',.08)
    const {mono,boxes,badge}=preprocess(src)
    if(!window.Tesseract)throw Error('인식 도구를 불러오지 못했어요. 새로고침하거나 직접 입력해 주세요.')
    worker=await Tesseract.createWorker('eng',1,{workerPath:url('worker.min.js'),corePath:url('tesseract-core-lstm.wasm.js'),langPath:url(''),workerBlobURL:false,cacheMethod:'none',errorHandler:()=>{}})
    if(expired){worker.terminate();return}
    update('거리와 운동 시간을 찾고 있어요',.31)
    await worker.setParameters({tessedit_pageseg_mode:'11',user_defined_dpi:'220'})
    const text=(await worker.recognize(mono)).data.text
    if(expired)return
    const lines=[];let completed=0
    await worker.setParameters({tessedit_pageseg_mode:'7',tessedit_char_whitelist:'0123456789.,:\'"'})
    for(const {sample,color,digitsOnly} of boxes){
      if(expired)return
      update('페이스와 다른 수치를 대조하고 있어요',.65+completed++/boxes.length*.28)
      const {data}=await worker.recognize(sample)
      const value=data.text.trim()
      if(digitsOnly&&/['":]/.test(value)){
        const second=await worker.recognize(digitsOnly)
        const compact=second.data.text.replace(/[^0-9]/g,'')
        if(/^\d{1,2}[0-5]\d$/.test(compact)&&compact.length===Math.round((digitsOnly.width-48)/38)){
          lines.push({color,value:compact.slice(0,-2)+":"+compact.slice(-2)})
        }
      }
      lines.push({color,value})
    }
    const run=resolveRun(text,lines)
    if(!expired&&badge&&!run.miles){
      update('운동 강도를 확인하고 있어요',.96)
      try{run.effort=await readBadge(badge,worker)}catch{run.effort=null}
    }
    return run
  }
  try{return await Promise.race([read(),fail])}
  finally{expired=true;clearTimeout(timeout);signal.removeEventListener('abort',abort);worker?.terminate()}
}
