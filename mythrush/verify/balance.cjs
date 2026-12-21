// Same ordered profile rotation as static-pact/tools/matrix.cjs.
const B=require('../engine'),old=require('../../static-pact/engine'),{save}=require('./browser.cjs')
function run(api,first){
  const stats={},games=[]
  for(let i=0;i<720;i++){
    const p=B.profiles[i%3],q=B.profiles[Math.floor(i/3)%3],seed=first+i
    const g=api.auto(seed,p,q),row=stats[p+' vs '+q]??={home:0,boss:0}
    row[g.winner?'boss':'home']++
    games.push([seed,g.winner,g.beat,...g.sides.map(api.value)])
  }
  const home=games.filter(r=>!r[1]).length
  return {first,last:first+719,home,boss:720-home,early:games.filter(r=>r[2]<12).length,stats,games}
}
if(require.main===module){
  const out={before:run(old,6000),after:run(B,6000),fresh:run(B,16000),rules:B.rules}
  save('evidence/balance.json',out)
  for(let k of ['before','after','fresh'])console.log(k,out[k].home,out[k].boss)
}
module.exports=run
