const {cells,opening,play}=require('./sim.cjs')
const S=require('./session')
for(const c of cells)for(let i=0;i<8;i++){
 const o=opening(c,i,'train')
 for(const f of [0,1])try{
 const a=play(c,o,f),b=play(c,o,f,true)
 if(a.score!==b.score)throw Error("Divergence")
 if(i===0)S.replay(S.ghost(b.g))
 }catch(e){console.log(c,i,f,o.keys);throw e}
}
console.log('All cells can replay')
