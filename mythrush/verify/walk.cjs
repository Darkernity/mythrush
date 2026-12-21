'use strict'
const assert=require('node:assert/strict'),fs=require('fs')
const {run,save,pause}=require('./browser.cjs')
const B=require('../engine')
const preview=process.argv.includes('--dev'),shots=!preview
const dir=preview?'work':'evidence'
function layout(){
 const shown=b=>b.checkVisibility({visibilityProperty:true})&&!b.closest('[aria-hidden=true]')
 const all=[...document.querySelectorAll('button')].filter(shown)
 const rect=b=>{const r=b.getBoundingClientRect();return [b.id,r.x,r.y,r.width,r.height]}
 const buttons=all.filter(x=>!x.disabled).map(rect)
 const art=Array.from(document.querySelectorAll('.art')).filter(shown)
 const pool=document.getElementById('pool')
 const unit=art.map(im=>[im.alt,...rect(im).slice(1),im.naturalWidth,im.naturalHeight])
 return {viewport:[innerWidth,innerHeight,devicePixelRatio],page:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],
   primary:all.filter(b=>b.classList.contains('gold')).map(b=>b.id),buttons,
   small:buttons.filter(b=>b[3]<44||b[4]<44),outside:buttons.filter(([id,x,y,w,h])=>!document.getElementById(id).closest('#pool,.scroll')&&(x<-.1||y<-.1||x+w>innerWidth+.1||y+h>innerHeight+.1)),
   art:unit,missing:art.filter(im=>!im.complete||!im.naturalWidth).map(x=>x.src).concat(mythrush.missing()),
   rows:pool?[...pool.children].map(x=>rect(x)):[],text:document.body.innerText.slice(0,1500)}
}
function fontTest(){
 const spec=['700 24px Cinzel','600 24px Inter','800 24px Inter']
 const glyphs='Öö −0123456789 × · ’'
 const widths=spec.slice(1).map(font=>{
   const el=document.createElement('span')
   el.style.cssText='position:absolute;left:0;font:'+font+';font-variant-numeric:tabular-nums'
   document.body.append(el)
   const w=[...'0123456789'].map(t=>{el.textContent=t;return el.getBoundingClientRect().width})
   el.remove();return w
 })
 return {spec,glyphs,widths,loaded:spec.map(f=>document.fonts.check(f,glyphs)),faces:[...document.fonts].map(f=>[f.family,f.weight,f.status])}
}
async function walk({go,js,until,send,snap,click,errors,warnings},v){
 const log=[],checks={},seed=7
 await go(v,'seed='+seed)
 const state=()=>js('mythrush.snapshot()')
 const wait=k=>until(`document.body.dataset.view==='${k}'`)
 const has=id=>js(`!!document.querySelector('#${id}:enabled')`)
 async function tap(id){
   if(id==='pin'||id.startsWith('offer-'))await js(`document.getElementById('${id}').scrollIntoView({block:"nearest"})`)
   const point=await click('#'+id)
   await pause(v==='mobile'?68:32)
   const after=await state()
   log.push({id,point,after})
   if(preview)console.log(v,id,after.view,after.turn?.beat,after.phase)
 }
 async function mark(k,force=false){
   await js('mythrush.settle()')
   const check=checks[k]=await js('('+layout.toString()+')()')
   if(check.small.length||check.outside.length||check.missing.length||check.page[0]!==check.viewport[0])console.log('check',k,check.small,check.outside,check.missing,check.page)
   if(shots||force)await snap(dir+'/'+v+'-'+k+'.png')
 }
 await mark('title')
 await tap('play');await mark('seal')
 for(let n=0;n<3;n++){
   await tap(n?'more':'proceed')
   await until('document.body.dataset.pack==="opening"')
   await tap('proceed')
   const a=(await state()).archive
   assert.equal(a.misses,n+1);assert.equal(a.pulls.length,n+1)
 }
 await tap('pick');await tap('core-19');await tap('core-3');await mark('five',true)
 await tap('proceed')
 if(shots){await pause(v==='mobile'?280:314);await mark('fracture')}
 await until('document.body.dataset.pack==="done"')
 await mark('reveal')
 assert.equal((await state()).archive.pin,3)
 await tap('proceed')
 await wait('draft');await tap('offer-2');await tap('buy');await tap('buy');await tap('sell')
 for(const id of [3,18,19,21]){await tap('offer-'+id);await tap('buy')}
 await tap('slot-2');await tap('swap');await tap('slot-3')
 await tap('ember')
 await until('mythrush.snapshot().turn.sec>=3')
 await js('document.getElementById("pool").scrollTop=0')
 await mark('draft',true)
 assert.equal((await state()).turn.teams[0].filter(Boolean).length,4)
 await tap('lock');await wait('read')
 assert.equal((await state()).turn.sec,35)
 await tap('unit-02');await tap('unit-03')
 await tap('unit-11')
 assert.equal((await state()).turn.reading.slot,1)
 await mark('read')
 await tap('ready')
 for(let n=0;n<12;n++){
   await wait('battle')
   assert.equal((await state()).turn.beat,n)
   if(n===0)await mark('battle')
   if(n===8)await mark('boss',true)
   const kind=['Ultimate','Strike','Skill','Skill','Strike','Ultimate','Ultimate','Guard','Skill','Guard','Strike','Ultimate'][n]
   if(await has('move-'+kind))await tap('move-'+kind)
   if(n===2){await tap('deep');assert((await state()).order.deep)}
   if(n===1)await tap('charge')
   const order=(await state()).order
   if(order.kind!=='Pass')await tap('unit-'+order.side+order.slot)
   await tap('cast')
   if((await state()).view==='casting'){
     if(n<=2&&shots){
       const who=[3,18,19][n]
       await until('mythrush.snapshot().fx?.id==='+who+' && mythrush.snapshot().fx.shown')
       const hit=await state()
       assert.equal(hit.fx.kind,kind)
       await mark(['ultimate','strike','skill'][n])
       log.push({id:'hit',after:hit})
     }
     if(await has('skip'))await tap('skip')
   }
   if(n%4===1){
     await wait('intervention')
     await tap('unit-02')
     const opt=['Cleanse','Swap','Bank'][Math.floor(n/4)]
     if(await has('aid-'+opt))await tap('aid-'+opt)
     if(n===1)await mark('intervention')
     await tap('act')
   }
   if(n===3||n===7){
     await wait('relic')
     const k=await js('document.querySelectorAll(".gift")[1].id')
     await tap(k)
     if(n===3)await mark('relic',true)
     await tap('take')
     await wait('between')
     if(n===3)await mark('rebuild',true)
     await tap('lock');await wait('read')
     if(n===7)await mark('boss-read',true)
     await tap('ready')
   }
 }
 await wait('result')
 await mark('result',true)
 const end=await state()
 assert.equal(end.turn.breaks.length,3);assert.equal(end.turn.bills.length,3)
 await tap('recap');await mark('recap',true)
 await click('details summary');await mark('tax')
 await click('details summary')
 await tap('ghost')
 const original=await js('document.getElementById("code").value')
 await click('#code')
 async function paste(value){
   await send('Input.dispatchKeyEvent',{type:'keyDown',key:'a',code:'KeyA',modifiers:2,commands:['selectAll']})
   await send('Input.dispatchKeyEvent',{type:'keyUp',key:'a',code:'KeyA',modifiers:2})
   await send('Input.insertText',{text:value})
 }
 await paste('BP2.invalid')
 await tap('verify')
 await until('document.getElementById("parsed").textContent.includes("Invalid")')
 await click('#code');await paste(original);await tap('verify')
 assert(await js('!!document.querySelector("#parsed article")'))
 const code=await js('document.getElementById("code").value')
 const archive=B.readGhost(code);assert.equal(archive.actions.length,12)
 assert(archive.deep[2][0])
 await js('document.querySelector(".scroll").scrollTo(0,0)')
 await mark('ghost',true)
 await tap('home');await tap('collection');await mark('collection',true)
 await tap('card-3');await mark('large')
 await tap('pin')
 await go(v,'seed='+seed)
 const reopened=(await state()).archive
 assert.deepEqual(reopened,end.archive)
 await tap('collection');await mark('reload')
 const fonts=await js('('+fontTest.toString()+')()')
 assert(fonts.widths.every(a=>new Set(a).size===1))
 assert(fonts.loaded.every(Boolean))
 for(const [name,c] of Object.entries(checks)){
   assert.deepEqual(c.page,c.viewport.slice(0,2),name)
   assert(!c.small.length&&!c.outside.length&&!c.missing.length,name)
   assert.equal(c.primary.length,1,name)
 }
 for(const k of ['read','battle','strike','skill','intervention','boss-read','boss','result']){
   assert.deepEqual(checks[k].art.map(a=>a.slice(1,5)),checks.battle.art.map(a=>a.slice(1,5)),k+' card positions')
 }
 assert.deepEqual(errors,[])
 save(dir+'/'+v+'-walk.json',{v,seed,archive,reopened,fonts,log,checks,errors,warnings},false)
 console.log('COMPLETE',v,log.length,Object.keys(checks))
}
;(async()=>{for(const v of process.argv.includes("--mobile")?["mobile"]:["desktop","mobile"])await run(api=>walk(api,v))})()
