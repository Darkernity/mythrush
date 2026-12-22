'use strict';
const Blitz = ((C, {L,P}, F) => {
  const check=(ok,msg)=>{if(!ok)throw Error(msg)};
  const copy=x=>JSON.parse(JSON.stringify(x));
  const hash=value=>{
    let x=2166136261;
    for(const c of String(value))x=Math.imul(x^c.charCodeAt(0),16777619);
    return x>>>0;
  };
  const roll=(seed,key,n)=>hash(seed+'|'+key)%n;
  function restore(raw){
    const data=JSON.parse(raw);
    const archive=P.archive(data.archive);
    // A spent inventory remains valid until the next lock reward.
    return {book:L.extend(data.book),archive}
  }
  function draw(archive,seed,choice=null){
    const limit=Math.floor(2**32/P.tickets)*P.tickets;
    let i=0,x;
    do x=hash('pact/'+seed+'/'+i++);while(x>=limit);
    return P.draw(archive,seed,x%P.tickets,choice)
  }
  const profiles=['Netdecker','Counter','Hoarder'];
  // Calibrated separately from the unchanged source card file. The matrix runner
  // can restore the first pass to compare the same teams under the same seeds.
  const tuning=C.tuning;
  const rules={bossHP:2,bossDiscount:0,income:12,guard:18,recover:1,readFee:1,aidFee:2,pace:[2,-2,-4],bank:1,cleanse:14,charge:5,ember:10,
    timers:{draft:35,read:6,battle:6,intervention:8,between:15},durations:[780,1100,1700,2100]};
  const elements=['Fire','Shade','Tide','Sky'];
  const ring=['Fire','Shade','Sky','Tide'];
  const relation=(a,b)=>!a||!b?0:ring[(ring.indexOf(a)+1)%4]===b?1:ring[(ring.indexOf(b)+1)%4]===a?-1:0;
  const relics=[
    ['Wild Prism','Each element adds 4 max HP and 2 damage.'],
    ['Flint','Single hits deal 6 more damage.'],
    ['River Glass','Healing restores 6 more HP.'],
    ['Iron Bark','Shields grant 6 extra protection.'],
    ['First Light','Start each round with 6 shield.'],
    ['Deep Reserve','Take 6 gold immediately.']
  ];
  // One global weather front. Written at cast time, applied only in the next clash.
  const fields=[
    ['Blood moon','hit',5],['Mirror veil','slow',3],['Permafrost','slow',4],
    ['Conductive rain','hit',6],['Hellfire','shield',7],['Afterglow','burn',5],
    ['Sky surge','speed',4],['Venom sea','poison',5],['Bitter roots','drain',1],
    ['Jade mist','shield',8],['North wall','shield',10],['Undertide','slow',3],
    ['Cinderfall','burn',6],['Hunter stars','hit',7],['Headwaters','heal',9],
    ['Bronze night','pierce',8],['Wing storm','speed',5],['Gold road','hit',6],
    ['Gold ridge','ridge',6],['Dam breach','flood',4],['Polar gale','gale',3],['Moon atlas','map',4],
    ['Phoenix ash','burn',5],['Serpent mire','poison',4],['First meadow','shield',6],['Abyssal pressure','hit',4]
  ];
  const wet=field=>[3,7,11,14,19].includes(field?.id);
  function waterLevel(unit,order,field,extra=0){
    return Math.min(4,(unit?.water||0)+(order.deep?3:order.hold?2:1)+Number(wet(field))+extra)
  }
  function weather(id,s,hold,water=hold?2:1){
    const [name,kind,n]=fields[id],value=n*(id===19?water:hold?2:1);
    const text={hit:'damage +',slow:'foe speed -',shield:'shield +',burn:'foe burn ',speed:'speed +',
      poison:'foe poison ',drain:'foe energy -',heal:'heal +',pierce:'strip shield ',
      ridge:'first hit −',flood:'flood hit ',gale:'cut charge · foe SPD −',map:'ignore disadvantage · hit +'}[kind]+value;
    return {name,kind,value,id,s,hold,text}
  }
  const alive=u=>!!(u&&u.hp>0);
  const ids=t=>t.filter(Boolean).map(u=>u.id);
  const live=t=>t.filter(alive);
  const has=(t,id)=>t.find(u=>alive(u)&&u.id===id);
  const element=u=>C[u?.id]?.element;
  const diversity=t=>new Set(t.filter(Boolean).map(element)).size;
  const energy=(u,n)=>{if(u)u.en=Math.max(0,Math.min(6,u.en+n))};
  const neighbors=i=>[i-1,i+1].filter(j=>j>=0&&j<4);
  const fresh=()=>({dots:[],confuse:0,armor:0,freeze:0,para:0});
  function unit(id,bond=-1){
    const c=C[id];
    return {id,hp:c.hp,max:c.hp,en:2+Number(id===bond),stars:1,paid:0,shield:0,cd:0,wind:0,water:0,
      used:false,drag:0,...fresh()}
  }
  const side=(type,bond)=>({type,bond,team:[null,null,null,null],gold:40,gate:100,marks:[null,null],
    relics:[],ember:false,spent:false,mirror:null,swapped:false,bench:{},uses:[],orders:[],rewards:[]});
  function create(seed=1,type=profiles[roll(seed,'bot',3)],bond=-1,book=L.seed(),player='Counter'){
    check(profiles.includes(type),'Unknown BOT');
    const row=F.rows[F.anchor],salt=F.hash+seed;
    const dark=roll(salt,Math.round(row.pressure*10000),2);
    const lights=[[0,3],[1,2],[0,2]][F.arena];
    return {seed,phase:'draft',round:1,beat:0,sec:0,book:L.clone(L.check(book)),sides:[side(player,bond),side(type,-1)],
      stock:C.map(c=>c.supply),history:[],bills:[],log:[],breaks:[],field:null,trace:[],lit:C.slice(0,4).map((_,i)=>lights.includes(i)),
      tape:{lights,dark:lights[dark],sale:roll(salt,Math.floor(row.liquidity),C.length),taker:roll(salt,Math.round(row.turnover*100),C.length)},
      pulse:null,choices:[],plan:null};
  }
  function quote(g,id){
    const c=C[id],heat=L.league(g.book.heat[id]),removed=c.supply-g.stock[id];
    const sale=g.phase==='draft'&&g.sec>=20&&g.sec<30&&id===g.tape.sale?1:0;
    return {base:c.cost_g,heat,removed,sale,total:c.cost_g+heat+2*removed-sale}
  }
  const price=(g,id)=>quote(g,id).total;
  function bill(g,s,team=ids(g.sides[s].team)){
    if(team.length<4)return {k:null,copies:0,tax:0};
    const k=L.rank(team),other=ids(g.sides[0].team);
    const copies=g.book.counts[k]+Number(s===1&&other.length===4&&L.rank(other)===k);
    return {k,copies,tax:L.tax(copies)}
  }
  const reserve=(g,s,team,gold)=>{
    if(gold<0)return false;
    if(team.length===4)return gold>=bill(g,s,team).tax;
    // Reserve for lock time. A live flash discount only applies to a purchase made now.
    const atLock=id=>{const q=quote(g,id);return q.total+q.sale};
    const pool=C.filter(c=>!team.includes(c.id)&&g.stock[c.id]).map(c=>c.id).sort((a,b)=>atLock(a)-atLock(b));
    function fill(start,t,left){
      if(t.length===4)return left>=bill(g,s,t).tax;
      for(let k=start;k<pool.length;k++){
        const cost=atLock(pool[k]);
        if(cost*(4-t.length)>left)break;
        if(fill(k+1,t.concat(pool[k]),left-cost))return true
      }
      return false
    }
    return fill(0,team,gold)
  };
  const shop=g=>g.phase==='draft'||g.phase==='between';
  const note=(g,msg)=>g.history.push({round:g.round,sec:g.sec,msg});
  function trade(g,s,id,op,before,paid){
    const after=price(g,id);
    g.trace.push({s,id,op,round:g.round,sec:g.sec,before,after,left:g.stock[id],paid});
    note(g,(s===0?'You':s===1?'BOT':'Pool')+' '+op+' '+C[id].name+' · '+before+' → '+(g.stock[id]?after+'g':'sold out'))
  }
  function adjust(g,p){
    for(const u of p.team.filter(Boolean)){
      const max=C[u.id].hp+18*(u.stars-1)+(p.relics.includes(0)?4*diversity(p.team):0)+(p.boss?rules.bossHP:0);
      if(alive(u))u.hp=Math.max(1,u.hp+max-u.max);
      u.max=max
    }
  }
  function buy(g,s,id,slot){
    check(shop(g),'Market closed');
    const p=g.sides[s],t=p.team,old=t.find(u=>u?.id===id);
    if(slot==null)slot=t.indexOf(null);
    check(C[id]&&g.stock[id],'Sold out');
    check(old||([0,1,2,3].includes(slot)&&!t[slot]),'Select an empty slot or sell first');
    check(!old||alive(old),'Fallen beast · sell first');
    const cost=price(g,id),team=ids(t);
    if(!old)team.push(id);
    check(reserve(g,s,team,p.gold-cost),'Reserve gold for four beasts and Echo Tax');
    // Prevent a late buy from spending the other seat's last viable completion.
    const q=g.sides[1-s];
    if(s===0&&team.length===4&&ids(q.team).length===4&&L.rank(team)===L.rank(ids(q.team)))
      check(q.gold>=L.tax(g.book.counts[L.rank(team)]+1),'Rival cannot cover mirrored Echo Tax');
    g.stock[id]--;
    if(!reserve(g,1-s,ids(q.team),q.gold)){
      g.stock[id]++;throw Error('Last affordable copy reserved')
    }
    p.gold-=cost;
    const u=old||p.bench[id]||unit(id,p.bond);
    if(old)u.stars++;else {t[slot]=u;delete p.bench[id]}
    u.paid+=cost;
    adjust(g,p);trade(g,s,id,old?'fused':'bought',cost,cost);
    return u
  }
  function sell(g,s,i){
    const p=g.sides[s],u=p.team[i];
    check(shop(g)&&u,'Select a filled slot');
    const id=u.id,refund=u.paid,before=price(g,id);
    g.stock[id]+=u.stars;
    if(!reserve(g,s,ids(p.team).filter(x=>x!==id),p.gold+refund)){
      g.stock[id]-=u.stars;throw Error('Cannot fund a replacement')
    }
    p.team[i]=null;p.gold+=refund;
    p.bench[id]={...u,paid:0,stars:1};
    adjust(g,p);trade(g,s,id,'sold',before,-refund)
  }
  function ember(g,s){
    const p=g.sides[s];
    check(shop(g)&&!p.ember&&reserve(g,s,ids(p.team),p.gold-4),'Ember unavailable · reserve 4g plus tax');
    p.gold-=4;p.ember=true;note(g,(s?'BOT':'You')+' lit Ember')
  }
  const movable=(g,u)=>u?.drag!==g.round;
  function switchSlots(g,p,a,b){
    const t=p.team;
    if(a===b||![a,b].every(i=>[0,1,2,3].includes(i)&&movable(g,t[i])))return false;
    [t[a],t[b]]=[t[b],t[a]];return true
  }
  function swap(g,s,a,b){
    const p=g.sides[s],read=g.phase==='read';
    check(shop(g)||(read&&!p.swapped),'Last swap already used');
    check(reserve(g,s,ids(p.team),p.gold-1),'Keep enough gold for the tax');
    check((p.team[a]||p.team[b])&&switchSlots(g,p,a,b),'Choose two different, unbound slots');
    p.gold--;if(read)p.swapped=true;
    note(g,(s?'BOT':'You')+' swapped '+(a+1)+' / '+(b+1))
  }
  const cheap=(g,ex=[])=>C.filter(c=>g.stock[c.id]&&!ex.includes(c.id)).map(c=>c.id)
    .sort((a,b)=>price(g,a)-price(g,b)||(a+g.tape.taker)%C.length-(b+g.tape.taker)%C.length);
  function botBuy(g,s){
    const p=g.sides[s],t=p.team,foe=g.sides[1-s].team,i=t.indexOf(null);
    const type=p.type,hot=L.hot(g.book);
    const pool=cheap(g,i<0?[]:ids(t)).filter(id=>i>=0||has(t,id));
    function rank(id){
      const c=C[id],rival=foe[i]||foe.find(Boolean),enemy=element(rival);
      const base=roll(g.seed,'pick'+s+i+id,9)+c.atk/3-price(g,id);
      const answer=({18:19,19:20,20:21,21:18})[rival?.id]===id;
      const fusion=i>=2&&C[t[i-2]?.id]?.pair===id;
      if(type==='Netdecker'){
        // Keep the popular core but pivot one exposed slot when a rival contests it.
        if(answer&&!p.pivot&&i>=0&&relation(C[hot[i]].element,enemy)<=0)return base+120;
        return base+(hot.includes(id)?100-hot.indexOf(id)*18:0)
      }
      if(type==='Counter')return base+30*relation(c.element,enemy)+(answer?16:0)+(fusion?7:0)+(i===3&&id===5?6:0);
      return base+(ids(foe).includes(id)?22:0)-g.stock[id]*13+(id===15||id===11?14:0)+(fusion?6:0)
    }
    for(const id of pool.sort((a,b)=>rank(b)-rank(a))){
      try{
        buy(g,s,id);
        if(type==='Netdecker'&&i>=0&&!hot.includes(id))p.pivot=true;
        return true
      }catch{}
    }
    return false
  }
  function botSwap(g,s){
    const p=g.sides[s],t=p.team,enemy=g.sides[1-s].team;
    const fit=(u,i)=>alive(u)?relation(element(u),element(enemy[i]))*8+Number(g.lit[i])*(u.id===12?8:1)+
      Number(i===3&&u.id===5)*6+Number(i>=2&&element(t[i-2])===elements[P.roles[u.id].want])*3:0;
    let best=-Infinity,pair;
    for(let i=0;i<3;i++)for(let j=i+1;j<4;j++){
      const n=fit(t[i],j)+fit(t[j],i)-fit(t[i],i)-fit(t[j],j);
      if(n>best&&movable(g,t[i])&&movable(g,t[j])){best=n;pair=[i,j]}
    }
    if(pair&&best>=0&&p.gold>bill(g,s).tax)swap(g,s,...pair)
  }
  function tick(g,dual=false){
    check(g.phase==='draft'&&g.sec<35,'Market closed');
    const sec=++g.sec;
    if(sec===8){g.pulse=cheap(g)[0];note(g,'Scavenger in 2s · '+C[g.pulse].name)}
    if(sec===10){
      const id=cheap(g).find(id=>{
        g.stock[id]--;const safe=g.sides.every((p,s)=>reserve(g,s,ids(p.team),p.gold));g.stock[id]++;return safe
      });
      if(id!==undefined){const before=price(g,id);g.stock[id]--;trade(g,2,id,'scavenged',before,0)}
      g.pulse=null
    }
    if(sec===20||sec===30){
      const id=g.tape.sale,after=price(g,id),start=sec===20;
      trade(g,2,id,start?'discounted':'restored',after+(start?1:-1),0);
      if(!start)note(g,'Sell pressure · slot '+(g.tape.dark+1)+' dark in round 2')
    }
    for(const s of dual?[sec%2,1-sec%2]:[1]){
      const p=g.sides[s];
      if([3,9,15,22].includes(sec)||sec===27&&p.type==='Hoarder')botBuy(g,s);
      if(sec===32&&p.type==='Counter'&&p.gold>=bill(g,s).tax+4)ember(g,s)
    }
  }
  function fillTeam(g,s){
    const p=g.sides[s];
    while(p.team.includes(null)){
      if(!botBuy(g,s))throw Error('No funded roster')
    }
  }
  function prepare(g,dual=false){
    check(shop(g),'Wrong stage');
    if(g.phase==='draft')while(g.sec<35)tick(g,dual);
    else for(const s of [0,1])if(g.sides[s].rewards.length<g.round-1)reward(g,s,g.choices[0]);
    for(const s of [0,1])fillTeam(g,s);
    if(g.phase==='between'){
      for(const s of dual?[0,1]:[1]){
        const p=g.sides[s];
        for(const [i,u] of p.team.entries())if(!alive(u)){sell(g,s,i);fillTeam(g,s)}
        botBuy(g,s)
      }
    }
    g.phase='read';
    for(const s of dual?[0,1]:[1]){
      botSwap(g,s);
      if(canRead(g,s)){
        const slot=g.sides[1-s].team.findIndex(u=>alive(u)&&[19,6,3,12].includes(u.id));
        if(slot>=0)readTiming(g,s,slot)
      }
    }
  }
  function reward(g,s,id){
    const p=g.sides[s];
    check(g.phase==='between'&&g.choices.includes(id)&&p.rewards.length<g.round-1,'Choose once per interval');
    p.rewards.push(id);
    if(id===5)p.gold+=6;else p.relics.push(id);
    adjust(g,p)
  }
  function cost(p,u){return C[u.id].cost-(p.boss?rules.bossDiscount:0)}
  function canRead(g,s){
    const p=g.sides[s];
    return g.phase==='read'&&!p.reading&&has(p.team,21)?.en>=rules.readFee
  }
  // This is a one-off forecast. A swap, a new field or the player's order may change it.
  function readTiming(g,s,i){
    check(canRead(g,s)&&[0,1,2,3].includes(i)&&alive(g.sides[1-s].team[i]),'Reading unavailable');
    const p=g.sides[s],seer=has(p.team,21),preview=copy(g);
    start(preview);
    const plan=decide(preview,1-s,i);
    energy(seer,-rules.readFee);
    p.reading={round:g.round,slot:i,id:g.sides[1-s].team[i].id,timing:plan.hold?'Wind-up':'Quick'};
    note(g,(s?'BOT':'You')+' · Baize −1e · '+C[p.reading.id].name+' · '+p.reading.timing);
    return p.reading
  }
  function relay(p,i){
    if(i<2)return {points:0,match:false,charged:false};
    const m=p.marks[i-2],u=p.team[i];
    const match=!!m&&m.element===elements[P.roles[u.id].want];
    return {points:m?(match?12:4):0,match,charged:match&&m.charged,element:m?.element}
  }
  function start(g){
    check(g.phase==='read','Read orders first');
    const bills=g.sides.map((p,s)=>({...bill(g,s),gold:p.gold,team:p.team.map(u=>[u.id,u.stars]),ember:p.ember}));
    for(const [s,p] of g.sides.entries()){
      check(p.gold>=bills[s].tax,'Cannot cover Echo Tax');p.gold-=bills[s].tax;
      p.paidTax=bills[s].tax;p.escrow=false;
      for(const [i,u] of p.team.entries())if(alive(u)){
        energy(u,1);
        if(p.relics.includes(4))u.shield=Math.min(40,u.shield+6);
        const mate=p.team[i^2];
        if(u.id===3&&alive(mate)&&element(mate)==='Tide')for(const v of [u,mate])v.hp=Math.min(v.max,v.hp+6);
        if(u.id===14&&g.lit[i])for(const v of live(p.team))v.hp=Math.min(v.max,v.hp+5)
      }
      p.orders.push(p.team.map(u=>[u.id,u.stars]));
    }
    g.bills.push(bills);g.phase='battle';prime(g)
  }
  function between(g){
    g.round++;g.phase='between';g.sec=0;
    // The skill layer can cross a round boundary. Unit afflictions cannot.
    g.lit=g.tape.lights.length?[0,1,2,3].map(i=>g.tape.lights.includes(i)):g.lit;
    if(g.round===2)g.lit[g.tape.dark]=false;else g.lit=g.lit.map(v=>!v);
    for(const [s,p] of g.sides.entries()){
      p.gold+=rules.income;p.boss=g.round===3&&s===1;
      Object.assign(p,{swapped:false,ember:false,spent:false,mirror:null,marks:[null,null],fox:false,venom:false,
        haste:0,slow:0,peace:0,gnaw:false,last:null,first:null});
      for(const u of [...p.team,...Object.values(p.bench)]){
        if(alive(u))u.hp=Math.min(u.max,u.hp+12);
        Object.assign(u,fresh(),{shield:0,cd:Math.max(0,u.cd-1)})
      }
      adjust(g,p)
    }
    g.choices=relics.map((_,id)=>id).filter(id=>g.sides.every(p=>!p.relics.includes(id)))
      .sort((a,b)=>hash('gift/'+g.seed+'/'+g.round+'/'+a)-hash('gift/'+g.seed+'/'+g.round+'/'+b)).slice(0,3);
    reward(g,1,g.choices[roll(g.seed,'gift'+g.round,3)])
  }

  const low=t=>t.indexOf(live(t).sort((a,b)=>a.hp-b.hp)[0]);
  function attack(g,t,i){
    const u=t[i];
    if(!u)return 0;
    return C[u.id].atk+4*(u.stars-1)+(u.id===5&&i>=2&&u.hp*2>u.max?4:0)+(u.id===15&&!g.stock[15]?5:0)
  }
  function ready(p,i){
    const u=p.team[i];
    return alive(u)&&!u.freeze&&!u.used&&u.en+(relay(p,i).charged?2:0)>=cost(p,u)
  }
  function actions(g,s,i=g.beat%4){
    const p=g.sides[s],u=p.team[i];
    if(!alive(u))return ['Pass'];
    return ['Strike',...(!u.cd&&!u.freeze?['Skill']:[]),'Guard',...(ready(p,i)?['Ultimate']:[])]
  }
  // All actions use a single canonical set of target handles. A group handle
  // only confirms that group. It never changes the numerical targets.
  function targets(g,s,kind,i=g.beat%4){
    const p=g.sides[s],t=p.team,e=g.sides[1-s].team,u=t[i],id=u.id;
    const all=[0,1,2,3],friends=all.filter(j=>alive(t[j]));
    let side=1-s,slots=[i],rule='Opposite';
    if(kind==='Guard'){side=s;rule='Self'}
    if(kind==='Skill'){
      if(id===16){slots=[i,...neighbors(i)];rule='Opposite or adjacent'}
      if(id===9){side=s;slots=friends;rule='All allies'}
      if(id===14){side=s;slots=[low(t)];rule='Lowest HP ally'}
      if(id===10){side=s;rule='Self + lane rear'}
      if(id===4)rule='Opposite + nearest'
    }
    if(kind==='Ultimate'){
      if([3,6,7,8,19].includes(id)){slots=all;rule='All foes'}
      if([9,14].includes(id)){slots=friends;side=s;rule='All allies'}
      if([2,11,25].includes(id)){slots=[0,1];rule='Front row'}
      if(id===17||id===20){slots=[i%2,i%2+2];rule='Entire lane'}
      if(id===1){slots=[p.mirror?.slot??i];rule='Reflected slot'}
      if(id===16){
        const pool=all.filter(j=>alive(e[j])).sort((a,b)=>attack(g,e,b)-attack(g,e,a));
        slots=[pool[0]??i];rule='Highest ATK'
      }
    }
    if(kind==='Pass')slots=[];
    return {side,slots,rule}
  }
  function normalize(g,s,cmd,i=g.beat%4){
    const kind=cmd?.kind||'Strike',allow=actions(g,s,i);
    if(allow[0]==='Pass')return {kind:'Pass',hold:false,i,slot:i,side:1-s};
    check(allow.includes(kind),'Action unavailable');
    const {side,slots}=targets(g,s,kind,i),slot=cmd.slot??slots[0];
    check(slots.includes(slot)&&(cmd.side==null||cmd.side===side),'Illegal target');
    const ret={kind,hold:kind!=='Guard'&&!!cmd.hold,i,slot,side};
    if(cmd?.deep){
      check(ret.hold&&g.sides[s].team[i].id===19&&['Skill','Ultimate'].includes(kind),'Illegal reservoir depth');
      ret.deep=true
    }
    if(cmd.swap!=null){
      check(kind==='Skill'&&g.sides[s].team[i].id===6&&cmd.swap!==i&&alive(g.sides[s].team[cmd.swap]),'Illegal wind swap');
      ret.swap=cmd.swap
    }
    return ret
  }
  function decide(g,s,i=g.beat%4){
    const p=g.sides[s],t=p.team,o=g.sides[1-s],u=t[i],foe=o.team[i];
    const opts=actions(g,s,i),r=roll(g.seed,s+'act'+g.round+'-'+i,100);
    if(!alive(u))return normalize(g,s,{},i);
    const danger=ready(o,i)&&alive(foe),lead=relation(element(u),element(foe));
    let kind='Strike';
    if(danger&&(p.type==='Counter'?r<42:r<14)&&!ready(p,i)&&u.hp<100)kind='Guard';
    else if(ready(p,i)&&!(tuning.policy&&u.id===13&&g.round===1&&!stacks(foe,"poison"))&&!(u.id===1&&!p.mirror)&&!(u.id===6&&!u.wind&&g.round<3))kind='Ultimate';
    else if(opts.includes('Skill')&&!(u.id===14&&live(t).every(v=>v.hp===v.max))&&!(u.id===6&&u.wind))kind='Skill';
    else if(danger&&u.hp<=44&&r<65)kind='Guard';
    const hold=u.hp>58&&!danger&&(lead<0||r<(p.type==='Hoarder'?72:40));
    const cmd={kind,hold};
    if(u.id===20||foe?.id===20||g.field?.kind==='gale'&&g.field.s!==s)cmd.hold=false;
    else if(u.id===19&&['Skill','Ultimate'].includes(kind)&&(!danger||tuning.policy&&u.hp>96)&&u.hp>64){
      cmd.hold=true;
      if(u.water<2&&(tuning.policy&&kind==="Ultimate"||r<65))cmd.deep=true
    }
    if(p.reading?.round===g.round&&p.reading.id===foe?.id&&p.reading.timing==='Wind-up'){
      cmd.hold=false;delete cmd.deep
    }
    if(kind==='Skill'&&u.id===16)cmd.slot=targets(g,s,kind,i).slots.sort((a,b)=>Number(g.lit[b])-Number(g.lit[a])||o.team[a].hp-o.team[b].hp)[0];
    if(kind==='Skill'&&u.id===6&&lead<0){
      const better=t.findIndex((v,j)=>j!==i&&alive(v)&&relation(element(u),element(o.team[j]))>0);
      if(better>=0)cmd.swap=better
    }
    return normalize(g,s,cmd,i)
  }
  function intent(g,s,i=g.beat%4){
    const a=i===g.beat%4&&s===1&&g.plan?g.plan:decide(g,s,i),u=g.sides[s].team[i];
    const k=a.kind,group=k==='Ultimate'?'Ultimate':k==='Guard'||a.side===s?'Ward':
      k==='Pass'?'Fallen':k==='Skill'&&[7,13].includes(u.id)?'Venom':k==='Skill'?'Skill':'Attack';
    const threat=group==='Ultimate'?'Severe':group==='Ward'||group==='Fallen'?'Low':
      k==='Skill'||attack(g,g.sides[s].team,i)>=36?'High':'Medium';
    return {group,threat}
  }
  function prime(g){g.plan=decide(g,1)}
  function speed(g,s,a){
    const {i,kind,hold}=a,p=g.sides[s],t=p.team,u=t[i],id=u.id,left=t[i-1];
    if(kind==='Pass')return -99;
    // An AoE handle confirms the set, never optimizes initiative.
    const directed=(kind==='Skill'&&id===16)||(kind==='Ultimate'&&[1,16].includes(id));
    const enemy=g.sides[1-s].team[directed?a.slot:i];
    let n=C[id].speed+rules.pace[a.deep?2:hold?1:0]+(relation(element(u),element(enemy))>0?2:0);
    if(id===0&&i<2&&u.hp===u.max)n+=2;
    if(id===6&&alive(left)&&(left.stars>1||p.last===left.id))n+=2;
    if(id===12&&g.lit[i]&&kind==='Skill')n+=3;
    if(id===17&&alive(t[i^1])&&element(t[i^1])==='Fire')n+=2;
    if(id===20&&g.field?.s===1-s)n+=2;
    if(id===22&&u.hp*2<=u.max)n+=2;
    if(u.drag===g.round)n-=3;
    if(u.para)n-=4;
    if(p.haste>g.beat)n+=2;
    if(p.slow>g.beat)n-=2;
    if(g.field?.s===s&&g.field.kind==='speed')n+=g.field.value;
    if(g.field?.s===1-s&&['slow','gale'].includes(g.field.kind))n-=g.field.value;
    return n
  }
  function cleanse(u,keys=['poison','burn','freeze','confuse']){
    for(const key of keys){
      const index=u.dots.findIndex(d=>d.kind===key);
      if(index>=0){u.dots.splice(index,1);return key}
      if(u[key]){u[key]=0;return key}
    }
    return ''
  }
  const stacks=(u,k)=>u.dots.filter(d=>d.kind===k).length;
  function shield(u,n){
    if(!alive(u))return 0;
    const old=u.shield;u.shield=Math.min(40,u.shield+n);return u.shield-old
  }
  const kin=(t,j)=>[j,j^2].some(k=>alive(t[k])&&t[k].id===9&&alive(t[k^2])&&t[k^2].stars===1);
  function value(p){return p.gate*2+p.team.reduce((n,u)=>n+u.hp,0)}
  function totalEnergy(p){return live(p.team).reduce((n,u)=>n+u.en,0)}
  function summary(g){
    return g.sides.map(p=>({gate:p.gate,value:value(p),energy:totalEnergy(p),
      units:p.team.map(u=>[u.id,u.hp,u.shield,u.en,u.stars,u.cd,u.used])}))
  }
  function winner(g){
    const [p,q]=g.sides;
    if(g.broken!==undefined)return 1-g.broken;
    if(!p.gate!==!q.gate)return p.gate?0:1;
    const diff=value(p)-value(q)||totalEnergy(p)-totalEnergy(q);
    return diff?Number(diff<0):hash(g.seed)%2
  }
  function resolve(g,order={kind:'Strike'},expected=g.beat,frames=null){
    check(g.phase==='battle'&&expected===g.beat,'Stale clash');
    const i=g.beat%4,n=g.beat+1,orders=[normalize(g,0,order),g.plan],sides=g.sides;
    const log={n,round:g.round,i,orders,before:summary(g),incoming:g.field,events:[],actors:[],changes:[]};
    const incoming=g.field;
    let outgoing=null,first=true,ridge=false,drought=-1;
    const interrupted=[false,false];
    const record=(s,slot,type,amount,extra={})=>log.events.push({s,slot,type,amount,...extra});
    function sh(s,j,amount,why='Shield'){
      const p=sides[s],u=p.team[j];
      if(alive(u))record(s,j,why,shield(u,amount+(p.relics.includes(3)?6:0)),{requested:amount})
    }
    function heal(s,j,amount,overflow=0){
      const p=sides[s],u=p.team[j];
      if(!alive(u))return;
      if(drought===s){record(s,j,'Drought blocked healing',amount);return}
      let h=amount+(p.relics.includes(2)?6:0);
      if(stacks(u,'burn')>=3)h=Math.floor(h*7/10);
      const add=Math.min(u.max-u.hp,h);
      u.hp+=add;record(s,j,'Heal',add,{requested:h});
      if(overflow&&add<h)sh(s,j,Math.min(16,h-add)+overflow-16,'Overflow')
    }
    function clear(s,j,keys){
      const u=sides[s].team[j],which=cleanse(u,keys);
      if(which)record(s,j,'Cleanse '+which,1);
      return which
    }
    function dispelControl(s,all){
      const t=sides[s].team;
      for(let d=1;d<=4;d++){
        const k=(i+d)%4;
        if(alive(t[k])&&clear(s,k,['freeze','confuse','para','drag'])&&!all)break
      }
    }
    function dot(s,j,kind,turns,power,source){
      const p=sides[s],u=p.team[j];
      if(!alive(u)||kind==='poison'&&u.id===1)return;
      if(['poison','burn'].includes(kind)&&stacks(u,kind)>=3)u.dots.splice(u.dots.findIndex(x=>x.kind===kind),1);
      u.dots.push({kind,turns,power,source});record(s,j,'Apply '+kind,turns);
      if(kind==='poison'&&has(p.team,1)&&!p.fox){p.fox=true;clear(s,j,['poison'])}
    }
    function strip(s,j,amount){
      const t=sides[s].team,v=t[j],before=v.shield;
      v.shield=Math.max(0,before-amount);
      if(v.id===10&&before&&!v.shield&&has(t,12)){energy(has(t,12),1);record(s,t.indexOf(has(t,12)),'North & South',1)}
      return before-v.shield
    }
    function wound(s,j,amount,type,{full=false,bypass=false,source,parts}={}){
      const p=sides[s],v=p.team[j],hp=v.hp;
      const absorbed=bypass?0:strip(s,j,amount);
      const rest=amount-absorbed,lost=Math.min(hp,rest),gate=Math.min(p.gate,Math.floor((rest-lost)/(full?1:2)));
      v.hp-=lost;p.gate-=gate;
      if(!p.gate&&g.broken===undefined)g.broken=s;
      record(s,j,type,lost,{source,parts,raw:amount,absorbed,gate,kill:hp>0&&!v.hp});
      return {lost,kill:hp>0&&!v.hp}
    }
    const speeds=orders.map((a,s)=>speed(g,s,a));
    const priority=s=>orders[s].kind==='Guard'?100:speeds[s];
    const seq=[0,1].sort((a,b)=>priority(b)-priority(a)||(roll(g.seed,'tie'+n,2)?b-a:a-b));
    log.speeds=speeds;
    // Commit costs before attacks. Later energy theft cannot invalidate a sealed order.
    const marks=sides.map(p=>relay(p,i));
    for(const [s,p] of sides.entries()){
      const u=p.team[i],a=orders[s];
      if(marks[s].charged&&alive(u)){energy(u,2);record(s,i,'Charged relay',2)}
      if(marks[s].charged&&alive(u)){
        const source=p.marks[i-2].source,front=p.team[i-2];
        // Require the actual sender. A swap cannot borrow a different ally's fusion.
        if(alive(front)&&front.id===source){
          if(source===18&&u.id===5)sh(s,i,8,'Sun Vault');
          if(source===3&&u.id===19){u.water=Math.min(4,u.water+1);record(s,i,'Twin Rivers',1)}
          if(source===20&&u.id===6){u.wind=Math.min(3,u.wind+1);record(s,i,'High Latitude',1)}
          if(source===21&&u.id===9){energy(front,1);record(s,i-2,'Living Atlas',1)}
        }
      }
      if(i>=2)p.marks[i-2]=null;
      if(a.kind==='Ultimate'){energy(u,-cost(p,u));u.used=true}
      if(u.para===n)u.para=0;
      if(u.freeze===n)u.freeze=0
    }
    if(incoming){
      const {s,kind,value:v,id}=incoming,foe=1-s;
      if(kind==='shield')sh(s,i,v,'Field shield');
      if(kind==='heal')heal(s,i,v);
      if(kind==='poison'||kind==='burn')dot(foe,i,kind,1,v,id);
      if(kind==='drain')energy(sides[foe].team[i],-v);
      if(kind==='pierce')strip(foe,i,v);
      if(kind==='flood')wound(foe,i,v,'Flood',{source:19});
      if(kind==='gale'&&orders[foe].hold){interrupted[foe]=true;record(foe,i,'Gale cut charge',1)}
      record(s,i,incoming.name,v)
    }
    function act(s){
      const a=orders[s],p=sides[s],q=sides[1-s],t=p.team,e=q.team,u=t[i],id=u.id,c=C[id],r=marks[s];
      const kind=a.kind,skill=kind==='Skill',ult=kind==='Ultimate',strike=kind==='Strike',j=a.slot;
      const f=1-s,partner=k=>has(t,k),enemy=e[j];
      const hold=a.hold&&!interrupted[s];
      const event={s,id,kind,side:a.side,slot:j,hold,from:log.events.length,first};
      if(interrupted[s])event.interrupted=true;
      if(a.deep&&hold)event.deep=true;
      log.actors.push(event);
      if(!alive(u)||g.broken!==undefined){event.skipped=true;return}
      const leading=first;first=false;p.last=id;
      if(kind==='Guard'){
        sh(s,i,rules.guard+r.points,'Guard');energy(u,rules.recover);clear(s,i,['bleed']);return
      }
      const burn=p.ember&&!p.spent&&skill?rules.ember:0;
      if(burn){p.spent=true;record(s,i,'Ember',burn)}
      const charged=r.charged,link=r.points;
      const bonus=link+burn;
      const weakness=skill&&u.confuse===1?8:0;
      let counter=false;
      const orderBuff=skill||ult;
      let water=0;
      if(orderBuff&&id===19){
        water=waterLevel(u,event,incoming);
        if(wet(incoming))record(s,i,'Exile',1);
        record(s,i,'Reservoir',water);
        u.water=ult?0:water
      }
      if(orderBuff&&id===20){
        if(leading&&orders[f].hold){interrupted[f]=true;record(f,i,'Wing shear',1)}
        if(outgoing?.s===f){record(f,i,'Swept '+outgoing.name,1);outgoing=null}
      }
      const singleMatch=(slot)=>relation(c.element,element(e[slot]));
      function hit(slot,base,extra=0,single=true,full=false){
        const v=e[slot],was=alive(v),rel=single&&was?singleMatch(slot):0;
        const map=incoming?.s===s&&incoming.kind==='map';
        const parts={base,counter:rel>0?8:rel<0&&!map?-6:0,relay:single?link:Math.min(link,tuning.spread),field:map||incoming?.s===s&&incoming.kind==='hit'?incoming.value:0};
        const modifiers={};
        const add=(reason,n)=>{if(n)modifiers[reason]=n};
        add(skill?c.skill:ult?c.ult:'Wind',extra);add('Ember',burn);add('Confusion',-weakness);
        if(strike&&hold)add('Charge',rules.charge);
        if(p.relics.includes(0))add('Prism',2*diversity(t));
        if(p.relics.includes(1)&&single)add('Flint',6);
        if(id===8&&v.stars>1)add('Bitter Sap',6);
        if(id===12&&leading&&alive(t[i^2])&&element(t[i^2])==='Sky')add('South Wind',6);
        if(id===13&&i>=2&&stacks(v,'poison'))add('Ambush',6);
        if(id===13&&v.armor&&partner(2))add('Star Hunters',10);
        let escrow=false;
        if(was){
          if(!ridge&&incoming?.kind==='ridge'&&incoming.s===f&&slot===i){
            parts.field-=incoming.value;ridge=true
          }
          const sentinel=e[slot-2];
          if(single&&slot>=2&&sentinel.id===18&&alive(sentinel)&&q.paidTax&&!q.escrow&&sentinel.en){
            energy(sentinel,-1);q.escrow=escrow=true;
            record(f,slot-2,'Paid Escrow',-1);add('Paid Escrow',-10)
          }
          if(v.armor)add('Exposed',6);
          if(v.id===2&&!g.lit[slot]&&strike)add('Rime',-6);
          if(v.id===7&&single&&v.hp*2<=v.max)add('Closed Sea',-6);
          if((v.id===11||v.id===25)&&!g.lit[slot]&&skill)add('Black Ink',-8);
          if(v.id===16&&strike&&speeds[f]>=speeds[s])add('Cloud Step',-6)
          if(slot>=2&&e[slot-2].id===4&&alive(e[slot-2]))add('Gate Duty',has(e,5)?-14:-10)
        }
        const raw=[...Object.values(parts),...Object.values(modifiers)].reduce((a,b)=>a+b,0);
        let amount=Math.max(0,raw);
        add('Floor',amount-raw);
        if(q.peace===n&&ult){const reduced=Math.floor(amount*7/10);add('Peace',reduced-amount);amount=reduced}
        parts.modifiers=modifiers;
        parts.other=amount-parts.base-parts.counter-parts.relay-parts.field;
        if(rel>0)counter=true;
        const reflect=was&&v.id===10&&v.shield>0;
        const result=wound(f,slot,amount,'Hit',{parts,source:id,full});
        if(single&&was&&(!q.mirror||amount>q.mirror.damage))q.mirror={damage:amount,slot:i};
        if(reflect&&alive(u))wound(s,i,6,'Reflect',{source:10});
        if(escrow&&alive(u))wound(s,i,5,'Reclaim',{source:18});
        return result
      }
      const group=(base,extra=0)=>e.map((v,k)=>hit(k,base,extra,false));
      const allies=fn=>t.forEach((v,k)=>{if(alive(v))fn(v,k)});
      const sold=g.stock[id]===0,abyss=sold||partner(15)&&C.some(c=>c.element==='Tide'&&!g.stock[c.id]);
      const empty=g.stock.filter(x=>!x).length+Number(!!partner(11)&&!g.stock[11]);
      if(strike){
        hit(i,attack(g,t,i),id===6?u.wind*9:0);
        if(id===6)u.wind=0;
        energy(u,rules.recover)
      }else if(skill){
        const base=c.power;
        u.cd=Math.max(1,c.cd-Number(u.stars===3));
        switch(id){
          case 0:{
            const firstBlood=i===0&&leading;
            hit(i,base,firstBlood?10:0);
            if(firstBlood)dot(f,i,'bleed',2,5,id);
            if(charged&&(partner(7)||partner(8)))for(const k of neighbors(i))hit(k,14,0,false);
            break
          }
          case 1:{
            const cap=partner(9)?48:base;
            hit(i,Math.min(cap,alive(t[i+1])?attack(g,t,i+1):attack(g,t,i)));
            if(![1,24].includes(enemy.id)){enemy.confuse=2;record(f,i,'Confuse',1)}
            if(partner(9))sh(s,t.indexOf(partner(9)),10);
            break
          }
          case 2:
            hit(i,base,attack(g,e,i)>=35?8:0);
            record(f,i,'Shatter',strip(f,i,40));enemy.armor=3;break;
          case 3:{
            hit(i,base);const k=low(t);
            if(k>=0){heal(s,k,Math.min(24,diversity(t)*6));if(diversity(t)>=3)energy(t[k],1)}
            break
          }
          case 4:{
            const both=i>0&&i<3&&alive(t[i-1])&&alive(t[i+1])&&element(t[i-1])!==element(t[i+1])?8:0;
            hit(i,base,both);hit(i===3?2:i+1,14,both,false);break
          }
          case 5:
            hit(i,i===3?52:base);if(i===3)dot(f,i,'burn',2,6,id);break;
          case 6:
            hit(i,base);u.wind=Math.min(3,u.wind+1);
            if(a.swap!=null&&movable(g,u)&&movable(g,t[a.swap])){
              log.changes.push([s,i,a.swap]);if(partner(16))u.wind=Math.min(3,u.wind+1)
            }break;
          case 7:
            hit(i,base);dot(f,i,'poison',3+Number(!!p.gnaw),6,id);
            if(element(t[0])===element(t[3]))for(const k of neighbors(i))dot(f,k,'poison',3+Number(!!p.gnaw),6,id);
            break;
          case 8:{
            hit(i,base,Math.min(24,(q.relics.length+e.reduce((sum,v)=>sum+v.stars-1,0))*6));
            if(enemy.en>=2){energy(enemy,-1);energy(u,1);record(f,i,'Steal',1)}
            if(partner(7)){p.gnaw=true;for(const v of e)for(const d of v.dots)if(d.source===7)d.turns++}
            break
          }
          case 9:{
            const teamShield=base+4*(live(t).filter(v=>element(v)==='Sky').length-1)+(partner(1)?6:0);
            allies((v,k)=>sh(s,k,teamShield+bonus));
            for(const key of ['poison','burn']){
              const k=t.findIndex(v=>stacks(v,key));
              if(k>=0){clear(s,k,[key]);break}
            }break
          }
          case 10:{
            const edge=i===0||i===3?8:0;sh(s,i,base+edge+bonus);
            sh(s,(i%2)+2,14+edge+bonus);break
          }
          case 11:hit(i,base,abyss?12:0);enemy.drag=g.round+1;break;
          case 12:
            hit(i,base,(g.lit[i]?14:0)+(partner(10)?.shield?8:0));dot(f,i,'burn',2,6,id);break;
          case 13:
            hit(i,base,element(enemy)==='Fire'||enemy.stars>u.stars?14:0);dot(f,i,'poison',3,5,id);break;
          case 14:{
            const k=alive(t[j])?j:low(t);
            if(k>=0){clear(s,k,['burn']);heal(s,k,base+Math.min(18,t.slice(i+1).filter(v=>v.stars===1).length*6)+(partner(17)?8:0)+bonus)}
            break
          }
          case 15:sh(s,i,Math.floor(hit(i,base,Math.min(28,empty*7)).lost/2));break;
          case 16:{
            const leap=!g.lit[i]&&g.lit[j];hit(j,base,leap?10:0);
            if(leap)heal(s,i,8);if(partner(6))partner(6).wind=Math.min(3,partner(6).wind+1);break
          }
          case 17:
            hit(i,base,p.ember?7*t.filter((v,k)=>alive(v)&&!g.lit[k]).length:0);
            if(p.ember)allies((v,k)=>clear(s,k,['confuse']));break
          case 18:hit(i,base);sh(s,i^2,tuning.watchWard);break;
          case 19:hit(i,base);drought=f;record(f,i,'Drought',1);break;
          case 20:hit(i,base,incoming?.s===f?tuning.gust:0);break;
          case 21:hit(i,base);dispelControl(s,false);break;
          case 22:{
            hit(i,base);
            if(u.hp*2<=u.max)heal(s,i,12);
            if(partner(12)){energy(partner(12),1);record(s,t.indexOf(partner(12)),'Twin Flames',1)}
            break
          }
          case 23:
            hit(i,base);hit(i===3?2:i+1,8,0,false);
            dot(f,i,"poison",2+Number(!!partner(8)),6,id);break;
          case 24:hit(i,base);dispelControl(s,false);break;
          case 25:hit(i,base);dot(f,i,'vortex',2,5,id);break
        }
      }else if(ult){
        const base=c.finisher;
        switch(id){
          case 0:{const execute=enemy.hp<=40;hit(i,execute?72:base);if(execute)energy(u,1);break}
          case 1:
            hit(j,Math.min(partner(9)?66:base,a.copy??attack(g,t,i)));
            if(partner(9))sh(s,t.indexOf(partner(9)),10);break;
          case 2:
            for(const k of [0,1])hit(k,base,0,false);e[i===0?1:0].freeze=n+1;record(f,i===0?1:0,'Freeze',1);break;
          case 3:
            group(base,charged&&r.element==='Tide'?tuning.rainCharged:0);
            allies((v,k)=>{heal(s,k,tuning.rainHeal);if([2,3,10,12].every(id=>partner(id)))clear(s,k)});break;
          case 4:for(let z=0;z<3;z++)hit(i,base,enemy.shield?6:0);break;
          case 5:
            if(partner(4))sh(s,i,16);
            hit(i,base,0,true,i===3&&charged&&r.element==='Fire');break;
          case 6:group(base,u.wind*tuning.wind);u.wind=0;p.haste=n+4;break;
          case 7:
            group(base,u.hp<=30?14:0);
            e.forEach((v,k)=>dot(f,k,'poison',tuning.venom+Number(!!p.gnaw),6,id));break;
          case 8:for(const result of group(base,q.relics.length*6))if(result.kill)heal(s,i,20);break;
          case 9:
            allies((v,k)=>{heal(s,k,base);sh(s,k,base+link+(partner(1)?6:0))});p.peace=n+1;break;
          case 10:allies((v,k)=>sh(s,k,base));hit(i,36);q.slow=n+4;break;
          case 11:
            for(const k of [0,1]){hit(k,base,0,false);dot(f,k,'vortex',2,5,id)}
            if(abyss)for(const k of [2,3])hit(k,14,0,false);break;
          case 12:
            if(hit(i,base,stacks(enemy,'burn')?18:0).kill)for(const k of neighbors(i))hit(k,14,0,false);
            break;
          case 13:hit(i,base,Math.min(24,stacks(enemy,'poison')*8));break;
          case 14:
            allies((v,k)=>{
              while(clear(s,k,['poison','burn'])){}
              heal(s,k,base+link+(partner(17)?8:0),partner(17)?22:16)
            });break;
          case 15:energy(enemy,-1);record(f,i,'Devoured',strip(f,i,40));hit(i,base,empty*6);break;
          case 16:{
            hit(j,base);e[j].para=n+1;record(f,j,'Paralyze',1);
            const k=t.findIndex((v,k)=>g.lit[k]&&alive(v)&&movable(g,v));
            if(!g.lit[i]&&k>=0)log.changes.push([s,i,k]);break
          }
          case 17:for(const k of [i%2,i%2+2])hit(k,k<2?base:24,g.lit[k]?0:10,false);break
          case 18:hit(i,base);sh(s,i^2,tuning.cragsWard);break;
          case 19:group(base,water*tuning.breach);record(s,i,'Release',water);break;
          case 20:for(const k of [i%2,i%2+2])hit(k,base[Number(k>=2)],0,false);break;
          case 21:hit(i,base);dispelControl(s,true);break;
          case 22:
            hit(i,base,u.hp<=30?14:0);dot(f,i,'burn',2,5,id);break;
          case 23:hit(i,base,Math.min(18,stacks(enemy,'poison')*6));break;
          case 24:{
            hit(i,base);const k=low(t);
            if(k>=0)heal(s,k,18);
            if(partner(9))allies((v,j)=>sh(s,j,6));
            break
          }
          case 25:
            for(const k of [0,1]){hit(k,base,0,false);dot(f,k,'vortex',2,5,id)}
            if(partner(11))for(const k of [2,3])hit(k,14,0,false);break
        }
      }
      if(counter)energy(u,1);
      if(orderBuff&&!interrupted[s]){
        outgoing=weather(id,s,hold,water);event.weather=outgoing
      }
      if(i<2&&(skill||strike))p.marks[i]={element:c.element,source:id,charged:skill||counter};
    }
    for(const [s,a] of orders.entries())if(a.kind==='Ultimate'&&sides[s].team[i].id===1)a.copy=sides[s].mirror?.damage;
    if(frames)frames.push(summary(g));
    for(const s of seq){act(s);if(frames)frames.push(summary(g))}
    log.tickStart=log.events.length;
    for(const [s,p] of sides.entries()){
      const foe=sides[1-s];
      for(const [k,u] of p.team.entries()){
        for(const d of u.dots){
          if(!alive(u))break;
          let amount=d.power;
          if(d.source===13&&u.armor&&has(foe.team,2))amount+=3;
          if(kin(p.team,k))amount=Math.floor(amount/2);
          wound(s,k,amount,d.kind,{bypass:d.kind==='poison',source:d.source});
          if(d.kind==='poison'&&d.source===7&&!foe.venom&&(has(foe.team,0)||has(foe.team,8))){
            foe.venom=true;for(const v of live(foe.team))energy(v,1);record(1-s,k,'Ragnarok',1)
          }
          d.turns--
        }
        u.dots=u.dots.filter(d=>d.turns>0&&alive(u));
        if(u.armor)u.armor--;
        if(u.confuse)u.confuse--;
        if(u.para&&u.para!==n+1)u.para=0;
        if(u.freeze&&u.freeze!==n+1)u.freeze=0
      }
    }
    if(frames)frames.push(summary(g));
    for(const [s,a,b] of log.changes)switchSlots(g,sides[s],a,b);
    g.field=outgoing;g.beat=n;g.plan=null;
    log.outgoing=outgoing;log.after=summary(g);
    log.receipt=hash((g.log.at(-1)?.receipt||g.seed)+JSON.stringify(log)).toString(16).padStart(8,'0');
    g.log.push(log);
    if(n===12||sides.some(p=>!p.gate)){g.winner=winner(g);g.phase='end'}
    else if(i===1)g.phase='intervention';
    else if(i===3)between(g);
    else prime(g);
    return log
  }

  function intervention(g,s,option,j){
    const p=g.sides[s],t=p.team,u=t[j];
    check(alive(u)&&['Bank','Cleanse','Swap'].includes(option),'Choose a surviving ally');
    if(option==='Bank'){energy(u,rules.bank);return}
    check(u.en>=rules.aidFee,'Requires '+rules.aidFee+' energy on this ally');
    if(option==='Swap'){
      check(switchSlots(g,p,j,j^2),'Lane bound by Undertow')
    }else{
      cleanse(u);shield(u,rules.cleanse);
      if(g.field?.s!==s)g.field=null
    }
    energy(u,-rules.aidFee)
  }
  function autoIntervention(g,s){
    const t=g.sides[s].team;
    let j=t.findIndex(u=>alive(u)&&u.en>=rules.aidFee&&(u.dots.length||u.freeze||u.confuse));
    if(j>=0)return ['Cleanse',j];
    j=t.findIndex((u,k)=>alive(u)&&k>=2&&!u.used&&u.en<cost(g.sides[s],u));
    if(j<0)j=t.findIndex(alive);
    return j<0?null:['Bank',j]
  }
  function intervene(g,option,j){
    check(g.phase==='intervention','No intervention now');
    const orders=[option?[option,j]:autoIntervention(g,0),autoIntervention(g,1)];
    for(const [s,o] of orders.entries())if(o)intervention(g,s,...o);
    g.breaks.push({n:g.beat,orders});g.phase='battle';prime(g)
  }
  function verdict(g){
    const w=g.winner;
    const pivot=g.log.findLast(l=>l.before[w].value<=l.before[1-w].value&&l.after[w].value>l.after[1-w].value);
    const last=g.log.at(-1);
    if(!g.sides[1-w].gate)return 'Beat '+last.n+' broke the '+(w?'home':'rival')+' Gate.';
    if(last.after[0].value===last.after[1].value)return 'Beat '+last.n+' ended level. '+(last.after[0].energy===last.after[1].energy?'Demo seed':'Remaining energy')+' decided it.';
    const l=pivot||last,what=l.actors.find(a=>a.s===w),c=C[what.id];
    return 'Beat '+l.n+' · '+(w?'BOT':'You')+(pivot?' took the lasting lead':' held the lead')+' with '+(what.skipped?'a vacant slot':(what.kind==='Ultimate'?c.ult:what.kind==='Skill'?c.skill:what.kind))+'.'
  }
  function ghost(g){
    const payload=JSON.stringify({seed:g.seed,teams:g.sides.map(p=>p.orders),actions:g.log.map(l=>l.orders.map(a=>[a.kind,a.slot,+a.hold,a.swap??null])),interventions:g.breaks,relics:g.sides.map(p=>p.rewards),
      pool:C.length,deep:g.log.map(l=>l.orders.map(a=>!!a.deep)),readings:g.sides.map(p=>p.reading??null)});
    return 'BP2.'+btoa(unescape(encodeURIComponent(payload)))+'.'+hash(payload).toString(36)
  }
  function readGhost(code){
    const [prefix,body,sum,...tail]=code.trim().split('.');
    check(prefix==='BP2'&&body?.length<30000&&!tail.length,'Invalid Ghost code');
    const raw=decodeURIComponent(escape(atob(body)));
    check(hash(raw).toString(36)===sum,'Ghost checksum failed');
    const v=JSON.parse(raw),pool=v.pool??18;
    const slot=x=>Number.isInteger(x)&&x>=0&&x<4;
    check([18,C.length].includes(pool)&&Number.isInteger(v.seed)&&v.actions.length>0&&v.actions.length<=12&&
      v.actions.every(pair=>pair.length===2&&pair.every(([k,j,h,m])=>['Skill','Ultimate','Strike','Guard','Pass'].includes(k)&&slot(j)&&[0,1].includes(h)&&(m===null||slot(m))))&&
      v.teams.length===2&&v.teams.every(rounds=>rounds.length===Math.ceil(v.actions.length/4)&&rounds.every(team=>
        team.length===4&&new Set(team.map(u=>u[0])).size===4&&team.every(([id,stars])=>Number.isInteger(id)&&id>=0&&id<pool&&[1,2,3].includes(stars)))),
      'Invalid Ghost lineup');
    const pair=(x,pred)=>Array.isArray(x)&&x.length===2&&x.every(pred)
    check(v.actions.every(row=>pair(row,a=>Array.isArray(a)&&a.length===4))&&
      pair(v.teams,rounds=>Array.isArray(rounds)&&rounds.every(team=>team.every(u=>Array.isArray(u)&&u.length===2)))&&
      pair(v.relics,r=>Array.isArray(r)&&r.length<=2&&r.every(id=>Number.isInteger(id)&&id>=0&&id<relics.length))&&
      Array.isArray(v.interventions)&&v.interventions.length<=3&&v.interventions.every(z=>[2,6,10].includes(z.n)&&
        pair(z.orders,o=>o===null||Array.isArray(o)&&o.length===2&&['Bank','Cleanse','Swap'].includes(o[0])&&slot(o[1])))&&
      (!('deep' in v)||Array.isArray(v.deep)&&v.deep.length===v.actions.length&&v.deep.every(d=>pair(d,x=>typeof x==='boolean')))&&
      (!('readings' in v)||pair(v.readings,r=>r===null||[1,2,3].includes(r.round)&&slot(r.slot)&&Number.isInteger(r.id)&&r.id>=0&&r.id<pool&&['Quick','Wind-up'].includes(r.timing))),
      'Invalid Ghost metadata');
    return {...v,pool}
  }
  function auto(seed,player=profiles[seed%3],opponent=profiles[(seed+1)%3]){
    const g=create(seed,opponent,-1,L.seed(),player);
    while(g.phase!=='end'){
      if(shop(g)){prepare(g,true);start(g)}
      else if(g.phase==='intervention')intervene(g);
      else resolve(g,decide(g,0))
    }
    return g
  }
  return {C,L,P,F,rules,tuning,profiles,fields,weather,elements,ring,relation,hash,roll,copy,restore,draw,create,unit,alive,ids,live,element,diversity,
    quote,price,bill,buy,sell,swap,ember,tick,prepare,start,relics,reward,adjust,cost,relay,attack,actions,ready,canRead,readTiming,waterLevel,
    targets,normalize,prime,intent,decide,speed,cleanse,resolve,intervene,autoIntervention,summary,value,winner,verdict,ghost,readGhost,auto}
})(...(typeof module==='undefined'?[Bestiary,PactRoster,Frozen]:[require('./cards'),require('./roster'),require('../src/snapshot')]));
if(typeof module!=='undefined')module.exports=Blitz;
