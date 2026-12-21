'use strict'
// Codec and outstanding request state only. The caller must supply a trusted
// external authorizer, a confirmed readback source and a persistent journal.
const SessionBridge=((M,S,D)=>{
  const {H,hash}=D
  const operations=['request_pack_v2','carry','buy','deploy','fuse','sell','swap','ember','relic','read','commit','reveal','aid','settle']
  const schema={match:'MatchV2',book:'PackBookV2',receipts:'ReceiptPageV2',storage:['MarketV2','BenchV2','IntentV2'],settlement:'KeeperV2'}
  function preview(seed,ctx){
    const u=M.derive(M.bytes(seed,32),ctx)
    return {status:'PENDING',mode:'OFFLINE PREVIEW',record:M.hex(M.encode(u)),stats:M.stats(u),after:M.nextMiss(u)}
  }
  function session(grant,save,now){
    const {seat,match,scope,expires,program,allow}=grant
    const requireValid=(v,msg)=>{if(!v)throw Error(msg)}
    requireValid([0,1].includes(seat)&&program&&match&&scope&&allow.every(op=>operations.includes(op)),'Invalid grant')
    let pending=grant.pending||null,revoked=false,seq=grant.seq,head=grant.head
    function plan(op,payload,deadline){
      requireValid(!revoked&&now()<expires&&now()<deadline&&allow.includes(op),'Unauthorized or expired')
      const fields={program,match,scope,seat,op,seq,head,deadline,payload}
      if(pending){
        requireValid(hash(JSON.stringify(fields))===pending.digest,'Await confirmed readback')
        return pending
      }
      const request={...fields,nonce:M.hex(S.random()),digest:hash(JSON.stringify(fields)),state:'PENDING'}
      save(request)
      pending=request
      return request
    }
    function accept(receipt){
      requireValid(pending&&!revoked&&receipt.owner===program&&receipt.match===match&&receipt.seat===seat&&receipt.scope===scope&&
        receipt.nonce===pending.nonce&&receipt.digest===pending.digest&&receipt.prev===head&&receipt.seq===seq+1&&
        receipt.confirmed===true&&/^[0-9a-f]{64}$/.test(receipt.head),'Unrelated readback')
      save(null,receipt)
      pending=null;seq=receipt.seq;head=receipt.head
    }
    return {plan,accept,revoke(){revoked=true},get pending(){return pending}}
  }
  const late=(strikes,phase)=>{
    if(phase==='carry')return {cancel:true}
    if(!['read','battle'].includes(phase))return {strikes,action:phase==='relic'?'First':'Bank'}
    return {strikes:strikes+1,action:phase==='battle'?'Pass':'No swap',forfeit:strikes>=1}
  }
  function window(ctx,deadline){
    const commits=[],reveals=[]
    let lock=null,until
    return {
      commit(s,h,t){
        if(t>=deadline||lock||![0,1].includes(s)||commits[s]&&commits[s]!==h)throw Error('Closed or conflicting')
        M.bytes(h,32);commits[s]=h
        if(commits[0]&&commits[1]){
          lock=M.hex(S.lock(ctx,commits.map(x=>M.bytes(x,32))))
          until=t+10
        }
        return {lock,until}
      },
      reveal(s,p,salt,t){
        if(!lock||t>=until||M.hex(S.commit(ctx,s,p,salt))!==commits[s])throw Error('Invalid reveal')
        reveals[s]=M.hex(p)
        return reveals[0]&&reveals[1]?reveals.slice():null
      }
    }
  }
  return {schema,operations,preview,session,window,late,mode:'PENDING',rules:M.hex(S.rules)}
})(...(typeof module==='undefined'?[MR2,MatchSession,Digest]:[require('../instance-sample/instance'),require('./session'),require('./hash')]))
if(typeof module!=='undefined')module.exports=SessionBridge
