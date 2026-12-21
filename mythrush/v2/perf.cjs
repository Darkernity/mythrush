'use strict'
const {run,save}=require('../verify/browser.cjs')
const {summary,report}=require('./report.cjs')
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os')
const sha=file=>require('node:crypto').createHash('sha256').update(fs.readFileSync(file)).digest('hex')
const stamp=()=>new Date().toISOString()
const label=process.argv[2]
assert(['run-1','run-2'].includes(label),'Pass an explicit run name')
const dir='evidence-v2/'+label
assert(!fs.existsSync(dir),'Refusing to overwrite an existing run')
if(label==='run-2'){
  const earlier=JSON.parse(fs.readFileSync('evidence-v2/run-1/summary.json'))
  assert.equal(earlier.verdict,'FAIL')
  assert(['index.html','app.js','theater.js','style.css','v2/pack.js','v2/style.css','instance-sample/frames.js','effects.js','model.js'].some(f=>sha(f)!==earlier.hashes[f]))
  assert(fs.existsSync('evidence-v2/repair.md'))
}
const matrix=['desktop','mobile'].flatMap(v=>[
 ...['Q','G','Y','B','Kunpeng'].map(k=>[v,k,'High']),[v,'Q','Low'],[v,'Kunpeng','Low'],[v,'worldborn','High']
]).concat([['mobile','chain','High']])
const files=['index.html','app.js','theater.js','effects.js','v2/pack.js','v2/style.css','instance-sample/frames.js','style.css','atlas.js','model.js','cards.js','v2/engine.js','v2/market.js','v2/book.js','v2/hash.js','v2/session.js','v2/bot.js','v2/panels.js','instance-sample/instance.js','v2/bridge.js','roster.js','adapter.js',
  'layout.js','proof.js','proof.css',
  'verify/offline.c','verify/browser.cjs','v2/report.cjs','v2/perf.cjs','../fx-ult-b6/stage.js','../ui-rebuild-2026-12-16/PERF-GATE.md',
  ...fs.readdirSync('assets/paint').map(f=>'assets/paint/'+f),...fs.readdirSync('assets').filter(f=>/\.(png|jpg)$/.test(f)).map(f=>'assets/'+f)]
function environment() {
  const gl=document.createElement('canvas').getContext('webgl')
  const renderer=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
  const imgs=Object.values(parts).concat(Object.values(texts))
  const res={
    ua:navigator.userAgent,renderer,viewport:[innerWidth,innerHeight],dpr:devicePixelRatio,isolated:crossOriginIsolated,
    source:location.protocol,buffer:[canvas.width,canvas.height],scale,cssStage:[W*scale,H*scale],
    rims:document.querySelectorAll('.unit .rim').length,loaded:document.images.length,missing:[...document.images].filter(i=>!i.complete||!i.naturalWidth).map(i=>i.alt).concat(mythrush.missing()),
    paintAtlases:Atlas.length,impactLayers:Object.keys(Flourish.tiles).length,textures:imgs.length,bitmapFallback:imgs.filter(i=>i.fallback).map(i=>i.fallback),masks:masks.length,
    longTaskSupport:PerformanceObserver.supportedEntryTypes.includes('longtask')
  }
  gl.getExtension('WEBGL_lose_context')?.loseContext()
  return res
}
run(async({send,go,js,click,errors,warnings,flags})=>{
  const groups=[]
  const meta={run:label,started:stamp(),matrix,cpu:os.cpus()[0].model,cpus:os.availableParallelism(),flags,
    offlineIPC:process.env.OFFLINE_IPC==='1',hashes:Object.fromEntries(files.map(f=>[f,sha(f)]))}
  const metrics=async()=>Object.fromEntries((await send('Performance.getMetrics')).metrics
    .filter(x=>['LayoutCount','RecalcStyleCount','Timestamp','TaskDuration','ScriptDuration'].includes(x.name))
    .map(x=>[x.name,x.value]))
  const waitFor=async (key,phase)=>js(`(async()=>{
    const done=()=>document.body.dataset.${key}==='${phase}'
    if(!done())await new Promise(resolve=>{
      const watch=new MutationObserver(()=>{if(done()){watch.disconnect();resolve()}})
      watch.observe(document.body,{attributes:true,attributeFilter:['data-${key}']})
    })
    return mythrush.settle()
  })()`)
  await send('Performance.enable')
  for (const [view,scene,quality] of matrix) {
    const id=[view,scene,quality].join('-'), started=stamp()
    const battle=!['worldborn','chain'].includes(scene),chain=scene==='chain'
    const url='perf=1&quality='+quality+'&lab='+(battle?'fx&id='+({Q:3,G:18,Y:19,B:21,Kunpeng:6})[scene]:scene+'&seed='+(chain?32:84760))
    await go(view,url)
    const env=await js('('+environment.toString()+')()')
    assert(/HeadlessChrome\/156/.test(env.ua) && /ANGLE.*Vulkan.*SwiftShader/.test(env.renderer),env.renderer)
    assert(env.longTaskSupport)
    if(battle)assert.equal(env.rims,8)
    assert.deepEqual(env.missing,[])
    assert.deepEqual(env.bitmapFallback,[])
    if(!groups.length){
      fs.mkdirSync(dir)
      meta.ua=env.ua;meta.renderer=env.renderer
      save(dir+'/plan.json',meta)
      fs.mkdirSync(dir+'/source')
      for(const file of files.filter(f=>!f.startsWith('..')&&/\.(html|css|js|cjs|c)$/.test(f))){
        const dest=dir+'/source/'+file.replaceAll('/','-')
        fs.copyFileSync(file,dest)
        assert.equal(sha(dest),meta.hashes[file])
      }
    }
    await js('Promise.all([...document.images].map(i=>i.decode())).then(mythrush.settle)')
    const rounds=[]
    await js('meter.begin()')
    for(let i=0;i<7;i++){
      const r={index:i+1,segment:i<2?'warmup':'measured',first:i===0?0:rounds[i-1].end,clicks:[],before:await metrics()}
      async function input(selector) {
        const index=await js('meter.position()')
        const {x,y,text}=await click(selector)
        r.clicks.push({selector,index,x,y,text})
      }
      if(!battle&&i>0){await input('#reset');await waitFor('pack','sealed')}
      r.start=await metrics();r.action=await js('meter.position()')
      if(chain){
        for(let j=0;j<3;j++){
          await input(j?'#more':'#proceed')
          await waitFor('pack','opening')
          await waitFor('pack','done')
        }
      }
      await input(battle?'#demo':chain?'#more':'#proceed')
      await waitFor(battle?'play':'pack',battle?'casting':'opening')
      await waitFor(battle?'play':'pack','done')
      if(battle)r.hud=await js('Array.from({length:2},(_,s)=>Array.from({length:4},(_,k)=>+document.getElementById("hp"+s+k).textContent))')
      r.after=await metrics()
      r.state=await js('mythrush.snapshot()')
      r.end=await js('meter.position()')
      rounds.push(r)
    }
    const raw=await js('meter.end()')
    rounds.at(-1).end=raw.rows.length
    const g={id,view,scene,quality,url,started,ended:stamp(),env,errors:[...errors],warnings:[...warnings],rounds,...raw}
    save(dir+'/'+id+'.json',g,false)
    const result=summary(g)
    groups.push(result)
    const reportRow=report(dir,meta,groups,groups.length===matrix.length?g.ended:null)
    console.log(id,result.verdict,result.frames,result.raf,result.script,result.layout,'warm max',result.warmMax,'over',result.over33,'fails',result.failed)
    if(groups.length===matrix.length)console.log(reportRow.verdict,meta.started,g.ended)
  }
})
