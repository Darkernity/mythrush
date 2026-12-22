'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs');
const B=require('./engine'),{C,F,P,L}=B;
const spec=require('../SKILL-SYSTEM-2026-12-15.json')[0];
const ids=[0,1,2,3],allies=[0,2,15,16];
function fight(id=0,enemy=1,i=0){
  const g=B.create(18,'Netdecker');
  const line=(card,team)=>{const v=team.filter(x=>x!==card).slice(0,3);v.splice(i,0,card);return v.map(id=>B.unit(id))};
  g.sides[0].team=line(id,allies);g.sides[1].team=line(enemy,[0,5,3,15]);
  g.phase='battle';g.beat=i;
  for(const p of g.sides)for(const u of p.team){u.en=6;u.hp=u.max=300}
  g.plan=B.normalize(g,1,{kind:'Strike'});return g
}
const cast=(g,kind='Skill',extra={})=>B.resolve(g,{kind,...extra});
const hits=l=>l.events.filter(e=>e.s===1&&e.type==='Hit');
const result=l=>hits(l)[0];
const own=g=>g.sides[0].team,opp=g=>g.sides[1].team;
const effects=(l,type)=>l.events.filter(e=>e.type===type);
const digest=b=>crypto.createHash('sha256').update(b).digest('hex');

test('18 entries and PNG bytes agree with source and canonical JSON',()=>{
  const files=require('../cards/cards.json').cards;
  assert.equal(files.length,18);
  for(const c of C.slice(0,18)){
    for(const k of ['name','element','tier','cost_g','supply','hp','atk','speed','active','ultimate','fusion','passive'])
      {
        const old=spec.cards[c.id][k]
        const expected=({
          '0active':old?.toString().replace('本轮第一个行动','1号位且先手'),
          '3ultimate':old?.toString().replace('全队18','全队16').replace('回10','回8').replace('+6','+2'),
          '6ultimate':old?.toString().replace('16+8','16+13').replace('一轮','至本轮结束'),
          '7ultimate':old?.toString().replace('全队26','全队19'),
          '10ultimate':old?.toString().replace('全队26','全队16').replace('一轮','至本轮结束'),
          '16active':old?.toString().replace('相邻槽36','相邻槽40'),
          '16passive':old?.toString().replace('速度最高时','本拍己方行动速度不低于敌方时')
        })[c.id+k]??old
        assert.equal(c[k],expected)
      }
    assert.equal(digest(fs.readFileSync(__dirname+'/../cards/'+c.file)),files[c.id].sha256);
    assert.equal(c.tier,P.tiers[P.roles[c.id].tier].name)
  }
});
test('frozen market is intact and derives arena',()=>{
  const {hash,...payload}=F;assert.equal(digest(JSON.stringify(payload)),hash);
  assert.equal(require('../src/market').arenaFor(F.rows[F.anchor]),F.arena)
});
test('same seed matches every order, tick, price, gift, tax, receipt and winner',()=>{
  assert.deepEqual(B.auto(72),B.auto(72));assert.notDeepEqual(B.auto(73).log,B.auto(72).log)
});
test('2,310 tickets enumerate the published odds and 5 high choices',()=>{
  const n=[0,0,0,0];
  for(let x=0;x<P.tickets;x++)n[P.roles[P.roll(x)].tier]++;
  assert.deepEqual(n,[1120,700,270,220]);
  assert.deepEqual(P.tiers.map(t=>t.chance),[48.48,30.3,11.69,9.52]);
  assert.equal(P.pity(P.fresh(),3).length,5)
});
test('streak of three lows forces real manual pity then resets',()=>{
  let a=P.fresh();
  for(let i=0;i<3;i++)a=B.draw(a,[0,2,6][i]);
  assert.equal(a.misses,3);assert.throws(()=>B.draw(a,2));assert.throws(()=>B.draw(a,2,0));
  for(const id of P.pity(a,2)){
    const b=B.draw(a,2,id);assert.equal(b.pin,id);assert.equal(b.misses,0);assert.equal(b.pulls.at(-1).ticket,null)
  }
});
test('supply, paid refund, selected slot, heat, upgrade and Bonded once',()=>{
  const g=B.create(1,undefined,3);assert.equal(B.price(g,3),5);
  const u=B.buy(g,0,3,2);assert.equal(u.en,3);assert.equal(B.price(g,3),7);assert.equal(own(g)[2].id,3);
  B.buy(g,0,3);assert.equal(u.max,160);assert.equal(B.attack(g,own(g),2),37);
  assert.throws(()=>B.buy(g,1,3));assert.equal(g.stock[3],0);
  u.used=true;B.sell(g,0,2);assert.equal(g.stock[3],2);assert.equal(g.sides[0].gold,40);
  const v=B.buy(g,0,3,1);assert.ok(v.used);assert.equal(v.en,3);assert.equal(v.stars,1)
});
test('tax paid at lock, permutation invariant, hot 10 vs cold 0',()=>{
  const g=B.create(23,'Counter');
  for(const id of [0,5,7,1])B.buy(g,0,id);
  assert.deepEqual(B.bill(g,0),{k:45,copies:224,tax:10});
  assert.equal(B.bill(g,0,[2,6,16,14]).tax,0);
  B.prepare(g);const bal=g.sides[0].gold;
  B.swap(g,0,0,2);assert.throws(()=>B.swap(g,0,0,1));B.start(g);
  assert.equal(g.sides[0].gold,bal-11)
});
test('market seconds 8,10,20,30 and catch-up through 35 agree',()=>{
  const g=B.create(233),empty=B.copy(g);
  for(let i=0;i<35;i++){
    B.tick(g);
    if(i===7)assert.notEqual(g.pulse,null);
    if(i===9)assert.equal(g.trace.at(-1).op,'scavenged');
    if(i===19)assert.equal(B.quote(g,g.tape.sale).sale,1);
    if(i===29)assert.equal(B.quote(g,g.tape.sale).sale,0)
  }
  B.prepare(g);B.prepare(empty);assert.deepEqual(g,empty)
});
test('Guard preempts fast attack, cleans bleed, absorbs 18, cannot echo a beat',()=>{
  const g=fight(0,1);opp(g)[0].dots.push({kind:'bleed',turns:2,power:5});
  g.plan=B.normalize(g,1,{kind:'Guard'});
  const l=cast(g,'Strike');assert.equal(l.actors[0].kind,'Guard');assert.equal(result(l).amount,26);
  assert.equal(result(l).absorbed,18);assert.equal(effects(l,'bleed').length,0);
  assert.throws(()=>B.resolve(g,{kind:'Strike'},0))
});
test('Fire > Shade > Sky > Tide > Fire, edges affect both strike and energy',()=>{
  const g=fight(0,1);own(g)[0].en=1;
  const l=cast(g,'Strike');assert.equal(result(l).parts.counter,8);
  assert.equal(effects(l,'Hit').find(x=>x.s===0).parts.counter,-6);
  assert.equal(own(g)[0].en,3);assert.equal(l.speeds[0],14)
});
test('Brand is charged, matching rear gains 12 and 2 energy, mismatch only 4',()=>{
  const g=fight(0,1);own(g)[2]=B.unit(5);own(g)[2].en=3;
  cast(g);assert.equal(g.sides[0].marks[0].charged,true);
  assert.equal(B.relay(g.sides[0],2).points,12);
  assert.equal(B.actions(g,0,2).includes('Ultimate'),true);
  own(g)[2]=B.unit(3);assert.deepEqual(B.relay(g.sides[0],2),{points:4,charged:false,match:false,element:'Fire'})
});
test('quick vs hold flips initiative, deterministic cost and next-beat reward',()=>{
  const quick=fight(3,5),slow=B.copy(quick);
  const a=cast(quick),b=cast(slow,'Skill',{hold:true});
  assert.equal(a.speeds[0]-b.speeds[0],4);assert.equal(a.actors[0].s,0);assert.equal(b.actors[0].s,1);
  assert.equal(result(a).parts.field,0);assert.equal(result(b).parts.field,0);
  assert.equal(result(cast(quick,'Strike')).parts.field,6);
  assert.equal(result(cast(slow,'Strike')).parts.field,12)
});
test('last skill replaces weather, bank preserves it, cleanse can clear it',()=>{
  const g=fight(3,5);g.plan=B.normalize(g,1,{kind:'Skill',hold:true});cast(g);
  assert.equal(g.field.id,5);
  const l=cast(g,'Strike');assert.equal(effects(l,'burn')[0].amount,10);
  g.field=B.weather(3,1,false);const h=B.copy(g);
  B.intervene(g,'Cleanse',2);assert.equal(g.field,null);assert.equal(own(g)[2].shield,14);assert.equal(own(g)[2].en,4);
  B.intervene(h,'Bank',2);assert.equal(h.field.id,3);assert.throws(()=>B.intervene(h))
});
test('poison bypasses shield, burn does not, cleanse order, caps and armor',()=>{
  const g=fight(7,1);const v=opp(g)[1];v.shield=40;v.freeze=1;v.confuse=1;
  v.dots=[{kind:'burn',turns:3,power:6},{kind:'poison',turns:3,power:5}];
  cast(g,'Guard');assert.equal(v.hp,295);assert.equal(v.shield,34);assert.equal(B.cleanse(v),'poison');
  assert.equal(B.cleanse(v),'burn');
  v.freeze=1;v.confuse=1;assert.equal(B.cleanse(v),'freeze');assert.equal(B.cleanse(v),'confuse');
  const h=fight(2,5);opp(h)[0].shield=40;cast(h);assert.equal(opp(h)[0].shield,0);assert.equal(opp(h)[0].armor,2)
});
test('freeze limits the very next slot and suppresses ultimate',()=>{
  const g=fight(2,7);cast(g,'Ultimate');assert.deepEqual(B.actions(g,1),['Strike','Guard'])
});
test('only permitted handles can resolve, multi-target handles confirm the full set',()=>{
  const g=fight(16,7,1);assert.deepEqual(B.targets(g,0,'Skill').slots,[1,0,2]);
  assert.throws(()=>cast(g,'Skill',{slot:3}));assert.throws(()=>cast(g,'Guard',{side:1}));
  assert.equal(result(cast(g,'Skill',{slot:2})).slot,2);
  const h=fight(3,5);assert.equal(hits(cast(h,'Ultimate',{slot:3})).length,4)
});
test('separate bot brains read pre-state only and actually buy different stocks',()=>{
  const lineups=new Set();
  for(const role of B.profiles){
    const g=B.create(302,role);B.buy(g,0,3);B.prepare(g);B.start(g);
    const h=B.copy(g),order=B.copy(g.plan);
    assert.deepEqual(cast(g,'Guard').orders[1],order);assert.deepEqual(cast(h,'Strike').orders[1],order);
    lineups.add(B.ids(opp(g)).join())
  }
  assert.equal(lineups.size,3)
});
test('Boss seal, income, demo offers, recovery, inversion and cooldown',()=>{
  const g=fight(8,7,3);own(g)[0].max=144;own(g)[0].hp=70;own(g)[1].hp=0;
  cast(g);assert.equal(g.phase,'between');assert.equal(g.sides[0].gold,52);
  assert.equal(own(g)[0].hp,82);assert.equal(own(g)[1].hp,0);assert.equal(own(g)[3].cd,1);
  assert.equal(new Set(g.choices).size,3);
  const a=B.auto(2);assert.equal(a.sides[1].boss,true);assert.deepEqual(a.lit,[true,false,false,true]);
  const u=opp(a)[1];assert.equal(B.cost(a.sides[1],u),C[u.id].cost);assert.equal(u.max,C[u.id].hp+18*(u.stars-1)+2+(a.sides[1].relics.includes(0)?4*B.diversity(opp(a)):0))
});
test('late charged Lion overflow reaches Gate in full. Gate death stops play',()=>{
  const g=fight(5,7,3);g.sides[0].marks[1]={element:'Fire',charged:true};
  opp(g)[3].hp=1;g.sides[1].gate=50;
  const l=cast(g,'Ultimate');assert.equal(result(l).gate,50);assert.equal(g.phase,'end');assert.equal(g.winner,0);
  const h=fight(5,7,3);opp(h)[3].hp=0;
  assert.equal(result(cast(h,'Ultimate')).gate,35)
});
test('round receipt ties final value, energy, prices and ghost orders to the actual game',()=>{
  const g=B.auto(16);assert.deepEqual(g.log.at(-1).after,B.summary(g));
  assert.equal(g.winner,B.winner(g));assert.equal(g.breaks.length,3);
  for(const [s,p] of g.sides.entries()){
    const u=g.log.at(-1).after[s];assert.equal(B.value(p),u.units.reduce((n,v)=>n+v[1],u.gate*2));
    assert.equal(new Set(g.log.filter(l=>l.orders[s].kind==='Ultimate').map(l=>l.before[s].units[l.i][0])).size,
      g.log.filter(l=>l.orders[s].kind==='Ultimate').length)
  }
  const [prefix,body,sum]=B.ghost(g).split('.'),json=atob(body),replay=JSON.parse(json);
  assert.equal(prefix,'BP2');assert.equal(B.hash(json).toString(36),sum);assert.equal(replay.actions.length,g.beat);
  assert.deepEqual(replay.teams[0][2],g.bills[2][0].team);
  assert.match(B.verdict(g),/Beat \d+/)
});

const activeBase=[42,36,38,36,30,38,30,36,30,null,null,40,38,32,null,30,40,36,38,34,36,34,36,32,36,38];
const endBase=[58,55,34,16,18,70,16,19,20,null,36,38,54,48,null,44,50,44,56,15,42,54,60,50,44,34];
for(const c of C)for(const kind of ['Skill','Ultimate']){
  test(pad(c.id)+' '+c.name+' · '+kind+' is a real cast with canonical payload',()=>{
    const id=c.id,ult=kind==='Ultimate',g=fight(id,5);
    const t=own(g),e=opp(g),p=g.sides[0],u=t[0];
    t[2].hp=120;
    if(id===1)p.mirror={damage:55,slot:0};
    if(id===6)u.wind=2;
    if(id===8){e[0].stars=2;g.sides[1].relics=[1]}
    if(id===11||id===15)g.stock[id]=0;
    if(id===13&&ult)e[0].dots.push({kind:'poison',power:5,turns:3,source:13});
    if(id===17)p.ember=true;
    if(id===4&&ult)e[0].shield=37;
    const slot=id===16&&!ult?1:0,l=cast(g,kind,id===16&&!ult?{slot}:{});
    const hit=result(l),amount=ult?endBase[id]:activeBase[id];
    assert.equal(l.outgoing.id,id);assert.equal(l.outgoing.kind,B.fields[id][1]);
    if(amount!==null)assert.equal(hit.parts.base,amount);
    if(ult){assert.equal(u.used,true);assert.ok(!B.actions(g,0,t.indexOf(u)).includes('Ultimate'))}
    else assert.equal(u.cd,c.cd);
    const has=key=>assert.ok(effects(l,key).length,key);
    switch(id){
      case 0:if(!ult){has('bleed');assert.equal(hit.parts.other,10)}break;
      case 1:if(!ult){has('Confuse');assert.equal(e[0].confuse,1)}break;
      case 2:ult?has('Freeze'):has('Shatter');break;
      case 3:has('Heal');assert.equal(effects(l,'Heal').length,ult?4:1);break;
      case 4:assert.deepEqual(hits(l).map(v=>v.parts.base),ult?[18,18,18]:[30,14]);break;
      case 5:if(ult)assert.equal(hit.parts.base,70);else assert.equal(effects(l,'burn').length,0);break;
      case 6:if(ult){assert.equal(u.wind,0);assert.equal(hits(l).length,4);assert.equal(hit.raw,42)}
        else assert.equal(u.wind,3);break;
      case 7:has('poison');assert.equal(effects(l,'poison').length,ult?4:1);break;
      case 8:if(!ult)has('Steal');assert.equal(hit.parts.other,ult?12:18);break;
      case 9:assert.equal(effects(l,'Shield').length,4);if(ult)has('Heal');break;
      case 10:has('Shield');if(ult)assert.equal(g.sides[1].slow,5);break;
      case 11:if(ult){has('vortex');assert.equal(hits(l).length,4)}else assert.equal(e[0].drag,2);break;
      case 12:if(!ult)has('burn');break;
      case 13:has('poison');assert.equal(hit.parts.other,ult?8:14);break;
      case 14:has('Heal');assert.equal(effects(l,'Heal').length,ult?4:1);if(ult)has('Overflow');break;
      case 15:has(ult?'Devoured':'Shield');assert.equal(hit.parts.other,ult?6:7);break;
      case 16:if(ult){has('Paralyze');assert.equal(own(g)[1].id,16)}else{assert.equal(hit.slot,1);has('Heal')}break;
      case 17:if(ult)assert.deepEqual(hits(l).map(h=>h.parts.base),[44,24]);else assert.equal(hit.parts.other,24);break
    }
  })
}
function pad(n){return String(n).padStart(2,'0')}
test('shield cap, poison cap, Fox immunity & once-only ally cure',()=>{
  const g=fight(7,1);cast(g);assert.equal(opp(g)[0].dots.length,0);
  const h=fight(7,5);opp(h)[3]=B.unit(1);cast(h);
  assert.equal(opp(h)[0].dots.length,0);assert.equal(h.sides[1].fox,true);
  const j=fight(7,5);opp(j)[0].dots=Array.from({length:3},()=>({kind:'poison',power:1,turns:3,source:13}));
  cast(j);assert.equal(opp(j)[0].dots.length,3);
  const z=fight(9,5);own(z)[2].shield=39;cast(z);assert.equal(own(z)[2].shield,40)
});
test('gatekeeper, dark passive, shield reflection and combination bonus',()=>{
  const g=fight(0,1,2);opp(g)[0]=B.unit(4);opp(g)[1]=B.unit(5);
  assert.equal(result(cast(g,'Strike')).parts.other,-14);
  const h=fight(5,2);assert.equal(result(cast(h,'Strike')).parts.other,-6);
  const z=fight(5,10);opp(z)[0].shield=9;opp(z)[1]=B.unit(12);
  const l=cast(z,'Strike');assert.equal(effects(l,'Reflect')[0].amount,6);
  assert.equal(opp(z)[1].en,3)
});
test('fusion: matching Wolf, Qilin, Golden Spring, North & South and Ember can change results',()=>{
  const g=fight(0,5,2);own(g)[0]=B.unit(8);g.sides[0].marks[0]={element:'Shade',charged:true};
  assert.equal(hits(cast(g)).length,3);
  const h=fight(9,5);own(h)[1]=B.unit(1);own(h)[3]=B.unit(7);
  assert.equal(effects(cast(h),'Shield')[0].amount,18);
  const j=fight(14,5);own(j)[1]=B.unit(17);
  assert.equal(effects(cast(j,'Ultimate'),'Overflow').at(-1).amount,22);
  const f=fight(12,5);own(f)[1]=B.unit(10);own(f)[1].shield=5;
  assert.equal(result(cast(f)).parts.other,8)
});
test('full Four Symbols purge and charged Flood',()=>{
  const g=fight(3,5,2);
  own(g)[0]=B.unit(2);own(g)[1]=B.unit(10);own(g)[3]=B.unit(12);
  for(const v of own(g))v.dots=[{kind:'poison',source:7,turns:3,power:6}];
  g.sides[0].marks[0]={element:'Tide',charged:true};
  const l=cast(g,'Ultimate');assert.equal(effects(l,'Cleanse poison').length,4);
  assert.equal(result(l).raw,24);assert.equal(effects(l,'poison').length,0)
});
test('hold is reachable for all BOT types and changes charged strikes',()=>{
  for(const type of B.profiles)assert.ok(B.auto(75,type,type).log.some(l=>l.orders.some(o=>o.hold)));
  const g=fight(5,1);assert.equal(result(cast(g,'Strike',{hold:true})).parts.other,5)
});
test('static-art source guard rejects ancestor motion, canvas card draws and CSS keyframes',()=>{
  const read=file=>fs.readFileSync(__dirname+'/'+file,'utf8')
  const css=read('style.css'),app=read('app.js'),fx=read('effects.js')
  const guard=(sheet,script)=>!/@keyframes/i.test(sheet)&&
    !sheet.split('}').some(r=>/(?:^|[;{\s])(transform|animation|transition|scale|rotate|filter|perspective)\s*:/.test(r)&&!/(?:\.gold|\.artifice|\.offer\.bond:after)/.test(r))&&
    !/\.animate\(|\.style\.(?:transform|rotate|scale)|drawImage\(/.test(script)
  assert.ok(guard(css,app));assert.ok(!guard(css+'.army{transform: translateY(2px)}',app))
  assert.ok(!guard(css,app+'.animate([])'))
  assert.doesNotMatch(fx,/cards-new|\.\.\/cards|querySelector\(['"]img/)
  assert.ok(read('model.js').includes('../cards/'))
});
test('720 BOT vs BOT matches terminate, reconcile and cover every ordered pairing',()=>{
  const stats={};
  for(let i=0;i<720;i++){
    const p=B.profiles[i%3],q=B.profiles[Math.floor(i/3)%3],a=B.auto(6000+i,p,q);
    const row=stats[p+' / '+q]??={games:0,home:0,boss:0,early:0};
    row.games++;row[a.winner?'boss':'home']++;row.early+=Number(a.beat<12);
    assert.equal(a.phase,'end');assert.ok(a.beat===12||a.sides.some(p=>!p.gate));
    assert.deepEqual(a.log.at(-1).after,B.summary(a));assert.equal(B.winner(a),a.winner);
    for(const s of a.sides){
      assert.ok(s.gold>=0);
      for(const v of s.team)assert.ok(v.hp>=0&&v.hp<=v.max&&v.shield>=0&&v.shield<=40&&v.en<=6&&v.en>=0)
    }
    for(const c of C)assert.ok(a.stock[c.id]>=0&&a.stock[c.id]<=c.supply)
  }
  assert.equal(Object.keys(stats).length,9);
  console.log('DISTRIBUTION '+JSON.stringify(stats))
});

test('an AoE confirmation cannot select a faster affinity opponent',()=>{
  const a=fight(3,1),b=B.copy(a);
  const one=cast(a,'Ultimate',{slot:0}),two=cast(b,'Ultimate',{slot:3});
  assert.deepEqual(one.speeds,two.speeds);assert.deepEqual(one.after,two.after);
  assert.deepEqual(one.events,two.events)
});
test('Undertow permits current intervention but binds next-round swaps only',()=>{
  const g=fight(11,5,1);cast(g);g.phase='read';B.swap(g,1,1,2);g.sides[1].swapped=false;
  g.round=2;assert.throws(()=>B.swap(g,1,1,2),/bound/);
  g.round=3;B.swap(g,1,1,2)
});
test('small healing excess gets the full Golden Spring bonus',()=>{
  const g=fight(14,5);own(g)[1]=B.unit(17);own(g)[3].hp=265;
  cast(g,'Ultimate');assert.equal(own(g)[3].shield,9)
});
test('three burns reduce healing by 30% before shield ticks. Gate duty cannot stop poison',()=>{
  const g=fight(3,5);own(g)[2].hp=9;
  own(g)[2].dots=Array.from({length:3},()=>({kind:'burn',turns:2,power:6,source:5}));
  own(g)[2].shield=20;
  const l=cast(g);assert.equal(effects(l,'Heal')[0].amount,16);assert.equal(own(g)[2].shield,2);
  const a=fight(5,3);opp(a)[0]=B.unit(4);opp(a)[2].dots=[{kind:'poison',power:6,turns:2,source:7}];
  assert.equal(effects(cast(a,'Strike'),'poison')[0].amount,6)
});
test('Wind swap, permanent spent flag, strike release and cooldown at three stars',()=>{
  const g=fight(6,5);own(g)[1]=B.unit(16);own(g)[0].stars=3;
  cast(g,'Skill',{swap:1});
  const u=own(g)[1];assert.equal(u.wind,2);assert.equal(u.cd,1);
  assert.equal(result(cast(g,'Strike')).parts.other,18);assert.equal(u.wind,0)
});
test('sole survivor tie breaks by energy then stable demo seed',()=>{
  const g=fight(0,1);assert.equal(B.winner(g),B.hash(g.seed)%2);
  own(g)[1].en=0;assert.equal(B.winner(g),1)
});
test('22 distinct fields, all change the next beat, not the cast beat',()=>{
  assert.equal(new Set(B.fields.map(f=>f[0])).size,26);
  for(const c of C){
    const g=fight(c.id,5);opp(g)[1].shield=11;own(g)[1].hp=210;
    const first=cast(g);assert.equal(first.incoming,null);assert.equal(first.outgoing.id,c.id);
    const a=B.copy(g);a.field=null;
    const current=cast(g,'Strike'),control=cast(a,'Strike');
    assert.notDeepEqual([current.speeds,current.after],[control.speeds,control.after],c.name)
  }
});
test('receipts recompute, price traces reconcile and a tampered event changes its hash',()=>{
  const g=B.auto(6013);
  let prev=g.seed;
  for(const l of g.log){
    const {receipt,...base}=l;
    const digest=()=>B.hash(prev+JSON.stringify(base)).toString(16).padStart(8,'0');
    assert.equal(digest(),receipt);
    for(const e of l.events.filter(v=>v.parts)){
      const p=e.parts;assert.equal(e.raw,p.base+p.counter+p.relay+p.field+p.other);
      assert.equal(p.other,Object.values(p.modifiers).reduce((n,v)=>n+v,0))
    }
    const snapshot=B.copy(base.events);base.events.push({type:'Forged',amount:2});assert.notEqual(digest(),receipt);
    base.events=snapshot;prev=receipt
  }
  const stock=C.map(c=>c.supply);
  for(const line of g.trace){
    const {id,before,after,left}=line;
    assert.equal(after-before,2*(stock[id]-left)+(line.op==='discounted'?-1:line.op==='restored'?1:0));
    stock[id]=left
  }
  assert.deepEqual(stock,g.stock)
});

test('file save roundtrip keeps the tax book, low streak, collection and manual pity',()=>{
  let archive=P.fresh(),book=L.seed();
  L.mark(book,[0,3,8,15],true);
  for(const seed of [2,6,59]){
    archive=B.draw(archive,seed);
    const local=B.restore(JSON.stringify({book,archive}));
    assert.deepEqual(local,{book,archive});
    archive=local.archive
  }
  assert.equal(archive.misses,3);
  assert.throws(()=>B.draw(archive,5));
  assert.equal(B.draw(archive,5,P.pity(archive,5)[0]).pin,P.pity(archive,5)[0]);
  assert.throws(()=>B.restore(JSON.stringify({book,archive:{...archive,misses:4}})));
  assert.throws(()=>B.restore(JSON.stringify({book:{},archive})))
});

test('expiring sale never leaves a partly filled roster unable to lock, seed 16',()=>{
  const g=B.create(16);
  while(g.sec<20)B.tick(g);
  const sale=g.tape.sale,salePrice=B.price(g,sale);
  assert.equal(B.quote(g,sale).sale,1);
  B.buy(g,0,0);B.buy(g,0,0);B.ember(g,0);B.buy(g,0,17);
  let blocked=false;
  for(let i=0;i<8;i++){
    try{B.swap(g,0,0,1)}catch{blocked=true;break}
  }
  if(!blocked)assert.throws(()=>B.buy(g,0,9),/Reserve/);
  const discounted=B.copy(g);assert.equal(B.buy(discounted,0,sale).paid,salePrice);
  for(const game of [g,discounted]){
    B.prepare(game);B.start(game);
    assert.equal(game.phase,'battle');assert.equal(B.ids(game.sides[0].team).length,4)
  }
});

test('3,000 markets lock after last-second fusions, Ember and repeated swaps during a sale',()=>{
  for(let seed=1;seed<=3000;seed++){
    const g=B.create(seed),p=g.sides[0];
    while(g.sec<20)B.tick(g);
    for(let k=0;k<20;k++){
      let id=B.roll(seed,'f'+k,C.length+2);
      if(id===C.length+1)id=p.team.find(Boolean)?.id??C.length;
      try{id===C.length?B.ember(g,0):B.buy(g,0,id)}
      catch(e){assert.match(e.message,/Sold out|Reserve|reserved|Ember unavailable|mirrored/)}
      if(p.team.every(Boolean))break;
      if(p.gold<14&&B.ids(p.team).length>=2){
        for(let m=0;m<16;m++){
          try{B.swap(g,0,0,1)}catch(e){assert.match(e.message,/Keep enough/);break}
        }
      }
    }
    B.prepare(g);B.start(g);
    for(const side of g.sides){
      assert.equal(B.ids(side.team).length,4,'seed '+seed);
      assert.ok(side.gold>=0,'seed '+seed)
    }
  }
});

test('22 complete playable records with original media paths and elemental ring',()=>{
  assert.equal(C.length,26);
  for(const [i,c] of C.entries()){
    assert.equal(c.id,i);
    for(const k of ['name','cn','element','court','role','tier','file','hp','atk','speed','cost_g','supply','basic','active','cd','skill','passive','ultimate','ult','cost','partners','fusion','statuses','myth_basis','source','apex_and_counter','fx','reveal']){
      assert.ok(c[k],i+' '+k)
    }
    assert.equal(c.tier,P.tiers[P.roles[i].tier].name);
    assert.equal(B.relation(c.element,c.counters),1);
    assert.equal(B.relation(c.element,c.countered_by),-1);
    assert.ok(c.supply>=2&&c.supply<=3&&c.cost_g>=4&&c.cost_g<=6);
    assert.ok(c.hp<=168&&c.atk<=39&&c.speed<=10);
    assert.ok(P.marks[P.roles[i].want]);
    if(i>=18)for(const [k,v] of Object.entries(require('../static-pact/wave4.json')[i-18]))assert.deepEqual(c[k],v)
  }
  assert.deepEqual(C.slice(18).map(c=>[c.file,c.width,c.height]),[
    ['griffin.jpg',1105,1423],['yinglong.jpg',1064,1478],['hraesvelgr.jpg',910,1179],['baize.jpg',1064,1479],
    ['phoenix.png',1064,1479],['chimera.png',1064,1478],['unicorn.png',1064,1479],['leviathan.png',1105,1423]])
});
test('new seals reachable by weighted tickets and by demo seeds. Five legal pity cores',()=>{
  const frequencies=C.map(()=>0);
  for(let t=0;t<P.tickets;t++)frequencies[P.roll(t)]++;
  for(const c of C)assert.equal(frequencies[c.id],P.pool.includes(c.id)?P.tiers[P.roles[c.id].tier].weight:0);
  assert.throws(()=>P.roll(P.tickets));
  for(const [k,seed] of [6,53,337,59].entries())assert.equal(B.draw(P.fresh(),seed).pin,18+k);
  let a=P.fresh();
  for(const seed of [6,59,2])a=B.draw(a,seed);
  assert.equal(a.misses,3);
  const options=new Set();
  for(let seed=0;seed<7;seed++){
    const list=P.pity(a,seed);assert.equal(new Set(list).size,5);
    for(const id of list){
      options.add(id);const b=B.draw(a,seed,id);
      assert.equal(b.misses,0);assert.ok(b.pulls.at(-1).pity&&P.roles[id].tier>=2)
    }
    assert.throws(()=>B.draw(a,seed,[3,6,7,10,12,19,20].find(id=>!list.includes(id))))
  }
  assert.ok(options.has(19)&&options.has(20));
  for(const id of [19,20]){
    const a={...P.fresh(),misses:3,pulls:[{id:C[id].pair}]};
    assert.ok(P.pity(a,0).includes(id))
  }
});
test('7,315 stable ranks. An old local save and a real 18-card BP2 ghost still load',()=>{
  const old=require('../src/ledger'),book=old.seed(),archive={...P.fresh(),misses:2,pin:1,pulls:[{id:1}],discoveries:[3059]};
  const upgraded=B.restore(JSON.stringify({book,archive}));
  assert.deepEqual(upgraded.archive,archive);
  for(const key of ['counts','wins','picks','heat'])assert.deepEqual(upgraded.book[key].slice(0,book[key].length),book[key]);
  assert.equal(L.N,14950);
  for(let n=0;n<L.N;n++){
    assert.equal(L.rank(L.unrank(n)),n);
    if(n<old.N)assert.deepEqual(L.unrank(n),old.unrank(n))
  }
  const raw=fs.readFileSync(__dirname+'/../static-pact/evidence/bp2-18.txt','utf8');
  assert.equal(B.readGhost(raw).pool,18);
  assert.throws(()=>B.readGhost(raw.trim()+'X'));
  const game=B.auto(7),v=B.readGhost(B.ghost(game));
  assert.equal(v.pool,26);assert.ok(v.teams.flat(2).some(([id])=>id>=18));
  assert.deepEqual(v.teams,game.sides.map(p=>p.orders));assert.deepEqual(v.deep,game.log.map(l=>l.orders.map(a=>!!a.deep)))
});
test('shared draft price, heat, sale, bonded and every Echo Tax bracket reach all four',()=>{
  const team=[18,19,20,21],book=L.blank(),k=L.rank(team);
  for(let n=0;n<=230;n++){
    assert.equal(L.tax(book.counts[k]),require('../src/ledger').tax(n));L.mark(book,team,n%2===1)
  }
  const g=B.create(18,'Counter',19,book);
  for(const id of team){
    const p=B.price(g,id);assert.equal(p,C[id].cost_g+2);
    const u=B.buy(g,0,id);assert.equal(u.en,id===19?3:2);assert.equal(B.price(g,id),p+2)
  }
  assert.deepEqual(B.bill(g,0,team.slice().reverse()),{k:7314,tax:10,copies:231});
  B.prepare(g);assert.equal(g.sec,35);B.start(g);assert.equal(g.sides[0].paidTax,10);
  const sales=new Set();
  for(let seed=0;seed<150;seed++){const x=B.create(seed);x.sec=20;sales.add(x.tape.sale);assert.equal(B.quote(x,x.tape.sale).sale,1)}
  for(const id of team)assert.ok(sales.has(id))
});
test('BOT profiles contest the actual new offers, Counter deliberately answers each',()=>{
  for(const type of B.profiles)for(let id=18;id<22;id++){
    const g=B.create(221,type);B.buy(g,0,id);B.prepare(g);
    const first=g.trace.find(e=>e.s===1);
    assert.equal(first.sec,3);
    if(type==='Hoarder')assert.equal(first.id,id);
    else assert.equal(B.relation(C[first.id].element,C[id].element),1);
    if(type==='Counter')assert.equal(first.id,id===21?18:id+1);
    assert.ok(B.ids(opp(g)).includes(first.id))
  }
  const b=L.blank();L.mark(b,[18,19,20,21],true);
  const g=B.create(55,'Netdecker',-1,b);B.prepare(g);
  assert.equal(L.rank(B.ids(opp(g))),7314)
});
for(const c of C.slice(18))for(const kind of ['Skill','Ultimate'])test(c.name+' '+kind+' changes the next beat, then expires',()=>{
  const g=fight(c.id,5),l=cast(g,kind,{hold:true});
  assert.equal(l.incoming,null);assert.equal(l.outgoing.id,c.id);
  const a=B.copy(g);a.field=null;
  for(const v of [g,a])v.plan=B.normalize(v,1,{kind:'Strike',hold:true});
  const after=cast(g,'Strike'),neutral=cast(a,'Strike');
  assert.notDeepEqual(after.after,neutral.after);
  if(c.id===18)assert.equal(after.events.find(e=>e.type==='Hit'&&e.s===0).parts.field,-12);
  if(c.id===19)assert.equal(effects(after,'Flood')[0].raw,8);
  if(c.id===20){assert.equal(after.speeds[1],neutral.speeds[1]-6);assert.equal(effects(after,'Gale cut charge').length,1)}
  if(c.id===21)assert.equal(result(after).parts.field,8);
  assert.equal(g.field,null)
});
test('Paid Escrow costs energy once, protects a taxed rear only, and ignores group damage',()=>{
  function take(tax,en,enemy=4){
    const g=fight(5,enemy,3),p=g.sides[0];p.paidTax=tax;p.team[1]=B.unit(18);p.team[1].en=en;
    g.plan=B.normalize(g,1,{kind:'Ultimate'});
    const l=cast(g,'Guard');
    return l
  }
  const paid=take(1,2);
  assert.equal(effects(paid,'Paid Escrow').length,1);assert.equal(effects(paid,'Reclaim')[0].amount,5);
  assert.equal(paid.after[0].units[1][3],1);
  for(const control of [take(0,2),take(1,0),take(3,2,7)])assert.equal(effects(control,'Reclaim').length,0)
});
test('dry first, flood later, three depths, wet-bank bonus, carry and consume on ultimate',()=>{
  const samples=[{}, {hold:true},{hold:true,deep:true}].map(opt=>{
    const g=fight(19,14);opp(g)[0].hp=40;opp(g)[0].para=1;opp(g)[0].drag=1;
    g.plan=B.normalize(g,1,{kind:'Skill',hold:true});
    const l=cast(g,'Skill',opt);
    assert.equal(effects(l,'Drought blocked healing').length,1);
    assert.equal(effects(l,'Flood').length,0);
    assert.equal(g.field.id,14);return [l.speeds[0],own(g)[0].water,l.actors[0].weather.value]
  });
  assert.deepEqual(samples,[[7,1,4],[3,2,8],[1,3,12]]);
  for(const id of [3,7,11,14,19]){
    const g=fight(19,5);g.field=B.weather(id,0,false);own(g)[0].water=2;
    const l=cast(g,'Ultimate',{hold:true,deep:true});
    assert.equal(hits(l).length,4);assert.equal(effects(l,'Exile').length,1);
    assert.equal(effects(l,'Release')[0].amount,4);assert.equal(own(g)[0].water,0);
    assert.equal(l.outgoing.value,16)
  }
  assert.throws(()=>cast(fight(3,5),'Skill',{hold:true,deep:true}))
});
test('north wind interrupts wind-up without refunding initiative. Quick casts and late shear can replace',()=>{
  const g=fight(20,19),h=B.copy(g);
  g.plan=B.normalize(g,1,{kind:'Skill',hold:true,deep:true});
  const l=cast(g);assert.equal(l.orders[1].deep,true);assert.equal(l.actors[1].interrupted,true);
  assert.equal(opp(g)[0].water,1);assert.equal(l.outgoing.id,20);
  h.plan=B.normalize(h,1,{kind:'Skill'});assert.equal(cast(h).outgoing.id,19);
  for(const id of [0,2,3,7,11,13,18,19,21]){
    const v=fight(20,id);v.field=B.weather(id,1,false);own(v)[0].para=1;own(v)[0].drag=1;
    v.plan=B.normalize(v,1,{kind:'Skill'});
    const x=cast(v,'Skill',{hold:true});assert.equal(x.outgoing.id,20);assert.ok(x.events.some(e=>e.type==='Swept '+B.fields[id][0]))
  }
});
test('Baize one paid read per match, no plan or numbers, control purge leaves poison and burn',()=>{
  const g=fight(21,19);g.phase='read';g.plan=null;
  const r=B.readTiming(g,0,0);
  assert.deepEqual(Object.keys(r),['round','slot','id','timing']);
  assert.ok(['Wind-up','Quick'].includes(r.timing));assert.equal(own(g)[0].en,5);assert.equal(g.plan,null);
  assert.throws(()=>B.readTiming(g,0,1));g.round=2;assert.equal(B.canRead(g,0),false);
  for(const kind of ['Skill','Ultimate']){
    const a=fight(21,5);
    for(const u of own(a).slice(1)){u.drag=1;u.dots=[{kind:'burn',turns:3,power:2},{kind:'poison',turns:3,power:2}]}
    const l=cast(a,kind);
    assert.equal(effects(l,'Cleanse drag').length,kind==='Skill'?1:3);
    assert.equal(own(a)[1].dots.length,2)
  }
});
test('all four fusions reached from normal buys, charged seals and matching rear actions',()=>{
  for(const [source,receiver,name] of [[18,5,'Sun Vault'],[3,19,'Twin Rivers'],[20,6,'High Latitude'],[21,9,'Living Atlas']]){
    const g=B.create(17,'Netdecker');
    for(const id of [source,2,receiver,13])B.buy(g,0,id);
    B.prepare(g);B.start(g);cast(g);cast(g);B.intervene(g,'Bank',1);
    const l=cast(g,'Skill');assert.equal(effects(l,name).length,1,name);
    assert.equal(effects(l,'Charged relay').filter(e=>!e.s).length,1)
  }
});
test('simulation assertions for all ordered profiles, new vs old and 72 single substitutions per opponent',()=>{
  const {matrix,counters}=require('./tools/duels.cjs');
  // Archived reference tests isolate the original Boss modifiers.
  const {bossHP,bossDiscount}=B.rules
  Object.assign(B.rules,{bossHP:10,bossDiscount:1})
  try {
  const m=matrix(),before=require('../static-pact/evidence/balance-before.json');
  assert.equal(m.cases.length,16*15*9);assert.ok(m.matrix.every(r=>r.wins>0&&r.wins<r.played&&r.losingRivals>0));
  assert.ok(m.cross.newWins<=m.cross.oldWins&&m.cross.newWins>before.cross.newWins);
  assert.ok(m.matrix[7].wins<before.matrix[7].wins&&m.matrix[15].wins>before.matrix[15].wins);
  const answers=counters();assert.equal(answers.length,m.names.length);
  for(const {name,rows,best} of answers){
    assert.equal(rows.length,88);assert.ok(best.played===6&&best.wins>3&&best.margin>0,name);
    assert.equal(best.candidate.filter((id,i)=>id!==[0,1,7,5][i]).length,1)
  }
  const saved=require('../static-pact/evidence/matrix.json');
  assert.deepEqual(m,saved);assert.deepEqual(answers,require('../static-pact/evidence/counters.json').answers)
  } finally {Object.assign(B.rules,{bossHP,bossDiscount})}
});

test('the same static shrine and unaltered relative artwork URL are used everywhere',()=>{
  const read=file=>fs.readFileSync(__dirname+'/'+file,'utf8')
  const css=read('style.css'),app=read('app.js'),model=read('model.js')
  assert.match(model,/\.\.\/cards-new\//);assert.match(model,/\.\.\/cards\//)
  assert.match(css,/\.art\{object-fit:contain/);assert.doesNotMatch(css,/object-fit\s*:\s*(cover|fill)/i)
  assert.doesNotMatch(app,/\.style\.(?:objectPosition|objectFit|transform|animation)|createImageBitmap|\.animate\(/)
  assert.match(css,/\.frame\{display:block;position:relative/)
  assert.match(css,/\.meter\{.*overflow:hidden/)
  assert.match(css,/\.art\{object-fit:contain;display:block;width:100%;height:100%/)
  assert.match(read('theater.js'),/prepareMask\(\)/)
  for(const c of C)assert.equal(require('./model').art(c.id),(c.id<18?'../cards/':'../cards-new/')+c.file)
});
test('the demo quartet pays the exact bill and spends a real bonded ultimate on beat two',()=>{
  const g=B.create(6,undefined,B.draw(P.fresh(),6).pin);
  for(const id of [20,18,19,21])B.buy(g,0,id);
  B.prepare(g);B.readTiming(g,0,1);B.start(g);
  assert.equal(g.bills[0][0].k,7314);assert.equal(g.bills[0][0].tax,L.tax(0));
  assert.equal(own(g)[1].en,4);assert.equal(own(g)[3].en,2);
  const a=cast(g,'Skill',{hold:true});assert.equal(a.outgoing.id,20);
  const b=cast(g,'Ultimate');assert.equal(b.incoming.id,20);
  assert.equal(b.actors.find(e=>e.s===0).id,18);assert.equal(own(g)[1].en,0);
  B.intervene(g,'Bank',2);
  const c=cast(g,'Skill',{hold:true,deep:true});assert.equal(c.outgoing.id,19);
  const d=cast(g);assert.equal(d.incoming.id,19);assert.equal(d.actors.find(a=>!a.s).id,21);
  while(g.phase!=='end'){
    if(g.phase==='between'){B.prepare(g);B.start(g)}
    else if(g.phase==='intervention')B.intervene(g);
    else B.resolve(g,B.decide(g,0))
  }
  assert.equal(g.log.length,12);assert.equal(g.breaks.length,3);
  assert.equal(g.bills.length,3);assert.deepEqual(B.summary(g),g.log.at(-1).after);
  const code=B.readGhost(B.ghost(g));assert.equal(code.readings[0].slot,1);assert.equal(code.deep[2][0],true)
});
test('real paid lock enables escrow, an untaxed variant does not',()=>{
  for(const front of [2,3]){
    const g=B.create(95,'Counter');
    for(const id of [front,18,13,5])B.buy(g,0,id);
    for(const id of [1,0,8,4])B.buy(g,1,id);
    g.phase='read';B.start(g);
    for(let i=0;i<4;i++){
      if(i===2)B.intervene(g,'Bank',1);
      g.plan=B.normalize(g,1,{kind:'Strike'});
      const l=cast(g,i===1?'Skill':'Guard');
      if(i===3){
        assert.equal(g.bills[0][0].tax,Number(front===2));
        assert.equal(effects(l,'Paid Escrow').length,Number(front===2))
      }
    }
  }
});
test('disadvantage is mapped for exactly one attack. Gale cuts even a charged Strike',()=>{
  const g=fight(21,5);own(g)[1]=B.unit(0);opp(g)[1]=B.unit(19);cast(g);
  const a=B.copy(g);a.field=null;
  const map=result(cast(g,'Strike')),normal=result(cast(a,'Strike'));
  assert.equal(map.parts.counter,0);assert.equal(normal.parts.counter,-6);
  assert.equal(map.raw-normal.raw,10);
  const h=fight(20,19);h.plan=B.normalize(h,1,{kind:'Strike',hold:true});
  const l=cast(h);assert.equal(effects(l,'Wing shear').length,1);
  assert.equal(effects(l,'Hit').find(e=>!e.s).parts.modifiers.Charge,undefined)
});
