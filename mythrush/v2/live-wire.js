'use strict'
// The browser builds its own one-instruction legacy message. It never signs a server blob.
const LiveWire=((D,M)=>{
  const P='FsYXDDyDdS3qj3Nj6rMj7xV2brXfnBUkCMQqN4x9dh5c'
  const OP='63yPyoC79kQNisR4dBPJNS8Gc9pANCXDzESeFVTPrH2u'
  const Q='5hBR571xnXppuCPveTrctfTU7tJLSN94nq7kv7FRK5Tc',V='Vrf1RNUjXmQGjmQrQLvJHs9SNkvDJEsRVFPkfSQUwGz'
  const SYS='11111111111111111111111111111111',SLOTS='SysvarS1otHashes111111111111111111111111111'
  const A='123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
  const check=(x,reason)=>{if(!x)throw Error(reason)}
  function b58(b){
    let n=0n,s='',prefix=''
    for(const x of b){if(!n&&!x)prefix+='1';n=n*256n+BigInt(x)}
    while(n){s=A[Number(n%58n)]+s;n/=58n}
    return prefix+s
  }
  function un58(s,size=32){
    check(typeof s==='string' && s.length>0 && s.length<=size*2,'Invalid base58 length')
    const b=new Uint8Array(size)
    let n=0n
    for(const c of s){const i=A.indexOf(c);check(i>=0,'Invalid base58');n=58n*n+BigInt(i)}
    for(let i=size-1;i>=0;i--){b[i]=Number(n&255n);n>>=8n}
    check(!n&&b58(b)===s,'Invalid base58 width')
    return b
  }
  const u32=n=>{check(Number.isInteger(n)&&n>=0&&n<=4294967295,'Invalid u32');return Uint8Array.of(n,n>>>8,n>>>16,n>>>24)}
  const disc=(name,domain='global')=>D.H(domain+':'+name).slice(0,8)
  function valid(cmd){
    check(Array.isArray(cmd)&&cmd.length===3&&cmd.every(x=>Number.isInteger(x)&&x>=0&&x<=255),'Invalid command')
    const [op,a,b]=cmd
    check((op===0&&!a&&!b)||(op===1&&a>=58&&a<=61&&!b)||(op===2&&a>=1&&a<=57&&b<4)||
      (op===3&&a<4&&!b)||(op===4&&a<4&&b<4&&a!==b)||([5,6].includes(op)&&!a&&!b)||
      (op===8&&a<=4&&b<=1&&!(b&&[1,4].includes(a))),'Command outside session scope')
  }
  const data=(seq,cmd,proof=new Uint8Array(32))=>cmd[0]===0?D.concat(disc('request_pack'),u32(seq)):
    D.concat(disc('act'),u32(seq),Uint8Array.from(cmd),proof)
  function message({admin,player,game,identity},blockhash,seq,cmd){
    valid(cmd)
    const pack=cmd[0]===0
    const accounts=pack?[admin,player,game,Q,identity,V,SLOTS,SYS]:[player,game]
    const sort=xs=>xs.sort((a,b)=>a.localeCompare(b,'en',{caseFirst:'lower'}))
    const ro=sort(pack?[identity,V,SLOTS,SYS,P]:[P])
    const keys=[admin,player,...sort(pack?[game,Q]:[game]),...ro]
    check(new Set(keys).size===keys.length,'Account alias')
    const bytes=data(seq,cmd)
    return D.concat(Uint8Array.of(2,1,ro.length,keys.length),...keys.map(k=>un58(k)),un58(blockhash),
      Uint8Array.of(1,keys.indexOf(P),accounts.length,...accounts.map(k=>keys.indexOf(k)),bytes.length),bytes)
  }
  const challenge=(admin,game,player)=>D.H('MR2/join/',un58(P),un58(admin),un58(game),un58(player))
  async function sign(privateKey,bytes){return b58(new Uint8Array(await crypto.subtle.sign('Ed25519',privateKey,bytes)))}
  function decode(b,keeper=false){
    let i=0
    check(b instanceof Uint8Array&&b.length===(keeper?122:632),'Wrong account size')
    const v=new DataView(b.buffer,b.byteOffset,b.length)
    const bytes=n=>b.slice(i,i+=n),hex=n=>M.hex(bytes(n)),key=()=>b58(bytes(32))
    const num=(fn,w)=>()=>{const x=Number(v[fn](i,true));i+=w;return x}
    const u=num('getUint8',1),d=num('getUint32',4),t=num('getBigInt64',8),w=num('getUint16',2),s=num('getInt16',2)
    const arr=(n,f=u)=>Array.from({length:n},()=>f())
    check(hex(8)===M.hex(disc(keeper?'KeeperV2':'MatchV2','account')),'Wrong account discriminator')
    const m=keeper?{game:key(),player:key(),matchId:d(),card:hex(12),stars:u(),winner:u(),history:hex(32)}:{
      admin:key(),player:key(),matchId:d(),expires:t(),seq:d(),history:hex(32),phase:u(),deadline:t(),beat:u(),winner:u(),
      pending:u(),seals:u(),pulls:u(),misses:u(),refunded:u(),random:arr(4,()=>hex(32)),prints:arr(4,()=>hex(12)),
      stock:arr(22),gold:arr(2),ember:arr(2),free:arr(2),pieces:arr(8,()=>arr(3)),cards:arr(8,()=>hex(12)),
      paid:arr(8),stars:arr(8),hp:arr(8,w),max:arr(8,w),attack:arr(8,s),speed:arr(8,s),shield:arr(8),energy:arr(8),
      cd:arr(8),used:arr(8),gate:arr(2,w),marks:arr(4),charge:arr(8),botLock:hex(32),order:arr(2),last:arr(4),first:u(),initiative:arr(2,s),edge:u()
    }
    check(i===b.length,'Layout mismatch')
    if(!keeper){
      check(m.pulls<=4 && m.misses<=3 && m.pending<=1 && m.pulls+m.seals+m.pending===4 && m.phase<=4 && m.beat<=12,'Invalid account state')
      let misses=0
      for(let j=0;j<m.pulls;j++){
        const p=M.derive(M.bytes(m.random[j],32),{source:0,serial:String(j+1),misses})
        check(M.hex(M.encode(p))===m.prints[j],'VRF print mismatch')
        misses=M.nextMiss(p)
      }
      check(misses===m.misses,'Pity mismatch')
    }
    return m
  }
  const card=hex=>M.decode(M.bytes(hex,12))
  function pool(g){
    const seed=M.bytes(g.random[0],32)
    return Array.from({length:57},(_,j)=>M.derive(D.H('MR2/market/',seed,Uint8Array.of(j+1)),{source:2,serial:String(j+1),misses:0}))
  }
  function price(g,p){
    const c=M.templates[p.id]
    return c.cost_g+M.fees[p.tier]+(p.source===2?2*(c.supply-g.stock[p.id])-1:-2)
  }
  // 10g covers the most expensive first copy of an untouched species.
  function room(g,price,change=0){
    const slots=g.stars.slice(0,4).filter(x=>!x).length
    return g.gold[0]-price>=10*(slots+change)
  }
  function swappable(g,a,b){
    const free=!g.free[0]&&[a,b].some(i=>g.stars[i]&&card(g.cards[i]).tier>=2)
    return a!==b&&(g.stars[a]||g.stars[b])&&room(g,free?0:1)
  }
  function relay(g,k){
    if(k%4<2)return 0
    const mark=g.marks[Math.floor(k/4)*2+k%2]
    return (mark&7)===card(g.cards[k]).link+1 && mark>=8?2:0
  }
  return {P,OP,Q,V,SYS,SLOTS,un58,b58,disc,u32,data,valid,message,challenge,sign,decode,card,pool,price,relay,room,swappable}
})(...(typeof module==='undefined'?[Digest,MR2]:[require('./hash'),require('../instance-sample/instance')]))
if(typeof module!=='undefined')module.exports=LiveWire
