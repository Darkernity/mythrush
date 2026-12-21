'use strict'
const M=require('../instance-sample/instance'),D=require('./hash'),fs=require('fs'),A=require('assert/strict')
let input=[],expected=[]
function expect(fn){
  try{
    const u=fn(),s=M.stats(u),c=M.templates[u.id]
    return [M.hex(M.encode(u)),s.hp-c.hp,s.atk-c.atk,s.speed-c.speed,s.skillDelta].join(' ')
  }catch{return 'reject'}
}
function push(seed,source,misses,serial){
  input.push([M.hex(seed),source,misses,serial].join(' '))
  expected.push(expect(()=>M.derive(seed,{serial,source,misses})))
}
for(const v of require('../instance-sample/evidence/distribution.json').vectors)push(M.bytes(v.seed,32),v.source,v.misses,v.serial)
for(let k=1;k<=57;k++)push(D.H('pool'+k),2,0,String(k))
for(let i=0;i<20000;i++){
  const seed=D.H('MR2/rust/'+i),ctx={serial:String(i+1),source:i%2,misses:i%4}
  push(seed,ctx.source,ctx.misses,ctx.serial)
  const b=M.encode(M.derive(seed,ctx))
  b[seed[4]%12]^=1<<(seed[10]%8)
  input.push(M.hex(b));expected.push(expect(()=>M.decode(b)))
}
for(let j=0;j<5;j++){
  const w=[0,1,2,3].map(i=>M.limit-BigInt(i>=j)),b=Buffer.alloc(32)
  w[0]=w.reduce((a,c)=>a^c)
  w.forEach((v,i)=>b.writeBigUInt64LE(v,i*8))
  push(b,1,3,'18446744073709551615')
}
const tmp=fs.mkdtempSync(require('path').resolve('v2/.vectors-'))
const exec=require('child_process').execFileSync
let actual
try{
  exec(process.env.RUSTC||'rustc',['--edition=2021','-O','v2/instance.rs','-o',tmp+'/check'],{stdio:'inherit',env:{...process.env,TMPDIR:tmp}})
  fs.writeFileSync(tmp+'/in',input.join('\n')+'\n')
  const r=fs.openSync(tmp+'/in','r'),w=fs.openSync(tmp+'/out','w')
  try{exec(tmp+'/check',[],{stdio:[r,w,'inherit']})}finally{fs.closeSync(r);fs.closeSync(w)}
  actual=fs.readFileSync(tmp+'/out','utf8').trim().split('\n')
}finally{fs.rmSync(tmp,{recursive:true,force:true})}
A.equal(actual.length,expected.length)
expected.forEach((v,i)=>A.equal(actual[i],v,input[i]))
console.log(JSON.stringify({verdict:'PASS',tested:input.length,rejected:actual.filter(x=>x==='reject').length,vectors:input.slice(0,8).map((x,i)=>[x,actual[i]]),end:actual.slice(-5)},null,2))
