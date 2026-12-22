'use strict';
// Extend the two size-dependent parts of the old public readers, without touching src/.
const PactRoster=((C,legacy,seal)=>{
  const size=C.length,zeros=n=>Array(n).fill(0);
  function choose(n,k){
    if(n<k)return 0;
    let x=1;
    for(let j=1;j<=k;j++)x=x*(n-j+1)/j;
    return x
  }
  const N=choose(size,4);
  const valid=id=>Number.isInteger(id)&&id>=0&&id<size;
  function rank(ids){
    if(ids.length!==4||!ids.every(valid)||new Set(ids).size!==4)throw Error('Need four distinct beasts');
    return [...ids].sort((a,b)=>a-b).reduce((n,id,i)=>n+choose(id,i+1),0)
  }
  function unrank(n){
    if(!Number.isInteger(n)||n<0||n>=N)throw Error('Unknown fingerprint');
    const ids=[];
    for(let k=4,j=size-1;k;k--,j--){
      while(choose(j,k)>n)j--;
      ids.unshift(j);n-=choose(j,k)
    }
    return ids
  }
  function extend(book){
    if(book?.counts?.length===legacy.N){
      legacy.check(book);
      for(const k of ['counts','heat','picks','wins'])book[k].push(...zeros((k==='counts'?N:size)-book[k].length))
    }
    return check(book)
  }
  function check(b){
    for(const [k,n,max] of [['counts',N,65535],['heat',size,25],['picks',size,65535],['wins',size,65535]]){
      if(!Array.isArray(b?.[k])||b[k].length!==n||!b[k].every(v=>Number.isInteger(v)&&v>=0&&v<=max))throw Error('Invalid league '+k)
    }
    if(typeof b.seeded!=='boolean'||b.wins.some((v,i)=>v>b.picks[i]))throw Error('Invalid league');
    return b
  }
  function mark(book,ids,won){
    const k=rank(ids);
    book.counts[k]=Math.min(65535,book.counts[k]+1);
    for(let j=0;j<size;j++){
      const pick=ids.includes(j);
      book.heat[j]=Math.floor(7*book.heat[j]/8)+(pick?4:0);
      if(pick){
        book.picks[j]=Math.min(65535,book.picks[j]+1);
        if(won)book.wins[j]=Math.min(65535,book.wins[j]+1)
      }
    }
  }
  const featured=[0,1,7,5],priority=[0,10,18,20,21,1,4,3,2,8,11,7,6,9,14,13,16,12,15,17,19,5,22,23,24,25];
  function hot(book){
    const peak=Math.max(...book.counts);
    if(!peak)return featured.slice();
    return unrank(book.counts.indexOf(peak)).sort((a,b)=>priority.indexOf(a)-priority.indexOf(b))
  }
  const blank=()=>extend(legacy.blank());
  const clone=b=>({counts:b.counts.slice(),heat:b.heat.slice(),picks:b.picks.slice(),wins:b.wins.slice(),seeded:b.seeded});
  let initial;
  function seed(){
    if(initial)return clone(initial);
    const b=blank();b.seeded=true;
    // Four older demo locks allow a paid Griffin line on a fresh installation.
    for(const team of [[2,18,13,5],[3,12,19,10],[20,1,6,9],[21,4,9,5]])mark(b,team,false);
    for(let i=0;i<112;i++){
      mark(b,[[3,4,6,9],[2,5,8,11],[0,3,7,10]][i%3],i%4===1);
      mark(b,featured,i%4!==1);mark(b,featured,i%2===0)
    }
    initial=b;return clone(b)
  }
  const L={N,size,cap:legacy.cap,rank,unrank,extend,blank,seed,clone,check,mark,tax:legacy.tax,league:legacy.league,hot};
  const roles=C.map(c=>seal.roles[c.id]||{role:c.role,passive:c.passive.split('|')[0],when:c.power_and_cost,
    want:c.want,tier:seal.tiers.findIndex(t=>t.name===c.tier)});
  // The seal pool stays the launch roster of 22 beasts: its 2,310 tickets are
  // bound to the devnet pack recorded in the verified proof. Beasts 22+ join
  // the draft market, the catalogue and the shared print pool instead; their
  // roles above still resolve tier, want and passive for battle and display.
  const POOL=22,pool=C.slice(0,POOL).map(c=>c.id);
  const tickets=roles.slice(0,POOL).reduce((n,r)=>n+seal.tiers[r.tier].weight,0);
  const tiers=seal.tiers.map((t,i)=>{
    const ids=pool.filter(id=>roles[id].tier===i);
    return {...t,ids,chance:+(100*ids.length*t.weight/tickets).toFixed(2)}
  });
  function roll(ticket){
    if(!Number.isInteger(ticket)||ticket<0||ticket>=tickets)throw Error('Invalid seal');
    for(const id of pool)if((ticket-=tiers[roles[id].tier].weight)<0)return id
  }
  function archive(item){
    if(!item||!Number.isSafeInteger(item.seals)||item.seals<0||!Array.isArray(item.pulls)||
      !Number.isInteger(item.misses)||item.misses<0||item.misses>3||
      !Array.isArray(item.discoveries)||!item.discoveries.every(k=>Number.isInteger(k)&&k>=0&&k<N)||
      !item.pulls.every(p=>valid(p.id))||!(item.pin===null||valid(item.pin)))throw Error('Broken seal archive');
    return item
  }
  // Favor missing cores that complete an owned partner, then missing high tiers.
  const high=pool.map(id=>C[id]).filter(c=>roles[c.id].tier>=2);
  function pity(book,seed){
    const seen=new Set(book.pulls.map(p=>p.id));
    const score=c=>Number(!seen.has(c.id))*2+Number(c.partners.split(';')[0].split(',').some(i=>seen.has(+i)));
    const start=(seed>>>0)%high.length;
    return high.slice(start).concat(high.slice(0,start)).sort((a,b)=>score(b)-score(a)).slice(0,5).map(c=>c.id)
  }
  function draw(book,seed,ticket,choice){
    archive(book);
    if(!book.seals)throw Error('Missing free seal');
    const forced=book.misses===3;
    if(forced?!pity(book,seed).includes(choice):choice!==null)throw Error('Use the displayed seal rule');
    const id=forced?choice:roll(ticket),tier=roles[id].tier;
    const pull={id,tier,pity:forced,ticket:forced?null:ticket,pool:tickets};
    return {...book,seals:book.seals-1,misses:tier>=2?0:book.misses+1,pulls:[...book.pulls,pull],pin:id}
  }
  return {L,P:{marks:seal.marks,roles,tiers,tickets,roll,fresh:seal.fresh,archive,pity,draw,pool}}
})(...(typeof module==='undefined'?[Bestiary,Echo,Pact]:[require('./cards'),require('../src/ledger'),require('../src/pact')]));
if(typeof module!=='undefined')module.exports=PactRoster;
