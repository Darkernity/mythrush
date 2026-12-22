'use strict'
// Policies receive only public state, completed beats and a private random stream.
// No pending intent, handshake, opponent entropy or order counter enters a view.
const Rival=((B,S)=>{
  const {M,C}=B
  function view(g){
    const {phase,beat,round,adapt,field,lit,stock,log,sides,tape}=g
    return {phase,beat,round,adapt,field,lit,stock,log,sides,tape}
  }
  function carry(cards,type){
    const score=c=>{
      const x=M.stats(c)
      return x.budget+x.hp/6+x.atk/2+x.speed/2-x.carry+(type==='Hoarder'?8-C[c.id].supply*2:type==='Counter'?x.speed:0)
    }
    const sorted=cards.map(c=>[c,score(c)]).sort((a,b)=>b[1]-a[1])
    return sorted.filter(([u],i)=>i===0||u.id!==sorted[0][0].id).slice(0,2).map(x=>x[0])
  }
  function purchase(g,s=1){
    const p=g.sides[s],foe=g.sides[1-s],t=p.team,i=t.indexOf(null),hot=B.L.hot(g.book)
    const list=[]
    for(const k of [...g.locks[s],...g.cards.slice(0,M.poolSize).map((_,j)=>j)]){
      if(g.owner[k]!==-1)continue
      const c=g.cards[k],u=t.find(x=>x?.id===c.id)
      if(i<0?(!u||!u.hp||u.stars>=u.stats.stars||k>=M.poolSize):!!u)continue
      const price=B.quote(g,k).total,x=M.stats(c)
      const edge=B.relation(C[c.id].element,B.element(foe.team[i]))
      const rank=p.type==='Netdecker'?Math.max(0,4-hot.indexOf(c.id))*Number(hot.includes(c.id))*8:
        p.type==='Counter'?edge*20+(i>=2&&B.element(t[i-2])===M.elements[c.link]?9:0):
        -6*g.stock[c.id]+(B.ids(foe.team).includes(c.id)?12:0)
      const score=i<0?-price:(k>=M.poolSize?35:0)+x.atk+x.hp/6-price*2+rank
      list.push([score,k])
    }
    for(const [,k] of list.sort((a,b)=>b[0]-a[0])){
      try{S.apply(g,'buy',[s,k]);return true}catch{}
    }
    return false
  }
  function swapPlan(g,s){
    const t=g.sides[s].team,q=g.sides[1-s].team
    const fit=(i,j)=>!t[i]?.hp?0:8*B.relation(B.element(t[i]),B.element(q[j]))+(t[i].id===12&&g.lit[j]?7:0)+(t[i].id===5&&j===3?8:0)
    let best=0,pair
    for(let i=0;i<3;i++)for(let j=i+1;j<4;j++){
      if(t[i].drag===g.round||t[j].drag===g.round)continue
      const n=fit(i,j)+fit(j,i)-fit(i,i)-fit(j,j)
      if(n>best){pair=[i,j];best=n}
    }
    return pair
  }
  function read(g,s){
    const p=g.sides[s],f=g.sides[1-s]
    const swap=p.gold>B.bill(g,s).tax&&!p.swapped?swapPlan(g,s):null
    const scan=B.canRead(g,s)?f.team.findIndex(B.alive):-1
    const mask=B.canRead(g,1-s)?p.team.reduce((n,u,i)=>n+(u.hp&&u.en>=3?1<<i:0),0):0
    return {swap,scan,mask}
  }
  function move(g,s,rng){
    const i=g.beat%4,p=g.sides[s],u=p.team[i],q=g.sides[1-s],enemy=q.team[i]
    const opts=B.actions(g,s)
    if(!u.hp)return {kind:'Pass'}
    const kind=opts.includes('Ultimate')&&!(u.id===6&&!u.wind&&g.round<3)?'Ultimate':
      opts.includes('Skill')&&!(u.id===14&&p.team.every(v=>v.hp===v.max))?'Skill':'Strike'
    const r=rng(),read=p.reading
    let pace=p.type==='Netdecker'?(r<.65?0:r<.87?1:2):p.type==='Hoarder'?(r<.56?1:r<.86?0:2):r<.29?0:r<.60?1:2
    const past=g.log.at(-4)
    if(p.type==='Counter'&&past&&rng()<.13)pace=(B.pace(past.orders[1-s])+2)%3
    if(read?.round===g.round&&!read.done&&read.key===enemy.key)pace=read.timing==='Wind-up'?0:2
    if(foeGale(g,s)&&pace===1)pace=0
    if(u.id===20&&pace!==2)pace=0
    if(pace===2)return {kind:'Guard'}
    const a={kind,hold:pace===1}
    if(u.id===19&&a.hold&&kind!=='Strike'&&u.water<2)a.deep=true
    if(u.id===16&&kind==='Skill')a.slot=B.targets(g,s,kind).slots.sort((a,b)=>Number(g.lit[b])-Number(g.lit[a])||q.team[a].hp-q.team[b].hp)[0]
    return a
  }
  const foeGale=(g,s)=>g.field?.s===1-s&&g.field.kind==='gale'
  return {view,carry,move,purchase,swapPlan,read}
})(...(typeof module==='undefined'?[Blitz,MatchSession]:[require('./engine'),require('./session')]))
if(typeof module!=='undefined')module.exports=Rival
