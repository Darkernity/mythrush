'use strict'
// Synchronous SHA-256 for identical reducer logs in a file tab and Node.
// Inputs here are short domain strings or byte buffers, never numbers coerced to text.
const Digest=(()=>{
  const utf=new TextEncoder()
  const bytes=x=>typeof x==='string'?utf.encode(x):x
  const hex=x=>Array.from(x,a=>a.toString(16).padStart(2,'0')).join('')
  const concat=(...chunks)=>{
    const a=chunks.map(bytes),b=new Uint8Array(a.reduce((n,c)=>n+c.length,0))
    let j=0
    for(const c of a){b.set(c,j);j+=c.length}
    return b
  }
  const r=(x,n)=>x>>>n|x<<(32-n)
  const k=[],init=[]
  for(let p=2;k.length<64;p++){
    let j=2
    while(j*j<=p&&p%j)j++
    if(j*j<=p)continue
    k.push(Math.cbrt(p)*4294967296|0)
    if(init.length<8)init.push(Math.sqrt(p)*4294967296|0)
  }
  function pure(input){
    const b=bytes(input),data=new Uint8Array((b.length+72)&~63),view=new DataView(data.buffer)
    data.set(b);data[b.length]=128
    view.setUint32(data.length-4,8*b.length)
    const h=init.slice(),w=new Int32Array(64)
    for(let i=0;i<data.length;i+=64){
      let [a,b,c,d,e,f,g,z]=h
      for(let j=0;j<64;j++){
        let x=w[j-15],y=w[j-2]
        w[j]=j<16?view.getInt32(i+4*j):w[j-16]+(r(x,7)^r(x,18)^x>>>3)+w[j-7]+(r(y,17)^r(y,19)^y>>>10)
        const t=z+(r(e,6)^r(e,11)^r(e,25))+(e&f^~e&g)+k[j]+w[j]
        const u=(r(a,2)^r(a,13)^r(a,22))+(a&b^a&c^b&c)
        z=g;g=f;f=e;e=d+t|0;d=c;c=b;b=a;a=t+u|0
      }
      const v=[a,b,c,d,e,f,g,z]
      for(let j=0;j<8;j++)h[j]=h[j]+v[j]|0
    }
    h.forEach((x,i)=>view.setInt32(i*4,x))
    return data.slice(0,32)
  }
  const native=typeof module==='undefined'?null:require('node:crypto').hash
  const sha=native?x=>native('sha256',x,'buffer'):pure
  const H=(...x)=>sha(x.length===1?x[0]:concat(...x))
  const hash=(...x)=>hex(H(...x))
  return {hash,H,pure,concat}
})()
if(typeof module!=='undefined')module.exports=Digest
