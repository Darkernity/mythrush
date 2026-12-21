'use strict'
const {run,save}=require('../verify/browser.cjs')
const a=require('assert/strict')
const P='evidence-v2/'
run(async({go,js,click,errors,until,snap})=>{
  await go('mobile','')
  const checks=await js(`(async()=>{
    const key='mythrush.v1',source=JSON.stringify({archive:{misses:3,pulls:[{id:2},{id:1}]},code:'BP2.readonly'})
    localStorage.setItem(key,source)
    const first=await BookV2.load(),second=await BookV2.load()
    const initial=structuredClone(first.data.archive)
    const r=BookV2.receipt(first.data.archive,Digest.H('idb test'))
    await first.claim(r)
    let error
    try{await second.claim(r)}catch(e){error=e.message}
    const third=await BookV2.load()
    const db=await BookV2.openDB()
    await BookV2.write(db,1,{...third.data,revision:2,archive:{...third.data.archive,misses:3}},'profile')
    const bad=await BookV2.load()
    return {initial,history:first.history,preserved:localStorage.getItem(key)===source,error,revision:third.data.revision,
      confirmed:third.data.archive.pulls[0].record===r.record,corrupt:!bad.shared&&JSON.parse(bad.bad).revision===2}
  })()`)
  a.deepEqual(checks.initial,{pulls:[],misses:0,seals:4,discoveries:[]})
  a.deepEqual(checks.history[0].cards,[2,1])
  a.match(checks.error,/Save conflict/);a.equal(checks.revision,1)
  a.ok(checks.confirmed&&checks.preserved&&checks.corrupt)
  const shots=[]
  for(const view of ['desktop','mobile']){
    for(const [k,id] of Object.entries({Q:3,G:18,Y:19,B:21})){
      await go(view,'lab=fx&inspect=1&id='+id)
      await click('#demo')
      await js('studio.at(mythrush.snapshot().fx.hit);mythrush.settle()')
      const name=view+'-hit-'+k
      await snap(P+name+'.png')
      shots.push({name,hit:await js('mythrush.snapshot().fx.hit')})
    }
    await go(view,'lab=film&inspect=1&seed=84760')
    await click('#rules');await js('mythrush.settle()');await snap(P+view+'-help.png');await click('#close')
    await click('#play');await js('mythrush.settle()');await click('#proceed')
    await until('document.body.dataset.pack==="opening"')
    for(const [tag,t] of [['crack',754],['burst',978]]){
      await js('studio.at('+t+');mythrush.settle()')
      const name=view+'-'+tag
      await snap(P+name+'.png');shots.push({name,t})
    }
  }
  a.deepEqual(errors,[])
  save(P+'browser-check.json',{checks,shots,errors})
})
