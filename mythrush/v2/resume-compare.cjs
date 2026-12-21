'use strict'
// Resume the same-seed post-fix comparison only. Never changes the first eval.
const fs=require('node:fs'),a=require('node:assert/strict')
const {Worker}=require('node:worker_threads')
const {cells}=require('./sim.cjs'),names=require('./policies.cjs')
const dir='evidence-v2/balance/eval-final/'
const read=f=>JSON.parse(fs.readFileSync(dir+f))
const plan=read('plan.json')
a.equal(plan.domain,'eval')
a.deepEqual(plan.cells,cells)
a.ok(!fs.existsSync(dir+'summary.json'))
const missing=cells.filter(c=>!fs.existsSync(dir+c.id+'.json')).map(c=>c.id)
const incomplete='evidence-v2/diagnostics/compare-interrupted/'
fs.mkdirSync(incomplete,{recursive:true})
for(const f of fs.readdirSync(dir)){
  if(missing.some(id=>f.startsWith(id+'-')||f.startsWith(id+'.')))fs.renameSync(dir+f,incomplete+f)
}
const now=()=>new Date().toISOString()
fs.writeFileSync(incomplete+'resume.json',JSON.stringify({exit:143,started:plan.started,resumed:now(),missing},null,2))
const filter='^('+missing.join('|')+')$'
Promise.all([0,1,2,3].map(i=>new Promise((resolve,reject)=>{
  const w=new Worker(require.resolve('./run.cjs'),{argv:['eval','10000','eval-final',String(i),filter]})
  w.on('error',reject);w.on('exit',code=>code?reject(Error('Worker '+code)):resolve())
}))).then(()=>{
  const rows=cells.map(c=>read(c.id+'.json'))
  const matrix=names.styles.map(name=>{
    const vs=rows.filter(c=>c.matrix&&[c.x,c.y].includes(name)).map(c=>[c.x===name?c.y:c.x,c.x===name?c.mean:100-c.mean])
    a.equal(vs.length,10)
    const mean=vs.reduce((n,[,score])=>n+score,0)/vs.length,worst=Math.min(...vs.map(x=>x[1]))
    return {name,vs:Object.fromEntries(vs),mean,worst,pass:mean<=58&&worst<=47}
  })
  const drops=names.fixed.map((_,j)=>rows.find(r=>r.fixed===j).mean-rows.find(r=>r.fixed===j&&r.id.endsWith('b')).mean)
  const fail=rows.filter(c=>c.verdict==='FAIL').map(c=>c.id)
  const verdict=fail.length||matrix.some(c=>!c.pass)||drops.some(n=>n<15)?'FAIL':'PASS'
  fs.writeFileSync(dir+'summary.json',JSON.stringify({domain:plan.domain,N:plan.N,started:plan.started,ended:now(),rows,matrix,drops,fail,verdict},null,2)+'\n')
  console.log({fail,drops,verdict})
})
