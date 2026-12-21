'use strict'
const B=require('./engine'),D=require('./hash'),S=require('./session'),A=require('./policies.cjs'),R=require('./bot')
const {M,L,C}=B,book=L.blank()
book.taxCap=0
const cells=[]
const add=(id,x,y,range,options={})=>cells.push({id,x,y,range,...options})
const blind='Blind'
for(let tier=0;tier<4;tier++)add('1-'+(tier+1),blind,blind,[[41,51],[48,52],[49,57],[51,60]][tier],{tier})
for(const [j,ext] of ['quality','attack','health','speed'].entries())for(let tier=0;tier<4;tier++)
  add('2-'+(4*j+tier+1),blind,blind,j?[40,60]:[50,60],{tier,ext})
add('2-17',blind,blind,[52,67],{tier:3,ext:'ceiling'})
add('3-1','Read',blind,[52,72],{stress:true})
add('3-2','Read','Adapt',[28,49],{stress:true})
add('4-1',blind,blind,[50,58],{width:true})
add('5-1','Search','Adapt',[44,56])
add('5-2','Search','Random',[60,100])
add('5-3','Search','Search',[48,52])
let m=0
for(const [i,x] of A.styles.entries())for(const y of A.styles.slice(i+1))add('6-'+(++m),x,y,null,{matrix:true})
for(let j=0;j<3;j++)for(const z of [0,1])add('7-'+(j+1)+(z?'b':'a'),A.fixed[j],z?A.response[j]:blind,z?[0,35]:[45,100],{fixed:j})
const num=(r,n)=>Math.floor(r()*n)
const seat=(arr,flip)=>flip?[arr[1],arr[0]]:arr
function draws(seed,s,n){
  let misses=0
  const cards=[]
  for(let i=1;i<=n;i++){
    const c=M.derive(D.H(seed,Uint8Array.of(200+s,i)),{serial:String(i),source:0,misses})
    cards.push(c);misses=M.nextMiss(c)
  }
  return cards
}
function opening(cell,n,domain){
  const seed=D.H('MR2/'+domain+'/'+cell.id.replace(/[ab]$/,'')+'/'+n),rng=A.stream(seed.readUInt32LE(0)||1)
  const rand=size=>num(rng,size)
  const priv=[seed.readUInt32LE(4),seed.readUInt32LE(8)]
  const {pool,tape}=B.deal(seed)
  const carry=[[],[]],keys=[[],[]],team=[]
  let attempts=0
  const variable=cell.tier!=null||cell.stress
  if(variable){
    const offset=rand(4)
    for(let i=0;i<4;i++){
      let id=i===0?n%22:rand(22)
      while(team.includes(id)||C[id].supply<2)id=(id+1)%22
      team.push(id)
      const pair=[0,1].map(s=>{
        const key=B.index[id]+s
        keys[s].push(i<2?57+i:key)
        const u={...pool[key]}
        if(i<2){u.source=0;u.serial=String(i+1)}
        return u
      })
      const [a,b]=pair
      if(cell.stress){
        a.tier=0;b.tier=3
        while(true){
          attempts++
          if(a.q<6+b.q)break
          a.q=rand(9);b.q=rand(9)
        }
        b.x=Math.max(b.x,rand(7))
      }else if(i===0){
        a.tier=cell.tier
        b.tier=cell.ext==='ceiling'?0:cell.ext?cell.tier:1
        Object.assign(b,{q:a.q,x:a.x,tempo:a.tempo,gift:a.gift,link:a.link})
        if(cell.ext){
          a.q=8;b.q=0
          if(!['quality','ceiling'].includes(cell.ext)){
            Object.assign(b,{q:4,x:3,tempo:0})
            Object.assign(a,{attack:{x:6,tempo:0},health:{x:0,tempo:-2},speed:{x:3,tempo:2,q:4}}[cell.ext])
          }
        }
      }else{
        a.tier=Math.min(1,a.tier)
        b.tier=a.tier
      }
      for(const s of [0,1]){
        if(i<2)carry[s].push(pair[s])
        else pool[keys[s][i]]=pair[s]
      }
    }
    for(const t of keys)t.push(...t.splice(0,offset))
    if(cell.stress)keys[1].push(keys[1].shift())
  }else{
    for(const s of [0,1]){
      const cards=draws(seed,s,cell.width&&s===0?100:4)
      const candidates=R.carry(cards,'Counter')
      carry[s]=candidates
      keys[s].push(...candidates.map((_,i)=>57+2*s+i))
    }
  }
  return {seed,priv,tape,pool,carry,keys,variable,attempts,id:team[0]??carry[0][0].id}
}
function play(cell,o,flip,record=false,paid=false){
  const names=seat([cell.x,cell.y],flip),random=seat(o.priv,flip).map(x=>A.stream(x||1))
  const carry=seat(o.carry,flip).map(t=>t.map(c=>paid?{...c,source:1}:c))
  const fixture={pool:o.pool,tape:o.tape}
  const g=record?S.init({seed:M.hex(o.seed),type:names[1],carry,book,player:names[0],fixture}):B.create(o.seed,names[1],carry,book,names[0],fixture)
  g.fast=!record
  function doIt(op,...args){
    if(op==='front'&&!record)return B.swap(g,...args)
    if(record)return S.apply(g,op,args)
    return B[op](g,...args)
  }
  const seatOrder=seat([0,1],flip)
  // First pool bid alternates by copy. Stress buys expensive slots first to
  // avoid one side paying both scarcity surcharges.
  const allocations=o.keys.map((t,s)=>t.map(k=>k>=57?k+2*(s^flip):k))
  const cost=[0,0]
  if(o.variable){
    for(const which of [2,3,0,1]){
      const id=o.keys[0].find(k=>which<2?k===57+which:k<57&&o.pool[k].id===o.pool[o.keys[0].filter(k=>k<57)[which-2]].id)
      const slot=k=>which<2?k===57+which:k<57&&o.pool[k].id===o.pool[id].id
      for(const side of (which===2?[1,0]:[0,1])){
        const s=side^flip,j=o.keys[side].findIndex(slot),k=allocations[side][j]
        doIt('buy',s,k,j)
      }
    }
  }else{
    for(const s of seatOrder)for(const k of g.locks[s])doIt('buy',s,k)
    for(let j=2;j<=3;j++)for(const s of j===2?seatOrder:[...seatOrder].reverse()){
      const p=g.sides[s],r=random[s],type=p.type,foe=g.sides[1-s].team[j]
      const used=B.ids(p.team)
      let score=-Infinity,key=-1
      for(let z=0;z<12;z++){
        const k=num(r,57),c=g.cards[k]
        if(g.owner[k]!==-1||used.includes(c.id))continue
        const edge=B.relation(C[c.id].element,B.element(foe))
        const style=type==='Counter'?edge*8:type==='Hoarder'?-3*g.stock[c.id]:type==='Netdecker'&&[0,1,7,5].includes(c.id)?10:0
        const value=c.q+2*c.tier+style-B.quote(g,k).total+2*Number(j>=2&&B.element(p.team[j-2])===M.elements[c.link])
        if(value>score){score=value;key=k}
      }
      if(key!==-1)doIt('buy',s,key)
    }
  }
  for(const s of [0,1])cost[s]=40-g.sides[s].gold
  const casts=[0,0],guards=[0,0]
  while(g.phase!=='end'){
    if(g.phase==='draft'||g.phase==='between'){
      if(g.phase==='between')for(const s of [0,1])doIt('reward',s,g.choices[num(random[s],3)])
      for(const s of seatOrder){
        const p=g.sides[s],type=names[s]
        if(!p.team.includes(null)&&p.gold>=5)doIt('ember',s)
        if((cell.stress&&type==='Read'&&g.round===2)||(!o.variable&&g.round!==1)){
          const candidates=[]
          for(const u of p.team)if(u?.hp&&u.stars<u.stats.stars){
            for(let k=B.index[u.id];k<B.index[u.id]+C[u.id].supply;k++){
              if(g.owner[k]===-1&&B.quote(g,k).total<=p.gold-1)candidates.push(k)
            }
          }
          if(candidates.length)doIt('buy',s,candidates[num(random[s],candidates.length)])
        }
      }
      doIt('prepare')
      const plans=[{},{}]
      const order=g.adapt===0?[1,0]:[0,1]
      for(const s of order){
        const p=g.sides[s],r=random[s],name=names[s],enemy=g.sides[1-s]
        const useSwap=name==='Read'||A.response.includes(name)||['Counter','Search','Adapt'].includes(name)
        if(useSwap&&p.gold){
          const pair=R.swapPlan(g,s)
          if(pair&&g.adapt===1-s)doIt('front',s,...pair)
          else if(pair)plans[s].swap=pair
        }
        if(B.canRead(g,s)&&useSwap)plans[s].scan=enemy.team.findIndex(B.alive)
        if(B.canRead(g,1-s))plans[s].mask=p.team.reduce((v,u,i)=>u.hp&&r()<.4?v|1<<i:v,0)
      }
      if(record)S.apply(g,'reveal',[plans])
      else B.reveal(g,plans)
    }else if(g.phase==='intervention')doIt('intervene')
    else{
      const pair=names.map((nm,s)=>A.choose(g,s,nm,random[s]))
      for(const s of [0,1]){
        if(['Skill','Ultimate'].includes(pair[s].kind))casts[s]++
        if(pair[s].kind==='Guard')guards[s]++
      }
      doIt('resolve',pair)
    }
  }
  const winner=g.winner===2?2:g.winner^flip
  return {score:winner===2?.5:1-winner,casts:seat(casts,flip),guards:seat(guards,flip),cost:seat(cost,flip),beats:g.beat,g:record?g:null}
}
module.exports={cells,opening,play}
