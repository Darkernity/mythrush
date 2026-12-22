'use strict'
// A market slot owns one immutable print. Owner -1 = in stock, -2 = removed.
// The same index is kept on the bench and as a star material.
const Market=((C,M,L,D)=>{
  const check=(v,msg)=>{if(!v)throw Error(msg)}
  const index=C.map((c,id)=>C.slice(0,id).reduce((n,x)=>n+x.supply,0))
  function below(root,label,n){
    const b=D.H('MR2/'+label+'/',root)
    for(let i=0;i<32;i+=2){
      const x=b[i]+256*b[i+1]
      if(x<65536-65536%n)return x%n
    }
    throw Error('Void match')
  }
  function deal(root){
    const draw=(label,n)=>below(root,label,n)
    const lights=[[0,1],[0,2],[0,3],[1,2],[1,3],[2,3]][draw('sky',6)]
    const gifts=[0,1,2,3,4,5]
    for(let k=5;k;k--){const j=draw('gift'+k,k+1);[gifts[j],gifts[k]]=[gifts[k],gifts[j]]}
    const pool=[],message=D.concat('MR2/market/',root,Uint8Array.of(0))
    for(let n=1,total=C.reduce((s,c)=>s+c.supply,0);n<=total;n++){
      message[message.length-1]=n
      pool.push(M.derive(D.H(message),{serial:String(n),source:2,misses:0}))
    }
    return {pool,tape:{lights,dark:lights[draw('dark',2)],sale:draw('sale',C.length),taker:draw('taker',C.length),gifts}}
  }
  const side=type=>({type,team:[null,null,null,null],gold:40,gate:100,marks:[null,null],relics:[],ember:false,spent:false,mirror:null,swapped:false,freeUsed:false,orders:[],rewards:[],late:0,ops:0})
  const available=(g,k)=>g.owner[k]===-1
  const ids=t=>t.filter(Boolean).map(u=>u.id)
  const shop=g=>g.phase==='draft'||g.phase==='between'
  function unit(card,key){
    const stats=M.stats(card)
    return {id:card.id,card,key,stats,hp:stats.hp,max:stats.hp,en:2,stars:1,paid:0,materials:[],shield:0,cd:0,wind:0,water:0,
      drag:0,dots:[],armor:0,para:0,freeze:0,confuse:0,used:false,debt:0}
  }
  function create(root,type='Counter',carry=[[],[]],book=L.blank(),player='Player',fixture=null){
    const {pool,tape}=fixture||deal(root)
    const cards=pool.slice(),locks=[[],[]]
    for(const s of [0,1]){
      const picks=carry[s].slice().sort((x,y)=>Number(BigInt(x.serial)-BigInt(y.serial)))
      check(picks.length<=2&&new Set(picks.map(x=>x.id)).size===picks.length&&new Set(picks.map(x=>x.serial)).size===picks.length,'Invalid carry')
      for(const c of picks){check(c.source!==2,'Cannot carry market stock');M.stats(c);locks[s].push(cards.push(c)-1)}
    }
    const g={root,book,phase:'draft',beat:0,sec:0,round:1,adapt:-1,sides:[side(player),side(type)],cards,locks,
      owner:cards.map(()=>-1),stock:C.map(c=>c.supply),bench:{},history:[],bills:[],breaks:[],log:[],trace:[],field:null,choices:[],pulse:null,
      lit:[0,1,2,3].map(i=>tape.lights.includes(i)),tape,version:0,min:[],buckets:Array(18).fill(0),taxCap:book.taxCap??L.tax(Math.max(...book.counts))}
    for(let j=0;j<C.length;j++)refresh(g,j)
    check(reserve(g),'No funded opening')
    return g
  }
  function quote(g,k){
    const a=g.cards[k],c=C[a.id],fee=M.fees[a.tier]
    if(a.source!==2)return {base:c.cost_g,heat:0,removed:0,sale:0,fee,total:c.cost_g-2+fee}
    const heat=L.league(g.book.heat[a.id]),removed=c.supply-g.stock[a.id]
    const sale=Number(g.phase==='draft'&&g.sec>=20&&g.sec<30&&a.id===g.tape.sale)
    return {base:c.cost_g,heat,removed,sale,fee,total:c.cost_g+heat+2*removed-sale+fee}
  }
  function refresh(g,id){
    const bit=1<<id
    if(g.min[id])g.buckets[g.min[id].price]&=~bit
    let price=18,key=-1
    for(let i=index[id];i<index[id]+C[id].supply;i++)if(available(g,i)){
      const q=quote(g,i)
      if(q.total+q.sale<price){price=q.total+q.sale;key=i}
    }
    g.min[id]=key<0?null:{price,key}
    if(key>=0)g.buckets[price]|=bit
  }
  function bill(g,s,team=ids(g.sides[s].team)){
    if(team.length<4)return {k:null,copies:0,tax:g.taxCap}
    const k=L.rank(team),copies=g.book.counts[k]
    return {k,copies,tax:L.tax(copies)}
  }
  // Bound independent of archive size and bids. Each protected species appears once.
  function reserve(g){
    const a=g.sides.map(p=>ids(p.team)),need=a.map(t=>4-t.length)
    const money=a.map((t,s)=>g.sides[s].gold-bill(g,s,t).tax)
    if(money.some(n=>n<0))return false
    if(!need[0]&&!need[1])return [[],[]]
    let mask=0
    for(const t of a)for(const id of t)mask|=1<<id
    for(const first of [0,1]){
      const plan=[[],[]],cash=money.slice()
      let s=first
      for(let price=2;price<=17;price++){
        let bits=g.buckets[price]&~mask
        while(bits){
          if(plan[s].length===need[s])s=1-s
          if((cash[s]-=price)<0)break
          plan[s].push(g.min[31-Math.clz32(bits&-bits)].key)
          if(plan[0].length===need[0]&&plan[1].length===need[1])return plan
          bits&=bits-1;s=1-s
        }
        if(cash[s]<0)break
      }
    }
    return false
  }
  function adjust(g,p){
    const bonus=p.relics.includes(0)?4*new Set(ids(p.team).map(id=>C[id].element)).size:0
    for(const u of p.team)if(u){
      const max=Math.min(280,u.stats.hp+18*(u.stars-1)+bonus)
      if(u.hp){
        const next=u.hp+max-u.max-u.debt
        u.hp=Math.max(1,next);u.debt=Math.max(0,1-next)
      }
      u.max=max
    }
  }
  const movable=(g,u)=>u?.drag!==g.round
  function switchSlots(g,p,a,b){
    if(a===b||![a,b].every(i=>Number.isInteger(i)&&i>=0&&i<4&&movable(g,p.team[i])))return false
    const t=p.team;[t[a],t[b]]=[t[b],t[a]]
    return true
  }
  function trade(g,s,k,op,cost){
    const id=g.cards[k].id
    g.version++
    g.trace.push({s,id,key:k,op,round:g.round,sec:g.sec,left:g.stock[id],paid:cost})
    g.history.push({round:g.round,sec:g.sec,msg:['You','Rival','Pool'][s]+' '+op+' '+C[id].name+' #'+g.cards[k].serial+' · '+cost+'g'})
  }
  function assign(g,k,s){
    const id=g.cards[k].id
    if(k<57){
      g.stock[id]+=Number(s===-1)-Number(g.owner[k]===-1)
      g.owner[k]=s;refresh(g,id)
    }else g.owner[k]=s
  }
  function requireOpen(g,s){
    const p=g.sides[s]
    check(shop(g)&&p.rewards.length===g.round-1,'Choose a relic first')
    check(p.ops<32,'Market limit reached')
    return p
  }
  function buy(g,s,k,slot,version=g.version,limit=17,auto=false){
    const p=auto?g.sides[s]:requireOpen(g,s),t=p.team,c=g.cards[k]
    check(g.version===version&&Number.isInteger(k)&&available(g,k),'Offer changed')
    check(k<M.poolSize||g.locks[s].includes(k),'Wrong seat')
    const cost=quote(g,k).total,old=t.find(u=>u?.id===c.id)
    check(cost<=limit&&p.gold>=cost,'Need more gold')
    slot??=t.indexOf(null)
    if(old)check(k<M.poolSize&&old.hp&&old.stars<old.stats.stars,'Cannot add a star')
    else check([0,1,2,3].includes(slot)&&!t[slot],'Sell or select an empty slot')
    const u=old||g.bench[k]||unit(c,k)
    assign(g,k,s);p.gold-=cost
    if(!old)t[slot]=u
    if(!auto&&!reserve(g)){
      assign(g,k,-1);p.gold+=cost;if(!old)t[slot]=null
      throw Error('Keep enough for four beasts and tax')
    }
    // A material can be a wounded former anchor. Its state stays dormant
    // until it is released and bought as an anchor again.
    if(!old)delete g.bench[k]
    if(old){u.stars++;u.materials.push(k)}
    u.paid+=cost;adjust(g,p)
    if(!auto)p.ops++
    trade(g,s,k,old?'fused':k>=57?'deployed':'bought',cost)
    return u
  }
  function sell(g,s,j){
    const p=requireOpen(g,s),u=p.team[j]
    check(u,'Choose a beast')
    const paid=u.paid
    p.team[j]=null;p.gold+=paid
    assign(g,u.key,u.hp?-1:-2)
    for(const k of u.materials)assign(g,k,-1)
    if(!reserve(g)){
      p.team[j]=u;p.gold-=paid
      for(const k of [u.key,...u.materials])assign(g,k,s)
      throw Error('Cannot fund a replacement')
    }
    u.paid=0;u.stars=1;u.materials=[]
    if(u.hp){adjust(g,{team:[u],relics:[]});g.bench[u.key]=u}
    adjust(g,p);p.ops++;trade(g,s,u.key,'sold',-paid)
  }
  function ember(g,s){
    const p=requireOpen(g,s)
    check(!p.ember,'Already lit')
    p.gold-=4
    if(!reserve(g)){p.gold+=4;throw Error('Need 4g beyond reserve')}
    p.ember=true;p.ops++;g.version++
  }
  const free=(g,p,a,b)=>shop(g)&&!p.freeUsed&&[p.team[a],p.team[b]].some(u=>u?.hp&&u.card.tier>=2)
  function swap(g,s,a,b){
    const read=g.phase==='read',p=read?g.sides[s]:requireOpen(g,s)
    const cost=free(g,p,a,b)?0:1
    check(!read||!p.swapped,'Last swap spent')
    p.gold-=cost
    if(!reserve(g)||!(p.team[a]||p.team[b])||!switchSlots(g,p,a,b)){p.gold+=cost;throw Error('Check tax, gold and binding')}
    if(!cost)p.freeUsed=true
    if(read)p.swapped=true
    else p.ops++
    g.version++
  }
  function tick(g){
    check(g.phase==='draft'&&g.sec<35,'Market closed')
    const sec=++g.sec
    if(sec===8||sec===10){
      const order=g.cards.slice(0,57).map((c,i)=>i).filter(i=>available(g,i))
      const dist=i=>(g.cards[i].id-g.tape.taker+22)%22
      order.sort((a,b)=>quote(g,a).total-quote(g,b).total||dist(a)-dist(b)||a-b)
      if(sec===8)g.pulse=g.cards[order[0]].id
      else{
        for(const k of order){
          const cost=quote(g,k).total
          assign(g,k,-2)
          if(reserve(g)){trade(g,2,k,'took',cost);break}
          assign(g,k,-1)
        }
        g.pulse=null
      }
    }
    if(sec===20||sec===30)g.version++
  }
  function prepare(g){
    check(shop(g)&&g.sides.every(p=>p.rewards.length===g.round-1),'Finish the draft')
    if(g.phase==='draft')while(g.sec<35)tick(g)
    const plan=reserve(g)
    check(plan,'No funded roster')
    for(const s of [0,1])for(const k of plan[s])buy(g,s,k,null,g.version,17,true)
    g.phase='read'
  }
  return {check,create,deal,unit,quote,bill,refresh,reserve,adjust,buy,sell,free,swap,ember,movable,switchSlots,tick,prepare,index,ids}
})(...(typeof module==='undefined'?[Bestiary,MR2,PactRoster.L,Digest]:[require('../cards'),require('../instance-sample/instance'),require('../roster').L,require('./hash')]))
if(typeof module!=='undefined')module.exports=Market
