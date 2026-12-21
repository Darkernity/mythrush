'use strict'
function Panels({screen,html,top,gold,button,showModal,store,print,query,note}){
  const {C,M}=Blitz,{frame,stats}=CardFace,{short,detail}=Rush,{data,history,bad}=store
  const chosen=[]
  const all=()=>data.archive.pulls.map(BookV2.decode)
  const labels=['Quick','Hold','Guard']
  let selected,carryMode=false
  function help(){
    showModal(`<h2>Win in 12 beats</h2><h3>1 · Pick four</h3>
      <p>Lock up to two prints. Deploy them for gold or shop the shared pool. Buy the same beast again to add a star (+18 HP, +4 ATK). Auto-fill covers empty slots.</p>
      <h3>2 · Read their rhythm</h3><p>Choose a move and cast. Both sides lock in secret. Quick beats Hold. Hold beats Guard. Guard beats Quick. Guard also counters Quick for ${Blitz.rules.riposte} damage and reflects ${Blitz.rules.wardUlt} on ultimates. A good read takes ${Blitz.rules.pressure} off their gate.</p>
      <p>Strike or Guard for energy. Hold gives up speed for +5 on Strike or a stronger field next beat. The last spell sets the field. One ultimate per beast.</p>
      <h3>3 · Beat the Boss</h3><p>Break the gate or lead after three rounds. Score = team HP + twice the gate. Energy breaks a tie. The Boss has the same budget and health rules.</p>
      <details><summary>Links, trades and comeback plays</summary>
      <p>Fire → Shade → Sky → Tide → Fire. Winning an element adds 8 to single hits and grants energy. Losing costs 6 damage. Each speed point above or below the species base adds or costs ${Blitz.rules.tempoPower} on the first single hit, except Fox copies. Positive bonuses beyond 24 count half.</p>
      <p>Slots 1 and 2 pass marks to 3 and 4. Match the link for +12 instead of +4. A skill or advantage charges a mark for 2 energy on a match. Area bonus caps at 6.</p>
      <p>Each copy taken adds 2g. The scavenger buys at 10s. Watch for the 20–30s sale. Popular teams owe Echo Tax each round. Ember adds 10 to the first skill. Three stars cut cooldown. Each draft, the first swap involving a living Cardinal or Worldborn is free.</p>
      <p>After two beats, bank energy, cleanse or move. Between rounds, take a relic and rebuild. Fallen allies stay down. The trailing side sees the leader’s final formation before its last 1g swap.</p>
      <p>With Baize, spend 1 energy to see an opening declaration once. If traced, changing it costs 1 energy or 3 gate.</p></details>`)
  }
  function odds(){
    const n=data.archive.misses
    showModal(`<h2>Seal odds</h2><p>Low tiers ${n} / 3 · ${n===3?'Guaranteed next':'Standard next'}</p>
      <div class="odds"><b>Tier</b><b>Standard</b><b>Guaranteed</b>${M.tiers.map((name,i)=>`<b style="color:${Metal.tones[i]}">${name}</b><span>${[60,27,11,2][i]}%</span><span>${[0,0,90,10][i]}%</span>`).join('')}</div>
      <p>Three Kindred or Portent in a row guarantee Cardinal or better with a roll of 6–8. Either high tier resets the count.</p>
      <p>All 22 beasts are equally likely. Standard rolls range from 0 to 8. Free and paid seals share the same odds and limits. This demo uses free seals.</p>
      <p>Attack and speed trade against health. More copies give you more builds. Each team can bring two prints at most.</p>`)
  }
  function architecture(){
    screen('architecture')
    html(top('How it works')+`<section class="scroll"><div class="flow"><small>LOCAL DEMO · LIVE HAS A SEPARATE ENTRY</small><h2>From seal to settlement</h2>
      ${[['01','Pack VRF','32 bytes + pity + serial','Demo seeds use the same integer draw.'],['02','Card instance','12 bytes per print','Beast, tier, roll, talent and link travel together.'],['03','ER match','Two locked carries · 40g · 12 beats','A fresh root sets the market. Sealed moves resolve together.'],['04','Settlement','Replay hash → L1 → Keeper','BP3 verifies this demo. Open LIVE from the title for the devnet rules.']].map(([k,title,what,why])=>`<article><b>${k}</b><div><h3>${title}</h3><strong>${what}</strong><p>${why}</p></div></article>`).join('')}
      ${gold('proof','See Devnet proof')}</div></section>`)
  }
  function book(carry=false,auto=false){
    const records=all()
    carryMode=carry
    if(auto&&records.length){
      const last=records.at(-1)
      if(!chosen.some(c=>c.id===last.id)&&chosen.length<2)chosen.push(last)
    }
    screen(carry?'carry':'collection')
    const mark=u=>chosen.some(c=>c.serial===u.serial)
    html(top(carry?'Lock your carry':'Collection','home',button('odds','Odds','quiet'))+`<section class="scroll">
      <div class="libraryTitle"><h2>${carry?'Choose up to two':'The Archive'}</h2>
      <p>${carry?'Deploy for gold or shop the shared pool.':'Prints stay yours after battle.'}</p>
      <small>${records.length} print${records.length===1?'':'s'} · ${new Set(records.map(r=>r.id)).size} / 22 beasts · ${data.archive.seals} seals</small>
      ${history.length||bad?button('legacy','View old saves','quiet'):''}</div>
      ${records.length?`<div class="binder">${records.reverse().map(c=>{
        const x=M.stats(c)
        return button('card-'+c.serial,frame(c,'tiny')+`<strong style="color:${Metal.tones[c.tier]}">${M.tiers[c.tier]}</strong><small>#${c.serial} · Q${c.q} · ${x.carry}g</small><span>${x.hp} / ${x.atk} / ${x.speed}</span>${mark(c)?'<b class="held">Locked</b>':''}`,'collected '+(mark(c)?'selected':''))}).join('')}</div>`:'<p>Open a seal to collect your first print.</p>'}
      </section><div class="archiveAction">${carry?gold('draft','Lock '+chosen.length+' / 2 · Start draft'):gold('play',data.archive.seals?'Open a seal':'Choose carry')}</div>`)
  }
  function inspect(c,pool=false){
    selected=c
    const a=C[c.id],u={card:c,stats:M.stats(c)}
    const picked=chosen.some(x=>x.serial===c.serial)
    showModal(`<div class="magnify"><div>${frame(c,'inspectPrint')}<h3 style="color:${Metal.tones[c.tier]}">${M.tiers[c.tier]}</h3></div><div>${stats(c)}
    <p><b>${a.skill} · CD ${a.cd}</b><br>${detail(c.id,'Skill',u)}</p>
    <p><b>${a.ult} · ${a.cost} energy</b><br>${detail(c.id,'Ultimate',u)}</p>
    ${pool?'':gold('pin',picked?'Remove from carry':chosen.some(x=>x.id===c.id)?'Replace this beast':'Add to carry')}</div></div>`)
  }
  function toggle(){
    const k=chosen.findIndex(c=>c.id===selected.id)
    if(k!==-1){
      if(chosen[k].serial===selected.serial)chosen.splice(k,1)
      else chosen[k]=selected
    }else if(chosen.length<2)chosen.push(selected)
    else return note('Remove a locked beast first')
    document.querySelector('dialog').close()
    book(carryMode)
  }
  const desc=a=>a.kind==='Guard'||a.kind==='Pass'?a.kind:(a.deep?'Deep':labels[Blitz.pace(a)])+' '+a.kind
  function branches(g){
    const {counts,pivot:l,branches}=MatchSession.review(g)
    const rival=l.orders[1],name=short(l.before[1].units[l.i][0])
    return `<article class="turning"><small>RIVAL TEMPO</small><div class="paceCounts">${labels.map((s,i)=>`<b>${s} ${counts[i]}</b>`).join('')}</div>
      <h3>Beat ${l.n} · ${name} played ${desc(rival)}</h3>
      <p>${l.events.some(e=>e.type==='Tempo')?(l.edge?'They':'You')+' won the read. −'+l.events.find(e=>e.type==='Tempo').amount+' gate.':'No tempo hit.'} Your lead after this beat</p>
      ${branches.map(({action,margin,delta},i)=>`<div class="branch"><span>${i?'Try':'Played'} · ${desc(action)}</span><b>${margin>0?'+':''}${margin}</b><small>${i?(delta>0?'+':'')+delta+' pts':'Actual'}</small></div>`).join('')}
      <small>Same rival move. Only this beat changes.</small></article>`
  }
  function old(){
    showModal(`<h2>Read-only saves</h2><p>Old prints have no roll records. Your new season starts with four seals. Original data stays in place.</p>${history.map(({key,cards,code},i)=>`<h3>${key}</h3><p>${cards.map(short).join(' · ')||'No readable cards'}</p>${button('oldfile-'+i,'Export original')}${code?button('oldcode-'+i,'View BP2'):''}`).join('')}${bad?button('oldfile-99','Export damaged archive'):''}`)
  }
  return {help,odds,architecture,book,all,chosen,inspect,toggle,branches,old}
}
