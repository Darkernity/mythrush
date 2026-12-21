const {run,save}=require('../verify/browser.cjs')
const fs=require('node:fs'), assert=require('node:assert/strict')
const sha=buf=>require('node:crypto').createHash('sha256').update(buf).digest('hex')
function diff(a,b) {
  assert.equal(a.length,b.length)
  let pixels=0
  for(let k=0;k<a.length;k+=4)if(a.readUInt32LE(k)!==b.readUInt32LE(k))pixels++
  return pixels
}
assert.equal(diff(Buffer.alloc(12),Buffer.from('0000000001ff000000000001','hex')),2)
const base='../fx-ult-b6/'
function hashes(){
  const frozen=JSON.parse(fs.readFileSync(base+'evidence/frozen.json')).map(({file,b6,bytes})=>{
    const actual=fs.readFileSync(base+file)
    assert.equal(actual.length,bytes,file)
    assert.equal(sha(actual),b6,file)
    return {file,bytes,hash:sha(actual),expected:b6}
  })
  assert.equal(frozen.length,80)
  save('evidence-v2/frozen.json',frozen)
}

hashes()
run(async({go,js,click,errors})=>{
  const groups=[]
  const meta='({W,H,scale,src,dst,aid,origin,partner,victim,low,portrait,reverse,buffer:[canvas.width,canvas.height],masks:masks.map(({top,left,right,bottom})=>({top,left,right,bottom}))})'
  async function read(expr) {
    const raw=await js(`(async()=>{${expr};
      const rgba=c.getImageData(0,0,canvas.width,canvas.height).data
      const zip=new Blob([rgba]).stream().pipeThrough(new CompressionStream('deflate'))
      const blob=await new Response(zip).blob()
      return new Promise(ok=>{const f=new FileReader();f.onload=()=>ok(f.result.split(',')[1]);f.readAsDataURL(blob)})
    })()`)
    return require('node:zlib').inflateSync(Buffer.from(raw,'base64'))
  }
  for(const view of ['desktop','mobile'])for(const quality of ['high','low'])for(const [letter,id] of Object.entries({Q:3,G:18,Y:19,B:21})){
    const parityView=view==='desktop'?[1280,800,1]:[390,788,2]
    await go(parityView,'beast='+letter+'&quality='+quality+'&ms=0',true)
    await js('results=()=>{};seek(0);true')
    const times=await js('[340,Math.floor((act.launch+act.hit)/2),act.hit-20,act.hit,act.hit+act.stop-15,act.react+120,act.fade+110,act.end]')
    const before=await js(meta), frames=[]
    for(const t of times)frames.push(await read('seek('+t+')'))
    await go(view,'lab=fx&inspect=1&id='+id+'&quality='+quality)
    await click('#demo')
    await js("mythrush.settle()")
    const after=await js(meta)
    assert.deepEqual(after,before)
    const results=[]
    for(const [i,t] of times.entries()){
      const b=await read('studio.at('+t+')')
      assert.equal(b.length,before.buffer[0]*before.buffer[1]*4)
      const a=frames[i],pixels=diff(a,b)
      results.push({ms:t,b6:sha(a),page:sha(b),pixels,total:b.length/4})
    }
    assert(new Set(results.map(x=>x.b6)).size>=7)
    console.log(view,quality,before.buffer,results.map(x=>x.pixels))
    groups.push({letter,view,quality,parityView,before,after,results})
    save('evidence-v2/fxcheck.json',{method:'Full canvas RGBA. Suppress B6 results() on both pages. Keep dim, masks and side branches. HTML numbers excluded.',groups,errors})
  }
  assert(groups.every(g=>g.results.every(r=>!r.pixels)))
})
