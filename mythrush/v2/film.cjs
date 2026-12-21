'use strict'
// CDP frame assembly, following ui-rebuild/verify/film.cjs. Time is sampled on the actual game timeline.
// The demo receives only user input, plus the inspect-mode time for the visible animation.
const {run,pause,save}=require('../verify/browser.cjs'),assert=require('node:assert/strict')
const fs=require('fs'),path=require('path'),cp=require('child_process'),crypto=require('crypto')
const sha=b=>crypto.createHash('sha256').update(b).digest('hex')
fs.mkdirSync('work',{recursive:true})
const fps=24
function cmd(name,args){cp.execFileSync(name,args,{stdio:['ignore','inherit','inherit']})}
async function capture({go,click,js,until,snap,errors},view){
 const dir=fs.mkdtempSync(path.resolve('work/frames-')),mobile=view==='mobile'
 const file=n=>dir+'/'+String(n).padStart(5,'0')+'.jpg'
 const log=[]
 let n=0
 async function captureFrame(tag,repeat=1,ms=null){
   if(ms!==null)await js('studio.at('+ms+');true')
   else await js('mythrush.settle()')
   const buf=await snap(file(n),'jpeg')
   log.push({n,repeat,tag,ms,sha256:sha(buf)})
   for(let j=1;j<repeat;j++)fs.linkSync(file(n),file(n+j))
   n+=repeat
 }
 async function sample(tag,end,frames){
   for(let j=0;j<frames;j++)await captureFrame(tag,1,Math.round(j*end/frames))
   await js('studio.finish()')
 }
 const state=()=>js('mythrush.snapshot()')
 async function tap(id){
   if(id.startsWith('offer-'))await js('document.getElementById("'+id+'").scrollIntoView({block:"nearest"})')
   await click('#'+id)
   await pause(mobile?75:41)
 }
 await go(view,'lab=film&inspect=1&seed=84760')
 const title=await js(`(()=>{
   const proof=document.querySelector('#proof'),r=proof.getBoundingClientRect()
   return {text:proof.innerText,visible:proof.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),edge:document.querySelector('#demoStatus').innerText}
 })()`)
 assert.equal(title.text,'Devnet proof')
 assert(title.visible)
 assert.match(title.edge,/DEMO SEED · VRF PENDING \/ ER PENDING/)
 await captureFrame('title',27)
 await tap('play')
 await captureFrame('seal',21)
 await tap('proceed')
 await until('document.body.dataset.pack==="opening"')
 await sample('Worldborn',2100,51);await captureFrame('roll',34)
 await tap('proceed');await captureFrame('carry',20)
 await tap('draft');await captureFrame('shared pool',23)
 await tap('buy');await captureFrame('deployment',18)
 await tap('ember');await tap('lock');await captureFrame('read',20);await tap('ready')
 for(let j=0;j<12;j++){
   await until('document.body.dataset.view==="battle"')
   if(j===0)await tap('charge')
   await captureFrame('beat '+(j+1),j===0||j===4?23:9)
   await tap('cast')
   let k=0
   while((await state()).view==='casting'){
     const fx=(await state()).fx
     if(k>4)throw Error('unexpected loop')
     if(j!==0&&j!==4&&j!==8&&j!==11){await tap('skip');break}
     const length=fx.duration
     await sample('beat '+(j+1)+' / '+(fx.kind||'status'),length,Math.ceil(length*fps/1000))
     k++
   }
   if(j%4===1){
     await until('document.body.dataset.view==="intervention"')
     await captureFrame('intervention',18)
     await tap('act')
   }
   if(j===3||j===7){
     await until('document.body.dataset.view==="relic"')
     await captureFrame('relic',20)
     await tap('take');await captureFrame('rebuild',17)
     await tap('lock');await captureFrame(j===7?'Boss':'read',21)
     await tap('ready')
   }
 }
 await until('document.body.dataset.view==="result"')
 await captureFrame('score',31)
 await tap('recap');await captureFrame('branches',45)
 await tap('ghost');await tap('verify')
 await until('document.querySelector("#parsed").innerText.includes("Replay matched")')
 await captureFrame('BP3',25)
 await tap('home');await tap('collection');await captureFrame('collection',24)
 const dest='evidence-v2/'+view+'.mp4'
 cmd('ffmpeg',['-nostdin','-v','error','-y','-framerate',String(fps),'-i',dir+'/%05d.jpg','-vf','scale=in_range=full:out_range=tv,format=yuv420p','-c:v','libx264','-threads','3','-crf','17','-preset','veryfast','-movflags','+faststart',dest])
 save(dir+'/log.json',log)
 const resultFile=dir+'/probe.json'
 const fd=fs.openSync(resultFile,'w')
 cp.execFileSync('ffprobe',['-v','error','-count_frames','-select_streams','v:0','-show_entries','stream=codec_name,width,height,nb_read_frames,duration,r_frame_rate','-of','json',dest],{stdio:['ignore',fd,'inherit']})
 fs.closeSync(fd)
 const probe=fs.readFileSync(resultFile)
 const info=JSON.parse(probe).streams[0]
 assert.equal(+info.nb_read_frames,n)
 save('evidence-v2/'+view+'.probe.json',probe)
 const samples=Array.from({length:mobile?12:16},(_,i)=>Math.floor((n-1)*i/(mobile?11:15)))
 assert(samples.at(-1)<n)
 const select=samples.map(k=>'eq(n\\,'+k+')').join('+')
 const grid=mobile?'4x3':'4x4'
 const scale=mobile?'390:844':'576:360'
 cmd('ffmpeg',['-nostdin','-v','error','-xerror','-y','-i',dest,'-vf','select='+select+',scale='+scale+':flags=lanczos,tile='+grid+':padding=4:margin=4:color=0x433729','-frames:v','1','-q:v','2','evidence-v2/'+view+'-film.jpg'])
 cmd('ffmpeg',['-nostdin','-v','error','-xerror','-i',dest,'-f','null','-'])
 save(dest+'.json',{view,method:'CDP JPEG frames on inspect timeline assembled with FFmpeg at 24 fps, shortened holds and legal Skip inputs. No audio.',fps,title,samples,info,sha256:sha(fs.readFileSync(dest)),errors,log})
 console.log(dest,n,info)
 fs.rmSync(dir,{recursive:true,force:true})
}
;(async()=>{for(const v of ['desktop','mobile'])await run(api=>capture(api,v))})()
