'use strict'
;(()=>{
const B=Blitz,{C,M,rules:R}=B,{short,art,detail}=Rush
const query=new URLSearchParams(location.search),lab=query.get('lab'),perf=query.has('perf')
const $=id=>document.getElementById(id),app=$('app'),modal=$('modal'),body=document.body
const icon=name=>`<svg aria-hidden="true"><use href="#${name}"/></svg>`
const button=(op,text,css='',disabled=false,extra='')=>`<button id="${op}" data-op="${op}" class="${css}" ${disabled?'disabled':''} ${extra}>${text}</button>`
const gold=(op,text)=>button(op,text,'gold')
const print=id=>`<img draggable="false" class="art" data-id="${id}" alt="${C[id].name}" src="${art(id)}">`
const text=(el,str)=>{if(el&&el.textContent!==String(str))el.textContent=str}
let store,data,panels,botPlan,forecast,botRead
const S=MatchSession,stepGame=(op,...args)=>S.apply(g,op,args)
let privateIndex=0
const privateRoll=()=>lab==='walk'||lab==='film'?new DataView(Digest.H('MR2/walk/'+seedBase+'/'+privateIndex++).buffer).getUint32(0)/4294967296:crypto.getRandomValues(new Uint32Array(1))[0]/4294967296
const {frame}=CardFace
const seedBase=query.has('seed')?Number(query.get('seed'))>>>0:Date.now()>>>0
let seed=seedBase,view,g,pack,previous='title',chosen,slot,mode,order,seconds,deadline,grace=0,toast,drag,focusReturn
let fxLab,castList=[],movie,tape,eventMs=0,tasks=[],raf,cache=[]
let quality=query.get('quality')?.toLowerCase()==='low'?'Low':'High'
const inspect=query.has('inspect')&&!perf
const animation=Theater({print,icon,short})
const own=()=>g.sides[0],foe=()=>g.sides[1],i=()=>g.beat%4
const note=msg=>{
  clearTimeout(toast)
  if(msg&&['read','battle','intervention'].includes(view)&&$('cue')){
    const el=$('cue'),saved=el.dataset.saved??el.textContent
    el.dataset.saved=saved
    text(el,msg)
    toast=setTimeout(()=>text(el,saved),1350)
    return
  }
  text($('note'),msg)
  if(msg)toast=setTimeout(()=>text($('note'),''),2200)
}
const edge=()=>{
  text($('demoStatus'),view==='proof'?'DEVNET RECORD · READ ONLY':
    `LOCAL DEMO${store.shared?'':' · SESSION ONLY'} · ON-CHAIN V2 IN LIVE / PROOF`)
}
function screen(next){
  if(view!==next){note('');app.scrollTop=0}
  if(view==='pack'&&next!=='pack')$('pack').replaceChildren()
  if(next==='pack'&&view!=='pack')app.replaceChildren()
  view=body.dataset.view=next
  app.hidden=view==='pack'
  $('pack').hidden=!app.hidden
  edge()
}
function html(content){
  const id=document.activeElement?.id
  const p=$('pool'),scroll=p?.scrollTop
  app.innerHTML=content
  if(p&&$('pool'))$('pool').scrollTop=scroll
  if(id&&$(id)&&!$(id).disabled)$(id).focus({preventScroll:true})
}
const top=(heading,back='home',right='')=>`<header>${button(back,['rules','marketHelp'].includes(back)?icon('crest')+' Rules':'Back','quiet')}<strong>${heading}</strong>${right||button('quality',quality+' FX','quiet')}</header>`
const time=()=>`<b id="clock">${seconds}s</b>`
const newClock=(s)=>{seconds=s;deadline=performance.now()+1000*s;grace=0}
function title(){
  const fromProof=view==='proof'
  screen('title')
  html(`<div class="title"><div class="titleArt"><div class="glory"></div>${print(3)}</div>
    <div class="intro"><div class="insignia">${icon('crest')}</div><h1>Mythrush</h1>
    <p>Break a seal, draft four beasts and outplay the Boss in three rounds.</p>
    ${gold('play',icon('battle')+' Play DEMO')}
    <nav class="chainRoutes">${button('live','LIVE · Devnet')}${button('proof',icon('proofMark')+' Devnet proof')}</nav>
    <nav class="archiveRoutes">${button('collection',icon('packs')+' Collection','quiet')}${button('ghost','Ghost','quiet')}${button('architecture','How it works','quiet')}</nav></div></div>
    <div class="corners">${button('rules','How to play','quiet')}${button('quality',quality+' FX','quiet')}</div>`)
  if(fromProof)$('proof').focus({preventScroll:true})
}
function showModal(content){
  focusReturn=document.activeElement?.id
  modal.innerHTML=button('close','Close','close')+content
  modal.showModal()
}
function beginPack(){
  seed=(seedBase+data.played)>>>0
  screen('pack')
  pack=packView({seed,button,print,icon,store,edge,play,skip,lab,enter:()=>panels.book(true,true),home:title,fail:note,measure:duration=>{if(tape)eventMs+=duration}})
  pack.prepare()
}
function ghost(){
  screen('ghost')
  html(top('Ghost')+`<section class="scroll"><div class="paper"><small>BP3 · Replay locally</small><h2>Ghost archive</h2>
  <p>Inspect a recorded lineup and its orders. Paste a code or use your last match.</p>
  <textarea id="code" aria-label="BP3 or legacy BP2 Ghost code" placeholder="BP3. or BP2." spellcheck="false"></textarea>
  <nav>${data.code?button('export','Export BP3'):''}${gold('verify','View Ghost')}</nav><div id="parsed"></div></div></section>`)
  $('code').value=data.code
}
function parse(){
  const div=$('parsed')
  try{
    const result=S.replay($('code').value.trim())
    if(!result.legacy){
      div.innerHTML=`<h3>Replay matched · ${result.beat} beats</h3><small>${result.genesis.fixture?'Conditioned test':'Local demo'} · ${result.head.slice(0,20)}…</small>
        ${panels.branches(result)}
        ${result.bills.map((pair,r)=>`<details><summary>Round ${r+1}</summary>${pair.map(b=>`<div class="strip">${b.team.map(([id,stars,k])=>{
          const c=result.cards[k]
          return `<div>${frame(c)}<small>${M.tiers[c.tier]} #${c.serial} · ${stars}★</small></div>`}).join('')}</div>`).join('')}
          ${result.log.slice(r*4,r*4+4).map(l=>'<p>Beat '+l.n+' · '+l.orders.map(a=>a.kind+(a.hold?' (held)':'')).join(' vs ')+'</p>').join('')}</details>`).join('')}`
      return div.scrollIntoView({block:'nearest'})
    }
    const v=result.legacy,opts=['Strike','Skill','Guard','Ultimate','Pass']
    div.innerHTML=`<h3>Seed ${v.seed} · ${v.pool} beasts</h3>`+v.teams[0].map((_,r)=>
    `<article><h3>Round ${r+1}</h3>${v.teams.map((teams,s)=>{
      const reading=v.readings?.[s]
      const gift=v.relics?.[s]?.[r-1]
      return `<h4>${s?'Rival':'Player'} ${gift!=null?'· '+B.relics[gift][0]:''}</h4>
      <div class="strip">${teams[r].map(([id,n])=>`<div>${print(id)}<small>${n} star</small></div>`).join('')}</div>
      ${v.actions.slice(4*r,4*r+4).map((pair,j)=>{
        const [k,target,h,m]=pair[s]
        return `<p>${j+1} · ${opts[opts.indexOf(k)]} ${v.deep?.[4*r+j][s]?'deep':h?'charged':''} · slot ${1+target} ${m===null?'':'· swap '+(m+1)}</p>`
      }).join('')}
      ${v.interventions.filter(z=>z.n===4*r+2&&z.orders[s]).map(z=>`<p>${z.orders[s][0]} · slot ${1+z.orders[s][1]}</p>`).join('')}
      ${reading?.round===r+1?`<p>Read ${short(reading.id)} · ${reading.timing}</p>`:''}`
    }).join('')}</article>`).join('')
    div.scrollIntoView({block:'nearest'})
  }catch(e){div.textContent='Replay rejected. '+e.message}
}
function draft(){
  seed=(seedBase+data.played)>>>0
  const type=B.profiles[seed%3],bot=Rival.carry(panels.all(),type)
  g=S.init({seed:Digest.hash('MR2/match/demo/'+seed),type,carry:[panels.chosen,bot],book:data.book})
  slot=0;chosen=g.locks[0][0]??0;mode=''
  screen('draft');newClock(R.timers.draft);market()
}
function clockDraft(){
  stepGame('tick')
  if([3,9,15,22,27].includes(g.sec))Rival.purchase(g,1)
  if(g.sec===32&&foe().gold>=B.bill(g,1).tax+4&&foe().type==='Counter'){
    try{stepGame('ember',1)}catch(e){if(e.message!=='Need 4g beyond reserve')throw e}
  }
}
function market(){
  const p=own(),u=p.team[slot],q=B.quote(g,chosen),a=g.cards[chosen],c=C[a.id],x=M.stats(a),upgrade=p.team.find(u=>u?.id===a.id)
  const tax=B.bill(g,0).tax,between=g.phase==='between'
  const deals=g.trace.filter(x=>x.s===1&&x.round===g.round)
  const trade=deals.at(-1)
  const latest=trade?`${foe().type} ${trade.op} ${short(trade.id)} · ${trade.left} left`:`${foe().type} is drafting`
  const total=g.stock.reduce((a,b)=>a+b)
  const status=g.pulse!=null?`Scavenger seeks ${short(g.pulse)}`:g.sec>=30?`R2 dims slot ${g.tape.dark+1}`:g.sec>=20?`Sale · ${short(g.tape.sale)}`:`${total} in pool`
  html(top(`${between?'Rebuild · R'+g.round:'Draft four'} ${time()}`,'marketHelp',`<strong class="money">${p.gold}g</strong>`)+
  `<section class="market">
   <div class="ticker"><span>${latest}</span><b>${status}</b></div>
   <div id="pool" tabindex="0" aria-label="Shared beast pool">${[...g.locks[0],...g.cards.slice(0,57).map((_,k)=>k)].map(k=>{
     const v=g.cards[k],quote=B.quote(g,k),available=g.owner[k]===-1
     return button('offer-'+k,frame(v)+`<div class="price"><b>${available?quote.total+'g':'Taken'}</b><span>${k>=57?'Carry':'Q'+v.q}</span></div>`,
      'offer '+(k===chosen?'selected ':'')+(k>=57?'carryPrint ':'')+(available?'':'empty'),false,`aria-pressed="${k===chosen}"`)
   }).join('')}</div>
   <div class="pick"><div><strong>${short(a.id)} #${a.serial}</strong><small>${M.tiers[a.tier]} · ${c.element} · ${x.hp} HP · ${x.atk} ATK · ${x.speed} SPD</small>
   <p>${M.gifts[a.gift][0]} · ${M.elements[a.link]} link · ${x.stars}★ cap · ${c.skill}</p></div>
   ${button('details','Info')}${button('buy',g.owner[chosen]!==-1?'Taken':upgrade&&(chosen>=57||!upgrade.hp||upgrade.stars>=upgrade.stats.stars)?'At cap':(upgrade?'Fuse ':chosen>=57?'Deploy ':'Buy ')+q.total+'g','buy',g.owner[chosen]!==-1||!!upgrade&&(chosen>=57||!upgrade.hp||upgrade.stars>=upgrade.stats.stars))}</div>
   <div class="team">${p.team.map((x,k)=>button('slot-'+k,(x?frame(x.card):icon('crest'))+`<small>${k+1} · ${x?x.hp?x.stars+' star':'Fallen':g.lit[k]?'Lit':'Dark'}</small>`,'slot '+(slot===k?'selected':''))).join('')}
   <div class="trade">
     <strong>${mode?'Pick next slot':'Tax '+tax+'g'}</strong>
     ${button('sell',u?'Sell '+u.paid+'g':'Sell','',!u)}
     ${button('swap',mode?'Cancel':B.free(g,p,slot,slot)?'Swap free':'Swap 1g','',!p.team.some(Boolean))}
     ${button('ember',p.ember?'Lit +'+R.ember:'Ember 4g','',p.ember)}
   </div></div>
   <div class="lock">${gold('lock','Lock in'+(p.team.includes(null)?' · Auto-fill':''))}</div></section>`)
}
function tradeOp(op,k){
  const p=own()
  if(op==='offer')chosen=k
  if(op==='details')return panels.inspect(g.cards[chosen],true)
  if(op==='slot'){
    if(mode){stepGame('swap',0,slot,k);mode=''}
    slot=k
    if(p.team[k])chosen=p.team[k].key
  }
  if(op==='swap')mode=mode?'':'swap'
  if(op==='buy'){
    const target=p.team[slot]?p.team.indexOf(null):slot
    const bought=stepGame('buy',0,chosen,target)
    slot=p.team.indexOf(bought);mode=''
    const more=g.cards.findIndex((c,k)=>k<57&&c.id===bought.id&&g.owner[k]===-1)
    if(more>=0)chosen=more
  }
  if(op==='sell'){stepGame('sell',0,slot);mode=''}
  if(op==='ember')stepGame('ember',0)
  if(op==='lock')return read()
  market()
}
function read(){
  if(g.phase==='draft')while(g.sec<35)clockDraft()
  else{
    for(const [j,u] of foe().team.entries())if(!u.hp){
      try{stepGame('sell',1,j);Rival.purchase(g,1)}catch{}
    }
    Rival.purchase(g,1)
  }
  stepGame('prepare')
  forecast={scan:-1,mask:0}
  botRead=Rival.read(g,1)
  if(g.adapt===0&&botRead.swap){stepGame('front',1,...botRead.swap);botRead.swap=null}
  mode='';slot=-1
  screen('read');newClock(R.timers.read);battle()
}
function beginBattle(){
  if(g.adapt===1){
    if(forecast.swap){
      const [a,b]=forecast.swap
      stepGame('front',0,a,b)
      if(((forecast.mask>>a)^(forecast.mask>>b))&1)forecast.mask^=(1<<a)|(1<<b)
      delete forecast.swap
    }
    botRead=Rival.read(g,1)
  }
  stepGame('reveal',[forecast,botRead])
  nextBeat()
}
function nextBeat(){
  if(g.phase==='end'){
    g.earned=0
    store.finish(g).then(()=>{if(view==='result')battle()}).catch(e=>note(e.message))
    screen('result')
    return battle()
  }
  if(g.phase==='between'){
    stepGame('reward',1,g.choices[Math.floor(privateRoll()*3)])
    screen('relic');newClock(R.timers.between);chosen=g.choices[0];return relic()
  }
  if(g.phase==='intervention'){
    slot=own().team.findIndex(B.alive)
    if(slot<0){stepGame('intervene');return nextBeat()}
    screen('intervention');newClock(R.timers.intervention);mode='Bank'
  }else{
    screen('battle');newClock(R.timers.battle)
    botPlan=Rival.move(Rival.view(g),1,privateRoll)
    const opts=B.actions(g,0)
    order=B.normalize(g,0,{kind:opts.includes('Ultimate')?'Ultimate':opts.includes('Skill')?'Skill':'Strike'})
  }
  battle()
}
function relic(){
  html(top(`Round ${g.round} · +${R.income}g ${time()}`,'rules')+
  `<section class="gifts"><h2 class="ornament">${g.adapt===0?'You get the last swap':g.round===3?'Face the Boss':'Claim a relic'}</h2><div class="choices">${g.choices.map(k=>
  button('gift-'+k,`<span class="sigil relic${k}">${icon(['spark','claw','choir','shield','rain','crest'][k])}</span><strong>${B.relics[k][0]}</strong>`,'gift '+(k===chosen?'selected':''))).join('')}</div>
  <p>${B.relics[chosen][1]}</p>${gold('take','Rebuild team')}</section>`)
}
function take(k){
  stepGame('reward',0,k)
  slot=0;chosen=own().team[0].key;mode='';screen('between');market()
}


const icons={Ultimate:'rain',Strike:'claw',Skill:'choir',Guard:'shield',Fallen:'bite',Venom:'bite',Attack:'claw',Ward:'shield'}
// Keep the full names and action groups in the button's accessible label.
const rivalNames={2:'Frost',7:'Jörm',13:'Scorp',14:'Eikthyr',17:'Gullin',20:'Hraes'}
const briefIntent={Ultimate:'Ult',Attack:'Atk',Fallen:'KO'}
function rivalHeading(id,intent){
  const name=rivalNames[id]||short(id)
  const label=briefIntent[intent]||intent
  return `<strong>${name}</strong>`+(intent?`<span>${icon(icons[intent])}${label}</span>`:'')
}
function board(locked=false){
  const input=view==='battle'&&!locked
  const mover=own().team[i()],all=input?B.targets(g,0,order.kind):null
  const wind=input&&mover.id===6&&order.kind==='Skill'
  function row(s){
    const p=g.sides[s]
    return `<div class="lineup ${s?'enemy':'friendly'}">${p.team.map((u,k)=>{
      const intent=s?(!B.alive(u)?'Fallen':view==='result'?'':B.intent(g,s,k).group):''
      const valid=all&&all.side===s&&all.slots.includes(k)
      const aim=valid&&order.slot===k
      const free=!s&&(view==='read'&&!p.swapped&&u.drag!==g.round||view==='intervention'&&B.alive(u)||wind&&B.alive(u)&&k!==i()&&u.drag!==g.round&&mover.drag!==g.round)
      const can=valid||free||s&&view==='read'&&B.canRead(g,0)&&B.alive(u)||input||view==='read'
      const active=k===i()&&input&&!s
      const selected=s?aim:view==='read'||view==='intervention'?slot===k:active||order?.swap===k
      const picked=['freeze','para','confuse','armor'].filter(a=>u[a]).map(a=>a==='armor'?'exposed':a)
      if(u.wind)picked.push('wind '+u.wind)
      if(u.water)picked.push('water '+u.water)
      if(u.drag===g.round)picked.push('bound')
      if(u.dots.length)picked.push(u.dots[0].kind)
      const old=g.log.findLast(l=>l.i===k)
      const prior=old?['Quick','Hold','Guard'][B.pace(old.orders[1])]:''
      const status=picked[0]??(u.shield?'Ward '+u.shield:s?prior?'Last '+prior:'SPD '+u.stats.speed:u.stars>1?'★'.repeat(u.stars):M.elements[u.card.link]+' link')
      return button('unit-'+s+k,
       `<span class="intent">${s?rivalHeading(u.id,intent):!B.alive(u)?'Fallen':`<b>${k+1}</b> ${short(u.id)}`}</span>`+
       `<span class="frame">${frame(u.card)}</span>`+
       `<span class="stat"><b>${icon('life')}<span id="hp${s}${k}">${u.hp}</span></b><em>${icon('rain')}<span id="en${s}${k}">${u.en}</span></em></span>
        <span class="meter"><i id="bar${s}${k}" style="width:${u.hp/u.max*100}%"></i></span>
        <small class="condition" id="status${s}${k}">${status||(!s&&g.lit[k]?'Lit':'')}</small>`,
        'unit '+(selected?'selected ':'')+(valid?'legal ':'')+(aim?'aim ':'')+(active?'acting ':'')+(!u.hp?'fallen':''),!can&&!active,
        `aria-label="${s?'Rival':'Ally'} ${k+1}, ${C[u.id].name}, ${u.hp} HP, ${u.en} energy ${intent} ${picked.join(' ')}"`)
    }).join('')}</div>`
  }
  const seen=own().reading,trace=seen?.round===g.round&&!seen.done?short(seen.id)+' declared '+seen.timing:''
  const last=g.log.at(-1)
  const field=g.field?`${g.field.s?'Their':'Your'} ${g.field.name} · ${g.field.text}`:''
  const boss=foe().boss?`Boss · equal stakes`:''
  const foeUnit=foe().team[i()]
  const marker=foeUnit&&B.alive(foeUnit)&&input?'Foe '+foeUnit.stats.speed+' SPD · '+foeUnit.en+'/'+B.cost(foe(),foeUnit)+'e':'' 
  const cue=input?(order.kind==='Guard'?'Guard beats Quick':order.hold?'Hold beats Guard':'Quick beats Hold'):null
  const hint=cue||(view==='read'?g.adapt===0?'Their slots are final':boss||'Read their options':view==='intervention'?'Choose an ally':view==='result'?'':`${short(mover.id)} · ${order?.swap!=null?'Swap '+(order.swap+1):all?.rule??'Clash'}`)
  return `<div id="board" class="board">
    ${row(1)}
    <div class="axis">
     <div class="gate"><small>You</small><b id="gate0">${own().gate}</b></div>
     <div class="message"><strong id="cue">${hint}</strong><small id="weather">${trace||field||(last&&view!=='read'&&last.edge!=null?(last.edge?'Lost':'Won')+' tempo · −'+R.pressure+' gate':marker||'Gate × 2 + team HP')}</small></div>
     <div class="gate red"><small>${foe().boss?'Boss':foe().type}</small><b id="gate1">${foe().gate}</b></div>
    </div>${row(0)}</div>`
}
function dock(){
  const p=own(),u=p.team[i()],id=u.id
  if(view==='read'){
    const help=forecast.swap?'Swap '+forecast.swap.map(x=>x+1).join(' ↔ '):slot>=0?'Pick another ally':'Swap allies · 1g'
    const info=B.canRead(g,0)?forecast.scan>=0?'Trace '+short(foe().team[forecast.scan].id):'Tap a rival to trace · 1e':g.adapt===0?'Last look · adjust now':'Icons show available moves'
    const mask=B.canRead(g,1)?button('declare','Declare · '+own().team.filter((u,k)=>forecast.mask>>k&1).length+' held'):''
    return `<p>${help} · ${p.gold}g · Tax ${B.bill(g,0).tax}g</p><strong>${info}</strong><nav>${mask}${gold('ready','Continue')}</nav>`
  }
  if(view==='intervention'){
    const opts=Rush.windowOptions(g,slot)
    const desc={Bank:`Store ${R.bank} energy on ${short(p.team[slot].id)}.`,Cleanse:`Clear a debuff and enemy field. Gain ${R.cleanse} shield.`,Swap:`Exchange slots ${slot+1} and ${(slot^2)+1} in this lane.`}
    return `<nav>${opts.map(k=>button('aid-'+k,k+(k==='Bank'?'':' · '+R.aidFee+'e'),mode===k?'selected':'')).join('')}</nav>
      <p>${desc[mode]}</p>${gold('act','Confirm '+mode)}`
  }
  if(view==='result')return gold('recap','Review match')
  const allowed=B.actions(g,0)
  const passive=allowed[0]==='Pass'
  const c=C[id],charged=order.hold,canHold=!passive&&order.kind!=='Guard',deep=id===19&&['Ultimate','Skill'].includes(order.kind)
  const bonus=B.relay(p,i())
  const options=passive?[]:['Strike','Skill','Ultimate','Guard']
  const names=['+'+R.recover+'e',u.cd?'CD '+u.cd:u.freeze?'Frozen':'CD '+Math.max(1,c.cd-Number(u.stars===3)),u.used?'Used':u.freeze?'Frozen':B.cost(p,u)+'e','+'+R.recover+'e']
  const sub=order.kind==='Skill'?c.skill:order.kind==='Ultimate'?c.ult:order.kind==='Strike'?c.basic.replace(/ \d+$/,''):order.kind
  return `<nav class="moves">${options.map((k,n)=>button('move-'+k,
    icon(icons[k])+`<span>${k}</span><small>${names[n]}</small>`,k===order.kind?'selected':'',!allowed.includes(k))).join('')}</nav>
    <div class="desc"><b>${sub} · ${M.gifts[u.card.gift][0]}${bonus.points?' · Relay +'+bonus.points+(bonus.charged?' / +2e':''):''}</b>
    <p>${detail(id,order.kind,u,g)}</p></div><nav class="confirm">
    ${canHold?button('charge',order.deep?'Deep −'+(-R.pace[2]):charged?'Hold −'+(-R.pace[1]):'Quick +'+R.pace[0],charged?'selected':''):''}
    ${deep?button('deep','Deep',order.deep?'selected':''):''}
    ${gold('cast',passive?'Pass':(order.kind==='Guard'?'Guard beats Quick':(charged?'Hold':'Quick')+' '+order.kind))}</nav>`
}
function battle(){
  const result=view==='result'
  const prompt=result?'Final score':view==='read'?'Read':view==='intervention'?'Intervene':'Beat '+(i()+1)+'/4'
  const heading=result?prompt:`${foe().boss?'Boss':'Round'} ${g.round}/3 · ${prompt} ${time()}`
  html(top(heading,'rules')+`<section class="arena">${board()}
    ${result?`<div class="score"><h2>${g.winner===2?'Draw':g.winner?'Defeat':'Victory'}</h2>
    <strong>${B.value(own())} <i>/</i> ${B.value(foe())}</strong>
    <p>${B.verdict(g)}</p><small>+${g.earned} seal${g.earned===1?'':'s'}</small></div>`:''}</section>
    <section class="dock ${view}">${dock()}</section>`)
}
function chooseMove(kind,extra={}){
  order=B.normalize(g,0,{kind,...extra})
  battle()
}
function target(k){
  const s=Math.floor(k/10),j=k%10
  if(view==='read'&&s&&(!B.canRead(g,0)||!B.alive(foe().team[j])))return panels.inspect(foe().team[j].card,true)
  if(view==='battle'){
    const a=B.targets(g,0,order.kind)
    const swap=!s&&own().team[i()].id===6&&order.kind==='Skill'&&j!==i()&&own().team[j].hp
    if(!swap&&(a.side!==s||!a.slots.includes(j)))return panels.inspect(g.sides[s].team[j].card,true)
  }
  if(view==='read'){
    if(!s&&own().team[j].drag===g.round)return note('Bound this round')
    if(s)forecast.scan=forecast.scan===j?-1:j
    else if(slot===-1)slot=j
    else if(slot===j)slot=-1
    else {
      if(own().gold<=B.bill(g,0).tax)throw Error('Reserve 1g to swap')
      const pair=[slot,j].sort()
      forecast.swap=forecast.swap?.join()===pair.join()?null:pair;slot=-1
    }
  }else if(view==='intervention'){
    slot=j;if(!Rush.windowOptions(g,j).includes(mode))mode='Bank'
  }else if(view==='battle'){
    if(!s&&order.kind==='Skill'&&own().team[i()].id===6&&j!==i()){
      order=B.normalize(g,0,{...order,swap:order.swap===j?null:j})
    }else if(B.targets(g,0,order.kind).side===s)order=B.normalize(g,0,{...order,side:s,slot:j})
    else note('Choose a lit target')
  }
  battle()
}
function resolve(cmd){
  const frames=[],n=g.beat
  const log=S.apply(g,'resolve',[[cmd,botPlan]],frames)
  castList=Rush.scenes(log,frames)
  screen('casting')
  $('clock').textContent=''
  app.querySelector('.dock').innerHTML=`<h3 id="moveTitle"></h3><p id="moveLine"></p>${gold('skip','Skip clash')}`
  app.querySelectorAll('button:not(#skip)').forEach(b=>b.disabled=true)
  animation.attach(log.before,quality)
  advance()
}
function advance(){
  const entry=castList.shift()
  if(!entry){animation.close();return nextBeat()}
  const spec=animation.mount(entry)
  play(spec.duration,spec.draw,advance)
}
function act(){
  const pair=[mode,slot]
  stepGame('intervene',...pair)
  nextBeat();note(pair[0]+' · slot '+(pair[1]+1))
}
function recap(){
  screen('recap')
  const unitNames=team=>team.map(([id,stars,k])=>short(id)+' #'+g.cards[k].serial+(stars>1?' ×'+stars:'')).join(' · ')
  const action=(a,id)=>short(id)+' · '+(a.kind==='Skill'?C[id].skill:a.kind==='Ultimate'?C[id].ult:a.kind)+(a.deep?' (deep)':a.hold?' (charged)':'')+' / '+(a.slot+1)
  html(top('Match review','backResult')+`<section class="scroll"><div class="paper">
    <small>Seed ${seed} · ${foe().type}</small><h2>${B.value(own())} / ${B.value(foe())}</h2>
    <p>${B.verdict(g)} Gate × 2 + surviving HP.</p>
    ${panels.branches(g)}
    <nav>${gold('again','Play again')}${button('ghost','Ghost')}${button('collection','Collection')}</nav>
    <details><summary>Echo Tax & trades</summary>${g.bills.map((pair,r)=>`<h4>Round ${r+1}</h4>`+pair.map((b,s)=>`<p>${s?'Rival':'You'} · ${unitNames(b.team)}<br>${b.copies} echoes · ${b.gold}g − ${b.tax}g tax ${b.ember?'· Ember':''}</p>`).join('')).join('')}
    ${g.history.map(h=>`<p>R${h.round} · ${h.sec}s · ${h.msg.replace('→','to')}</p>`).join('')}</details>
    ${g.log.map(l=>`<details><summary>${l.n} · ${action(l.orders[0],l.before[0].units[l.i][0])}</summary>
      <h4>Rival · ${action(l.orders[1],l.before[1].units[l.i][0])}</h4><p>Speed ${l.speeds.join(' / ')} · ${l.outgoing?.name||'No field'}</p>
      ${l.events.map(e=>`<p>${e.s?'Rival':'You'} ${short(l.before[e.s].units[e.slot][0])} · ${e.type} ${e.amount}
       ${e.raw==null?'':`HP · ${e.absorbed} blocked · ${e.gate} gate`}
       ${e.parts?`<br>Base ${e.parts.base} · Element ${e.parts.counter} · Relay ${e.parts.relay} · Field ${e.parts.field} ${Object.entries(e.parts.modifiers).map(([k,x])=>' · '+k+' '+x).join('')} = ${e.raw}`:''}</p>`).join('')}
      <b>Score ${l.after.map(p=>p.value).join(' / ')}</b></details>
      ${g.breaks.filter(x=>x.n===l.n).map(x=>`<p>${x.orders.map(o=>o?o[0]+' '+(o[1]+1):'Pass').join(' / ')}</p>`).join('')}`).join('')}
    ${button('home','Title')}</div></section>`)
}
function tick(){
  if(!['draft','between','read','battle','intervention','relic'].includes(view))return
  const left=Math.max(0,Math.ceil((deadline-performance.now())/1000))
  if(left===seconds)return
  seconds=left
  text($('clock'),left+'s')
  if(view==='draft'){
    const before=g.history.length
    while(g.sec<R.timers.draft-left)clockDraft()
    if(left&&(g.history.length!==before||[8,20,30].includes(g.sec)))market()
  }
  if(left)return
  if(modal.open)modal.close()
  if(view==='relic')take(g.choices[0])
  if(view==='draft'||view==='between')read()
  else if(view==='read')beginBattle()
  else if(view==='battle')resolve(order)
  else if(view==='intervention'){stepGame('intervene');nextBeat()}
}


function command(name){
  let [op,k]=name.split('-')
  if(op==='close'){modal.close();if(view==='read')battle();$(focusReturn)?.focus();return}
  if(op==='rules'||op==='marketHelp')return panels.help()
  if(op==='odds')return panels.odds()
  if(op==='live'&&view==='title')return location.assign('live.html')
  if(op==='architecture')return panels.architecture()
  if(op==='legacy')return panels.old()
  if(op==='oldfile')return download(+k===99?store.bad:store.history[k].raw,'legacy.json')
  if(op==='oldcode'){modal.close();ghost();$('code').value=store.history[k].code;return parse()}
  if(op==='draft')return draft()
  if(op==='declare'||op==='wind'){
    if(op==='wind')forecast.mask^=1<<+k
    return showModal('<h3>Declare your opening</h3><p>If traced, changing this costs 1 energy or 3 gate. Guard counts as Quick.</p>'+own().team.map((u,j)=>button('wind-'+j,short(u.id)+' · '+(forecast.mask>>j&1?'Hold':'Quick'),'',!u.hp)).join(''))
  }
  if(op==='quality'){
    quality=quality==='Low'?'High':'Low'
    text($('quality'),quality+' FX')
    return
  }
  if(op==='reset'&&lab)return resetLab()
  if(view==='pack')return pack.command(name)
  if(op==='home')return previous==='recap'&&['collection','ghost'].includes(view)?recap():title()
  if(op==='play'||op==='again')return data.archive.seals?beginPack():panels.book(true)
  if(op==='collection'||op==='ghost'){
    previous=view
    return op==='collection'?panels.book():ghost()
  }
  if(op==='card')return panels.inspect(panels.all()[+k-1])
  if(op==='pin')return panels.toggle()
  if(op==='verify')return parse()
  if(op==='export'){
    $('code').value=data.code
    const url=URL.createObjectURL(new Blob([data.code],{type:'text/plain'}))
    const a=document.createElement('a');a.href=url;a.download='mythrush.bp3.txt';a.click()
    setTimeout(()=>URL.revokeObjectURL(url),5000)
    $('code').select()
    return
  }
  if(op==='recap')return recap()
  if(op==='backResult'){screen('result');return battle()}
  if(op==='skip'){
    movie=null;castList=[];animation.close();return nextBeat()
  }
  if(op==='demo')return showCast()
  if(view==='draft'||view==='between')return tradeOp(op,+k)
  if(op==='ready')return beginBattle()
  if(op==='unit')return target(+k)
  if(op==='move')return chooseMove(k)
  if(op==='charge')return chooseMove(order.kind,{...order,hold:!order.hold,deep:false})
  if(op==='deep')return chooseMove(order.kind,{...order,hold:true,deep:!order.deep})
  if(op==='cast')return resolve(order)
  if(op==='aid'){mode=k;return battle()}
  if(op==='act')return act()
  if(op==='gift'){chosen=+k;return relic()}
  if(op==='take')return take(chosen)
  if(op==='proof'&&['title','architecture'].includes(view)){
    screen('proof')
    html(devnetProof({icon,print,gold}))
    $('proofHeading').focus({preventScroll:true})
  }
}
function download(content,filename){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([content],{type:'application/json'}));a.download=filename;a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
function run(op){
  const t=performance.now()
  try{
    const was=view;tick()
    if(was===view)command(op)
  }catch(e){note(e.message)}
  if(tape)eventMs+=performance.now()-t
}
document.addEventListener('click',e=>{
  if(e.detail&&performance.now()<grace)return
  const b=e.target.closest('button')
  if(b&&!b.disabled&&b.offsetWidth)run(b.dataset.op)
})
document.addEventListener('keydown',e=>{
  if(modal.open||e.repeat||e.target.tagName==='TEXTAREA')return
  if(e.key==='Escape'&&$('home')&&!$('home').closest('[aria-hidden="true"]'))run('home')
  if(view==='battle'){
    const b=document.querySelectorAll('.moves button')[Number(e.key)-1]
    if(b&&!b.disabled)b.click()
    if(e.code==='KeyC')$('charge')?.click()
    if(e.key==='Enter'&&!e.target.closest('button')){$('cast').click();e.preventDefault()}
  }
})
document.addEventListener('pointerdown',e=>{
  if(view!=='battle'||!e.isPrimary||!e.target.closest('.acting,.moves button'))return
  const b=e.target.closest('button')
  if(b.disabled)return
  drag={x:e.clientX,y:e.clientY,button:b,t:performance.now(),beat:g.beat,move:b.id.startsWith('move-')?b.id.slice(5):order.kind}
})
document.addEventListener('pointermove',e=>{
  if(drag&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>18)drag.moved=true
})
document.addEventListener('pointercancel',()=>drag=null)
document.addEventListener('pointerup',e=>{
  if(!drag)return
  const d=drag;drag=null
  if(view!=='battle'||g.beat!==d.beat)return
  const hold=performance.now()-d.t>=450&&d.move!=='Guard'
  if(!d.moved&&!hold)return
  grace=performance.now()+150
  if(!d.moved)return chooseMove(d.move,{hold:true})
  const el=document.elementFromPoint(e.clientX,e.clientY)?.closest('.unit')
  if(!el||el===d.button)return note('Aim cancelled')
  try{chooseMove(d.move,{side:+el.id.at(-2),slot:+el.id.at(-1),hold:hold||order.hold})}catch{note('Aim at a lit slot')}
})
// Scheduler and read-only counters adapted from ui-rebuild/app.js.
function play(duration,draw,end){
  movie={duration,draw,end,start:null,ms:0}
  if(view==='pack'||inspect)draw(0)
  if(!inspect)schedule()
}
function render(ms){
  if(!movie)return
  const m=movie
  m.ms=Math.min(m.duration,ms)
  m.draw(m.ms)
  if(m.ms===m.duration){movie=null;m.end?.()}
}
function skip(){if(movie)render(movie.duration)}
function schedule(){if(!raf)raf=requestAnimationFrame(loop)}
function loop(ts){
  const t=performance.now(),m=movie
  raf=0
  if(m){m.start??=ts;render(ts-m.start)}
  if(movie||tape)schedule()
  if(!tape)return
  const counts=m&&view!=='pack'?animation.counts():{}
  const row={ts,rafDelta:ts-tape.last,drawMs:0,drawImage:0,fillRect:0,masks:0,otherCalls:0,paints:0,
    ...counts,eventMs,phase:view==='pack'?body.dataset.pack:body.dataset.play,ms:m?.ms??null}
  tape.rows.push(row);tape.last=ts
  row.scriptMs=eventMs+performance.now()-t;eventMs=0
}
const settle=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
function snapshot(){
  return {view,seed,quality,phase:body.dataset.pack,archive:{...data.archive,pulls:data.archive.pulls.map(BookV2.decode)},shared:store.shared,
    turn:g&&{beat:g.beat,round:g.round,sec:g.sec,type:foe().type,phase:g.phase,stock:g.stock,teams:g.sides.map(p=>p.team.map(u=>u&&[u.id,u.hp,u.en,u.stars,u.cd])),
    money:g.sides.map(p=>p.gold),reading:own().reading,breaks:g.breaks,bills:g.bills,trace:g.trace,log:g.log.at(-1),winner:g.winner},
    order,fx:animation.snapshot(),lab:body.dataset.play}
}
function showCast(){
  body.dataset.play='casting'
  animation.reset()
  const s=animation.mount(fxLab.entry)
  play(s.duration,s.draw,()=>{body.dataset.play='done'})
}
function resetLab(){
  if(lab==='chain'||lab==='worldborn'){
    data.archive=BookV2.fresh().archive
    if(lab==='worldborn')seed=seedBase
    pack.prepare();return
  }
  screen('lab')
  fxLab=animation.fixture(+query.get('id'),query.get('kind')||'Ultimate')
  g=fxLab.g
  order=fxLab.order
  html(top('FX lab · '+order.kind,'rules')+`<section class="arena">${board(true)}</section>
  <section class="dock"><h3 id="moveTitle"></h3><p id="moveLine"></p>${gold('demo','Cast '+order.kind)}</section>`)
  animation.attach(fxLab.before,quality)
  animation.mount(fxLab.entry)
  body.dataset.play='ready'
}
async function boot(){
  Metal.mount()
  store=await BookV2.load(['walk','worldborn','chain','film'].includes(lab)?'storage':!!lab);data=store.data
  panels=Panels({screen,html,top,gold,button,showModal,store,print,query,note})
  const files=[...C.map(c=>art(c.id)),...['rays0.png','rays1.png','rays2.png','rays3.png','seal.png','fracture.png','world.jpg'].map(s=>'assets/'+s)]
  cache=files.map(url=>{const img=new Image();img.src=url;return img})
  await Promise.all([...cache.map(img=>img.decode()),animation.init(),document.fonts.load('700 24px Cinzel'),document.fonts.load('800 16px Inter')])
  if(lab==='fx')resetLab()
  else if(lab==='chain'||lab==='worldborn')beginPack()
  else{
    title()
    if(location.hash==='#proof')command('proof')
  }
  await Promise.all([...document.images].map(img=>img.decode()))
  await settle()
  if(inspect)window.studio={at:render,finish:skip,...(lab==='fx'?{select:async(id,kind)=>{
    movie=null
    animation.close()
    query.set('id',id);query.set('kind',kind);resetLab()
    await Promise.all([...document.images].map(im=>im.decode()))
    await settle()
  }}:{})}
  if(perf){
    new PerformanceObserver(list=>{for(const t of list.getEntries())tasks.push({start:t.startTime,duration:t.duration})}).observe({type:'longtask'})
    window.meter={
      position:()=>tape?.rows.length,
      begin:()=>new Promise(resolve=>requestAnimationFrame(ts=>{
        eventMs=0;tape={anchor:ts,last:ts,rows:[]};schedule();resolve(ts)
      })),
      end:()=>{const {anchor,rows,last}=tape;tape=null;return {anchor,rows,last,longTasks:tasks.filter(t=>t.start<last&&t.start+t.duration>anchor)}}
    }
  }
  window.mythrush={ready:true,snapshot,settle,missing:()=>cache.filter(im=>!im.complete||!im.naturalWidth).map(im=>im.src)}
  if(!lab||lab==='walk')setInterval(tick,100)
  addEventListener('resize',()=>{
    if(view==='casting')run('skip')
    if(lab==='fx')resetLab()
  })
}
boot().catch(e=>{console.error(e);app.innerHTML=button('retry','Art unavailable · Retry');$('retry').onclick=()=>location.reload()})
})()

