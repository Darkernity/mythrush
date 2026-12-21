'use strict'
const B=require('./engine'),R=require('./bot')
const styles=['Netdecker','Counter','Hoarder','Rush','Spend','Turtle','Trap','Break','Feint','Search','Adapt']
const fixed=styles.slice(3,6),response=styles.slice(6,9)
const {C}=B
const params={guardValue:17,follow:9,adapt:0.5,reading:0.6,blend:0.74}
function stream(n){
  return ()=>{n^=n<<13;n^=n>>>17;n^=n<<5;return (n>>>0)/4294967296}
}
function previous(g,s){
  const h=[1,1,1]
  for(const l of g.log){
    const t=B.pace(l.orders[s])
    if(t>=0)h[t]++
  }
  return h
}
function priority(g,s){
  const i=g.beat&3,p=g.sides[s],u=p.team[i]
  if(!u.hp)return 'Pass'
  return B.ready(p,i)?'Ultimate':!u.freeze&&!u.cd?'Skill':'Strike'
}
function forecast(g,s,index){
  if(index===0)return 0
  const i=g.beat&3
  if(index===1)return +B.ready(g.sides[s],i)
  return B.ready(g.sides[1-s],i)?2:0
}
const numPace=r=>Math.floor(r()*3)
const reply=t=>(t+2)%3
function act(g,s,t){
  const k=priority(g,s)
  return {kind:k==='Pass'?k:t===2?'Guard':k,hold:t===1}
}
// Evaluate all targets and reservoir depths. Use one continuation estimate per
// pace. Values use the visible lane, current reserves and the next field.
function options(g,s){
  const i=g.beat&3,p=g.sides[s],q=g.sides[1-s],u=p.team[i],c=C[u.id]
  const result=[null,null,null]
  if(!u.hp)return result
  for(const a of B.legal(g,s)){
    const t=B.pace(a),v=q.team[a.slot],rel=B.relation(c.element,B.element(v))
    let dmg=0,future=0
    if(t===2){dmg=params.guardValue+(u.card.gift===1?8:0);future=4}
    else if(a.kind==='Strike'){
      dmg=B.attack(g,p.team,i)+(a.hold?5:u.card.gift===0?6:0)+u.wind*9
      future=3
    }else{
      const ult=a.kind==='Ultimate'
      dmg=ult?(Array.isArray(c.finisher)?68:c.finisher):c.power+u.stats.skillDelta
      if(ult&&[3,6,7,8,9,14,19].includes(u.id))dmg=4*(dmg+(u.id===19?B.waterLevel(u,a,g.field)*5:u.id===6?13*u.wind:0))
      if(ult&&[2,11,17].includes(u.id))dmg*=2
      if(ult&&u.id===4)dmg*=3
      if(!ult&&[9,10,14].includes(u.id))dmg+=26
      if(!ult&&p.ember&&!p.spent)dmg+=10
      future=params.follow*(a.hold?2:1)
      if(a.swap!==undefined)future+=3*B.relation(c.element,B.element(q.team[a.swap]))
      if(u.id===16&&g.lit[a.slot])dmg+=10
    }
    if(t!==2)dmg+=rel*7
    const val=dmg+future
    if(!result[t]||result[t].val<val)result[t]={a,dmg,future,val,speed:B.speed(g,s,a)}
  }
  return result
}
function search(g,s,r,adapt){
  const i=g.beat&3,p=g.sides[s],q=g.sides[1-s],u=p.team[i],v=q.team[i]
  if(!u.hp)return {kind:'Pass'}
  const x=options(g,s)
  if(!v.hp)return x[0].a
  const y=options(g,1-s),mat=new Float64Array(9)
  let steps=0
  for(let j=0;j<3;j++)for(let k=0;k<3;k++){
    const a=x[j],b=y[k],fast=a.speed>b.speed
    const edge=(k-j+3)%3
    const killA=j!==2&&a.dmg>=v.hp+v.shield&&fast,killB=k!==2&&b.dmg>=u.hp+u.shield&&!fast
    const riposte=(j===2&&k===0?1:k===2&&j===0?-1:0)*B.rules.riposte
    const parry=B.rules.wardUlt*((j===2&&b.a.kind==='Ultimate'?1:0)-(k===2&&a.a.kind==='Ultimate'?1:0))
    const now=a.dmg-b.dmg+riposte+parry+(edge===0?0:(edge===1?1:-1)*2*B.rules.pressure)+(killA?25:0)-(killB?25:0)
    // Last field persists for one beat. A knockout cancels the slower cast.
    const later=fast&&!killA?a.future*.25-b.future:a.future-(killB?.25:.5)*b.future
    mat[j*3+k]=now+later
    steps+=2
  }
  if(steps>4096)throw Error('Search cap')
  const reg=new Float64Array(6),prob=new Float64Array(6),sum=new Float64Array(3),pay=new Float64Array(6)
  const freq=adapt?[1,1,1]:null
  if(adapt)for(const log of g.log){
    const t=B.pace(log.orders[1-s])
    if(t>=0&&log.i===i)freq[t]++
  }
  for(let it=0;it<128;it++){
    for(let h=0;h<6;h+=3){
      const den=reg[h]+reg[h+1]+reg[h+2]
      for(let j=0;j<3;j++)prob[h+j]=den?reg[h+j]/den:1/3
    }
    if(adapt&&freq[0]+freq[1]+freq[2]>3)for(let k=0;k<3;k++)prob[k+3]=.5*(prob[k+3]+freq[k]/(freq[0]+freq[1]+freq[2]))
    pay.fill(0)
    for(let j=0;j<3;j++){
      sum[j]+=prob[j]
      for(let k=0;k<3;k++){const v=mat[j*3+k];pay[j]+=v*prob[k+3];pay[k+3]-=v*prob[j]}
    }
    for(let h=0;h<6;h+=3){
      const avg=prob[h]*pay[h]+prob[h+1]*pay[h+1]+prob[h+2]*pay[h+2]
      for(let j=0;j<3;j++)reg[h+j]=Math.max(0,reg[h+j]+pay[h+j]-avg)
    }
  }
  const w=r()*128
  return x[w<sum[0]?0:w<sum[0]+sum[1]?1:2].a
}
function choose(g,s,name,r){
  if(!g.sides[s].team[g.beat&3].hp)return {kind:'Pass'}
  if(B.profiles.includes(name))return R.move(g,s,r)
  if(name==='Random'){const a=B.legal(g,s);return a[Math.floor(r()*a.length)]}
  if(name==='Search'||name==='Adapt')return search(g,s,r,name==='Adapt')
  let t=Math.floor(r()*3)
  if(fixed.includes(name))t=forecast(g,s,fixed.indexOf(name))
  else if(response.includes(name)){
    const index=response.indexOf(name)
    t=reply(forecast(g,1-s,index))
    const prev=g.log.at(-1)
    if(r()>(index===2?.17:.34))t=prev&&r()<.09?reply(B.pace(prev.orders[1-s])):numPace(r)
  }else if(name==='Read'){
    const prev=g.log.at(-1)
    if(prev&&r()<params.reading)t=reply(B.pace(prev.orders[1-s]))
    else t=r()<.6?0:1
  }
  return act(g,s,t)
}
module.exports={styles,fixed,response,params,stream,previous,choose,search,forecast}
