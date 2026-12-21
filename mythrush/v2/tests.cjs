'use strict'
const test=require('node:test'),a=require('node:assert/strict'),fs=require('fs')
const B=require('./engine'),S=require('./session'),D=require('./hash'),Book=require('./book'),R=require('./bot'),X=require('../adapter').v2
const {M,C}=B
const fixture=(id=0,tier=0,patch={})=>({source:0,misses:0,id,tier,q:4,x:3,tempo:0,link:1,gift:2,serial:String(id+1),...patch})
const game=(carry=[[],[]])=>B.create(D.H('test-MR2'),'Counter',carry)
const root=()=>S.init({seed:'03'.repeat(32),carry:[[fixture(3,3)],[]],book:B.L.blank(),type:'Hoarder'})
function duel(id,enemy=0){
  const g=game()
  for(const s of [0,1]){
    const t=[...new Set([s?enemy:id,4,12,18,7])].slice(0,4)
    g.sides[s].team=t.map((k,j)=>B.unit(fixture(k),s*4+j))
  }
  g.phase='read';B.start(g)
  return g
}
const hit=l=>l.events.find(e=>e.type==='Hit'&&e.s===1)
const order=(kind,hold=false)=>({kind,hold})
const strike=order('Strike'),guard=order('Guard'),skill=order('Skill')
test('registration, originals, native and synchronous SHA-256',()=>{
  const doc=fs.readFileSync('instance-sample/DESIGN.md')
  a.equal(D.hash(doc.subarray(0,doc.indexOf('\n## 1　'))),fs.readFileSync('instance-sample/evidence/preregister.sha256','utf8').split(' ')[0])
  a.deepEqual(doc,fs.readFileSync('evidence-v2/freeze/DESIGN.md'))
  for(const n of [0,1,55,56,64,65,120,1024,65537]){
    const b=Buffer.alloc(n,83)
    a.equal(M.hex(D.pure(b)),D.hash(b))
  }
  const files=fs.readFileSync('instance-sample/evidence/originals.sha256','utf8').trim().split('\n')
  a.equal(files.length,22)
  for(const row of files)a.equal(D.hash(fs.readFileSync('../'+row.slice(66))),row.slice(0,64))
})
test('12 bytes, same seed, foreign source parity and guaranteed route',()=>{
  for(const v of require('../evidence-v2/distribution.json').vectors){
    const u=M.decode(M.bytes(v.record,12))
    a.deepEqual(M.stats(u),v.stats)
    a.equal(X.preview(v.seed,v).record,v.record)
    a.equal(M.hex(M.encode(M.derive(M.bytes(v.seed,32),v))),v.record)
  }
  a.throws(()=>M.encode(fixture(3,3,{q:3,misses:3})))
  a.throws(()=>M.decode(Uint8Array.of(0)))
  a.throws(()=>M.encode(fixture(3,0,{serial:'18446744073709551616'})))
  a.throws(()=>M.encode(fixture(3,0,{q:8.5})))
})
test('carry identity, cap, exact sell and stock conservation',()=>{
  const g=game([[fixture(3,3)],[]])
  a.throws(()=>B.buy(g,1,57))
  const u=B.buy(g,0,57)
  a.equal(u.en,2);a.equal(u.paid,9);a.equal(u.card.tier,3)
  a.throws(()=>B.buy(g,0,B.index[3]))
  a.equal(g.stock[3],2)
  u.hp-=26;u.cd=2;u.used=true
  B.sell(g,0,0);a.equal(g.sides[0].gold,40)
  const copy=B.buy(g,0,57)
  a.equal(copy.hp,copy.max-26);a.equal(copy.cd,2);a.equal(copy.used,true)
  copy.hp=0;B.sell(g,0,0);a.throws(()=>B.buy(g,0,57))
  a.throws(()=>game([[fixture(3),fixture(3,1)],[]]))
})
test('fuse only pool, paid refunds and star cap, cannot spend stale quote',()=>{
  const g=game([[fixture(1)],[]]),p=g.sides[0]
  const first=B.buy(g,0,57)
  B.buy(g,0,B.index[1])
  a.equal(first.stars,2);a.equal(first.max,first.stats.hp+18);a.equal(B.attack(g,p.team,0),first.stats.atk+4)
  a.throws(()=>B.buy(g,0,B.index[1]+1,1,0))
  B.buy(g,0,B.index[1]+1)
  a.equal(first.stars,3);a.equal(g.stock[1],0)
  first.hp=2;B.sell(g,0,0);a.equal(p.gold,40);a.equal(g.stock[1],2)
  B.buy(g,0,57);B.buy(g,0,B.index[1]);B.buy(g,0,B.index[1]+1)
  a.equal(first.hp,2)
})
test('scarcity, sale, O(1) reserve, scavenger and symmetric Echo Tax',()=>{
  const g=game(),price=B.quote(g,1).total
  B.buy(g,0,0);a.equal(B.quote(g,1).total,price+2)
  const seen=new Set(B.reserve(g).flat())
  a.equal(seen.size,7)
  g.sides[1].gold=0
  const old=g.version,stock=g.stock.slice(),gold=g.sides[0].gold
  a.throws(()=>B.buy(g,0,7))
  a.equal(g.version,old);a.deepEqual(g.stock,stock);a.equal(g.sides[0].gold,gold)
  g.sides[1].gold=40
  for(let k=1;k<=35;k++){
    B.tick(g)
    if(k===8)a.ok(g.pulse!=null)
    if(k===10)a.equal(g.owner.filter(n=>n===-2).length,1)
    a.equal(B.quote(g,B.index[g.tape.sale]).sale,+(k>=20&&k<30))
  }
  B.prepare(g)
  const team=B.ids(g.sides[0].team);g.book.counts[B.L.rank(team)]=65535
  a.equal(B.bill(g,0,team).tax,10);a.equal(B.bill(g,1,team).tax,10)
})
test('one high-tier reposition in draft only, behind gets final look, no rescue payout',()=>{
  const g=game([[fixture(0,2)],[]]),p=g.sides[0]
  B.buy(g,0,57);const cash=p.gold
  B.swap(g,0,0,1);a.equal(p.gold,cash)
  B.swap(g,0,1,0);a.equal(p.gold,cash-1)
  B.prepare(g);B.swap(g,0,0,1);a.throws(()=>B.swap(g,0,0,1))
  B.start(g)
  while(g.phase!=='between'){
    if(g.phase==='intervention')B.intervene(g)
    else B.resolve(g,[strike,order('Strike',true)])
  }
  const after=g.log.at(-1).after
  a.equal(g.adapt,after[0].value===after[1].value?-1:+(after[0].value>after[1].value))
  for(const s of [0,1]){
    a.equal(g.sides[s].gold,g.bills[0][s].gold-g.bills[0][s].tax+12)
    B.reward(g,s,g.choices[0])
  }
  B.prepare(g)
  a.throws(()=>S.apply(g,'front',[g.adapt,0,1]))
  S.apply(g,'front',[1-g.adapt,0,1])
  a.throws(()=>S.apply(g,'front',[1-g.adapt,0,1]))
  B.reveal(g,[{},{}])
})
test('one-shot read follows the print, mismatched pace costs energy',()=>{
  const g=duel(21)
  g.phase='read'
  B.reveal(g,[{scan:0},{mask:1}])
  a.equal(g.sides[0].reading.timing,'Wind-up')
  B.resolve(g,[guard,strike])
  a.equal(g.sides[0].reading.done,true)
  a.ok(g.log[0].events.some(e=>e.type==='Changed pace'))
  const h=duel(4);h.phase='read'
  a.throws(()=>B.reveal(h,[{mask:2},{}]))
  B.reveal(h,[{},{}])
})
test('all nine tempo pairs, held and quick, no edge for pass',()=>{
  const answers=[]
  for(const a0 of [strike,order('Strike',true),guard]){
    const row=[]
    for(const a1 of [strike,order('Strike',true),guard]){
      const g=duel(0),l=B.resolve(g,[a0,a1])
      const d=g.sides[0].gate-g.sides[1].gate
      a.equal(d,[0,1,-1][(B.pace(a1)-B.pace(a0)+3)%3]*B.rules.pressure)
      a.equal(l.events.filter(e=>e.type==='Tempo').length,+!!d)
      row.push(d)
    }
    answers.push(row)
  }
  for(let j=0;j<3;j++)a.equal(new Set(answers.map(t=>t[j])).size,3)
  const g=duel(3);a.equal(B.resolve(g,[strike,strike],0,null,1).edge,undefined)
  a.throws(()=>B.resolve(g,[strike,strike],0))
})
test('a hidden packet, salt and arrival order cannot affect choices',()=>{
  const g=duel(3)
  for(const name of B.profiles){
    g.sides[1].type=name
    const a0=R.move(R.view(g),1,()=>.26)
    g.plan={kind:'Ultimate'};g.salt=crypto.randomUUID();g.first=0
    a.deepEqual(a0,R.move(R.view(g),1,()=>.26))
    g.plan=guard;g.first=1
    a.deepEqual(a0,R.move(R.view(g),1,()=>.26))
    a.equal(B.intent(g,0).group,'Skill')
  }
})
test('session commitment vector, delayed reveals, retry and default once',()=>{
  const v=require('../instance-sample/evidence/intent.json')
  const ctx={...v.context}
  for(const k of ['chain','rules','match','pre'])ctx[k]=M.bytes(ctx[k],32)
  const w=X.window(ctx,20)
  for(const i of [1,0]){
    const p=M.bytes(v.packets[i],8),salt=M.bytes(v.salts[i],32)
    a.equal(M.hex(S.commit(ctx,i,p,salt)),v.commits[i])
    a.throws(()=>w.reveal(i,p,salt,1))
    const seal=w.commit(i,v.commits[i],10)
    if(!i){a.equal(seal.lock,v.lock);a.equal(seal.until,20)}
  }
  a.throws(()=>w.reveal(0,M.bytes(v.packets[1],8),M.bytes(v.salts[0],32),11))
  for(const i of [0,1])a.deepEqual(w.reveal(i,M.bytes(v.packets[i],8),M.bytes(v.salts[i],32),19),i?v.packets:null)
  a.equal(X.late(0,'battle').forfeit,false);a.equal(X.late(1,'read').forfeit,true)
  a.equal(X.late(0,'aid').action,'Bank');a.equal(X.late(1,'relic').strikes,1)
})
test('scoped bridge rejects wrong seat, stale input and failed readback',()=>{
  const grant={program:'p',match:'m',scope:'q',seat:0,expires:20,seq:3,head:'prior',allow:['buy']}
  const s=X.session(grant,()=>{},()=>10)
  a.throws(()=>s.plan('deploy',[2],19))
  const p=s.plan('buy',[2],19);a.equal(p,s.plan('buy',[2],19))
  a.throws(()=>s.plan('buy',[1],19))
  const r={...p,prev:'prior',seq:4,confirmed:true,head:'a'.repeat(64),owner:'p'}
  a.throws(()=>s.accept({...r,seat:1}))
  s.accept(r);a.equal(s.pending,null);a.throws(()=>s.accept(r))
  s.revoke();a.throws(()=>s.plan('buy',[2],19))
})
test('first single hit, relay limits, soft cap and integer floor',()=>{
  a.deepEqual([0,23,24,25,26,27,400].map(B.soft),[0,23,24,24,25,25,212])
  const g=duel(3)
  const c=fixture(3,3,{q:8,x:6,tempo:2})
  const u=g.sides[0].team[0]=B.unit(c,0)
  g.sides[0].relics=[0,1];g.sides[0].ember=true
  const l=B.resolve(g,[skill,strike])
  const {parts,raw}=hit(l)
  a.equal(parts.modifiers.Roll,u.stats.skillDelta)
  a.equal(parts.modifiers['Speed roll'],10)
  a.ok(parts.modifiers.Diminishing<0)
  a.equal(parts.base+parts.other+parts.counter+parts.field+parts.relay,raw)
  const p=g.sides[0];p.marks[0]={element:M.elements[p.team[2].card.link],charged:true}
  a.equal(B.relay(p,2).points,12);a.ok(B.relay(p,2).charged)
})
test('08 and 13 do not erase a two-star investment',()=>{
  const amounts={}
  for(const id of [8,13]){
    const values=[]
    for(const stars of [1,2,3]){
      const g=duel(id,1)
      g.sides[1].team[0].stars=stars;B.adjust(g,g.sides[1])
      values.push(hit(B.resolve(g,[skill,strike])).raw)
    }
    amounts[id]=values
    a.ok(values[1]-values[0]<18&&values[2]-values[0]<36)
  }
  console.log('08/13 one, two, three stars',amounts)
})
test('worst combinations over every species, gift, pace and action remain bounded',()=>{
  let events=0,raw=0,runs=0,wounds=0
  for(let id=0;id<22;id++)for(let gift=0;gift<4;gift++)for(let tier=0;tier<4;tier++)for(const kind of ['Strike','Skill','Guard','Ultimate'])for(const hold of [false,true]){
    const g=duel(id,10)
    for(const [s,p] of g.sides.entries()){
      p.relics=[0,1,2,3,4];p.ember=true
      for(const [i,v] of p.team.entries()){
        const u=p.team[i]=B.unit(fixture(v.id,tier,{q:8,x:6,tempo:2,gift}),v.key)
        for(const type of ['burn','burn','burn','poison','poison','poison','bleed','vortex'])u.dots.push({kind:type,power:16,turns:4,source:13})
        Object.assign(u,{en:6,wind:3,water:4,armor:3,stars:u.stats.stars,shield:40})
      }
      B.adjust(g,p)
    }
    g.stock.fill(0);g.field={id:13,s:0,name:'Limit',kind:'hit',value:20}
    const l=B.resolve(g,[order(kind,hold),order('Ultimate')])
    events=Math.max(events,l.events.length);wounds=Math.max(wounds,l.events.filter(e=>e.raw!==undefined).length)
    for(const e of l.events)if(e.raw!=null){
      raw=Math.max(raw,e.raw)
      a.ok(Number.isInteger(e.raw)&&e.raw<=192&&e.amount<=e.raw&&e.absorbed+e.amount+e.spill===e.raw)
    }
    for(const p of g.sides)for(const [k,u] of p.team.entries()){
      a.ok(u.hp>=0&&u.hp<=u.max&&u.max<=280&&u.shield<=40&&u.en<=6&&u.en>=0&&B.attack(g,p.team,k)<=64)
      a.ok(u.dots.length<=8&&u.dots.every(d=>d.turns<=4))
    }
    runs++
  }
  a.ok(events<=1024&&wounds<=89)
  console.log('extreme envelope',{events,raw,runs,wounds})
})
test('migrate without rewriting originals, new pity and corrupt record isolation',async()=>{
  const old=JSON.stringify({archive:{pulls:[{id:6},{id:6}],misses:3,seals:88}})
  const rows=Book.legacy({getItem:key=>key==='mythrush.v1'?old:null})
  a.equal(rows[0].raw,old);a.deepEqual(rows[0].cards,[6,6])
  const store=await Book.load(true)
  const d=store.data;a.equal(d.archive.misses,0);a.equal(d.archive.seals,4)
  for(let i=1;i<=4;i++){
    const r=Book.receipt(d.archive,D.H('MR2/demo/32/'+i))
    const u=await store.claim(r)
    await a.rejects(store.claim(r))
    a.equal(u.misses,i-1)
    if(i===4)a.ok(u.tier>=2&&u.q>=6)
  }
  Book.validate(d)
  d.archive.pulls[0].record='00'.repeat(12)
  a.throws(()=>Book.validate(d))
})
test('full match BP3, branch from snapshot, tamper rejection, settlement exactly once, legacy BP2 read only',async()=>{
  const g=root(),step=(op,...args)=>S.apply(g,op,args)
  step('buy',0,57);step('prepare')
  while(g.phase!=='end'){
    if(g.phase==='read')step('reveal',[{},{}])
    else if(g.phase==='battle')step('resolve',[strike,skillIfLegal()])
    else if(g.phase==='intervention')step('intervene')
    else{for(let s=0;s<2;s++)step('reward',s,g.choices[1]);step('prepare')}
  }
  function skillIfLegal(){return B.actions(g,1).includes('Skill')?skill:strike}
  const v=S.ghost(g)
  a.equal(g.head,S.replay(v).head)
  a.ok(S.review(g).branches.length>=2)
  const data=JSON.parse(Buffer.from(v.slice(4),'base64url'))
  data[1][0][3]='1'.repeat(64)
  a.throws(()=>S.replay('BP3.'+Buffer.from(JSON.stringify(data)).toString('base64url')),/step 1/)
  const legacy=require('../engine')
  a.equal(S.replay(legacy.ghost(legacy.auto(31))).legacy.pool,22)
  const st=await Book.load(true)
  await st.finish(g);const seals=st.data.archive.seals;await st.finish(g);a.equal(st.data.archive.seals,seals)
})
test('a former anchor keeps wounds and ultimate use while loaned as a material',()=>{
  const g=game([[fixture(3)],[]]),k=B.index[3]
  const first=B.buy(g,0,k)
  const hp=first.hp-=30
  first.used=true;first.cd=2;first.en=0
  B.sell(g,0,0)
  const u=B.buy(g,1,k+1)
  if(u.stats.stars===1){B.sell(g,1,0);B.buy(g,0,57);B.buy(g,0,k);B.sell(g,0,0)}
  else {B.buy(g,1,k);B.sell(g,1,0)}
  const second=B.buy(g,0,k)
  a.deepEqual([second.hp,second.used,second.cd,second.en],[hp,true,2,0])
})
