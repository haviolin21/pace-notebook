// Locate only a small violet number beside a larger purple effort label.
// Never treat bars, heart rate, a time digit or the text alone as a rating.
export const violet=(r,g,b)=>b>145&&r>105&&r-g>47&&b-r>10&&b-g>68

function spans(counts,gap=0){
  const groups=[]
  for(let i=0;i<counts.length;i++){
    if(counts[i]<2)continue
    const last=groups.at(-1)
    if(!last||i-last[1]>gap)groups.push([i,i+1])
    else last[1]=i+1
  }
  return groups
}
export function locate(ink,w,h,hist){
  const candidates=[]
  for(const [top,end] of spans(hist,Math.ceil(w*.003))){
    const height=end-top
    if(height<w*.024||height>w*.115||end===h)continue
    const cols=new Uint16Array(Math.floor(w*.62))
    for(let y=top;y<end;y++)for(let x=0;x<cols.length;x++)if(ink[y*w+x]===5)cols[x]++
    const groups=spans(cols,Math.floor(height*.24))
    if(groups.length<2)continue
    const [[l,r],[label]]=groups,center=(l+r)/2
    if(center<.042*w||center>.24*w||label-r<height*.33||label-r>height*1.7||groups.at(-1)[1]-label<height)continue
    const rows=new Uint16Array(height)
    for(let y=top;y<end;y++)for(let x=l;x<r;x++)if(ink[y*w+x]===5)rows[y-top]++
    const runs=spans(rows,1)
    if(runs.length!==1)continue
    const [lo,hi]=runs[0],dh=hi-lo,dw=r-l
    if(dh<10||dh<height*.38||dh>height*.89||dw/dh<.2||dw/dh>1.8||Math.abs(lo+hi-height)>height*.38)continue
    const mask=new Uint8Array(dw*dh)
    for(let y=0;y<dh;y++)for(let x=0;x<dw;x++)mask[y*dw+x]=+(ink[(y+top+lo)*w+x+l]===5)
    candidates.push({mask,dw,dh})
  }
  return candidates.length===1?candidates[0]:null
}

function image({mask,dw,dh},height=56,pad=18){
  const c=document.createElement('canvas'),w=Math.round(dw*height/dh)
  c.width=w+2*pad;c.height=height+2*pad
  const ctx=c.getContext('2d',{willReadFrequently:true})
  ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height)
  ctx.fillStyle='black'
  for(let y=0;y<dh;y++)for(let x=0;x<dw;x++)if(mask[y*dw+x]){
    ctx.fillRect(pad+x*w/dw,pad+y*height/dh,w/dw+.4,height/dh+.4)
  }
  return c
}
// Match proportions and ink coverage against local typefaces. OCR on a single
// glyph can be blank or mistake a 6 for an 8, so keep a separate confidence gate.
function shape(mask,w,h){
  const out=new Float32Array(12*16)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    if(!mask[y*w+x])continue
    const i=(x+.5)*12/w-.5,j=(y+.5)*16/h-.5
    for(let v=Math.max(0,Math.floor(j));v<=Math.min(15,Math.ceil(j));v++)
      for(let u=Math.max(0,Math.floor(i));u<=Math.min(11,Math.ceil(i));u++)
        out[12*v+u]+=(1-Math.abs(u-i))*(1-Math.abs(v-j))*192/(w*h)
  }
  return out
}
function glyph(n,font){
  const c=document.createElement('canvas')
  c.width=144;c.height=96
  const ctx=c.getContext('2d',{willReadFrequently:true})
  ctx.font=font;ctx.fillText(String(n),6,80)
  const rgba=ctx.getImageData(0,0,144,96).data
  let l=144,r=0,t=96,b=0
  for(let i=3,p=0;i<rgba.length;i+=4,p++)if(rgba[i]>127){
    const x=p%144,y=Math.floor(p/144)
    l=Math.min(l,x);r=Math.max(r,x+1);t=Math.min(t,y);b=Math.max(b,y+1)
  }
  const w=r-l,h=b-t,mask=new Uint8Array(w*h)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)mask[y*w+x]=+(rgba[4*((t+y)*144+l+x)+3]>127)
  return {ratio:w/h,grid:shape(mask,w,h)}
}
let templates
export function classify({mask,dw,dh}){
  templates??=Array.from({length:10},(_,i)=>['700 76px Arial','700 76px system-ui','600 76px -apple-system, sans-serif','500 76px Arial'].map(f=>glyph(i+1,f)))
  const grid=shape(mask,dw,dh),ratio=dw/dh
  const scores=templates.map((fonts,i)=>({level:i+1,loss:Math.min(...fonts.map(g=>{
    let d=0
    for(let j=0;j<grid.length;j++)d+=Math.abs(grid[j]-g.grid[j])
    return d/192+.36*Math.abs(g.ratio-ratio)
  }))})).sort((a,b)=>a.loss-b.loss)
  return {...scores[0],margin:scores[1].loss-scores[0].loss}
}
export async function readBadge(badge,worker){
  if(!badge)return null
  const {level,loss,margin}=classify(badge)
  if(loss>.29||margin<.016)return null
  if(loss<.16&&margin>.06)return level
  await worker.setParameters({tessedit_pageseg_mode:'10',tessedit_char_whitelist:'0123456789'})
  const {data}=await worker.recognize(image(badge))
  const raw=data.text.trim()
  if(raw===String(level))return level
  if(!raw&&loss<.22&&margin>.045)return level
  return null
}
