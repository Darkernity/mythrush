'use strict'
// MR2 combat reducer. The 22 move switches and field table originate in the v1 engine.
const Blitz=((C,{L},M,market)=>{
  const {check,bill,adjust,movable,switchSlots,swap}=market
  const copy=x=>JSON.parse(JSON.stringify(x))
  const hash=value=>{
    let x=2166136261;
    for(const c of String(value))x=Math.imul(x^c.charCodeAt(0),16777619);
    return x>>>0;
  };
  const profiles=['Netdecker','Counter','Hoarder'];
  // Calibrated separately from the unchanged source card file. The matrix runner
  // can restore the first pass to compare the same teams under the same seeds.
  const tuning=C.tuning;
  const rules={pressure:14,riposte:18,wardUlt:30,tempoPower:5,income:12,guard:34,recover:1,readFee:1,aidFee:2,pace:[2,-2,-4],bank:1,cleanse:14,charge:5,ember:10,
    timers:{draft:35,read:20,battle:30,intervention:10,between:15},durations:[780,1100,1700,2100]};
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
  function reward(g,s,id){
    const p=g.sides[s];
    check(g.phase==='between'&&g.choices.includes(id)&&p.rewards.length<g.round-1,'Choose once per interval');
    p.rewards.push(id);
    if(id===5)p.gold+=6;else p.relics.push(id);
    adjust(g,p)
  }
  function cost(p,u){return C[u.id].cost}
  function canRead(g,s){
    const p=g.sides[s];
    return g.phase==='read'&&!p.reading&&has(p.team,21)?.en>=rules.readFee
  }

  function readTiming(g,s,i,mask=0){
    const p=g.sides[s],seer=has(p.team,21),enemy=g.sides[1-s].team[i]
    check(canRead(g,s)&&alive(enemy),'Reading unavailable')
    energy(seer,-rules.readFee)
    p.reading={round:g.round,id:enemy.id,key:enemy.key,timing:mask>>i&1?'Wind-up':'Quick',done:false}
    return p.reading
  }
  function reveal(g,pair){
    check(g.phase==='read','Wrong stage')
    for(const s of [0,1]){
      const {mask=0,scan=-1}=pair[s]
      check(Number.isInteger(mask)&&mask>=0&&mask<16&&(!mask||canRead(g,1-s)),'Invalid declaration')
      if(mask)check(g.sides[s].team.every((u,i)=>alive(u)||!(mask>>i&1)),'Declaration on fallen beast')
      const slots=pair[s].swap
      if(slots)check(slots.length===2&&slots[0]<slots[1]&&slots.every(j=>[0,1,2,3].includes(j)&&movable(g,g.sides[s].team[j]))&&!g.sides[s].swapped&&g.sides[s].gold>bill(g,s).tax,'Invalid final swap')
      if(scan!==-1)check(canRead(g,s)&&alive(g.sides[1-s].team[scan]),'Cannot read this slot')
    }
    for(const s of [0,1])if(pair[s].scan>=0)readTiming(g,s,pair[s].scan,pair[1-s].mask)
    for(const s of [0,1])if(pair[s].swap)swap(g,s,...pair[s].swap)
    start(g)
  }
  function relay(p,i){
    if(i<2)return {points:0,match:false,charged:false};
    const m=p.marks[i-2],u=p.team[i];
    const match=!!m&&m.element===M.elements[u.card.link];
    return {points:m?(match?12:4):0,match,charged:match&&m.charged,element:m?.element}
  }
  function start(g){
    check(g.phase==='read','Read orders first');
    const bills=g.sides.map((p,s)=>({...bill(g,s),gold:p.gold,team:p.team.map(u=>[u.id,u.stars,u.key]),ember:p.ember}));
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
    g.bills.push(bills);g.phase='battle'
  }
  function between(g){
    const diff=value(g.sides[0])-value(g.sides[1])
    g.adapt=diff===0?-1:Number(diff>0)
    g.round++;g.phase='between';g.sec=0;
    // The skill layer can cross a round boundary. Unit afflictions cannot.
    g.lit=g.tape.lights.length?[0,1,2,3].map(i=>g.tape.lights.includes(i)):g.lit;
    if(g.round===2)g.lit[g.tape.dark]=false;else g.lit=g.lit.map(v=>!v);
    for(const [s,p] of g.sides.entries()){
      p.gold+=rules.income;p.boss=g.round===3&&s===1;
      Object.assign(p,{swapped:false,ops:0,freeUsed:false,ember:false,spent:false,mirror:null,marks:[null,null],fox:false,venom:false,
        haste:0,slow:0,peace:0,gnaw:false,last:null,first:null});
      for(const u of [...p.team,...Object.values(s===0?g.bench:{})]){
        if(alive(u))u.hp=Math.min(u.max,u.hp+12);
        Object.assign(u,fresh(),{shield:0,cd:Math.max(0,u.cd-1)})
      }
      adjust(g,p)
    }
    g.choices=g.tape.gifts.slice(3*(g.round-2),3*(g.round-1))
  }

  const low=t=>t.indexOf(live(t).sort((a,b)=>a.hp-b.hp)[0]);
  function attack(g,t,i){
    const u=t[i];
    if(!u)return 0;
    return u.stats.atk+4*(u.stars-1)+(u.id===5&&i>=2&&u.hp*2>u.max?4:0)+(u.id===15&&!g.stock[15]?5:0)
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
      check(kind==='Skill'&&g.sides[s].team[i].id===6&&[0,1,2,3].includes(cmd.swap)&&cmd.swap!==i&&alive(g.sides[s].team[cmd.swap])&&movable(g,g.sides[s].team[i])&&movable(g,g.sides[s].team[cmd.swap]),'Illegal wind swap');
      ret.swap=cmd.swap
    }
    return ret
  }

  function intent(g,s,i=g.beat%4){
    const p=g.sides[s],u=p.team[i],can=actions(g,s,i)
    return {group:!alive(u)?'Fallen':can.includes('Ultimate')?'Ultimate':can.includes('Skill')?'Skill':'Attack',
      speed:u.stats.speed,ready:can,energy:cost(p,u)}
  }
  const pace=a=>a.kind==='Pass'?-1:a.kind==='Guard'?2:a.hold?1:0
  const soft=n=>Math.min(24,n)+Math.floor(Math.max(0,n-24)/2)
  function legal(g,s){
    const out=[],i=g.beat%4,p=g.sides[s],id=p.team[i].id
    for(const kind of actions(g,s)){
      const aim=kind==='Skill'&&id===16?targets(g,s,kind).slots:[undefined]
      for(const slot of aim){
        const a=normalize(g,s,{kind,slot})
        out.push(a)
        if(kind==='Pass'||kind==='Guard')continue
        out.push({...a,hold:true})
        if(id===19&&kind!=='Strike')out.push({...a,hold:true,deep:true})
        if(id===6&&kind==='Skill'&&movable(g,p.team[i]))p.team.forEach((u,j)=>{
          if(i!==j&&alive(u)&&movable(g,u))out.push({...a,swap:j},{...a,hold:true,swap:j})
        })
      }
    }
    return out
  }
  function speed(g,s,a){
    const {i,kind,hold}=a,p=g.sides[s],t=p.team,u=t[i],id=u.id,left=t[i-1];
    if(kind==='Pass')return -99;
    // An AoE handle confirms the set, never optimizes initiative.
    const directed=(kind==='Skill'&&id===16)||(kind==='Ultimate'&&[1,16].includes(id));
    const enemy=g.sides[1-s].team[directed?a.slot:i];
    let n=u.stats.speed+rules.pace[a.deep?2:hold?1:0]+(relation(element(u),element(enemy))>0?2:0);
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
    return Math.max(-32,Math.min(32,n))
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
      units:p.team.map(u=>[u.id,u.hp,u.shield,u.en,u.stars,u.cd,u.used,u.key,u.max,u.card.tier,u.card.q])}))
  }
  function winner(g){
    const [p,q]=g.sides;
    if(g.broken!==undefined)return 1-g.broken;
    if(!p.gate!==!q.gate)return p.gate?0:1;
    const diff=value(p)-value(q)||totalEnergy(p)-totalEnergy(q);
    return diff?Number(diff<0):2
  }
  function resolve(g,pair,expected=g.beat,frames=null,late=0){
    check(g.phase==='battle'&&expected===g.beat,'Stale clash');
    const i=g.beat%4,n=g.beat+1,orders=[0,1].map(s=>late>>s&1?{kind:'Pass',i,hold:false,slot:i,side:1-s}:normalize(g,s,pair[s])),sides=g.sides;
    const log={n,round:g.round,i,orders,before:g.fast?null:summary(g),incoming:g.field,events:[],actors:[],changes:[]};
    const incoming=g.field,stop={} ;
    let outgoing=null,first=true,ridge=false,drought=-1;
    const interrupted=[false,false];
    const record=(s,slot,type,amount,extra={})=>{
      if(g.fast)return
      check(log.events.length<1024,'Event overflow')
      const src=extra.source
      log.events.push({s,slot,key:sides[s].team[slot].key,fromKey:extra.fromKey??(src==null?null:sides[1-s].team.find(u=>u.id===src)?.key??null),type,amount,...extra})
    }
    function sh(s,j,amount,why='Shield'){
      const p=sides[s],u=p.team[j];
      if(alive(u))record(s,j,why,shield(u,Math.min(192,amount+(p.relics.includes(3)?6:0))),{requested:amount})
    }
    function heal(s,j,amount,overflow=0){
      const p=sides[s],u=p.team[j];
      if(!alive(u))return;
      if(drought===s){record(s,j,'Drought blocked healing',amount);return}
      let h=Math.min(192,amount+(p.relics.includes(2)?6:0));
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
      if(!['poison','burn'].includes(kind))u.dots=u.dots.filter(d=>d.kind!==kind)
      const fromKey=sides[1-s].team.find(u=>u.id===source)?.key??incoming?.key
      u.dots.push({kind,turns:Math.min(4,turns),power:Math.min(16,power),source,fromKey});record(s,j,'Apply '+kind,turns);
      if(kind==='poison'&&has(p.team,1)&&!p.fox){p.fox=true;clear(s,j,['poison'])}
    }
    function strip(s,j,amount){
      const t=sides[s].team,v=t[j],before=v.shield;
      v.shield=Math.max(0,before-amount);
      if(v.id===10&&before&&!v.shield&&has(t,12)){energy(has(t,12),1);record(s,t.indexOf(has(t,12)),'North & South',1)}
      return before-v.shield
    }
    function wound(s,j,amount,type,{full=false,bypass=false,source,parts,fromKey}={}){
      if(g.broken!==undefined)return {lost:0,kill:false}
      amount=Math.min(192,Math.max(0,amount))
      const p=sides[s],v=p.team[j],hp=v.hp;
      const absorbed=bypass?0:strip(s,j,amount);
      const rest=amount-absorbed,lost=Math.min(hp,rest),gate=Math.min(p.gate,Math.floor((rest-lost)/(full?1:2)));
      v.hp-=lost;p.gate-=gate;
      if(!p.gate&&g.broken===undefined)g.broken=s;
      record(s,j,type,lost,{source,parts,raw:amount,absorbed,gate,spill:rest-lost,...(fromKey===undefined?{}:{fromKey}),kill:hp>0&&!v.hp});
      if(g.broken!==undefined&&type!=='Flood')throw stop
      return {lost,kill:hp>0&&!v.hp}
    }
    const speeds=orders.map((a,s)=>speed(g,s,a));
    const priority=s=>orders[s].kind==='Guard'?100:speeds[s];
    const seq=[0,1].sort((a,b)=>priority(b)-priority(a)||(n%2?a-b:b-a));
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
      const event={s,id,key:u.key,kind,side:a.side,slot:j,hold,from:log.events.length,first};
      if(interrupted[s])event.interrupted=true;
      if(a.deep&&hold)event.deep=true;
      log.actors.push(event);
      if(kind==='Pass'||!alive(u)||g.broken!==undefined){event.skipped=true;return}
      const leading=first;first=false;p.last=id;
      if(kind==='Guard'){
        sh(s,i,rules.guard+r.points+(u.card.gift===1?8:0),'Guard');energy(u,rules.recover);clear(s,i,['bleed'])
        if(orders[f].kind!=='Pass'){
          const reflect=(pace(orders[f])===0?rules.riposte:0)+(orders[f].kind==='Ultimate'?rules.wardUlt:0)
          if(reflect)wound(f,i,reflect,'Riposte',{source:id})
        }
        return
      }
      const burn=p.ember&&!p.spent&&skill?rules.ember:0;
      if(burn){p.spent=true;record(s,i,'Ember',burn)}
      const charged=r.charged,link=r.points;
      const bonus=link+burn;
      const weakness=skill&&u.confuse===1?8:0;
      let counter=false,firstSingle=true;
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
        if(single&&firstSingle&&id!==1)add('Speed roll',rules.tempoPower*u.card.tempo)
        if(skill&&single&&id!==1&&firstSingle){add('Roll',u.stats.skillDelta);firstSingle=false}
        if(single)firstSingle=false
        if(strike&&!hold&&u.card.gift===0)add('Rush',6)
        add(skill?c.skill:ult?c.ult:'Wind',extra);add('Ember',burn);add('Confusion',-weakness);
        if(strike&&hold)add('Charge',rules.charge);
        if(p.relics.includes(0))add('Prism',2*diversity(t));
        if(p.relics.includes(1)&&single)add('Flint',6);
        if(id===8&&v.stars>1)add('Bitter Sap',3);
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
        let plus=0,minus=0
        for(const v of [parts.counter,parts.relay,parts.field,...Object.values(modifiers)])v>0?plus+=v:minus+=v
        const raw=base+soft(plus)+minus
        add('Diminishing',soft(plus)-plus)
        let amount=Math.min(192,Math.max(0,raw));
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
            hit(i,base,Math.min(24,q.relics.length*6+e.reduce((sum,v)=>sum+v.stars-1,0)*3));
            if(enemy.en>=2){energy(enemy,-1);energy(u,1);record(f,i,'Steal',1)}
            if(partner(7)){p.gnaw=true;for(const v of e)for(const d of v.dots)if(d.source===7)d.turns=Math.min(4,d.turns+1)}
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
            hit(i,base,element(enemy)==='Fire'?14:enemy.stars>u.stars?7:0);dot(f,i,'poison',3,5,id);break;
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
      if(skill&&hold&&u.card.gift===2&&alive(u)){energy(u,1);record(s,i,'Focus',1)}
      if(strike&&!leading&&u.card.gift===3&&alive(u))heal(s,i,8)
      if(counter)energy(u,1);
      if(orderBuff&&!interrupted[s]){
        outgoing=weather(id,s,hold,water);outgoing.key=u.key;event.weather=outgoing
      }
      if(i<2&&(skill||strike))p.marks[i]={element:c.element,source:id,charged:skill||counter};
    }
    for(const [s,a] of orders.entries())if(a.kind==='Ultimate'&&sides[s].team[i].id===1)a.copy=sides[s].mirror?.damage;
    if(frames)frames.push(summary(g));
    for(const s of seq){try{act(s)}catch(e){if(e!==stop)throw e}if(frames)frames.push(summary(g))}
    log.tickStart=log.events.length;
    try{if(g.broken===undefined){
    for(const [s,p] of sides.entries()){
      const foe=sides[1-s];
      for(const [k,u] of p.team.entries()){
        for(const d of u.dots){
          if(!alive(u))break;
          let amount=d.power;
          if(d.source===13&&u.armor&&has(foe.team,2))amount+=3;
          if(kin(p.team,k))amount=Math.floor(amount/2);
          wound(s,k,amount,d.kind,{bypass:d.kind==='poison',source:d.source,fromKey:d.fromKey});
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
    }}catch(e){if(e!==stop)throw e}
    function pressure(s,damage,reason){
      if(g.broken!==undefined)return
      const amount=Math.min(sides[s].gate,damage)
      sides[s].gate-=amount
      if(!sides[s].gate)g.broken=s
      record(s,i,reason,amount,{gate:amount})
    }
    for(const s of seq){
      if(g.broken!==undefined)break
      const read=sides[1-s].reading,u=sides[s].team[i]
      if(read?.round===g.round&&!read.done&&read.key===u.key&&log.actors.some(a=>a.s===s&&!a.skipped)){
        read.done=true
        if(orders[s].hold!==(read.timing==='Wind-up')){
          if(u.en){energy(u,-1);record(s,i,'Changed pace',-1)}
          else pressure(s,3,'Changed pace')
        }
      }
    }
    const a=pace(orders[0]),b=pace(orders[1])
    if(g.broken===undefined&&a>=0&&b>=0&&a!==b){
      log.edge=(b-a+3)%3===1?0:1
      pressure(1-log.edge,rules.pressure,'Tempo')
    }
    if(frames)frames.push(summary(g));
    if(g.broken===undefined)for(const [s,a,b] of log.changes)switchSlots(g,sides[s],a,b);
    g.field=outgoing;g.beat=n;
    log.outgoing=outgoing;log.after=g.fast?null:summary(g);
    g.log.push(log);
    if(n===12||sides.some(p=>!p.gate)){g.winner=winner(g);g.phase='end'}
    else if(i===1)g.phase='intervention';
    else if(i===3)between(g);
    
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
  function intervene(g,option,j,other){
    check(g.phase==='intervention','No intervention now');
    const orders=[option?[option,j]:autoIntervention(g,0),other??autoIntervention(g,1)];
    for(const [s,o] of orders.entries())if(o)intervention(g,s,...o);
    g.breaks.push({n:g.beat,orders});g.phase='battle'
  }
  function verdict(g){
    const w=g.winner;
    if(w===2)return 'Level on points and energy.';
    const pivot=g.log.findLast(l=>l.before[w].value<=l.before[1-w].value&&l.after[w].value>l.after[1-w].value);
    const last=g.log.at(-1);
    if(!g.sides[1-w].gate)return 'Beat '+last.n+' broke the '+(w?'home':'rival')+' Gate.';
    if(last.after[0].value===last.after[1].value)return 'Beat '+last.n+' ended level. '+('Remaining energy')+' decided it.';
    const l=pivot||last,what=l.actors.find(a=>a.s===w),c=C[what.id];
    return 'Beat '+l.n+' · '+(w?'BOT':'You')+(pivot?' took the lasting lead':' held the lead')+' with '+(what.skipped?'a vacant slot':(what.kind==='Ultimate'?c.ult:what.kind==='Skill'?c.skill:what.kind))+'.'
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

  return {...market,C,L,M,rules,tuning,profiles,fields,weather,elements,ring,relation,copy,alive,ids,live,element,diversity,
    start,relics,reward,cost,relay,attack,actions,ready,canRead,readTiming,reveal,waterLevel,soft,pace,legal,
    targets,normalize,intent,speed,cleanse,resolve,intervene,autoIntervention,summary,value,winner,verdict,readGhost}
})(...(typeof module==='undefined'?[Bestiary,PactRoster,MR2,Market]:[require('../cards'),require('../roster'),require('../instance-sample/instance'),require('./market')]))
if(typeof module!=='undefined')module.exports=Blitz
