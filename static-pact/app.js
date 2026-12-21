'use strict';
(()=>{
const B=Blitz,{C,P,L,F}=B,$=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
const main=$('#game'),dialog=$('#guide'),params=new URLSearchParams(location.search);
const scene=params.get('scene'),lab=params.has('fx'),fixed=!!scene||params.has('t'),savedKey='blitz.static.1';
const demo='DEMO SEED · VRF PENDING',labId=Math.min(C.length-1,Math.max(0,Number(params.get('fx'))|0));
const pad=x=>String(x).padStart(2,'0'),gold=x=>x+'g',signed=x=>x>0?'+'+x:String(x);
const frameTime=Number(params.get('t')??.57);
const unavailable=new Set();
const pic=(id,extra='')=>unavailable.has(id)?
  `<span class="art unavailable" role="img" data-id="${id}" aria-label="${C[id].name} · art unavailable">${C[id].name}</span>`:`<img draggable="false" width="${C[id].width}" height="${C[id].height}" class="art ${extra}" data-id="${id}" src="${id>=18?'../cards-new/':'../cards/'}${C[id].file}" alt="${C[id].name}">`;
// Keep a failed file explicit and keep its exact slot geometry. Never substitute art.
document.addEventListener('error',e=>{
  const img=e.target;
  if(!img.matches?.('img.art')||!img.isConnected)return;
  const id=+img.dataset.id;
  unavailable.add(id);
  img.outerHTML=pic(id);
  if(!dialog.open)layout()
},true);
const btn=(op,label,k='',off=false,cl='')=>`<button class="${cl}" data-op="${op}" data-k="${k}" ${off?'disabled':''}>${label}</button>`;
const pick=(id,selected)=>`<option value="${id}" ${selected?'selected':''}>${C[id].name}</option>`;
const tag=(str,cl='')=>`<span class="tag ${cl}">${str}</span>`;
const seal=(el)=>['Brand','Hex','Flood','Gale'][B.elements.indexOf(el)];
const tier=id=>P.tiers[P.roles[id].tier];
const filters=['Fire','Shade','Tide','Sky'];
const pips=(n,max=6)=>`<span class="pips" aria-label="${n} of ${max} energy">${Array.from({length:max},(_,i)=>`<i class="${i<n?'on':''}"></i>`).join('')}</span>`;
const header=(name,sub,control)=>`<section class="head"><div><small>${sub}</small><h1>${name}</h1></div><div class="tools">${control}</div></section>`;
let mode='Auto',low=false,slowFrames=0;
if(params.get('quality')==='low'){low=true;mode='Low'}
if(params.get('quality')==='high')mode='High';
let archive={...P.fresh(),seals:1},book=L.seed(),sessionOnly=false;
if(!fixed&&!lab){
  try{
    const stored=localStorage.getItem(savedKey);
    if(stored!==null)({book,archive}=B.restore(stored));
  }catch{archive={...P.fresh(),seals:1};sessionOnly=true}
}
let seed=params.has('seed')?(Number(params.get('seed'))>>>0):fixed?6:(Date.now()>>>0);
let g,view='first',opened=false,bond=-1,slot=0,swapFrom=null,windSwap=null,pace=1;
let kind='Skill',held=false,deep=false,drag=null,fx=null,run=null,clock=null,now=0,origin=0,toastTimer;
let selected=labId,labKind=({ult:'Ultimate',strike:'Strike',reveal:'Reveal'})[params.get('kind')]||'Skill';
let boards=[],rects=[],sourceRect,targetRect,stageRect,stopped=false,landing=false;
const secs=()=>g.phase==='draft'?35-g.sec:g.phase==='between'?15:6;
function notify(str){$('#toast').textContent=str;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').textContent='',2700)}
function save(){
  if(fixed||lab)return;
  try{
    const json=JSON.stringify({archive,book});localStorage.setItem(savedKey,json);
    if(localStorage.getItem(savedKey)!==json)throw Error();
  }catch{sessionOnly=true;notify('Storage unavailable · session collection only')}
}
const label=id=>C[id].name.replace(/^(Bloodmoon|Heavenly|Sunfall|Hellgate) /,'').replace('Eclipse Fox King','Fox King');
const shortName=id=>({7:'Serpent',14:'Stag',17:'Gullinbursti'})[id]||label(id);
const stars=u=>'★'.repeat(u.stars);
const fieldName=id=>B.fields[id][0];
const abilities=[
  ['First action of the round adds 10 and bleed (5 × 2).','72 below 41 HP and refund 1 energy.','Full HP in front gives +2 speed. Charged with Serpent or Nidhogg splashes 14.'],
  ['Copy right ATK up to 42. Confuse a skill for −8.','Return their best single hit this round, up to 60.','Immune to poison and confusion. Cleanse first ally poison. Qilin adds 6 to caps and gains 10 shield.'],
  ['Shatter shield, expose for +6. Add 8 vs ATK 35+.','34 to each front. Freeze one slot.','Dark slots block 6 on Strike. Exposed targets take +10 from Scorpius.'],
  ['Heal lowest by 6 per element. At 3+, grant 1 energy.','16 to all, heal all 8. Charged Flood adds 2.','Tide partner and dragon heal 6 each round. Four Symbols cleanse on ultimate.'],
  ['Splash 14. Two distinct neighbors add 8 to both.','Three bites of 18, +6 each against shield.','Guard lane rear for 10, or 14 with Lion.'],
  ['38, or 52 in slot 4 with burn (6 × 2).','70. Charged Brand in slot 4 spills full Gate damage.','Rear above half HP adds 4 ATK. Cerberus gives 16 shield before ultimate.'],
  ['Gain wind and optionally swap. Strike spends for +9 each.','16 to all +13 per wind. Allied speed +2.','Acted or upgraded left neighbor adds 2 speed. Swap with Pegasus on team adds wind.'],
  ['Poison 6 × 3. Matching ends spread to neighbors.','19 to all + poison 6 × 2. +14 at 30 HP or less.','Half HP cuts single hits by 6. Wolf or Nidhogg grants team energy on first poison tick.'],
  ['+6 per rival relic / extra star, max 24. Steal 1 at 2+.','20 to all +6 per enemy relic. Kills restore 20.','Upgraded targets take +6. Gnaw extends Serpent poison.'],
  ['12 shield +4 per other Sky. Cleanse a poison or burn.','Heal and shield 18. Foe ultimates −30% next beat.','One-star partner halves afflictions for both. Fox adds 6 shield.'],
  ['24 shield and lane rear 14. Edges add 8.','16 shield to team, hit 36 and slow foes by 2.','Reflect 6 while shielded. Shield break gives Zhuque 1 energy.'],
  ['Bind next round, speed −3. Sold out adds 12.','38 and vortex (5 × 2) in front. Sold out adds 14 to rear.','Dark blocks 8 on Skill. Taotie counts any sold out Tide.'],
  ['Burn 6 × 2. Light adds 14 and 3 speed.','54, +18 vs burn. Kills splash 14.','Act first with Sky partner for +6. Shielded Xuanwu gives Skill +8.'],
  ['Poison 5 × 3. Add 14 vs Fire or higher stars.','48 +8 per poison layer, up to 24.','Rear adds 6 vs poison. Frostfang exposes for +3 poison ticks.'],
  ['Heal 26 +6 per one-star to right. Clear burn.','Heal all 30. Clear poison and burn. Excess shields up to 16.','Light heals all 5 at round start. Boar adds 8 healing and 6 overflow shield.'],
  ['+7 per sold out type, max 28. Shield for half HP taken.','Eat 1 energy and all shield. 44 +6 per sold out type.','Sold out adds 5 ATK. Depleted allied Kraken counts twice.'],
  ['Aim one slot either side. Dark to light adds 10, heal 8.','Hit top ATK for 50. Paralyze and move to light.','Fastest blocks 6 on Strike. Kunpeng gains one wind on Vault.'],
  ['With Ember, +7 per dark ally. Clear confusion.','Hit lane for 44 front and 24 rear. Dark adds 10.','Fire row mate gives +2 speed. Stag gains 6 shield on overflow.'],
  ['Ward lane partner for 14.','56 hit and 22 ward for your lane partner.','Front with tax paid. Spend 1 energy once per round to block 10 on the first single hit to your rear and retaliate for 5. A charged Brand from Griffin gives Lion 8 ward. Target Griffin with Tide or bypass the watch with area hits.'],
  ['Stop later foe heals this beat. Store 1 / 2 / 3 water.','Store then spend all water. 15 to all +5 per water.','Max 4. Rain, venom sea, undertide, headwaters and breach give +1 water on cast. A charged Gale from Qinglong gives +1. Hraesvelgr can cut the wind-up.'],
  ['+10 into enemy weather. Interrupt slower charges.','42 front, 26 rear in lane. Interrupt slower charges.','Enemy weather gives +2 speed. A cut charge loses its bonus and field. Quick casts can replace the gale. A charged Gale gives Kunpeng 1 wind. Shade counters Sky.'],
  ['Clear one control, next ally first.','54 hit. Clear one control per living ally.','Spend 1 energy in Read to see one timing forecast per match. Remove freeze, confusion, paralysis or bind only. Charged Hex to Qilin returns 1 energy. Fire and poison pressure Baize.']
];
const base=[42,0,38,36,30,0,30,36,30,0,0,40,38,32,0,30,40,36,38,34,36,34];
function detail(id,k){
  if(k==='Skill')return (base[id]?base[id]+' hit. ':'')+abilities[id][0];
  if(k==='Ultimate')return abilities[id][1];
  if(k==='Guard')return 'Act first. +18 shield, +1 energy and clear bleed.';
  return k==='Strike'?'Hit opposite for ATK. +1 energy. Send your element from the front.':'Slot fallen. No action.'
}
function draw(choice=null){
  archive=B.draw(archive,seed,choice);archive.seals++;
  bond=archive.pin;opened=true;save();first()
}
function first(){
  view='first';clock=null;
  const pity=!opened&&archive.misses===3;
  const id=opened?archive.pin:3,c=C[id],list=[...new Set(archive.pulls.map(x=>x.id))];
  main.innerHTML=`<section class="ritual">
    <div class="altar"><div class="plinth"></div><div id="hero" style="--accent:${FX.palette[id][2]}">${opened?pic(id):`<div class="back"><strong>✧</strong><i>IV</i></div>`}</div>
    <div class="altarlabel">${opened?fieldName(id)+' · '+c.element:'ONE FREE SEAL'}</div></div>
    <div class="firstCopy"><small class="gold">◆　FIRST PACT　 /　${pad(list.length)} OF ${C.length}</small>
    <h1>${opened?c.name:pity?'Choose your pact':'Break the seal'}</h1>
    ${opened?`<div class="rarity" style="color:${tier(id).color}">${c.tier}　·　${c.hp} HP　 /　${c.atk} ATK　 /　${c.speed} SPD</div>
      <h3>${c.skill}</h3><p>${detail(id,'Skill')}</p>
      <div class="collect">${btn('collection','Collection · '+list.length+' / '+C.length)}${btn('inspect','Codex')}</div>
      <label>Bonded　<select id="bond">${list.map(k=>pick(k,k===bond)).join('')}</select></label><p>Buy your bonded beast this match to start with +1 energy.</p>`:
      `<p>Claim a beast. Race a BOT for four slots in a shared market. Hold your Gate for twelve beats.</p>`}
    <div class="odds">${P.tiers.map(t=>`<div style="--t:${t.color}"><b>${t.chance}%</b>${t.name}<small>${t.ids.length} × ${t.weight}</small></div>`).join('')}</div>
    <p class="muted">${archive.misses}/3 low rolls · Three lows unlock five high-tier choices. Missing partners come first.</p>
    ${pity?`<div class="pity">${P.pity(archive,seed).map(id=>btn('draw',pic(id)+label(id),id)).join('')}</div>`:btn(opened?'enter':'draw',opened?'Enter market　 ·　35s　→':'Open first pact　 →','',false,'primary wide')}
    <footer>${demo}　·　#${seed}　/　${P.tickets} tickets<br>${sessionOnly?'Session':'Local'} collection · No cash value</footer>
    </div></section>`;
  if(opened){$('#bond').onchange=e=>bond=+e.target.value;fx={id,kind:'Reveal',start:performance.now()}}
  else fx=null;
  layout()
}
function meter(p,s){
  return `<div class="gate ${s?'enemy':''}"><div><small>${s?'BOT / '+p.type:'YOU / GATE'}${p.boss?' · BOSS':''}</small><b>${p.gate}<em> / 100</em></b></div><div class="meter"><i style="width:${p.gate}%"></i></div></div>`
}
function stamp(){return `<div class="stamp">SOL / USDC　 ·　 ${F.fetchedAt.slice(0,10)}　${F.fetchedAt.slice(11,19)} UTC　 ·　 SHA-256 ${F.hash.slice(0,12)}…</div>`}
function paceTools(){return `<span id="timer" role="timer">${pad(secs())}s</span>${btn('speed','×'+pace)}${btn('skip',g.phase==='read'?'Battle →':'Lock now →','',false,'primary')}`}
function market(){
  view='market';fx=null;drag=null;
  const p=g.sides[0],q=g.sides[1],between=g.phase==='between',u=p.team[slot],tax=B.bill(g,0);
  const offers=between&&p.rewards.length<g.round-1;
  const team=p.team.map((v,i)=>btn('slot',`<b>${i+1}</b> ${v?label(v.id):i<2?'Front':'Rear'} <em>${v?stars(v)+' '+v.hp+' HP':'+ Buy here'}</em>`,i,false,(i===slot?'chosen ':'')+(swapFrom===i?'valid':''))).join('');
  const tile=[...C.slice(18),...C.slice(0,18)].map(c=>{
    const id=c.id,quote=B.quote(g,id),stock=g.stock[id],own=p.team.find(v=>v?.id===id);
    return btn('buy',`${pic(id)}<span class="lot-name">${shortName(id)}</span><div class="offer"><strong>${stock?quote.total+'g':'OUT'}</strong><span>${stock}/${c.supply}</span>
      <span class="pin">${g.sec<10&&!between&&g.pulse===id?'TAKE':quote.sale?'−1g':own?stars(own):id===p.bond?'BOND':''}</span></div>`,id,!stock,'lot '+(id===p.bond?'bonded':''))
  }).join('');
  const msg=g.history.slice(-2).map(v=>`<div>${pad(v.sec)}s · ${v.msg}</div>`).join('');
  const next=between?'Survivors +12 HP · Income +12g':g.sec<8?'10s　Scavenger takes the cheapest':g.sec<10?'Scavenger in '+(10-g.sec)+'s · '+label(g.pulse):g.sec<20?'20s　Liquidity discount':g.sec<30?'30s　Sell pressure dims one slot':'R2　Slot '+(g.tape.dark+1)+' goes dark';
  const choice=offers?`<section class="gifts"><small>CHOOSE ONE　 /　${demo}</small><div>${g.choices.map(id=>btn('gift',`<strong>${B.relics[id][0]}</strong> ${B.relics[id][1]}`,id)).join('')}</div></section>`:'';
  main.innerHTML=`<section class="exchange">
    ${header(between?'Rebuild · R'+g.round:'Shared market','BOT / '+q.type+'　·　'+(between?'ROUND INTERVAL':'LIVE DRAFT'),paceTools())}
    ${choice}<div class="shop">
    <div class="shelf"><div class="shelfTop"><strong>${p.gold}g</strong> <span>${C.length} beasts · Buy again to upgrade</span>${btn('inspect','Codex')}</div><div class="lots">${tile}</div>
    <div class="formula">Base + heat + 2g per copy out　·　${next}</div>${stamp()}</div>
    <aside class="cart">
    <div class="tax"><span>Echo Tax　<b>${tax.tax}g</b></span><small>${tax.k===null?'PENDING 4 SLOTS':'#'+tax.k+' / '+tax.copies+' COPIES'}</small></div>
    <div class="popular">Hot #45　Wolf · Fox · Serpent · Lion　<b>${L.tax(g.book.counts[45])}g</b></div>
    <div class="slots">${team}</div>
    <div class="edits">${btn('sell',u?'Sell +'+u.paid+'g':'Sell','',!u)}${btn('swap',swapFrom===null?'Swap 1g':'Pick slot','',!u)}${btn('ember',p.ember?'Lit +10':'Ember 4g','',p.ember)}</div>
    <div class="description">${u?`<b>${C[u.id].element} / ${C[u.id].skill}</b> · ${detail(u.id,'Skill')}`:'Choose a slot, then a beast. Empty slots auto-fill at lock.'}</div>
    <div class="rival"><small>BOT　/　${q.type}</small><div>${q.team.map(v=>v?label(v.id):'—').join(' · ')}</div></div>
    <div class="tape">${msg||'Trading opens · first BOT bid at 03s'}</div></aside></div></section>`;
  all('.lot').forEach(node=>{
    const id=+node.dataset.k,c=C[id],v=B.quote(g,id),str=c.name+' · '+c.element+' / '+v.base+signed(v.heat)+' heat +'+2*v.removed+' demand −'+v.sale+' sale · '+detail(id,'Skill');
    node.title=str;node.setAttribute('aria-label',str+' · '+v.total+'g · '+g.stock[id]+' left')
  });
  layout()
}

const my=()=>g.sides[0],foe=()=>g.sides[1],turn=()=>g.beat%4;
function stateInfo(u,p,i){
  const state=[];
  if(u.shield)state.push('Ward '+u.shield);
  for(const key of ['poison','bleed','burn','vortex']){
    const ds=u.dots.filter(d=>d.kind===key);if(ds.length)state.push(key+'×'+ds.length)
  }
  if(u.armor)state.push('Broken');
  if(u.freeze)state.push('Frozen');
  if(u.confuse)state.push('Dazed');
  if(u.drag>=g.round)state.push(u.drag===g.round?'Bound':'Bind R'+u.drag);
  if(u.para)state.push('Static');
  if(u.wind)state.push('Wind '+u.wind);
  if(u.water)state.push('Water '+u.water+'/4');
  if(i<2&&u.id===18&&u.en&&p.paidTax&&!p.escrow)state.push('Escrow');
  if(u.id===21&&!p.reading)state.push('Read ready');
  if(i<2&&u.id===4)state.push('Gatekeeper');
  if(i>1&&p.marks[i-2])state.push(seal(p.marks[i-2].element)+(B.relay(p,i).charged?' +2':''));
  return state
}
function card(s,i,read=false){
  const p=g.sides[s],u=p.team[i],c=C[u.id],en=Math.min(6,u.en+Number(read));
  const active=i===turn()&&!read,alive=B.alive(u),can=alive&&!u.used&&!u.freeze&&en+(B.relay(p,i).charged?2:0)>=B.cost(p,u);
  const state=stateInfo(u,p,i),ward=!!u.shield;
  return `<button data-unit="${s}${i}" style="--color:${FX.palette[u.id][2]};--order:${s?i%2*2+(i>1):i%2*2+Number(i<2)}" class="unit ${active?(s?'hostile':'acting'):''} ${ward?'ward':''} ${alive?'':'down'}">
    <div class="meta"><span class="${g.lit[i]?'sun':''}">${i+1} ${g.lit[i]?'☀':'◐'}</span><span class="${c.element}">${c.element}</span><span>${u.stars>1?stars(u):' '}</span></div>
    <div class="frame">${pic(u.id)}</div>
    <div class="meter"><i style="width:${u.hp/u.max*100}%"></i></div>
    <div class="hp" title="${state.join(' / ')}"><b>${u.hp}</b> ${pips(en)}<span>${can?'ULT':u.used?'—':u.cd?'C'+u.cd:en+'/'+B.cost(p,u)}</span></div>
    <div class="status" title="${state.join(' / ')}">${alive?state.length?state.length>1?state[0]+' +'+(state.length-1):state[0]:'<span class="lot-name">'+shortName(u.id)+'</span>':'Fallen'}</div></button>`
}
function row(s,read){return `<section class="army r${s}">${[0,1,2,3].map(i=>card(s,i,read)).join('')}</section>`}
function fieldUI(field,extra=''){
  const climate=['Starfall · middle slots lit','Sell pressure · '+(g.tape.dark+1)+' dark','Inversion · Boss +10 HP / ult −1'][g.round-1];
  return `<div class="weather"><small>${climate}</small><div id="front">${field?`<span style="color:${FX.palette[field.id][2]}">${field.name}</span> · ${field.s?'BOT':'You'} ${field.text} · 1 beat`:extra||'Clear sky'}</div></div>`
}
function forecast(){
  const snapshot=B.copy(g);B.start(snapshot);
  return [0,1,2,3].map(i=>{
    const a=my().team[i],b=foe().team[i],r=B.relation(B.element(a),B.element(b)),{group,threat}=B.intent(snapshot,1,i);
    const link=s=>{
      const t=g.sides[s].team,want=B.elements[P.roles[t[i+2].id].want];
      return `<span class="${B.element(t[i])===want?'aqua':'warn'}">${s?'BOT':'You'} ${i+1}→${i+3} · ${B.element(t[i])===want?seal(want):'Break / '+seal(want)}</span>`
    };
    const reading=my().reading;
    const peek=B.canRead(g,0)&&B.alive(b)?btn('reading','Read −1e',i):
      reading?.round===g.round&&reading.id===b.id?tag(reading.timing,'aqua'):'';
    return `<div class="predict"><div><b>${i+1}</b> <span class="${r<0?'warn':'aqua'}">${B.element(a)} ${r>0?'→':r<0?'←':'↔'} ${B.element(b)}</span></div><div>${group} · ${threat} ${peek}</div>${i<2?`<div class="links">${link(0)}${link(1)}</div>`:''}</div>`
  }).join('')
}
const canDeep=()=>my().team[turn()].id===19&&['Skill','Ultimate'].includes(kind);
function commandText(){
  const i=turn(),p=my(),u=p.team[i],c=C[u.id],a=B.targets(g,0,kind);
  const hint=kind==='Ultimate'?c.ult:kind==='Skill'?c.skill:kind;
  const fromDragon=i>=2&&B.relay(p,i).charged&&p.marks[i-2].source===3&&p.team[i-2].id===3&&B.alive(p.team[i-2]);
  const water=B.waterLevel(u,{hold:held,deep},g.field,Number(fromDragon));
  const front=B.weather(u.id,0,held,water);
  const field=g.field?.kind==='gale'&&g.field.s===1&&held?'Wind cuts your charge and field.':front.text+' next beat.';
  return `<div class="focusTitle"><small>BEAT ${g.beat+1} / 12　 ·　 SLOT ${i+1}　 /　 ${a.rule}</small><h2>${hint}</h2></div>
    <div class="explain">${detail(u.id,kind)}${kind==='Ultimate'||kind==='Skill'?' <strong>'+field+'</strong>':''}</div>`
}
function actionStrip(){
  const i=turn(),u=my().team[i],opts=B.actions(g,0),allowed=opts.includes('Pass')?['Pass']:['Strike','Skill','Guard','Ultimate'];
  return `<div class="orders">${allowed.map((v,k)=>btn('kind',`<em>${k+1}</em> ${v}<span>${v==='Skill'?u.cd?'CD '+u.cd:'CD '+C[u.id].cd:v==='Ultimate'?u.used?'Spent':B.cost(my(),u)+' EN':v==='Strike'?'ATK '+B.attack(g,my().team,i):v==='Guard'?'+18':'—'}</span>`,v,!opts.includes(v),v===kind?'chosen':'')).join('')}</div>
    <div class="timing">${btn('hold',deep?'Deep · SPD −4':held?'Charged · SPD −2':'Quick · SPD +2','',kind==='Guard'||kind==='Pass',held?'chosen':'')}
    <span>${kind==='Pass'?'No surviving actor':kind==='Guard'?'Guard resolves first':canDeep()?'450 / 1100 ms · +2 / +3 water':kind==='Strike'?'Hold 450ms · SPD −2 / +5 hit':'Hold 450ms · SPD −2 / double field'}</span>
    ${u.id===6&&kind==='Skill'?`<select id="wind" aria-label="Swap after Fuyao"><option value="">Stay</option>${my().team.map((v,k)=>k!==i&&B.alive(v)?`<option value="${k}">Swap ${k+1}</option>`:'').join('')}</select>`:''}</div>`
}
function interventionUI(){
  const u=my().team[slot];
  return `<div class="inter"><small>INTERVENTION　·　ONCE PER ROUND</small><h2>Choose an ally</h2>
    <div>${my().team.map((v,k)=>btn('ally',k+1+' · '+v.en+'e',k,!B.alive(v),k===slot?'chosen':'')).join('')}</div>
    ${btn('answer','Swap lane · −2e','Swap',!u||u.en<2)}
    ${btn('answer','Cleanse +14 ward · −2e','Cleanse',!u||u.en<2)}
    ${btn('answer','Bank +1 energy','Bank',!u,'primary')}
    <small>${g.field?g.field.name+' · ':''}Cleanse clears enemy weather.</small></div>`
}
function arena(reset=true){
  view=g.phase;fx=null;drag=null;run=null;windSwap=null;
  const read=view==='read',battle=view==='battle',i=turn();
  if(reset&&battle){
    const opts=B.actions(g,0);kind=opts.includes('Skill')?'Skill':opts.includes('Ultimate')?'Ultimate':opts[0];held=deep=false
  }
  if(view==='intervention'&&reset)slot=B.autoIntervention(g,0)?.[1]??0;
  const {group,threat}=B.intent(g,1);
  const center=read?`<div class="predictions"><small>${B.canRead(g,0)?'BAIZE · ONE TIMING FORECAST':'READ INTENT　 /　BOT'}</small>${forecast()}</div>`:
    battle?`<div class="intent">BOT · ${group}　/　${threat} threat</div><div id="impact" aria-live="polite"></div><div id="cue">Drag from slot ${i+1} or tap a lit target</div>`:interventionUI();
  const readOpts=`<div class="finalSwap"><span>${my().swapped?'Final swap spent':'Last swap · 1g'} / ${my().gold}g</span>${my().team.map((v,k)=>btn('readSwap',k+1,k,my().swapped||my().gold<=B.bill(g,0).tax,swapFrom===k?'chosen':'')).join('')}</div>`;
  main.innerHTML=`<section class="arena">
    <div class="matchbar">${meter(my(),0)}<div class="round"><small>ROUND 0${g.round} / 03</small>
      <div class="steps">${[0,1,2,3].map(k=>`<i class="${k===i?'current':k<i?'past':''}"></i>`).join('')}</div></div>${meter(foe(),1)}</div>
    <section class="world">${row(0,read)}<div class="center">${fieldUI(g.field)}${center}</div>${row(1,read)}</section>
    <section class="consoleBar ${battle?'':'compact'}">
    ${battle?`<div class="descriptionBox">${commandText()}</div><div class="actionBox">${actionStrip()}</div>`:read?readOpts:`<span>After beat 2　 /　 Rear line next</span>`}
    <div class="tools">${read?paceTools():`<span id="timer" role="timer">${battle?'06':'08'}s</span>${btn('skip',battle?'Auto strike':'Bank') }`}</div></section>
    <div class="lastline">${g.log.length?btn('ledger','Beat '+g.beat+' · receipt '+g.log.at(-1).receipt+'　↗'):'Fire → Shade → Sky → Tide → Fire'}${btn('inspect','Codex')}${stamp()}</div>
    </section>`;
  if(battle)highlight();
  layout()
}
function highlight(){
  const a=B.targets(g,0,kind);
  for(const node of all('[data-unit]')){
    const [s,k]=node.dataset.unit.split('').map(Number),yes=a.side===s&&a.slots.includes(k);
    node.classList.toggle('valid',yes);
    node.setAttribute('aria-label',(yes?'Release '+kind+' · ':'')+(s?'BOT':'You')+' slot '+(k+1)+' '+C[g.sides[s].team[k].id].name);
    node.setAttribute('aria-disabled',String(!yes&&!(s===0&&k===turn())))
  }
  if($('#wind'))$('#wind').onchange=e=>windSwap=e.target.value===''?null:+e.target.value;
}
function changeKind(k){
  kind=k;held=deep=false;windSwap=null;
  $('.descriptionBox').innerHTML=commandText();$('.actionBox').innerHTML=actionStrip();
  highlight()
}

function lineEvent(e){
  const p=e.parts;
  const extras=Object.entries(p?.modifiers||{}).map(([k,v])=>' · '+k+' '+signed(v)).join('');
  const calc=p?'base '+p.base+' · counter '+signed(p.counter)+' · seal '+signed(p.relay)+' · field '+signed(p.field)+extras+' = '+e.raw+' · ':'';
  return `<div><b>${e.s?'BOT':'You'} ${e.slot+1}</b>　${calc}${e.raw!=null?'ward −'+e.absorbed+' · ':''}${e.type} ${e.amount}${e.gate?' · Gate −'+e.gate:''}${e.kill?' · fallen':''}</div>`
}
function details(l){
  const names=l.actors.map(a=>(a.s?'BOT ':'You ')+label(a.id)+' '+a.kind+(a.interrupted?' · cut':a.deep?' ↑↑':a.hold?' ↑':'')+(a.skipped?' (lost)':''));
  const after=l.after.map(p=>p.gate+' Gate · '+p.units.reduce((n,u)=>n+u[1],0)+' HP').join(' / ');
  return `<small>${l.receipt} · SPD ${l.speeds.join(' / ')} · ${l.incoming?.name||'Clear'} → ${l.outgoing?.name||'Clear'}</small>
    <h3>${names.join(' → ')}</h3>${l.events.map(lineEvent).join('')}<p>${after}</p>`
}
const bookRows=()=>g.log.map(l=>`<details><summary><b>${pad(l.n)}</b> ${l.orders.map((a,s)=>label(l.before[s].units[l.i][0])+' · '+a.kind).join('　 /　 ')}<em>${l.after.map(v=>v.gate).join(' : ')}</em></summary>${details(l)}</details>`).join('');
function end(){
  view='end';clock=null;fx=null;
  const win=!g.winner;
  if(!fixed&&!landing){
    for(const [s,p] of g.sides.entries())L.mark(book,B.ids(p.team),s===g.winner);
    const first=g.bills[0][0];
    if(!first.copies&&!archive.discoveries.includes(first.k)){archive.discoveries.push(first.k);archive.seals++}
    save();landing=true
  }
  main.innerHTML=`<section class="recap">${header(win?'Victory':'Defeat','FINAL　/　'+g.beat+' BEATS · BOT '+foe().type,btn('restart','New pact →','',false,'primary'))}
    <div class="totals">${g.sides.map((p,s)=>`<div><small>${s?'BOT':'YOU'}</small><strong>${B.value(p)}</strong><span>${p.gate} Gate × 2 + ${B.value(p)-2*p.gate} HP<br>${p.team.reduce((n,u)=>n+(B.alive(u)?u.en:0),0)} energy</span></div>`).join('')}</div>
    <h2>${B.verdict(g)}</h2>
    <div class="lineup">${my().team.map(u=>`<div>${pic(u.id)}<span>${label(u.id)}<em>${stars(u)} · ${u.hp} HP</em></span></div>`).join('')}</div>
    <div class="record"><section><small>CLASH LEDGER　 ·　 EXPAND A BEAT</small>${bookRows()}</section>
    <aside><small>ECHO TAX　 /　 BOTH SEATS</small>
    ${g.bills.map((v,i)=>`<p>R${i+1}　${v.map(b=>'#'+b.k+' · '+b.tax+'g').join('　/　')}</p>`).join('')}
    <details><summary>Price trail · ${g.trace.length} trades</summary>${g.history.map(v=>`<div>R${v.round} ${pad(v.sec)}s　${v.msg}</div>`).join('')}</details>
    <h3>Ghost code</h3><div class="edits"><input id="code" readonly aria-label="Ghost code" value="${B.ghost(g)}">${btn('copy','Copy')}</div>
    <p>Includes both lineups, stars, orders and interventions.</p>
    <footer>KEEPER · PENDING　/　ER · PENDING<br>${demo}</footer>${btn('proof','Legacy evidence ↗')}</aside></div></section>`;
  layout()
}
const stories=[
  'In a tale relayed by Herodotus, gold-guarding griffins fought the one-eyed raiders who came to steal it.',
  'The winged river dragon stored water for battle and could not return above. In drought, people shaped its likeness to call rain.',
  'At the northern edge of heaven an eagle-shaped giant sends wind from his wings. The aurora comes from the card art.',
  'At Mount Huan by the eastern sea, Baize described 11,520 kinds of spirits to the Yellow Emperor. He ordered them drawn.'
];
function guide(which){
  const content={
    info:['How to play',`<h3>One bond, four slots</h3><p>Open a seal and pick a collected beast to start with an extra energy if bought. You get one free draw per match. All rolls and offers use a local demo seed.</p>
      <p>In the 35s draft tap a slot then a beast. Each additional copy costs 2g more. Buy a repeat to gain 18 HP and 4 ATK. Three stars also cut skill cooldown by 1. Sell for the price paid. Reserve enough for all four slots and the lineup tax. Ember boosts your first Skill by 10 this round.</p>
      <h3>Read the lines</h3><p>Fire → Shade → Sky → Tide → Fire. A favorable duel grants 2 speed and +8 on single hits. Disadvantage costs 6 damage. Sun icons show lit slots. Front Strike or Skill sends a seal from 1 to 3 or 2 to 4. A match gives +12, otherwise +4. Area and splash hits cap the seal at +6 per target. A Skill or counter charges a matching seal for 2 extra energy. A dash means ultimate spent. C shows cooldown.</p>
      <h3>Release</h3><p>Choose an order or keys 1–4. Drag from your outlined card to a glowing target, or tap that target. Return to cancel. Long press 450ms or toggle Quick to charge, trading 4 speed for a stronger field or +5 Strike. Guard always resolves first. An unchosen order defaults to Strike after 6s. The last surviving field applies once on the next beat. Polar gale cuts wind-ups. Yinglong can hold 1100 ms for 3 water at −4 speed. Baize can spend 1 energy during Read for one timing forecast per match. A swap can invalidate it.</p>
      <p>After slot 2, bank energy or spend 2 to swap within a lane or cleanse and gain 14 shield. After four beats choose a relic, trade or rearrange. Round 3 reverses light. BOT gets 10 HP per beast and cheaper ultimates.</p>
      <p>Shield caps at 40. Poison bypasses it. Overflow and empty hits deal half to Gate. Break it or lead on Gate × 2 + living HP after 12 beats. Ties use energy then demo seed parity. Opening a guide pauses the local timer.</p>
      <h3>Inspect a Ghost</h3><p>Paste a BP2 code to inspect recorded teams and orders offline.</p><div class="edits"><input id="import" aria-label="BP2 Ghost" placeholder="BP2.…">${btn('decode','Inspect')}</div><pre id="ghostDetail"></pre>`],
    proof:['Settlement status',`<h3>Local match</h3><p>${demo} · #${seed}</p><p>Interactive ER · PENDING<br>VRF callback · PENDING<br>Keeper issuance · PENDING</p><p>Local orders and receipts are deterministic. No wallet or on-chain transaction is used.</p>
      <h3>Frozen market</h3><p>DEX Screener · ${F.rows.length} Solana pools · ${F.fetchedAt}</p><code>${F.hash}</code>
      <p>SOL / USDC · 24h turnover ${F.rows[0].turnover.toFixed(3)} · sell share ${(F.rows[0].pressure*100).toFixed(2)}% · liquidity $${F.rows[0].liquidity.toFixed(2)}. Turnover breaks scavenger ties, liquidity picks the sale, sell share dims a slot. Heat starts with 340 simulated locks on a new save.</p>
      <h3>Legacy devnet only</h3><p><a href="../chain/evidence.json" target="_blank">In-tree record</a> says “not run yet”. A <a href="evidence/legacy.json" target="_blank">separate archived record</a> lists 26 automated actions and a <a href="https://explorer.solana.com/tx/2v46m8RMDt2yrQTRm3Mz4iD9wkw5ZjFjTMHEk2U46Qs3GkpKbdZu8ptxxnJswSqnjY9y2j85RXrtnZ36TUXTft4W?cluster=devnet" rel="noopener" target="_blank">legacy Keeper</a>. No live verification here.</p>`],
    collection:['Bonded collection',C.filter(c=>archive.pulls.some(p=>p.id===c.id)).map(c=>`<article>${pic(c.id)}<div><h3>${c.name}</h3><p>${c.tier} · ${c.element} · ${c.skill}</p>${btn('bond',c.id===bond?'Bonded':'Choose bond',c.id)}</div></article>`).join('')],
    inspect:['Beast codex',C.map(c=>`<article>${pic(c.id)}<div><b>${c.name} · ${c.element} · ${c.hp} HP / ${c.atk} ATK / ${c.speed} SPD</b>
      <p>${c.skill} · CD ${c.cd} · ${detail(c.id,'Skill')}<br>${c.ult} · ${c.cost}e · ${abilities[c.id][1]}<br>${abilities[c.id][2]}</p>
      <p>${c.basic} · ${c.court} · Counters ${c.counters} · Weak to ${c.countered_by}</p>
      ${c.id>=18?`<p>${stories[c.id-18]}<br>Pair with ${C[c.pair].name} · Alternative ${C[parseInt(c.partners.split('替代')[1])].name}</p>`:''}
      <small>Wants ${P.marks[P.roles[c.id].want]} · ${fieldName(c.id)} / ${B.weather(c.id,0,false).text}</small></div></article>`).join('')],
    ledger:['Beat ledger',g?.log?.length?details(g.log.at(-1))+bookRows():'']
  }[which];
  dialog.innerHTML=`<div class="dialogTop"><h2 id="title">${content[0]}</h2>${btn('close','Close ×')}</div>${content[1]}`;
  dialog.showModal();dialog.scrollTop=0;stopped=true
}
dialog.onclose=()=>{stopped=false;now=performance.now()};
function gallery(){
  view='lab';clock=null;
  const c=C[selected],defender=[9,14].includes(selected)||selected===10&&labKind==='Skill';
  main.innerHTML=`<section class="lab">
    ${header('FX Lab','STATIC PACT　 /　 '+pad(selected+1)+' OF '+C.length,`<a href="./index.html">Play match →</a>`)}
    <div class="labTop">${btn('prev','‹')}<select id="beast" aria-label="Choose beast">${C.map(c=>pick(c.id,c.id===selected)).join('')}</select>${btn('next','›')}
    <div class="labKinds">${['Strike','Skill','Ultimate','Reveal'].map(k=>btn(k==='Ultimate'?'ult':k.toLowerCase(),k,'',false,labKind===k?'chosen':'')).join('')}</div></div>
    <section class="duel"><div id="caster">${pic(selected)}</div>
    <div class="labLabel"><small>${labKind.toUpperCase()} · ${c.element.toUpperCase()}</small><h1>${labKind==='Skill'?c.skill:labKind==='Ultimate'?c.ult:labKind==='Strike'?c.basic:c.name}</h1><p>${fieldName(c.id)}　/　${B.weather(c.id,0,false).text}</p></div>
    ${labKind==='Reveal'?'':`<div id="recipient">${pic(selected===11?2:11)}<small>${defender&&labKind!=='Strike'?'ALLY':'TARGET'}</small></div>`}</section>
    <div class="labFoot">${btn('play','Replay　▶','','','primary')}<input id="scrub" type="range" min="0" max="1000" value="${frameTime*1000}" aria-label="Effect time"><output></output></div></section>`;
  $('#beast').onchange=e=>{selected=+e.target.value;gallery()};
  $('#scrub').oninput=e=>{fx.t=+e.target.value/1000;paint(performance.now())};
  fx={id:selected,kind:labKind,start:performance.now(),t:fixed?frameTime:null};layout()
}

function layout(){
  FX.resize(low);
  rects=all('main .art').map(n=>n.getBoundingClientRect());
  boards=[0,1].map(s=>[0,1,2,3].map(i=>$('[data-unit="'+s+i+'"] .art')?.getBoundingClientRect()));
  stageRect=$('.world,.duel,.ritual')?.getBoundingClientRect();
  sourceRect=$('#caster .art,#hero .art')?.getBoundingClientRect();
  targetRect=$('#recipient .art')?.getBoundingClientRect();
  paint(performance.now())
}
function anchor(rect,id){
  const [x,y]=FX.palette[id];
  return rect?{x:rect.left+x*rect.width,y:rect.top+y*rect.height}:{x:innerWidth/2,y:innerHeight/2}
}
function paint(time,override){
  const stamp=override??(fixed?(lab&&fx?fx.t*FX.duration(fx.kind):frameTime*1800):time-origin);
  const event=drag||fx;
  let payload=null;
  if(event){
    const {id,kind}=event;
    const a=event.source?boards[event.source[0]][event.source[1]]:sourceRect;
    const b=event.target?boards[event.target[0]][event.target[1]]:targetRect;
    const t=event.t??Math.min(1,(time-event.start)/(FX.duration(kind)||1700));
    if(lab){$('#scrub').value=t*1000;$('output').textContent=Math.round(t*FX.duration(kind))+' ms'}
    const from=anchor(a,id);
    const to=drag?{x:drag.x,y:drag.y}:b?{x:b.left+b.width*.5,y:b.top+b.height*.42}:from;
    const rims=event.rims?.map(([s,k,help])=>({box:boards[s][k],help}));
    payload={id,kind,from,to,a,b,rims,t:Math.max(0,t),hold:event.hold,stage:stageRect}
  }
  FX.paint(stamp,payload,rects,view==='first'&&opened?archive.pin:view==='lab'?selected:run?.l.incoming?.id??g?.field?.id,view,low)
}
function cue(a,l,t){
  const k=l.actors.indexOf(a),events=l.events.slice(a.from,l.actors[k+1]?.from??l.tickStart);
  const id=a.id,c=C[id],name=a.kind==='Skill'?c.skill:a.kind==='Ultimate'?c.ult:a.kind;
  const event=events.find(e=>e.type==='Hit')||events.find(e=>e.type==='Heal'||e.type==='Shield'||e.type==='Guard');
  const parts=event?.parts,rows=[];
  const damage=events.filter(e=>e.type==='Hit');
  if(parts){
    const sum=key=>damage.reduce((v,e)=>v+e.parts[key],0);
    rows.push(['Base',sum('base')],['Counter',signed(sum('counter'))],['Seal',signed(sum('relay'))],['Field',signed(sum('field'))]);
    const mods={};
    for(const hit of damage)for(const [name,v] of Object.entries(hit.parts.modifiers))mods[name]=(mods[name]||0)+v;
    for(const [key,v] of Object.entries(mods))rows.push([key,signed(v)]);
    rows.push(['Ward',signed(-damage.reduce((v,e)=>v+e.absorbed,0))]);
    const gate=damage.reduce((v,e)=>v+e.gate,0);
    if(gate)rows.push(['Gate','−'+gate])
  }else for(const e of events.filter(e=>e.requested!=null))rows.push([(e.type==='Heal'?'HP ':'Ward ')+(e.slot+1),signed(e.amount)]);
  const count=Math.ceil(rows.length*Math.min(1,Math.max(0,(t-.15)/.51)));
  const total=events.filter(e=>e.type==='Hit').reduce((n,e)=>n+e.amount+e.gate,0);
  const support=events.filter(e=>['Guard','Heal','Shield','Overflow'].includes(e.type)).reduce((n,e)=>n+e.amount,0);
  const mainValue=total?'−'+total:support?'+'+support:damage.length?'Blocked':'Ward';
  const ticks=l.events.slice(l.tickStart).filter(e=>e.raw!=null);
  const last=!l.actors.slice(k+1).some(x=>!x.skipped);
  const tickTotals={};
  if(last&&t>.72)for(const e of ticks.slice(0,Math.ceil((t-.72)*ticks.length/.24)))tickTotals[e.type]=(tickTotals[e.type]||0)+e.amount;
  const add=Object.entries(tickTotals).map(([type,v])=>type+' −'+v).join(' · ');
  const html=`<small>${a.s?'BOT':'YOU'} / ${a.interrupted?'INTERRUPTED':a.deep?'DEEP':a.hold?'CHARGED':'QUICK'}　·　${name}</small>
    <b style="color:${FX.palette[id][2]}">${t>.44?mainValue:'✦'}</b>
    <div>${rows.slice(0,count).map(([k,v])=>`<span>${k} ${v}</span>`).join('')}</div>
    <strong>${add|| (t>.5&&support&&total?'Heal / ward +'+support:'')}</strong>`;
  const impact=$('#impact');
  if(impact.lastMarkup!==html){impact.innerHTML=html;impact.lastMarkup=html}
  const w=t>.4&&a.weather?a.weather:l.actors[k-1]?.weather||l.incoming;
  const info=w?w.name+' · '+(w.s?'BOT':'You')+' '+w.text+' · 1 beat':'Clear sky';
  if($('#front').textContent!==info)$('#front').textContent=info;
  const title=a.kind==='Guard'?'Guard resolves first':a.kind==='Ultimate'?'ULTIMATE':label(id)+' · '+a.kind;
  if($('#cue').textContent!==title)$('#cue').textContent=title
}
function stage(l,a,t){
  const id=a.id;
  const k=l.actors.indexOf(a);
  const rims=l.events.slice(a.from,l.actors[k+1]?.from??l.tickStart)
    .filter(e=>['Hit','Heal','Shield','Guard','Reflect'].includes(e.type))
    .map(e=>[e.s,e.slot,e.s===a.s]);
  fx={id,kind:a.kind,source:[a.s,l.i],target:[a.side,a.slot],hold:a.hold,t,rims};
  cue(a,l,t)
}
function play(log){
  view='playing';clock=null;drag=null;
  $('#timer').textContent='···';$('.arena').classList.add('resolving');
  for(const node of all('.consoleBar button,.consoleBar select'))node.disabled=true;
  run={l:log,list:log.actors.filter(a=>!a.skipped),k:0,start:performance.now()};
  if(!run.list.length)nextView();else stage(log,run.list[0],0)
}
function commit(order){
  if(view!=='battle'||run)return;
  const l=B.resolve(g,order);
  play(l)
}
function skip(){
  if(view==='market'){B.prepare(g);swapFrom=null;nextView()}
  else if(view==='read'){B.start(g);nextView()}
  else if(view==='battle')commit({kind:'Strike'});
  else if(view==='intervention'){B.intervene(g);nextView()}
}
function nextView(){
  run=null;fx=null;swapFrom=null;drag=null;
  if(g.phase==='end')return end();
  if(g.phase==='between'||g.phase==='draft'){slot=0;market()}else arena();
  const dur=g.phase==='intervention'?8:secs();
  clock={left:dur,whole:dur};now=performance.now()
}
function frame(time){
  const dt=Math.max(0,time-now);now=time;
  if(!fixed&&!stopped){
    if(!low&&mode==='Auto'){
      slowFrames=dt>24?slowFrames+1:0;
      if(slowFrames>=30){low=true;$('#quality').textContent='Auto · Low';layout()}
    }
    if(clock){
      clock.left-=dt/1000*(view==='market'||view==='read'?pace:1);
      if(Math.ceil(clock.left)!==clock.whole){
        clock.whole=Math.ceil(clock.left);
        if(view==='market'&&g.phase==='draft'){
          const keep=document.activeElement?.dataset,scroll=scrollY;
          while(g.sec<Math.min(35,35-clock.whole))B.tick(g);
          market();
          if(keep?.op)all('[data-op]').find(n=>n.dataset.op===keep.op&&n.dataset.k===keep.k)?.focus({preventScroll:true});
          if(scroll)scrollTo(0,scroll)
        }
        if($('#timer'))$('#timer').textContent=pad(Math.max(0,clock.whole))+'s'
      }
      if(clock.left<=0)skip()
    }
    if(run){
      const a=run.list[run.k],duration=FX.duration(a.kind),t=(time-run.start)/duration;
      if(t>=1){
        if(++run.k===run.list.length)nextView();
        else{run.start=time;stage(run.l,run.list[run.k],0)}
      }else stage(run.l,a,Math.max(0,t))
    }
    if(drag&&kind!=='Guard'&&time-drag.start>=450){
      drag.hold=true;
      if(canDeep()&&time-drag.start>=1100)drag.deep=true;
      $('#cue').textContent=drag.deep?'Deep · +3 water · SPD −4':canDeep()?'Charged · +2 water · keep holding for +3':'Charged · release on a lit target'
    }
  }
  if((!fixed||lab&&fx?.t==null)&&!stopped&&view!=='market'&&view!=='end')paint(time);
  requestAnimationFrame(frame)
}
function release(s,k,charge=held,full=deep){
  const a=B.targets(g,0,kind);
  if(a.side!==s||!a.slots.includes(k)){notify('Target · '+a.rule);return}
  commit({kind,hold:charge,deep:full,side:s,slot:k,swap:windSwap})
}
main.addEventListener('pointerdown',e=>{
  if(view!=='battle'||e.button!==0||!e.isPrimary||kind==='Pass')return;
  const node=e.target.closest('[data-unit]');if(!node)return;
  const i=turn(),id=my().team[i].id;
  if(node.dataset.unit!=='0'+i&&!node.classList.contains('valid'))return;
  e.preventDefault();if(e.isTrusted)node.setPointerCapture(e.pointerId);
  drag={id,kind:'Aim',source:[0,i],key:node.dataset.unit,pointer:e.pointerId,start:performance.now(),x:e.clientX,y:e.clientY,
    x0:e.clientX,y0:e.clientY,hold:held,deep,away:false};
  $('#cue').textContent='Release to cast · return to cancel'
});
main.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.pointer)return;
  drag.x=e.clientX;drag.y=e.clientY;
  if(Math.hypot(drag.x-drag.x0,drag.y-drag.y0)>12)drag.away=true
});
function cancelDrag(){
  drag=null;if($('#cue'))$('#cue').textContent='Choose an order and tap a lit target'
}
main.addEventListener('pointercancel',cancelDrag);
main.addEventListener('pointerup',e=>{
  if(!drag||e.pointerId!==drag.pointer)return;
  const d=drag;cancelDrag();
  const node=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-unit]');
  if(!node||d.away&&node.dataset.unit===d.key)return;
  if(node.classList.contains('valid'))release(...node.dataset.unit.split('').map(Number),d.hold||kind!=='Guard'&&performance.now()-d.start>=450,d.deep||canDeep()&&performance.now()-d.start>=1100);
  else if(!d.away&&node.dataset.unit==='0'+turn())notify('Now tap a lit target')
});
document.addEventListener('keydown',e=>{
  if(stopped||view!=='battle'||e.repeat)return;
  if(e.key==='Escape'){cancelDrag();return}
  if(/^[1-4]$/.test(e.key)){
    const k=['Strike','Skill','Guard','Ultimate'][+e.key-1];
    if(B.actions(g,0).includes(k)){changeKind(k);$('.valid')?.focus()}
  }
});
document.addEventListener('click',async e=>{
  const node=e.target.closest('button');if(!node||node.disabled)return;
  const {op,k,unit}=node.dataset,id=+k;
  try{
    if(unit&&view==='battle'&&e.detail===0){release(...unit.split('').map(Number));return}
    switch(op){
      case 'close':dialog.close();break;
      case 'bond':bond=id;$('#bond').value=id;dialog.close();break;
      case 'decode':{
        const out=$('#ghostDetail');
        try{
          const v=B.readGhost($('#import').value);
          const names=team=>team.map(([id,n])=>label(id)+' '+n+'★').join(' · ');
          out.textContent=['BP2 · '+v.pool+' beasts · #'+v.seed,...v.teams[0].flatMap((_,r)=>['R'+(r+1)+' · '+names(v.teams[0][r]),'BOT · '+names(v.teams[1][r])]),
            ...v.actions.map((pair,n)=>pad(n+1)+' · '+pair.map(([k,j,h,m],s)=>k+' → '+(j+1)+(v.deep?.[n]?.[s]?' ↑↑':h?' ↑':'')+(m==null?'':' swap '+(m+1))).join(' / '))].join('\n')
        }catch{out.textContent='Invalid BP2 code'}
        break
      }
      case 'collection':case 'inspect':case 'proof':case 'info':case 'ledger':guide(op);break;
      case 'quality':
        mode=mode==='Auto'?'High':mode==='High'?'Low':'Auto';low=mode==='Low';slowFrames=0;node.textContent=mode;layout();break;
      case 'draw':if(!opened)draw(k===''?null:id);break;
      case 'enter':g=B.create(seed,undefined,bond,book);nextView();break;
      case 'buy':{
        const u=B.buy(g,0,id,slot);
        const next=my().team.indexOf(null);slot=next>=0?next:my().team.indexOf(u);
        swapFrom=null;market();break
      }
      case 'sell':B.sell(g,0,slot);swapFrom=null;market();break;
      case 'ember':B.ember(g,0);market();break;
      case 'swap':swapFrom=swapFrom==null?slot:null;market();break;
      case 'slot':
        if(swapFrom!=null&&id!==swapFrom)B.swap(g,0,swapFrom,id);
        slot=id;swapFrom=null;market();break;
      case 'readSwap':
        if(swapFrom==null)swapFrom=id;
        else{if(swapFrom!==id)B.swap(g,0,swapFrom,id);swapFrom=null}
        arena();break;
      case 'gift':B.reward(g,0,id);market();break;
      case 'speed':pace=pace===1?3:pace===3?6:1;node.textContent='×'+pace;break;
      case 'skip':skip();break;
      case 'kind':changeKind(k);$('.valid')?.focus({preventScroll:true});break;
      case 'reading':B.readTiming(g,0,id);arena();break;
      case 'hold':
        if(canDeep()&&held&&!deep)deep=true;
        else {held=!held;deep=false}
        $('.actionBox').innerHTML=actionStrip();$('.descriptionBox').innerHTML=commandText();highlight();break;
      case 'ally':slot=id;arena(false);break;
      case 'answer':B.intervene(g,k,slot);nextView();break;
      case 'restart':landing=opened=false;seed=B.hash(seed+'next');pace=1;g=null;first();break;
      case 'copy':$('#code').select();
        try{await navigator.clipboard.writeText($('#code').value);notify('Ghost copied')}catch{notify(document.execCommand('copy')?'Ghost copied':'Code selected · copy manually')}break;
      case 'prev':case 'next':selected=(selected+(op==='next'?1:C.length-1))%C.length;gallery();break;
      case 'strike':case 'reveal':case 'ult':case 'skill':labKind={ult:'Ultimate',skill:'Skill',strike:'Strike',reveal:'Reveal'}[op];gallery();break;
      case 'play':fx.t=null;fx.start=performance.now();break
    }
    if($('#timer')&&clock)$('#timer').textContent=pad(Math.ceil(clock.left))+'s';
    if(fixed&&op==='skip')paint(performance.now())
  }catch(error){notify(error.message)}
});
addEventListener('resize',layout);
addEventListener('scroll',layout,{passive:true});
document.addEventListener('load',e=>{if(e.target.tagName==='IMG'&&(fixed||view==='first'||view==='lab'))layout()},true);


// Capture fixtures take the same draft, sealed orders and settlement path as live play.
let shot;
function fixture(which){
  fx=run=drag=clock=null;
  if(which==='reveal'){draw();fx.t=frameTime;layout();return}
  const sequence=[
    {kind:'Skill',hold:true},{kind:'Ultimate'},{kind:'Skill',hold:true,deep:true},{kind:'Skill'}
  ];
  const classic=params.has('classic');
  g=B.create(seed,'Netdecker',classic?12:18);
  for(const id of classic?[3,12,2,13]:[20,18,19,21])B.buy(g,0,id);
  if(which==='market'){while(g.sec<23)B.tick(g);slot=2;market();return}
  B.prepare(g);
  if(which==='read'){arena();return}
  if(B.canRead(g,0))B.readTiming(g,0,1);
  if(which==='reading'){arena();return}
  B.start(g);
  const count={field:1,ultimate:1,after:2,yinglong:2,baize:3,recap:4}[which]||0;
  for(let i=0;i<count;i++){
    if(g.phase==='intervention')B.intervene(g,'Bank',2);
    B.resolve(g,sequence[i])
  }
  if(which==='recap'){
    while(g.phase!=='end'){
      if(g.phase==='between'){B.prepare(g);B.start(g)}
      else if(g.phase==='intervention')B.intervene(g);
      else B.resolve(g,B.decide(g,0))
    }
    end();return
  }
  if(which==='after'){arena();return}
  if(g.phase==='intervention')B.intervene(g,'Bank',2);
  arena();
  const choice=sequence[count];
  kind=choice.kind;held=!!choice.hold;deep=!!choice.deep;
  $('.actionBox').innerHTML=actionStrip();$('.descriptionBox').innerHTML=commandText();highlight();
  const preview=B.copy(g),l=B.resolve(preview,choice);
  shot={l,i:turn(),id:my().team[turn()].id};
  if(which==='aim')shotAim(frameTime);
  if(['active','ultimate','yinglong','baize'].includes(which))shotCast(0,frameTime);
  paint(performance.now())
}
function shotAim(t){
  const {i,id}=shot,a=anchor(boards[0][i],id),b=anchor(boards[1][i],foe().team[i].id);
  const p=Math.min(1,t*1.3);
  drag={id,kind:'Aim',t,hold:held,source:[0,i],x:a.x+(b.x-a.x)*p,y:a.y+(b.y-a.y)*p-36*Math.sin(p*Math.PI)};
  $('#cue').textContent=held?'Charged · release on a lit target':'Quick · release on a lit target'
}
function shotCast(side,t){
  drag=null;
  const a=shot.l.actors.find(x=>x.s===side);
  $('.arena').classList.add('resolving');
  stage(shot.l,a,t)
}
let piece='';
function movie(ms){
  const part=ms<3550?'aim':ms<8850?'field':'after';
  if(piece!==part){piece=part;fixture(part)}
  if(ms<1450)shotAim(ms/1450);
  else if(ms>=4650&&ms<6150)shotAim((ms-4650)/1500);
  else if(ms<3550||ms>=6150&&ms<8850){
    let elapsed=ms-(ms<3550?1450:6150);
    for(const actor of shot.l.actors.filter(a=>!a.skipped)){
      const span=FX.duration(actor.kind);
      shotCast(actor.s,Math.min(1,elapsed/span));
      if(elapsed<span)break;
      elapsed-=span
    }
  }
  paint(performance.now(),ms)
}
if(fixed)window.PactCapture={movie,fixture,ledger:()=>shot?.l,frame:ms=>{if(fx)fx.t=ms/FX.duration(fx.kind);paint(0,ms)}};
if(lab)gallery();else if(scene)fixture(scene);else first();
$('#quality').textContent=mode;origin=now=performance.now();
requestAnimationFrame(frame);
})();
