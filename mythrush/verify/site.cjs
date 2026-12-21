'use strict'
// Chromium resolves normal HTTP URLs. CDP routes each request to its exact local file, without a listener.
const {run,save,pause}=require('./static-browser.cjs')
const assert=require('node:assert/strict')
run(async({resources,js,go,click,until,coord,send,errors})=>{
 const actions=[]
 const get=()=>js('mythrush.snapshot()')
 async function press(key,code){
   for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key,code,windowsVirtualKeyCode:key==='Escape'?27:key.toUpperCase().charCodeAt(0)})
   actions.push({key,view:(await get()).view})
 }
 async function tap(sel){
   await click('#'+sel)
   await pause(60)
   actions.push({sel,view:(await get()).view})
 }
 await go('desktop','seed=53')
 assert.equal(await js('location.pathname'),'/mythrush/index.html')
 await tap('rules');await press('Escape','Escape');await until('!document.querySelector("dialog").open')
 await tap('quality')
 assert.equal((await get()).quality,'Low')
 await tap('play');await tap('proceed')
 await until("document.body.dataset.pack==='opening'")
 await tap('proceed')
 await until("document.body.dataset.pack==='done'")
 await tap('proceed')
 await tap('offer-19');await tap('buy')
 await tap('lock');await tap('ready')
 await press('2','Digit2');assert.equal((await get()).order.kind,'Skill')
 await press('c','KeyC');assert((await get()).order.hold)
 await tap('deep');assert((await get()).order.deep)
 await tap('cast');await tap('skip')
 const a=await coord('#unit-01'),b=await coord('#unit-11')
 const move=(type,p)=>send('Input.dispatchMouseEvent',{x:p.x,y:p.y,button:'left',type,buttons:type==='mouseReleased'?0:1,clickCount:1})
 await move('mousePressed',a);await move('mouseMoved',b);await move('mouseMoved',a);await move('mouseReleased',a)
 assert.equal((await get()).turn.beat,1)
 await move('mousePressed',a);await move('mouseMoved',b);await pause(540);await move('mouseReleased',b)
 const hold=await get()
 assert(hold.order.hold);assert.equal(hold.turn.beat,1)
 await pause(190);await tap('cast');await tap('skip')
 await until("document.body.dataset.view==='intervention'")
 await tap('act')
 const state=await get()
 assert.equal(state.turn.breaks.length,1)
 await go('desktop','seed=53')
 const archive=(await get()).archive
 assert.equal(archive.pin,19)
 // Inject a storage denial prior to document initialization. Only this negative test uses it.
 await send('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Disabled','SecurityError')}})"})
 await go('mobile','seed=6')
 assert.equal((await get()).shared,false)
 assert.match(await js('document.querySelector("footer").innerText'),/SESSION ONLY/)
 await tap('play');await tap('proceed');await tap('proceed')
 const blocked=(await get()).archive
 assert.equal(blocked.pin,18)
 assert(resources.some(r=>r.relative==='src/snapshot.js'))
 assert.equal(new Set(resources.filter(r=>r.relative.startsWith('cards')).map(r=>r.relative)).size,22)
 save('evidence/site.json',{mode:'CDP Fetch.fulfillRequest from project root. No network listener.',actions,hold,state,archive,blocked,resources,errors})
 console.log('Static paths, storage, keys, cancelled and held drag passed',resources.length)
})

