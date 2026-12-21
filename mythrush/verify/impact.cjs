'use strict'
// Inspect-mode audit only. Count actual canvas calls and read transparency in
// separate lab pages, never during a timed run.
const {run,save}=require('./browser.cjs'),assert=require('node:assert/strict')
const fs=require('node:fs'),crypto=require('node:crypto')
const sha=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')
const before=process.argv.includes('--before')
const list=require('../atlas').filter(b=>![3,18,19,21].includes(b.id))
const file='evidence/impact'+(before?'-before':'')+'.json'
if(before){
 assert(!fs.existsSync(file))
 assert.equal(sha('effects.js'),sha('evidence/run-2/source/effects.js'))
}
function scan(before){
 const {fx,order}=mythrush.snapshot(),{duration,hit,react,numbers}=fx
 const target=''+order.side+order.slot
 const canvas=document.querySelector('#effects'),ctx=canvas.getContext('2d')
 const sx=canvas.width/innerWidth,sy=canvas.height/innerHeight
 const boxes=[...document.querySelectorAll('.unit img')].map(im=>{
  const r=im.getBoundingClientRect(),ratio=im.naturalWidth/im.naturalHeight
  const w=Math.min(r.width,r.height*ratio),h=w/ratio
  return {id:im.closest('button').id.slice(-2),x:(r.left+(r.width-w)/2)*sx,y:(r.top+(r.height-h)/2)*sy,w:w*sx,h:h*sy}
 })
 const targets=new Set([target,...Object.keys(numbers)])
 const times=[hit-1,hit,hit+35,react-12,react,react+45,react+95,react+165,Math.round(duration*.838)]
 const steps=new Set(times.concat(duration))
 if(!before)for(let t=0;t<duration;t+=5)steps.add(t)
 let calls=0,peak=0,peakMs=0,maxPlate=0
 const samples=[],counts=[]
 const commands=['drawImage','clearRect','fillRect','strokeRect','stroke','fill','fillText','strokeText','putImageData']
 for(const name of commands){
  const op=ctx[name]
  ctx[name]=function(...args){calls++;return op.apply(this,args)}
 }
 try{
  for(const t of [...steps].sort((a,b)=>a-b)){
   calls=0;studio.at(t)
   if(calls>peak){peak=calls;peakMs=t}
   if(t%5===0)counts.push(calls)
   if(!times.includes(t))continue
   const values={}
   for(const b of boxes){
    const x=Math.ceil(b.x),y=Math.ceil(b.y),w=Math.floor(b.x+b.w)-x,h=Math.floor(b.y+b.h)-y
    const pix=ctx.getImageData(x,y,w,h).data
    const area=w*(Math.floor(b.y+b.h*.854)-y)
    for(let k=w*(Math.ceil(b.y+b.h*.854)-y)*4+3;k<pix.length;k+=4)maxPlate=Math.max(maxPlate,pix[k])
    if(!targets.has(b.id))continue
    let solid=0,alpha=0
    for(let k=3;k<area*4;k+=4){alpha+=pix[k];solid+=pix[k]>=128}
    values[b.id]={area,solid,alpha}
   }
   samples.push({ms:t,calls,values})
  }
 }finally{for(const name of commands)delete ctx[name]}
 return {target,hit,react,duration,numbers,peak,peakMs,counts,maxPlate,samples}
}
run(async({go,click,js,errors})=>{
 const rows=[]
 for(const view of before?['desktop']:['desktop','mobile'])for(const quality of before?['High']:['High','Low']){
  await go(view,'lab=fx&inspect=1&id=0&quality='+quality)
  for(const {id} of list){
   await js('studio.select('+id+',"Ultimate")')
   await click('#demo')
   const row=await js('('+scan.toString()+')('+before+')')
   const max=Math.max(...row.samples.flatMap(s=>Object.values(s.values).map(r=>r.solid/r.area)))
   const hit=row.samples.find(s=>s.ms===row.react-12).values[row.target]
   const limit=quality==='High'?120:40
   console.log(view,quality,id,row.peak,'contact %',(100*hit.solid/hit.area).toFixed(1),'worst %',(100*max).toFixed(1),'plate',row.maxPlate)
   assert(row.peak<=limit)
   rows.push({view,quality,id,limit,...row})
  }
 }
 save(file,{method:'Lab Ultimate, inspect=1. Canvas draws including every clearRect. '+(before?'Baseline at nine sample times only.':'Counts at 0..end every 5 ms and additional sample times. Peak includes both.')+' Solid: pixels with alpha >= 128, alpha: sum of opacity bytes. Area excludes printed bottom 14.6%, DOM and partial edge pixels. maxPlate: maximum alpha byte over all eight printed name strips at the nine samples. Not an RAF benchmark.',
  effects:sha('effects.js'),atlas:before?null:sha('assets/paint/impacts.webp'),errors,rows},false)
 if(!before)for(const r of rows){
   assert.equal(r.maxPlate,0)
   assert(r.samples.every(s=>Object.values(s.values).every(v=>v.solid/v.area<.5)),String(r.id))
   if(r.quality==='Low')assert(r.peak<rows.find(x=>x.view===r.view&&x.id===r.id&&x.quality==='High').peak)
 }
})
