'use strict';
const B=require('../engine'),{archetypes}=require('../../SKILL-SYSTEM-2026-12-15.json')[0];
const teams=Object.entries({...archetypes,
  'L Vault':[2,18,13,5],'M Rivers':[3,12,19,10],'N North':[20,1,6,9],
  'O Atlas':[21,4,9,5],'P Frontier':[18,20,21,19]});
const {profiles}=B;
// Same purchase order, two seats, nine ordered profiles. A fixed lineup skips
// the market clock, repositioning and rebuilding. Keep actual skills and relics.
function duel(a,b,x,y,seed,first=seed%2){
  const g=B.create(seed,profiles[y],-1,B.L.seed(),profiles[x]);
  let error;
  for(let k=0;k<4&&!error;k++)for(const s of [first,1-first]){
    try{B.buy(g,s,(s?b:a)[k],k)}catch(e){
      if(!/Reserve|mirrored|reserved/.test(e.message))throw e;
      error=e.message;break
    }
  }
  const row={x,y,seed,first,costs:g.sides.map(p=>40-p.gold)};
  if(error)return {...row,unfunded:true,error};
  g.phase='read';B.start(g);
  while(g.phase!=='end'){
    if(g.phase==='intervention')B.intervene(g);
    else if(g.phase==='between'){
      B.reward(g,0,g.choices[B.roll(seed,'gift'+g.round,3)]);
      g.phase='read';B.start(g)
    }else B.resolve(g,B.decide(g,0))
  }
  row.winner=g.winner;row.margin=B.value(g.sides[0])-B.value(g.sides[1]);row.rounds=g.round;
  return row
}
function matrix(){
  const names=teams.map(([name])=>name),grid=names.map(()=>names.map(()=>0)),cases=[];
  for(let a=0;a<teams.length;a++)for(let b=0;b<teams.length;b++)if(a!==b)
    for(let x=0;x<3;x++)for(let y=0;y<3;y++){
      const row=duel(teams[a][1],teams[b][1],x,y,109*x+17*y+11*a+b);
      cases.push({a,b,...row});
      if(!row.unfunded)grid[a][b]+=Number(!row.winner)
    }
  const matrix=names.map((name,k)=>{
    const list=cases.filter(c=>!c.unfunded&&(c.a===k||c.b===k));
    const home=list.filter(c=>c.a===k&&!c.winner).length,boss=list.filter(c=>c.b===k&&c.winner).length;
    const losses=new Set(list.filter(c=>[c.a,c.b][c.winner]!==k).map(c=>[c.a,c.b][c.winner]));
    return {name,played:list.length,wins:home+boss,home,boss,losingRivals:losses.size}
  });
  const cross=cases.filter(c=>!c.unfunded&&(c.a<11)!==(c.b<11));
  const newWins=cross.filter(c=>[c.a,c.b][c.winner]>=11).length;
  return {teams:Object.fromEntries(teams),names,matrix,grid,cases,cross:{newWins,oldWins:cross.length-newWins,played:cross.length},unfunded:cases.filter(c=>c.unfunded).length}
}
// Keep slot order. Every candidate differs from I by exactly one card.
// Paired home/away, identical seeds per rival for all candidates.
function counters(){
  const base=archetypes['I Netdecker'];
  return teams.map(([name,target],n)=>{
    const rows=[];
    for(let slot=0;slot<4;slot++)for(const {id} of B.C)if(!base.includes(id)){
      const candidate=base.slice();candidate[slot]=id;
      let margin=0,wins=0,played=0;
      for(let r=0;r<3;r++)for(const reverse of [0,1]){
        const v=duel(...(reverse?[target,candidate]:[candidate,target]),r,r,8100+n*3+r,1-reverse);
        if(v.unfunded)continue;
        played++;wins+=Number(v.winner===reverse);margin+=v.margin*(reverse?-1:1)
      }
      rows.push({slot,id,candidate,played,wins,margin})
    }
    rows.sort((a,b)=>b.wins-a.wins||b.margin-a.margin);
    return {name,best:rows.find(r=>r.played===6&&r.margin>0),rows}
  })
}
module.exports={teams,duel,matrix,counters};
if(require.main===module){
  const m=matrix();console.table(m.matrix);console.log(m.cross,m.unfunded);
  if(process.argv.includes('--counters'))console.table(counters().map(v=>({name:v.name,...v.best})))
}
