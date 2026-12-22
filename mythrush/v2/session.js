'use strict'
const MatchSession=((B,M,D)=>{
  const {H,hash}=D, {bytes,hex}=M, {check}=B
  const network=H('MR2/demo')
  const rules=H('MR2/2.1/',JSON.stringify(B.rules),JSON.stringify(B.tuning))
  const le32=n=>Uint8Array.of(n,n>>>8,n>>>16,n>>>24)
  const random=()=>crypto.getRandomValues(new Uint8Array(32))
  const raw=h=>bytes(h,32)
  function commit(ctx,s,packet,salt){
    return H('MR2/commit/',ctx.chain,ctx.rules,ctx.match,ctx.pre,le32(ctx.seq),Uint8Array.of(ctx.phase,ctx.round,ctx.beat,s),packet,salt)
  }
  const lock=(ctx,pair)=>H('MR2/lock/',ctx.pre,le32(ctx.seq),...pair)
  function packet(phase,cmd){
    if(phase===1){
      const b=new Uint8Array(16)
      cmd.forEach((c,i)=>new DataView(b.buffer).setBigUint64(8*i,BigInt(c.serial),true))
      return b
    }
    if(phase===2)return Uint8Array.of(...(cmd.swap?.slice().sort()||[255,255]),cmd.scan??255,cmd.mask??0,0,0,0,0)
    const kind=['Strike','Guard','Skill','Ultimate','Pass'].indexOf(cmd.kind)
    return Uint8Array.of(kind,cmd.deep?2:+cmd.hold,kind===4?255:cmd.side,kind===4?255:cmd.slot,cmd.swap??255,0,0,0)
  }
  function seal(g,phase,pair,salts){
    const ctx={chain:network,rules,match:g.match,pre:raw(g.head),seq:g.steps.length+1,phase,round:phase===1?0:g.round,beat:phase===1?0:g.beat+1}
    const packets=pair.map(a=>packet(phase,a))
    const commits=packets.map((a,s)=>commit(ctx,s,a,raw(salts[s])))
    return {commits:commits.map(hex),lock:hex(lock(ctx,commits)),packets:packets.map(hex)}
  }
  const archiveKey=u=>hex(M.encode(u))
  const sparse=a=>a.flatMap((x,i)=>x?[[i,x]]:[])
  function init({seed,type,carry,book,player='Player',fixture,nonce,salts}){
    const root=raw(seed)
    carry=carry.map(t=>t.map(c=>M.decode(M.encode(c))))
    if(fixture)fixture={...fixture,pool:fixture.pool.map(c=>M.decode(M.encode(c)))}
    const g=B.create(root,type,carry,book,player,fixture)
    const id=nonce||hex(random())
    g.match=H('MR2/match/',raw(id))
    g.genesis={v:3,rules:hex(rules),id,player,type,seed,carry:g.locks.map(row=>row.map(k=>archiveKey(g.cards[k]))),
      heat:book.heat,counts:sparse(book.counts)}
    if(fixture)g.genesis.fixture={tape:g.tape,pool:g.cards.slice(0,M.poolSize).map(archiveKey)}
    g.steps=[]
    g.head=hash('MR2/carry/',g.match,rules)
    const salt=salts||[hex(random()),hex(random())]
    const proof=seal(g,1,g.locks.map(row=>row.map(k=>g.cards[k])),salt)
    g.genesis.lock={...proof,salts:salt}
    g.head=hash('MR2/start/',JSON.stringify(g.genesis),JSON.stringify(g.cards.map(archiveKey)))
    return g
  }
  // Only gameplay fields enter the receipt. No animation or private policy state.
  function state(g){
    const {phase,beat,sec,round,adapt,sides,stock,owner,bench,field,lit,choices,version,winner,broken}=g
    return {phase,beat,sec,round,adapt,sides,stock,owner,bench,field,lit,choices,version,winner,broken}
  }
  const market=['buy','swap','sell','ember','tick','prepare','reward']
  function apply(g,op,args=[],frames=null,salts){
    check(g.phase!=='end','Match ended')
    const recording=!!g.steps
    const phase=op==='resolve'?3:op==='reveal'?2:0
    let proof,input
    if(recording){
      check(g.steps.length<256,'Session limit')
      if(phase){
        const pair=phase===3?args[0].map((a,s)=>B.normalize(g,s,a)):args[0]
        salts??=[hex(random()),hex(random())]
        proof=seal(g,phase,pair,salts)
      }
      input=JSON.parse(JSON.stringify([op,args,salts??null]))
      check(JSON.stringify(input).length<=2048,'Oversized step')
    }
    let result
    if(op==='resolve')result=B.resolve(g,args[0],g.beat,frames)
    else if(op==='reveal')B.reveal(g,args[0])
    else if(op==='intervene')B.intervene(g,...args)
    else if(op==='front'){
      check(g.phase==='read'&&1-g.adapt===args[0],'No priority swap')
      B.swap(g,...args)
    }else{
      check(market.includes(op)&&!(op==='swap'&&g.phase==='read')&&!(op==='buy'&&args.length>6),'Unknown input')
      result=B[op](g,...args)
    }
    if(recording){
      const h=hash('MR2/step/',raw(g.head),le32(g.steps.length+1),H(JSON.stringify([input,proof])),
        H(JSON.stringify(op==='resolve'?result:g.trace.at(-1)??null)),H(JSON.stringify(state(g))))
      g.steps.push({input,proof,head:h});g.head=h
    }
    return result
  }
  function ghost(g){
    check(g.phase==='end'&&g.steps,'Finish first')
    const payload=JSON.stringify([g.genesis,g.steps.map(x=>[...x.input,x.head])])
    check(payload.length<=1048576,'Ghost too large')
    return 'BP3.'+btoa(payload).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
  }
  const decode=h=>M.decode(bytes(h,12))
  function replay(code,visitor){
    if(code.startsWith('BP2.'))return {legacy:B.readGhost(code)}
    check(/^BP3\.[\w-]+$/.test(code)&&code.length<1398110,'Invalid Ghost')
    const [v,rows]=JSON.parse(atob(code.slice(4).replaceAll('-','+').replaceAll('_','/')))
    check(v.v===3&&v.rules===hex(rules)&&rows.length<=256,'Wrong rules')
    const book=B.L.blank()
    book.heat=v.heat
    for(const [k,n] of v.counts){check(Number.isInteger(k)&&k>=0&&k<B.L.N,'Bad league');book.counts[k]=n}
    B.L.check(book)
    const fixture=v.fixture&&{pool:v.fixture.pool.map(decode),tape:v.fixture.tape}
    if(fixture)check(fixture.pool.length===M.poolSize&&fixture.pool.every((u,i)=>u.source===2&&Number(u.serial)===i+1),'Bad pool')
    const g=init({...v,book,fixture,carry:v.carry.map(t=>t.map(decode)),nonce:v.id,salts:v.lock.salts})
    check(JSON.stringify(v)===JSON.stringify(g.genesis),'Bad genesis')
    for(const [i,[op,args,salts,head]] of rows.entries()){
      if(visitor)visitor(g,op,args)
      apply(g,op,args,null,salts)
      check(g.head===head,'Receipt mismatch at step '+(i+1))
    }
    check(g.phase==='end'&&ghost(g)===code,'Incomplete or noncanonical Ghost')
    return g
  }
  function review(g){
    const counts=[0,0,0]
    let pivot,peak=-1,flip=false
    const diff=row=>row[0].value-row[1].value
    for(const l of g.log){
      const t=B.pace(l.orders[1]);if(t!==-1)counts[t]++
      const d=diff(l.after),was=diff(l.before),n=Math.abs(d-was)
      if(l.after.some(p=>!p.gate)||Math.sign(d)!==Math.sign(was)){pivot=l;flip=true}
      if(!flip&&n>peak){pivot=l;peak=n}
    }
    const branches=[]
    replay(ghost(g),(pre,op,args)=>{
      if(op!=='resolve'||pre.beat!==pivot.n-1)return
      const seen=new Set()
      for(const a of [args[0][0],...B.legal(pre,0)]){
        const log=B.resolve(B.copy(pre),[a,args[0][1]])
        const pace=B.pace(log.orders[0])
        const item={pace,action:log.orders[0],margin:diff(log.after),delta:diff(log.after)-diff(pivot.after)}
        if(!seen.has(pace)){seen.add(pace);branches.push(item)}
        else{
          const k=branches.findIndex(x=>x.pace===pace)
          if(k>0&&item.margin>branches[k].margin)branches[k]=item
        }
      }
    })
    return {counts,pivot,branches}
  }
  return {init,apply,ghost,replay,review,commit,lock,packet,rules,random}
})(...(typeof module==='undefined'?[Blitz,MR2,Digest]:[require('./engine'),require('../instance-sample/instance'),require('./hash')]))
if(typeof module!=='undefined')module.exports=MatchSession
