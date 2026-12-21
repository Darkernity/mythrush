'use strict'
const BookV2=((B,S,D)=>{
  const {M,L,check}=B
  function legacy(storage){
    const rows=[]
    for(const key of ['mythrush.v1','blitz.static.1','mythrush.lab']){
      const raw=storage.getItem(key)
      if(!raw)continue
      let cards=[],code=''
      try{
        const v=JSON.parse(raw)
        cards=(v.archive?.pulls||[]).filter(c=>Number.isInteger(c?.id)&&B.C[c.id]).map(c=>c.id)
        if(typeof v.code==='string'&&v.code.startsWith('BP2.'))code=v.code
      }catch{}
      rows.push({key,raw,cards,code})
    }
    return rows
  }
  const fresh=()=>({version:2,revision:0,scope:M.hex(S.random()),played:0,code:'',book:L.blank(),archive:{pulls:[],misses:0,seals:4,discoveries:[]}})
  const decode=r=>M.decode(M.bytes(r.record,12))
  function receipt(a,seed,source=0){
    check(a.seals>0&&[0,1].includes(source),'No seals remaining')
    const u=M.derive(seed,{serial:String(a.pulls.length+1),misses:a.misses,source})
    return {record:M.hex(M.encode(u)),seed:M.hex(seed)}
  }
  function validate(data){
    const a=data.archive
    check(data.version===2&&Number.isSafeInteger(data.revision)&&data.revision>=0&&Number.isSafeInteger(data.played)&&data.played>=0,'Bad revision')
    M.bytes(data.scope,32);L.check(data.book)
    check(Number.isSafeInteger(a.seals)&&a.seals>=0&&Array.isArray(a.discoveries)&&a.discoveries.every(k=>Number.isInteger(k)&&k>=0&&k<L.N),'Corrupt archive')
    let misses=0
    a.pulls.forEach((r,i)=>{
      const u=decode(r)
      const v=M.derive(M.bytes(r.seed,32),{source:u.source,serial:String(i+1),misses})
      check(u.source!==2&&M.hex(M.encode(v))===r.record,'Corrupt receipt')
      misses=M.nextMiss(u)
    })
    check(a.misses===misses,'Corrupt pity')
    return data
  }
  function openDB(){
    return new Promise((resolve,reject)=>{
      const req=indexedDB.open('mythrush.v2',1)
      req.onupgradeneeded=()=>req.result.createObjectStore('season')
      req.onsuccess=()=>resolve(req.result)
      req.onerror=()=>reject(req.error)
    })
  }
  function write(db,expected,data,key="profile"){
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('season','readwrite'),season=tx.objectStore('season')
      const read=season.get(key)
      let value
      read.onsuccess=()=>{
        if(expected===null&&read.result!==undefined){value=read.result;return}
        if((read.result?.revision??null)!==expected){tx.abort();return}
        season.put(data,key)
        value=data
      }
      tx.oncomplete=()=>resolve(value)
      tx.onabort=()=>reject(Error('Save conflict. Reload to restore your latest run.'))
    })
  }
  async function load(lab=false){
    let db,data=fresh(),history=[],bad=null
    const key=lab?'local-test-'+data.scope:'profile'
    if(lab==='storage'){
      db=await openDB()
      data=await write(db,null,data,key)
    }
    if(!lab){
      try{history=legacy(localStorage)}catch{}
      try{db=await openDB();data=await write(db,null,data)}catch{db=null}
      try{validate(data)}catch{bad=JSON.stringify(data);data=fresh();db=null}
    }
    let busy=false
    async function save(fn){
      check(!busy,'Saving')
      busy=true
      try{
        const next=B.copy(data)
        fn(next);next.revision++
        if(db)await write(db,data.revision,next,key)
        Object.assign(data,next)
      }finally{busy=false}
    }
    const claim=async r=>{
      const a=data.archive,u=decode(r)
      check(receipt(a,M.bytes(r.seed,32),u.source).record===r.record,'Stale seal')
      await save(d=>{d.archive.seals--;d.archive.misses=M.nextMiss(u);d.archive.pulls.push(r)})
      return u
    }
    async function finish(g){
      if(g.saved||g.phase!=='end')return
      const code=S.ghost(g)
      const k=g.bills[0][0].k
      const discovery=!g.bills[0][0].copies&&!data.archive.discoveries.includes(k)
      await save(d=>{
        if(discovery)d.archive.discoveries.push(k)
        d.archive.seals+=1+Number(discovery)
        for(const bills of g.bills)for(const s of [0,1])L.mark(d.book,bills[s].team.map(x=>x[0]),g.winner===s)
        d.played++;d.code=code
      })
      g.saved=true;g.earned=1+Number(discovery)
    }
    return {data,history,bad,claim,finish,shared:!!db}
  }
  return {load,write,openDB,fresh,receipt,legacy,validate,decode}
})(...(typeof module==='undefined'?[Blitz,MatchSession,Digest]:[require('./engine'),require('./session'),require('./hash')]))
if(typeof module!=='undefined')module.exports=BookV2
