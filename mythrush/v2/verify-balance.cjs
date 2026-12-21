'use strict'
const fs=require('fs'),a=require('assert/strict'),z=require('zlib')
const B=require('./engine'),S=require('./session'),R=require('./bot'),A=require('./policies.cjs')
const {cells,opening,play}=require('./sim.cjs')
const prefix='evidence-v2/balance/',base=prefix+'eval/',v=JSON.parse(fs.readFileSync(base+'summary.json'))
const out=prefix+'checks/'
fs.mkdirSync(out,{recursive:true})
const data={},scores={}
const pct=r=>100*r.reduce((x,y)=>x+y,0)/r.length
function interval(r){
  const m=pct(r),w=196*Math.sqrt(r.reduce((x,y)=>x+(y-m/100)**2,0)/(r.length-1)/r.length)
  return {mean:m,interval:[m-w,m+w]}
}
const verify=(o,lo,hi)=>a.ok(o.interval[0]>=lo&&o.interval[1]<=hi,JSON.stringify(o))
for(const r of v.rows){
  const raw=z.gunzipSync(fs.readFileSync(base+r.id+'.bin.gz'))
  a.equal(raw.length,20000)
  const pairs=scores[r.id]=Array.from({length:10000},(_,i)=>(raw[i*2]+raw[i*2+1])/4)
  a.equal(raw.filter(x=>x===2).length,r.wins)
  a.equal(raw.filter(x=>x===1).length,r.draws)
  a.ok(Math.abs(pct(pairs)-r.mean)<1e-8)
  a.equal(r.illegal+r.noTeam+r.timeouts,0)
  if(r.range)verify(interval(pairs),...r.range)
  if(r.id==='5-3'){
    data.mirror=[0,1].map(j=>interval(pairs.map((_,i)=>(raw[2*i+j]+2-raw[2*i+1-j])/4)))
    data.mirror.forEach(o=>verify(o,48,52))
  }
}
data.drops=[1,2,3].map(i=>{
  const d=interval(scores['7-'+i+'a'].map((v,j)=>v-scores['7-'+i+'b'][j]))
  verify(d,15,100)
  return d
})
a.ok(v.matrix.every(m=>m.worst<=47&&m.mean<=58))
data.replayed=0
for(const file of fs.readdirSync(base).filter(f=>f.endsWith('.bp3'))){
  const g=S.replay(fs.readFileSync(base+file,'utf8'))
  a.equal(g.phase,'end');data.replayed++
}
data.examples=[]
for(const id of ['3-1','3-2','7-1b','7-2b','7-3b']){
  const c=cells.find(x=>x.id===id),stress=c.stress
  const other=stress?null:cells.find(x=>x.id===id.slice(0,-1)+'a')
  const n=scores[id].findIndex((v,j)=>stress?v===0:v===1&&scores[other.id][j]===0)
  a.ok(n>=0,id)
  const o=opening(c,n,'eval')
  for(const t of [c,other].filter(Boolean))for(const f of [0,1]){
    const file=t.id+'-reverse-'+n+'-'+f+'.bp3'
    const {g}=play(t,o,f,true),code=S.ghost(g)
    a.equal(S.replay(code).head,g.head)
    fs.writeFileSync(out+file,code)
    data.examples.push({file,score:g.sides.map(B.value),winner:g.winner})
  }
}
data.budgets=[]
for(const id of ['3-1','3-2']){
  let valid=0,min=Infinity,max=0
  const cell=cells.find(c=>c.id===id)
  for(let i=0;i<10000;i++){
    const o=opening(cell,i,'eval'),p=o.carry.map((t,j)=>t.concat(o.keys[j].filter(k=>k<57).map(k=>o.pool[k])))
    for(const u of p[0]){
      const b=p[1].find(x=>x.id===u.id),d=6+b.q-u.q
      a.ok(u.tier===0&&b.tier===3&&d>0)
      min=Math.min(min,d);max=Math.max(max,d);valid++
    }
  }
  data.budgets.push({id,min,max,valid})
}
data.sample=[]
for(const flip of [0,1]){
  const file='3-1-1-'+flip+'.bp3',g=S.replay(fs.readFileSync(base+file,'utf8'))
  const rev=S.review(g)
  data.sample.push({file,winner:g.winner,score:g.sides.map(B.value),round1:g.bills[0].map(p=>p.team.map(([id,s,k])=>{
    const u=g.cards[k];return {id,name:B.C[id].name,q:u.q,tier:u.tier,budget:B.M.stats(u).budget}
  })),rival:rev.counts,pivot:rev.pivot.n,branches:rev.branches})
}
const witness=[],found=new Set()
let hidden=0
for(const file of ['desktop-match.bp3','mobile-match.bp3']){
  S.replay(fs.readFileSync('evidence-v2/'+file,'utf8'),(g,op)=>{
    if(op!=='resolve')return
    for(const s of [0,1])for(const name of [...A.styles,'Read','Blind','Random']){
      const secret=(first,plan,salt)=>JSON.stringify(A.choose(R.view({...g,first,plan,salt}),s,name,A.stream(47211)))
      a.equal(secret(0,{kind:'Guard'},'00'.repeat(32)),secret(1,{kind:'Skill',hold:true},'ff'.repeat(32)))
      hidden++
    }
    const [own,rival]=[B.legal(g,0),B.legal(g,1)]
    if(own.length<3||rival.length<3)return
    const matrix=rival.map(other=>{
      const scores=own.map(move=>{
        const log=B.resolve(B.copy(g),[move,other])
        return log.after[0].value-log.after[1].value
      })
      const best=[...new Set(own.filter((_,i)=>scores[i]===Math.max(...scores)).map(B.pace))]
      return {other,scores,best}
    })
    if(new Set(matrix.filter(r=>r.best.length===1).map(r=>r.best[0])).size<2)return
    const punish=[]
    for(const row of matrix){
      const pace=B.pace(row.other)
      if(row.best.length===1&&row.best[0]===(pace+2)%3){
        punish.push(pace);found.add(pace)
      }
    }
    if(punish.length)witness.push({file,beat:g.beat+1,punish,own,matrix})
  })
}
a.equal(found.size,3)
data.hidden=hidden;data.reachable=witness
data.verdict='PASS'
fs.writeFileSync(out+'summary.json',JSON.stringify(data,null,2)+'\n')
console.log({verdict:data.verdict,replayed:data.replayed,hidden,witness:witness.length,mirror:data.mirror,drops:data.drops})

