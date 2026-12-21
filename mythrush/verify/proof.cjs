'use strict'
// Chromium mouse/touch input. static-browser fulfills local assets from disk
// and fails on external requests. Inspect the outbound links without following them.
const {run,save,views}=require('./static-browser.cjs')
const assert=require('node:assert/strict'),crypto=require('node:crypto')
const {current,verified:v}=require('../adapter')
const sha=buf=>crypto.createHash('sha256').update(buf).digest('hex')
function screenInfo(){
  const controls=[...document.querySelectorAll('button,summary,a')].filter(el=>el.checkVisibility({visibilityProperty:true}))
  const rect=el=>{
    const {x,y,width,height}=el.getBoundingClientRect()
    return {x,y,width,height}
  }
  const proof=document.querySelector('.proof')
  return {
    viewport:[innerWidth,innerHeight,devicePixelRatio],
    page:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],
    primary:controls.filter(el=>el.classList.contains('gold')).map(el=>el.id),
    controls:controls.map(el=>({label:el.innerText,...rect(el)})),
    images:[...document.querySelectorAll('#app .art')].map(el=>[el.alt,el.naturalWidth,el.naturalHeight,getComputedStyle(el).objectFit]),
    missing:mythrush.missing(),
    scroll:proof&&{width:proof.clientWidth,height:proof.clientHeight,contentWidth:proof.scrollWidth,contentHeight:proof.scrollHeight,top:proof.scrollTop},
    links:[...document.links].map(a=>({href:a.href,target:a.target,rel:a.rel})),
    text:document.body.innerText
  }
}
async function walk({go,js,until,click,coord,snap,errors,warnings,resources,send},device){
  const shots={},log=[]
  const waitView=view=>"document.body.dataset.view==='"+view+"'"
  const state=()=>js('mythrush.snapshot()')
  async function record(selector,point){
    const {view,phase,turn,archive}=await state()
    const edge=await js('document.getElementById("edge").innerText')
    assert.match(edge,/DEMO SEED · VRF PENDING \/ ER PENDING/)
    assert.deepEqual(await js('Connection.current'),current)
    const body=await js('document.body.innerText')
    assert.doesNotMatch(body,/\bLIVE\b|undefined|NaN/)
    if(view!=='proof')assert.doesNotMatch(body,/\bVERIFIED\b/)
    assert.equal(await js('document.getElementById("note").textContent'),'')
    log.push({selector,point,view,phase,edge,beat:turn?.beat,pulls:archive.pulls.length,seals:archive.seals})
  }
  async function tap(selector,condition){
    const point=await click(selector)
    if(condition)await until(condition)
    await js('mythrush.settle()')
    await record(selector,point)
  }
  async function capture(name){
    await js('Promise.all([...document.images].map(im=>im.decode())).then(mythrush.settle)')
    const info=shots[name]=await js('('+screenInfo.toString()+')()')
    const [width,height,scale]=views[device]
    assert.deepEqual(info.viewport,views[device])
    assert.deepEqual(info.page,[width,height])
    assert.deepEqual(info.primary,[name==='title'?'play':'home'])
    assert.deepEqual(info.missing,[])
    assert(info.images.every(([,w,h,fit])=>w&&h&&fit==='contain'))
    const detail=name==='accounts'||name==='signatures'
    for(const c of info.controls){
      assert(c.width>=44&&c.height>=44&&c.x>=0&&c.x+c.width<=width,JSON.stringify(c))
      if(!detail)assert(c.y>=0&&c.y+c.height<=height,JSON.stringify(c))
    }
    if(info.scroll){
      const s=info.scroll
      assert.equal(s.width,s.contentWidth)
      if(!detail)assert.equal(s.height,s.contentHeight,'collapsed proof should fit')
      else assert(s.top>0&&s.contentHeight>s.height)
    }
    const png=await snap('evidence/'+device+'-'+name+'.png')
    assert.equal(png.readUInt32BE(16),width*scale)
    assert.equal(png.readUInt32BE(20),height*scale)
    info.sha256=sha(png)
    return info
  }
  await go(device,'seed=7')
  const initial=await state()
  const before=await js('JSON.stringify(localStorage)')
  await record('start')
  const title=await capture('title')
  assert.match(title.text,/Devnet proof/)
  assert.equal(await js('document.querySelectorAll("#app button:disabled").length'),0)
  await tap('#rules','document.getElementById("modal").open')
  await tap('#close','!document.getElementById("modal").open')
  await tap('#quality','mythrush.snapshot().quality==="Low"')
  await tap('#quality','mythrush.snapshot().quality==="High"')
  for(const id of ['collection','ghost']){
    await tap('#'+id,waitView(id))
    await tap('#home',waitView('title'))
  }
  await tap('#proof',waitView('proof'))
  const proof=await capture('proof')
  assert.deepEqual(proof.links,Object.values(v.explorer).map(href=>({href,target:'_blank',rel:'noopener noreferrer'})))
  for(const i of [1,2,3])await coord(`.proofLinks a:nth-of-type(${i})`)
  for(const s of [v.label,'Side 0 won after 12 beats · 24 orders','Ticket 2170 / 2310','Hraesvelgr','Qinglong','2 stars',
    '6 L1 + 53 ER transactions · 1 VRF callback','One operator signed for both seats','THIS BROWSER · DEMO',
    'Per-transaction signing and the action bridge are PENDING','Private keys','Poison, fields, relics, interventions',
    'league counter book','choose_core','Keeper transfers were deployed but unused'])assert(proof.text.includes(s),s)
  for(const id of ['accounts','signatures']){
    const selector='#'+id+' summary',open='document.getElementById("'+id+'").open'
    await tap(selector,open)
    const start=id==='accounts'?'.proofTotals':selector
    await js(`document.querySelector("${start}").scrollIntoView({block:"start"});mythrush.settle()`)
    const detail=await capture(id)
    const values=id==='accounts'?[v.program,v.match.pda,v.pack.pda,v.keeper.pda,v.matchSha,v.match.history_hash]:v.signatures.map(s=>s.signature)
    assert.deepEqual(await js(`[...document.querySelectorAll("#${id} dd code")].map(el=>el.textContent)`),values)
    for(const value of values)assert(detail.text.includes(value),value)
    await tap(selector,'!'+open)
  }
  await tap('#home',waitView('title'))
  assert.deepEqual(await state(),initial)
  assert.equal(await js('document.activeElement.id'),'proof')
  assert.equal(await js('JSON.stringify(localStorage)'),before)
  await tap('#play',waitView('pack'))
  await tap('#proceed',"document.body.dataset.pack==='opening'")
  await until("document.body.dataset.pack==='done'")
  await tap('#proceed',waitView('draft'))
  await tap('#offer-3',"document.getElementById('offer-3').matches('.selected')")
  await tap('#buy','mythrush.snapshot().turn.teams[0][0]?.[0]===3')
  await tap('#lock',waitView('read'))
  await tap('#ready',waitView('battle'))
  await tap('#cast',waitView('casting'))
  await until(waitView('battle')+'&&mythrush.snapshot().turn.beat===1')
  await record('beat resolved')
  const end=await state()
  assert.equal(end.archive.pulls.length,1)
  assert.equal(end.archive.pulls[0].id,2)
  const landscape=[]
  if(device==='mobile'){
    await go(device,'seed=7')
    for(const [width,height] of [[844,390],[667,375],[568,320]]){
      await send('Emulation.setDeviceMetricsOverride',{mobile:true,width,height,deviceScaleFactor:2})
      await js('mythrush.settle()')
      const controls=(await js('('+screenInfo.toString()+')()')).controls
      for(const c of controls)assert(c.x>=0&&c.y>=0&&c.x+c.width<=width&&c.y+c.height<=height,JSON.stringify(c))
      for(const id of ['rules','quality','play','collection','ghost','proof'])await coord('#'+id)
      landscape.push({width,height,controls})
      await tap('#proof',waitView('proof'))
      await tap('#home',waitView('title'))
    }
  }
  assert.deepEqual(errors,[])
  assert(resources.some(r=>r.relative==='mythrush/proof.js'))
  save('evidence/'+device+'-proof.json',{device,mode:'Static CDP. Local files only. External links inspected without navigation.',
    input:device==='mobile'?'touch':'mouse',shots,log,initial,end,landscape,errors,warnings,localResources:new Set(resources.map(r=>r.relative)).size})
  console.log(device,log.map(l=>l.view).join(' > '),'beat',end.turn.beat,'errors',errors.length,'warnings',warnings.length)
}
;(async()=>{for(const device of Object.keys(views))await run(api=>walk(api,device))})()
