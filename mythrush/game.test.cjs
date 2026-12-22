'use strict'
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs')
const B=require('./engine'),{C,P,L}=B,R=require('./model'),FX=require('./atlas'),adapter=require('./adapter')
const storage=()=>{const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)}}
function round(seed=7,type){
 const g=B.create(seed,type,3)
 for(const id of [3,18,19,21])B.buy(g,0,id)
 B.prepare(g)
 return g
}
test('Qinglong 16 / 8 with partial healing, armor, shield, gate and no shared total',()=>{
 const g=round()
 B.start(g)
 const [p,q]=g.sides
 p.team.forEach(u=>u.hp-=12);p.team[2].hp=p.team[2].max-2
 q.team[1].shield=7;q.team[2].hp=4
 g.plan=B.normalize(g,1,{kind:'Strike',hold:true})
 const frames=[],log=B.resolve(g,{kind:'Ultimate'},0,frames)
 const scene=R.scenes(log,frames).find(v=>!v.actor?.s&&v.actor)
 const h=scene.events.filter(e=>e.type==='Hit')
 assert.equal(h.length,4)
 assert(h.every(e=>e.parts.base===16))
 assert.deepEqual(scene.numbers['11'],{loss:9,block:7})
 assert.deepEqual(scene.numbers['12'],{loss:4,gate:6})
 assert.equal(scene.numbers['02'].heal,2)
 assert.equal(scene.numbers['01'].heal,8)
 assert.equal(scene.after[0].units[0][3],0)
 assert.equal(R.detail(3,'Ultimate'),'16 to all foes. Heal allies for 8.')
 assert.match(C[3].ultimate,/全队16.*回8.*\+2/)
 assert(!scene.numbers['11'].heal)
})
test('raw hits, gate loss, applied shield, absorbed shield, HP, ticks and blocked healing stay distinct',()=>{
 const events=[{type:'Hit',raw:22,amount:5,gate:0,absorbed:17},{type:'Reflect',amount:1,raw:6,absorbed:5},{type:'Drought blocked healing',amount:8},{type:'Guard',amount:6},{type:'Heal',amount:2}]
 assert.deepEqual(R.deltas(events.map(e=>({...e,s:1,slot:2}))),{12:{loss:6,block:22,shield:6,heal:2}})
})
test('edited display rows retain identity, cost, CD, stats and source assets on all 22',()=>{
 const old=require('../static-pact/cards')
 for(const c of C.slice(0,22)){
   for(const k of ['name','width','height','file','tier','element','cost_g','cost','speed','hp','atk','supply','cd','basic','skill','ult','fusion'])
     assert.equal(c[k],old[c.id][k])
   assert.equal(c.active.split('|')[1],'CD'+c.cd)
   assert.equal(parseInt(c.ultimate.split('|')[1]),c.cost)
   assert.equal(parseInt(c.basic.split(' ').at(-1)),c.atk)
   for(const k of ['Skill','Ultimate']){
     const text=R.detail(c.id,k)
     assert(!/undefined|NaN|[\u4e00-\u9fff]/.test(text))
     const base=k==='Skill'?c.power:c.finisher
     assert(text.includes(String(Array.isArray(base)?base[0]:base)),text)
   }
 }
 assert.deepEqual([C[6].finisher,B.tuning.wind,C[7].finisher,C[10].finisher,C[16].power],[16,13,19,16,40])
})
test('local draw commits once. Three consecutive low seals lead to five legal choices and zero inventory can reopen',()=>{
 const s=storage(),p=R.profile(()=>s)
 for(let n=0;n<3;n++){
   p.claim(n,null,n)
   assert.throws(()=>p.claim(n,null,n),/Already/)
 }
 const a=p.data.archive
 assert.equal(a.misses,3)
 assert.equal(P.pity(a,3).length,5)
 assert.throws(()=>p.claim(3,0))
 assert.equal(p.claim(3,19).ticket,null)
 assert.equal(p.data.archive.misses,0)
 assert.equal(p.data.archive.seals,0)
 const reopened=R.profile(()=>s)
 assert.deepEqual(reopened.data.archive,p.data.archive)
 assert.throws(()=>reopened.claim(0),/Missing/)
 const g=B.auto(26);p.finish(g);const first=JSON.stringify(p.data);p.finish(g)
 assert.equal(JSON.stringify(p.data),first)
 assert.deepEqual(R.profile(()=>s).data,p.data)
})
test('storage denied, quota failure and competing tabs retain the session without overwriting a newer inventory',()=>{
 const a=R.profile(()=>{throw Error()});a.claim(7);assert(!a.shared)
 const bad=R.profile(()=>({getItem:()=>null,setItem:()=>{throw Error()}}))
 bad.claim(2);assert(!bad.shared);assert.equal(bad.data.archive.pulls.length,1)
 const s=storage(),left=R.profile(()=>s),right=R.profile(()=>s)
 left.claim(53);right.claim(7)
 assert(!right.shared);assert.equal(R.profile(()=>s).data.archive.pin,19)
})
test('legacy profile read promotes an 18-card book without changing its storage key',()=>{
 const s=storage(),v=JSON.stringify({book:require('../src/ledger').seed(),archive:P.fresh()})
 s.setItem('blitz.static.1',v)
 const a=R.profile(()=>s)
 assert.equal(a.data.book.counts.length,14950)
 a.claim(53);assert.equal(s.getItem('blitz.static.1'),v)
})
test('early lock equals every public tick through 35 including Hoarder and Counter',()=>{
 for(const type of B.profiles){
   const g=B.create(93,type,3)
   for(const id of [3,18,19,21])B.buy(g,0,id)
   const later=B.copy(g)
   for(let k=0;k<35;k++)B.tick(later)
   B.prepare(g);B.prepare(later)
   assert.deepEqual(g,later);assert.equal(g.sec,35)
   assert(g.trace.some(t=>t.sec===10&&t.s===2))
   assert(g.trace.some(t=>t.op==='discounted'))
 }
})
test('three personalities seal identical rival decisions for every legal human order, charge, depth and target',()=>{
 for(const type of B.profiles){
   const g=round(7,type)
   B.start(g)
   while(g.phase!=='end'){
     if(g.phase==='intervention'){B.intervene(g);continue}
     if(g.phase==='between'){B.prepare(g);B.start(g);continue}
     const sealed=B.copy(g.plan)
     for(const kind of B.actions(g,0)){
       const {side,slots}=B.targets(g,0,kind)
       for(const slot of slots)for(const hold of [true,false]){
         const copy=B.copy(g)
         const deep=hold&&g.sides[0].team[g.beat%4].id===19&&['Skill','Ultimate'].includes(kind)
         // No property of the pending order can be queried when the rival plans.
         Object.defineProperty(copy,'pending',{get(){throw Error('read a private order')}})
         const next=B.decide(copy,1)
         assert.deepEqual(next,sealed)
         const log=B.resolve(copy,{kind,slot,side,hold,deep})
         const {copy:mirrored,...actual}=log.orders[1]
         assert.deepEqual(actual,sealed)
       }
     }
     B.resolve(g,B.decide(g,0))
   }
 }
})
test('paid read spends once, intervention rejects lane binding and gifts cannot double-apply',()=>{
 const g=round();assert(B.canRead(g,0));B.readTiming(g,0,0);assert(!B.canRead(g,0))
 B.start(g);B.resolve(g);B.resolve(g)
 assert.equal(g.phase,'intervention')
 const p=g.sides[0];p.team[2].en=1;assert.deepEqual(R.windowOptions(g,2),['Bank'])
 p.team[2].en=3;p.team[0].drag=g.round
 assert.deepEqual(R.windowOptions(g,2),['Bank','Cleanse'])
 B.intervene(g,'Cleanse',2);assert.equal(p.team[2].shield,14)
 assert.deepEqual(R.windowOptions(g,2),[])
 B.resolve(g);B.resolve(g);assert.equal(g.phase,'between')
 const id=g.choices[0]
 B.reward(g,0,id);assert.throws(()=>B.reward(g,0,id))
})
test('old and new BP2 read. Reject correctly checksummed malformed metadata as well as byte changes',()=>{
 const g=B.auto(45),code=B.ghost(g),v=B.readGhost(code)
 assert.deepEqual(v.teams,g.sides.map(p=>p.orders))
 assert.throws(()=>B.readGhost(code+'x'))
 for(const key of ['deep','readings','relics','interventions']){
   const raw=JSON.stringify({...v,[key]:[0,0]})
   assert.throws(()=>B.readGhost('BP2.'+btoa(raw)+'.'+B.hash(raw).toString(36)))
 }
})
test('no external transport or fake randomness in pending adapters',async()=>{
 for(const v of [await adapter.submitOrder({}),await adapter.requestDraw({})])assert.deepEqual(Object.keys(v),['service','state','reason'])
 assert.equal((await adapter.requestDraw(null)).state,'FAILED')
 assert.deepEqual(adapter.status,{ER:'PENDING',VRF:'PENDING'})
})
test('66 FX anchors, durations, specific identities and readable local atlases',()=>{
 assert.equal(FX.length,26)
 assert.equal(new Set(FX.map(r=>r.route)).size,26)
 assert.equal(new Set(FX.map(r=>r.shot)).size,26)
 for(const r of FX){
   assert(r.times[0]<r.times[1]&&r.times[1]<r.times[2]&&r.times[2]>=1600&&r.times[2]<=2200)
   assert.equal(r.points.length,3)
   for(const [x,y,why] of r.points)assert(x>0&&x<1&&y>0&&y<.85&&why)
   const data=fs.readFileSync(__dirname+'/assets/paint/'+r.id+'.webp')
   assert.equal(data.subarray(8,12).toString(),'WEBP')
 }
})
test('Boss baseline, fixed cohort and unseen range replay with original ordered profiles, margins and early endings',()=>{
 const run=require('./verify/balance.cjs'),rows=require('./evidence/balance.json')
 assert.deepEqual(run(require('../static-pact/engine'),6000),rows.before)
 assert.equal(rows.before.home,243)
 for(const key of ['after','fresh']){
    const cohort=rows[key]
    assert.deepEqual(run(B,cohort.first),cohort)
    assert(cohort.home/720>=.4&&cohort.home/720<=.58)
    assert.equal(Object.keys(cohort.stats).length,9)
 }
})

