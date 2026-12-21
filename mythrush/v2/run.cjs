'use strict'
const fs=require('fs'),cp=require('child_process'),zlib=require('zlib'),assert=require('assert/strict')
const {cells,opening,play}=require('./sim.cjs'),S=require('./session'),A=require('./policies.cjs'),B=require('./engine')
const [domain,size,label,worker,filter]=process.argv.slice(2),N=+size
const dir='evidence-v2/balance/'+label+'/',formal=domain.startsWith('eval'),workers=4
const save=(file,v)=>fs.writeFileSync(dir+file,typeof v==='string'?v:JSON.stringify(v,null,2)+'\n')
const tests=cells.filter(c=>!filter||new RegExp(filter).test(c.id))
if(formal)assert.equal(N,10000)
function evaluate(cell){
  let total=0,sum2=0,draws=0,attempts=0,beats=0,openingWins=0,examples=0,paired=0
  const score=[0,0],species=Array.from({length:22},()=>[0,0]),casts=[0,0],guards=[0,0],cost=[0,0]
  const raw=Buffer.alloc(N*2)
  const compare=cell.id.endsWith('b')?cells.find(x=>x.id===cell.id.replace('b','a')):null
  for(let n=0;n<N;n++){
    const o=opening(cell,n,domain)
    const pair=[]
    attempts+=o.attempts
    for(const f of [0,1]){
      let a
      try{a=play(cell,o,f)}catch(e){console.error(cell,n,f,o.keys,e.message);throw e}
      if(a.score===.5)draws++
      if(a.score===1)openingWins++
      raw[n*2+f]=a.score*2
      pair.push(a.score);score[f]+=a.score;beats+=a.beats
      for(let j=0;j<2;j++){casts[j]+=a.casts[j];guards[j]+=a.guards[j];cost[j]+=a.cost[j]}
    }
    const x=(pair[0]+pair[1])/2
    total+=x;sum2+=x*x;species[o.id][0]+=x;species[o.id][1]++
    function specimen(c,flip,tag){
      const replay=play(c,o,flip,true)
      const code=S.ghost(replay.g)
      const again=S.replay(code)
      assert.equal(again.head,replay.g.head)
      const expected=play(c,o,flip)
      assert.equal(replay.score,expected.score)
      assert.equal(replay.beats,expected.beats)
      save(tag+'.bp3',code);examples++
    }
    if(formal){
      if(n===0)specimen(cell,0,cell.id+'-first')
      if(n<8){
        const a=play(cell,o,1,true),b=play(cell,o,1,true,true)
        assert.deepEqual(a.g.log,b.g.log)
      }
      if((cell.stress||compare)&&paired<20){
        const base=compare?[0,1].map(f=>play(compare,o,f).score):[]
        if(compare?base[0]+base[1]===2&&x===0:x===1){
          for(const f of [0,1]){
            const name=cell.id+'-'+n+'-'+f
            specimen(cell,f,name)
            if(compare)specimen(compare,f,name+'-blind')
          }
          paired++
        }
      }
    }
  }
  fs.writeFileSync(dir+cell.id+'.bin.gz',zlib.gzipSync(raw))
  const mu=total/N,ci=196*Math.sqrt(Math.max(0,(sum2-N*mu*mu)/(N-1)/N))
  const range=[mu*100-ci,mu*100+ci]
  const pass=!cell.range||range[0]>=cell.range[0]&&range[1]<=cell.range[1]
  const row={...cell,N,mean:mu*100,interval:range,score:score.map(v=>100*v/N),wins:openingWins,draws,beats,casts,guards,cost:cost.map(c=>c/(2*N)),species,attempts,
    validRate:attempts?4*N/attempts:null,examples,paired,illegal:0,timeouts:0,noTeam:0,verdict:pass&&(!formal||!compare||paired===20)?'PASS':'FAIL'}
  save(cell.id+'.json',row)
  console.log(cell.id,cell.x,cell.y,row.mean.toFixed(2),row.verdict)
}
if(worker!=='main'){
  for(const [i,c] of tests.entries())if(i%workers===Number(worker))evaluate(c)
}else{
  fs.mkdirSync(dir)
  const files=['v2/engine.js','v2/market.js','v2/hash.js','v2/session.js','v2/bot.js','v2/policies.cjs','v2/sim.cjs','v2/run.cjs','instance-sample/instance.js','instance-sample/DESIGN.md','cards.js']
  const hashes=files.map(f=>require('node:crypto').hash('sha256',fs.readFileSync(f))+'  '+f+'\n').join('')
  save('frozen.sha256',hashes)
  const utc=()=>new Date().toISOString()
  const started=utc()
  save('plan.json',{started,domain,N,params:A.params,rules:B.rules,cells:tests})
  for(const file of files)fs.copyFileSync(file,dir+'source-'+file.replaceAll('/','-'))
  let alive=workers
  for(let i=0;i<workers;i++){
    new (require('node:worker_threads').Worker)(__filename,{argv:[domain,size,label,String(i),filter||'']}).on('exit',code=>{
      if(code!==0)process.exitCode=1
      if(!--alive&&!process.exitCode){
        const rows=tests.map(c=>JSON.parse(fs.readFileSync(dir+c.id+'.json')))
        const matrix=A.styles.map(name=>{
          const vs=rows.filter(c=>c.matrix&&[c.x,c.y].includes(name)).map(c=>[c.x===name?c.y:c.x,c.x===name?c.mean:100-c.mean])
          const mean=vs.reduce((n,[,score])=>n+score,0)/vs.length
          const worst=Math.min(...vs.map(x=>x[1]))
          return {name,vs:Object.fromEntries(vs),mean,worst,pass:mean<=58&&worst<=47}
        })
        const drops=A.fixed.map((_,j)=>rows.find(r=>r.fixed===j)?.mean-rows.find(r=>r.fixed===j&&r.id.endsWith('b'))?.mean)
        const fail=rows.filter(c=>c.verdict==='FAIL').map(c=>c.id)
        const verdict=fail.length||matrix.some(c=>!c.pass)||drops.some(n=>n<15)?'FAIL':'PASS'
        save('summary.json',{domain,N,started,ended:utc(),rows,matrix,drops,fail,verdict})
        console.table(matrix.map(({name,mean,worst,pass})=>({name,mean,worst,pass})))
        console.log({fail,drops,verdict})
      }
    })
  }
}
