'use strict';
const Pact=(()=>{
  const marks=['Brand','Hex','Flood','Gale'];
  // Front sends its element. Rear requests a particular mark. Interceptions
  // test the enemy *in the receiver's slot*, before a possible realm ward.
  const roles=[
    ['Vanguard','Pack scent','Strike from the front',1,0],
    ['Illusionist','Borrowed face','Face a different court',3,0],
    ['Sentinel','Rime','Stand in shadow',1,0],
    ['Stormcaller','Spring','Stand with a Tide partner',2,2],
    ['Warden','Gate duty','Face a front-row foe',1,1],
    ['Finisher','Dusk','Strike from the rear',0,0],
    ['Voyager','Deep lift','Have a Tide partner',3,3],
    ['Binder','Closed sea','Face another Tide beast',1,3],
    ['Leech','Bitter sap','Face a fused beast',2,1],
    ['Herald','Peace','Have a one-star partner',1,1],
    ['Bulwark','North wall','Guard from the front',0,2],
    ['Trapper','Black ink','Stand in shadow',1,1],
    ['Invoker','South wind','Have a Sky partner',1,2],
    ['Hunter','Ambush','Hunt in the rear',2,0],
    ['Healer','Dew','Face a sunlit slot',0,0],
    ['Devourer','Appetite','Own the last copy of your kind',2,1],
    ['Diver','Cloud step','Have a sunlit partner',3,0],
    ['Breaker','Bellows','Have another Fire in the row',2,0]
  ].map(([role,passive,when,want,tier])=>({role,passive,when,want,tier}));
  function passive(id,i,own,enemy,stock,lit){
    const u=own[i],foe=enemy[i],link=own[i^2];
    switch(id){
      case 0:case 4:case 10:return i<2;
      case 1:return u.realm!==foe.realm;
      case 2:case 11:return !lit[i];
      case 3:case 6:return link.element===2;
      case 5:case 13:return i>=2;
      case 7:return foe.element===2;
      case 8:return foe.stars>1;
      case 9:return link.stars===1;
      case 12:return link.element===3;
      case 14:return lit[i];
      case 15:return !stock[id];
      case 16:return lit[i^2];
      case 17:return own[i^1].element===0;
    }
  }
  const tiers=[
    {name:'Kindred',theme:'Hunters, companions & wandering omens',weight:140,color:'#80ead8'},
    {name:'Portent',theme:'Guardians of thresholds and change',weight:100,color:'#7ebaff'},
    {name:'Cardinal',theme:'Three guardians of the compass',weight:90,color:'#e591ff'},
    {name:'Worldborn',theme:'Beings on the scale of seas and worlds',weight:55,color:'#ffcb67'}
  ];
  for(const [i,t] of tiers.entries()){
    t.ids=roles.flatMap((r,j)=>r.tier===i?[j]:[]);
    t.chance=t.ids.length*t.weight/20;
  }
  function roll(ticket){
    if(!Number.isInteger(ticket)||ticket<0||ticket>=2000)throw Error('Invalid seal');
    for(const [i,r] of roles.entries())if((ticket-=tiers[r.tier].weight)<0)return i
  }
  // Rejection sampling. The outcome is persisted before the first reveal frame.
  function random(){
    const buf=new Uint32Array(1);
    do crypto.getRandomValues(buf);while(buf[0]>=4294966000);
    return buf[0]%2000
  }
  const fresh=()=>({seals:4,misses:0,pulls:[],discoveries:[],pin:null});
  function check(item){
    if(!item||!Number.isSafeInteger(item.seals)||item.seals<0||!Array.isArray(item.pulls)||
      !Number.isInteger(item.misses)||item.misses<0||item.misses>3||
      !Array.isArray(item.discoveries)||!item.discoveries.every(k=>Number.isInteger(k)&&k>=0&&k<3060)||
      !item.pulls.every(p=>Number.isInteger(p.id)&&roles[p.id])||
      !(item.pin===null||Number.isInteger(item.pin)&&roles[item.pin]))throw Error('Broken seal archive');
    return item
  }
  const key='unsolved.seals.v1';
  function read(storage){
    const raw=storage.getItem(key);return raw===null?fresh():check(JSON.parse(raw))
  }
  function write(storage,before,after){
    if(JSON.stringify(read(storage))!==JSON.stringify(before))throw Error('Archive changed · reopen to sync');
    const raw=JSON.stringify(check(after));storage.setItem(key,raw);
    if(storage.getItem(key)!==raw)throw Error('Archive unavailable');
    return after
  }
  function draw(book,choice=null,entropy=random){
    check(book);
    if(!book.seals)throw Error('Earn seals by locking a pact');
    const pity=book.misses===3;
    if(pity?(!Number.isInteger(choice)||!(roles[choice]?.tier>=2)):choice!==null)throw Error('Use the displayed seal rule');
    const ticket=pity?null:entropy(),id=pity?choice:roll(ticket),tier=roles[id].tier;
    const pull={id,tier,pity,ticket};
    return {...book,seals:book.seals-1,misses:tier>=2?0:book.misses+1,pulls:[...book.pulls,pull],pin:id}
  }
  function earn(book,round){
    const {k,copies}=round.bills[0];
    const discovery=!copies&&!book.discoveries.includes(k)&&round.scores[0].events.some(e=>e.relay?.ultimate);
    return {...book,seals:book.seals+1+Number(discovery),discoveries:discovery?[...book.discoveries,k]:book.discoveries}
  }
  return {marks,roles,passive,tiers,roll,random,fresh,read,write,draw,earn};
})();
if(typeof module!=='undefined')module.exports=Pact;
