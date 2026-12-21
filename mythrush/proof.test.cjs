'use strict'
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs')
const adapter=require('./adapter')
const {current,contract,verified:v}=adapter
const {P,C}=require('./engine')
const source=__dirname+'/../inputs/chain-live-2026-12-16/'
const read=file=>fs.readFileSync(source+file,'utf8')
const spec=read('UI-INTERFACE.md'),status=read('STATUS.md')
const check=JSON.parse(read('check.json')),run=JSON.parse(read('evidence.json'))

test('current play stays DEMO and cannot inherit verification or a receipt from the archive',async()=>{
  assert.deepEqual(current,{mode:'DEMO',ER:'PENDING',VRF:'PENDING',bridge:'PENDING'})
  assert.doesNotMatch(JSON.stringify(current),/LIVE|VERIFIED/)
  assert.throws(()=>{current.mode='LIVE'},TypeError)
  for(const [service,action] of [['ER',adapter.submitOrder],['VRF',adapter.requestDraw]]){
    assert.equal(adapter.status[service],current[service])
    assert.deepEqual(await action(v),{service,state:'PENDING',reason:'Offline demo'})
    assert.equal((await action(null)).state,'FAILED')
  }
  assert.equal((await adapter.request('verified',{})).state,'FAILED')
})

test('PDA seeds, sizes and all three decoder field sets follow the supplied layout',()=>{
  assert.equal(fs.readFileSync(__dirname+'/layout.js','utf8'),read('client/layout.js'))
  assert.equal(contract.L1,run.l1)
  assert.equal(contract.ER,run.er)
  assert.equal(contract.program,run.program)
  for(const [name,account,seeds] of [
    ['Match',check.match,['match','admin','match_id u32le']],
    ['PackBook',check.pack,['pack','player']],
    ['Keeper',check.keeper,['keeper','match_pda','match_id u32le']]
  ]){
    const def=contract[name]
    assert.deepEqual(def.seeds,seeds)
    assert.equal(def.bytes,account.size)
    assert.deepEqual(Object.keys(def.decode(new Uint8Array(def.bytes))),Object.keys(account))
  }
})

test('verified devnet match, program, PDAs and Keeper agree with independent readback',()=>{
  assert.equal(check.ok,true)
  assert.equal(run.status,'verified')
  assert.deepEqual(run.failures,[])
  assert.equal(v.label,'ER VERIFIED · VRF VERIFIED')
  assert(spec.includes(v.label))
  assert.equal(v.network,'devnet')
  assert.equal(v.date,run.finishedAt.slice(0,10))
  assert.equal(v.program,run.program)
  assert.equal(v.match.match_id,run.matchId)
  assert.equal(v.match.pda,check.keeper.match_account)
  assert.equal(v.match.history_hash,check.keeper.history_hash)
  assert.equal(v.keeper.result,v.match.winner)
  assert.equal(v.matchSha,check.matchSha)
  for(const state of [run.erFinal,run.committed,run.l1Final]){
    assert.equal(v.matchSha,state.sha256)
    assert.deepEqual(state.fields,check.match)
  }
  for(const [name,pda,final] of [['match',run.game,run.l1Final],['pack',run.book,run.bookL1],['keeper',run.keeperPda,run.keeper]]){
    assert.equal(v[name].pda,pda)
    assert(status.includes(pda))
    assert.equal(final.owner,v.program)
    assert.deepEqual(final.fields,check[name])
    for(const [key,value] of Object.entries(v[name]))if(key!=='pda')assert.deepEqual(value,check[name][key],key)
  }
  assert.deepEqual([v.match.phase,v.match.beat,v.match.seq,v.match.winner,v.keeper.id,v.keeper.stars],[3,12,24,0,3,2])
  assert.throws(()=>{v.match.hp[0]=0},TypeError)
})

test('VRF callback is separate from the L1 and ER steps and yields the recorded Worldborn ticket',()=>{
  const {signature,slot,accounts}=check.vrfCallback
  assert(run.vrfSignatures.some(s=>s.signature===signature && s.slot===slot && s.err===null))
  assert(accounts.includes(v.program)&&accounts.includes(v.pack.pda))
  assert(!run.steps.some(s=>s.signature===signature))
  assert.deepEqual(v.transactions,{...check.signatures,vrfCallback:1})
  for(const network of ['L1','ER'])assert.equal(v.transactions[network],run.steps.filter(s=>s.network===network).length)
  assert(run.steps.every(s=>s.status==='finalized'))
  assert.equal(v.pack.pending,0)
  assert(v.pack.pulls>run.erClone.book.fields.pulls)
  assert.equal(v.tickets,P.tickets)
  assert(status.includes(v.pack.last_ticket+'/'+v.tickets))
  const word=Buffer.from(check.pack.last_random,'hex').readUInt32LE()
  assert(word<Math.floor(2**32/v.tickets)*v.tickets)
  assert.equal(word%v.tickets,v.pack.last_ticket)
  assert.equal(P.roll(v.pack.last_ticket),v.pack.last)
  assert.equal(C[v.pack.last].tier,'Worldborn')
})

test('every displayed signature and slot comes from the matching step or the independent callback',()=>{
  const names=new Set(v.signatures.map(s=>s.name))
  assert.equal(names.size,v.signatures.length)
  for(const s of v.signatures){
    const step=s.name==='VRF callback'?{network:'ER',...check.vrfCallback}:run.steps.find(r=>r.name===s.name)
    assert(step,s.name)
    for(const k of ['signature','slot','network'])assert.equal(s[k],step[k],s.name+' '+k)
    assert(Object.isFrozen(s))
  }
  const archived=status.match(/[A-Za-z0-9]{87,88}/g)
  for(const signature of archived)assert(v.signatures.some(s=>s.signature===signature),signature)
  for(const name of ['deploy','request_pack','VRF callback','commit_match','undelegate_match','seal_keeper'])assert(names.has(name))
})

test('only the three supplied Solana Explorer links are published, with the correct devnet targets',()=>{
  const urls=status.match(/https:\/\/explorer\.solana\.com\/\S+/g)
  assert.deepEqual(Object.values(v.explorer),urls)
  for(const [name,href] of Object.entries(v.explorer)){
    const url=new URL(href)
    const path=name==='program'?'/address/'+v.program:'/tx/'+run.steps.find(s=>s.name===name&&s.network==='L1').signature
    assert.equal(url.pathname,path)
    assert.equal(url.search,'?cluster=devnet')
  }
})
