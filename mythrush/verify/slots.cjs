'use strict'
// Inspect mode only. No timing data. Record on-screen HUD at the reaction of every move.
const {run,save}=require('./browser.cjs'),assert=require('node:assert/strict')
const {C}=require('../engine')
function readScreen(){
 const {fx,turn}=mythrush.snapshot()
 const ids=[...document.querySelectorAll('.focusCard .art')].map(im=>+im.dataset.id)
 const positions=Array.from(document.querySelectorAll('.focusCard .art,.unit .art')).filter(el=>el.checkVisibility({visibilityProperty:true})).map(el=>{
   const r=el.getBoundingClientRect()
   return [+el.dataset.id,r.left,r.top,r.width,r.height,getComputedStyle(el).objectFit,getComputedStyle(el).transform]
 })
 const pops=Array.from(document.querySelectorAll('.pop,.sweep')).map(x=>{
   const r=x.getBoundingClientRect()
   return [x.textContent,r.left,r.top,r.right,r.bottom]
 })
 const headings=[...document.querySelectorAll('.lineup.enemy .unit')].map(el=>{
   const name=el.querySelector('.intent strong'),action=el.querySelector('.intent span')
   const n=name.getBoundingClientRect(),a=action.getBoundingClientRect()
   return {name:name.textContent,intent:action.textContent,slot:el.id,
     left:n.left,right:a.right,top:Math.min(n.top,a.top),bottom:Math.max(n.bottom,a.bottom),
     cardTop:el.querySelector('.frame').getBoundingClientRect().top}
 })
 const hud=turn.teams.map((team,s)=>team.map(([id],k)=>{
    const read=n=>+document.getElementById(n+s+k).textContent
    return [id,read('hp'),read('en')]
 }))
 return {ids,hud,positions,pops,headings,dock:document.querySelector('.dock').getBoundingClientRect().height,missing:mythrush.missing(),fx}
}
run(async({go,click,js,errors})=>{
 const rows=[]
 for(const view of ['desktop','mobile']){
  await go(view,'lab=fx&id=0&inspect=1')
  for(const kind of ['Strike','Skill','Ultimate'])for(const c of C){
    await js('studio.select('+c.id+',"'+kind+'")')
    const scan='('+readScreen.toString()+')()'
    const before=await js(scan)
    await click('#demo')
    const b=await js('studio.at(mythrush.snapshot().fx.react+95);'+scan)
    const a=await js('studio.finish();'+scan)
    for(const shot of [b,a]){
     assert.deepEqual(shot.positions,before.positions)
     assert.deepEqual(shot.missing,[])
     assert(shot.positions.every(v=>v[5]==='contain'&&v[6]==='none'))
     assert.deepEqual(shot.hud,shot.fx.after.map(p=>p.units.map(u=>[u[0],u[1],u[3]])))
    }
    const close=kind==='Ultimate'&&[3,18,19,21].includes(c.id)
    if(close)assert.deepEqual(b.ids,[c.id,b.hud[0][2][0],b.hud[1][0][0]])
    else {
     assert.equal(b.positions.length,8)
     assert.equal(b.dock,view==='mobile'?199:185)
     assert.equal(b.headings.length,4)
     for(const [i,h] of b.headings.entries()){
       assert(h.name&&h.intent&&h.bottom<h.cardTop&&h.left>=0&&h.right<=(view==='mobile'?390:1440))
       if(i>0)assert(h.left>b.headings[i-1].right)
     }
    }
    assert(b.fx.shown)
    assert(!b.fx.labels.includes('ALL'))
    assert(b.pops.every(([t,x,y,r,d])=>x>=0&&y>=0&&r<=(view==='desktop'?1440:390)&&d<=(view==='desktop'?900:844)),JSON.stringify([view,kind,c.id,b.pops]))
    rows.push({view,kind,id:c.id,actorSlots:b.ids,hud:b.hud,boxes:b.positions,values:b.fx.numbers,pops:b.pops,dock:b.dock,headings:close?[]:b.headings})
  }
 }
 save('evidence/slots.json',{method:'High. HUD and card boxes at setup, reaction +95ms and finish. Slot arrays in DOM order. HP and energy checked at reaction and finish.',rows,errors},false)
 console.log(rows.length,'casts validated')
})

