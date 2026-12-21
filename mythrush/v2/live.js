'use strict'
;(()=>{
  const W=LiveWire,M=MR2,C=Bestiary,$=id=>document.getElementById(id)
  const panel=$('arena'),kinds=['Strike','Guard','Skill','Ultimate','Pass']
  const frame=(p,size='tiny')=>CardFace.frame(p,size)
  const btn=(id,text,cmd,gold=false,disabled=false)=>`<button id="${id}" ${cmd?'data-cmd="'+cmd.join(',')+'"':''} class="${gold?'gold':''}" ${disabled?'disabled':''}>${text}</button>`
  const short=s=>s.slice(0,5)+'…'+s.slice(-5)
  const badge=(s,v)=>{ $(s).textContent=v }
  const check=(x,e)=>{if(!x)throw Error(e)}
  const address=key=>'https://explorer.solana.com/address/'+key+'?cluster=devnet'
  if(location.hostname!=='127.0.0.1'||location.protocol!=='http:'){
    $('sync').hidden=true
    badge('mode','DEVNET · GUIDE')
    badge('pulse','Read-only access')
    badge('tip','MagicBlock ER + VRF')
    panel.replaceChildren($('bridgeInfo').content.cloneNode(true))
    $('programLink').href=address(W.P)
    panel.setAttribute('aria-busy','false')
    return
  }
  let state,g,prev,privateKey,player,busy=false,pick=0,swap=-1,hold=0,failed=false,revealed=false
  Metal.mount()
  async function api(name,body){
    const timeout=['settle','sync'].includes(name)?780000:body?360000:8000
    const r=await fetch('/api/'+name,{method:body?'POST':'GET',headers:{'content-type':'application/json','x-mythrush':'v2'},body:body?JSON.stringify(body):undefined,cache:'no-store',signal:AbortSignal.timeout(timeout)})
    const data=await r.json()
    check(r.ok&&(name==='state'||!data.error),data.error||'Bridge error')
    return data
  }
  function progress(v){
    const last=v.steps.findLast(x=>x.side===0)
    const latest=v.steps.at(-1)
    const r=!v.busy&&!v.receipt&&last&&latest.name!=='callback'?last:latest
    const sent=last?.sentAt?'Signed · sent · ':last?.transport?'Signed · recovered · ':''
    badge('pulse',(!v.busy&&v.stage.startsWith('ER confirmed')?sent:'')+v.stage)
    badge('tip',r?`${r.network} · ${r.name} · ${short(r.signature)}${r.slot?' · slot '+r.slot:''}`:'Operator sponsors devnet fees')
    $('tip').title=r?.signature||''
  }
  function accept(v){
    check(v.program===W.P&&((v.mode==='DEVNET'&&v.admin===W.OP)||(v.mode==='MOCK'&&v.admin!==W.OP)),'Wrong bridge program or mode')
    if(state)check(v.mode===state.mode&&v.game===state.game&&v.admin===state.admin,'Bridge identity changed')
    state=v
    g=prev=null
    if(v.current){
      const a=v.current,b=Uint8Array.from(atob(a.data),s=>s.charCodeAt(0)),m=W.decode(b)
      check(a.owner===W.P&&a.address===v.game&&a.sha256===Digest.hash(b)&&m.player===v.player&&m.admin===v.admin&&m.matchId===v.matchId,'Readback binding failed')
      check(v.steps.every(r=>r.state==='read'),'Unresolved transaction')
      if(m.pulls)check(v.steps.filter(r=>r.name==='callback').length===m.pulls,'Awaiting oracle proof')
      if(v.previous&&m.beat){
        const a=v.previous,b=Uint8Array.from(atob(a.data),s=>s.charCodeAt(0)),x=W.decode(b)
        check(a.network==='ER'&&a.address===v.game&&a.owner===W.P&&Digest.hash(b)===a.sha256&&x.player===v.player&&x.admin===v.admin&&x.matchId===m.matchId&&x.beat+1===m.beat,'Previous beat mismatch')
        prev=x
      }
      if(v.receipt){
        const b=Uint8Array.from(atob(v.receipt.data),s=>s.charCodeAt(0)),k=W.decode(b,true),i=m.pieces.findIndex(x=>x[0]>57)
        check(v.receipt.owner===W.P&&v.receipt.address===v.keeper&&v.receipt.sha256===Digest.hash(b)&&k.history===m.history&&k.game===v.game&&k.player===v.player&&k.winner===m.winner&&k.matchId===m.matchId&&k.card===m.cards[i]&&k.stars===m.stars[i],'Keeper mismatch')
      }
      g=m
    }
    progress(v)
    badge('mode',v.mode==='MOCK'?'MOCK · OFFLINE':g?'LIVE · DEVNET':'DEVNET · SETUP')
  }
  async function session(){
    const key='mr2.tab.'+state.game
    const saved=sessionStorage.getItem(key)
    if(saved){
      const pair=JSON.parse(saved)
      privateKey=await crypto.subtle.importKey('jwk',pair,'Ed25519',false,['sign'])
      player=W.b58(Uint8Array.from(atob(pair.x.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0)))
    }else{
      check(!state.player,'Signing session missing. Reopen the original tab.')
      const pair=await crypto.subtle.generateKey('Ed25519',true,['sign','verify'])
      privateKey=pair.privateKey
      player=W.b58(new Uint8Array(await crypto.subtle.exportKey('raw',pair.publicKey)))
      sessionStorage.setItem(key,JSON.stringify(await crypto.subtle.exportKey('jwk',privateKey)))
    }
    check(!state.player||player===state.player,'A different browser session owns this seat.')
  }
  async function run(fn){
    if(busy)return
    busy=true;failed=false;panel.inert=true;$('sync').disabled=true;$('failure').hidden=true
    panel.setAttribute('aria-busy','true')
    let watching=true,watchingNow=false
    const timer=setInterval(async()=>{
      if(watchingNow)return
      watchingNow=true
      try{const v=await api('state');if(watching&&v.busy)progress(v)}catch{}finally{watchingNow=false}
    },160)
    try{
      await fn()
      swap=-1;hold=0;render()
    }catch(e){
      failed=true
      badge('failure','Stopped · '+e.message+' · Reconnect to read the authoritative account.')
      $('failure').hidden=false
      badge('pulse','Failed · actions paused')
    }finally{
      watching=false;clearInterval(timer);busy=false;panel.inert=failed
      panel.setAttribute('aria-busy','false');$('sync').disabled=false
    }
  }
  async function reconnect(){
    const v=await api('state')
    if(!v.player){accept(v);return}
    check(!v.busy,'Bridge still reconciling. Wait for the previous transaction.')
    accept(await api('sync',{}))
    if(!state.receipt&&g.phase<3)await session()
  }
  async function act(cmd){
    W.valid(cmd)
    const seq=g.seq
    badge('pulse','Checking ER sequence '+seq)
    const {blockhash}=await api('prepare',{seq,player,cmd})
    badge('pulse','Awaiting browser signature')
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
    const signature=await W.sign(privateKey,W.message(state,blockhash,seq,cmd))
    badge('pulse','Signed · awaiting broadcast')
    const next=await api('send',{seq,player,cmd,blockhash,signature})
    const row=next.steps.find(r=>r.seq===seq&&r.side===0)
    check(row&&row.state==='read'&&String(row.cmd)===String(cmd),'Order receipt missing')
    accept(next)
    check(g.seq>seq,'No change on ER')
    if(cmd[0]===0){pick=g.pulls-1;revealed=true}
  }
  function seals(){
    const odds=`<p class="oddsLine">${g.seals} seals left · ${g.misses===3?'Guaranteed · 90% Cardinal / 10% Worldborn · Q6–8':g.misses+' / 3 low · Odds 60 / 27 / 11 / 2%'}</p>`
    if(!g.pulls)return `<section class="ritual"><small>MAGICBLOCK VRF · MATCH ${g.matchId}</small><h2>Break the seal</h2>
      <img src="assets/seal.png" alt="Sealed pact">${odds}${btn('draw','Request a print',[0,0,0],true)}
      <p>Every reveal waits for the oracle callback and a byte-for-byte check.</p></section>`
    pick=Math.min(pick,g.pulls-1)
    const p=W.card(g.prints[pick])
    const picks=g.prints.slice(0,g.pulls).map((hex,i)=>{
      const c=W.card(hex)
      return `<button id="pick-${i}" aria-pressed="${i===pick}" data-hex="${hex}" style="--tone:${Metal.tones[c.tier]}">
        <i></i>#${i+1} ${M.tiers[c.tier]} <span>Q${c.q}</span></button>`
    }).join('')
    return `<section class="ritual"><small>MAGICBLOCK VRF · CALLBACK MATCHED</small><h2 style="color:${Metal.tones[p.tier]}">${M.tiers[p.tier]}</h2>
      <div class="prizeRow"><div class="reveal">${revealed?`<img class="revealLight" src="assets/rays${p.tier}.png" alt="">`:''}${frame(p,'heroPrint')}</div>${CardFace.stats(p)}</div>
      <code>${g.prints[pick]}</code>${odds}
      <nav id="prints" aria-label="Choose a carry">${picks}</nav>
      <nav>${g.seals?btn('draw','Open another',[0,0,0]):''}${btn('carry','Deploy & draft',[1,58+pick,0],true)}</nav></section>`
  }
  function title(p){return C[p.id].name}
  function unit(k,draft=false){
    if(!g.stars[k])return `<div class="vacant">Slot ${k%4+1}</div>`
    const p=W.card(g.cards[k]),star='★'.repeat(g.stars[k]),current=g.phase===2&&g.beat%4===k%4
    const delta=prev?g.hp[k]-prev.hp[k]:0
    const stats=`${delta?`<small class="impact ${delta>0?'gain':''}">${delta>0?'+':''}${delta} HP</small>`:''}<strong>${g.hp[k]} <small>HP</small> · ${g.shield[k]} <small>SH</small></strong>
      <meter min="0" max="${g.max[k]}" value="${g.hp[k]}"></meter><small>${g.energy[k]}⚡ · ${g.attack[k]} ATK · ${g.speed[k]} SPD</small>`
    return `<article class="beast ${current?'active':''} ${swap===k?'chosen':''}">
      <small style="color:${Metal.tones[p.tier]}">${C[p.id].element} · ${star}</small>
      ${frame(p)}<b>${title(p)}</b>
      ${draft?`<small>${g.paid[k]}g · Q${p.q} · ${p.source===2?'#'+p.serial:'Carry'}</small>`:stats}
      ${draft&&k<4?`<small class="draftStats"><span>${g.hp[k]} HP</span><span>${g.attack[k]} ATK</span><span>${g.speed[k]} SPD</span></small><small class="linkStat">${M.elements[p.link]} Link</small>`:''}
      ${draft&&k<4?`<nav>${btn('swap-'+k,swap===k?'Undo':'Swap',null,false,swap!==k&&(swap<0?![0,1,2,3].some(i=>g.stars[i]&&W.swappable(g,k,i)):!W.swappable(g,k,swap)))}${p.source===2?btn('sell-'+k,'Sell',[3,k,0],false,!W.room(g,-g.paid[k],1)):''}</nav>`:''}</article>`
  }
  const team=(s,draft)=>`<div class="row4">${[0,1,2,3].map(i=>unit(i+s*4,draft)).join('')}</div>`
  function market(){
    const ids=g.cards.slice(0,4).map((x,i)=>g.stars[i]?W.card(x).id:-1)
    const empty=ids.indexOf(-1),taken=g.pieces.flat()
    const items=W.pool(g).filter(p=>!taken.includes(+p.serial)).map(p=>{
      const j=ids.indexOf(p.id),slot=j<0?empty:j,cost=W.price(g,p),x=M.stats(p)
      const enabled=slot>=0&&W.room(g,cost,j<0?-1:0)&&(j<0||g.stars[j]<M.stars[W.card(g.cards[j]).tier])
      const info=`<small style="color:${Metal.tones[p.tier]}">#${p.serial} · ${C[p.id].element} · Q${p.q}</small>
          ${frame(p)}<b>${title(p)}</b><small>${x.hp} HP · ${x.atk} ATK · ${x.speed} SPD</small>
          <small>${M.gifts[p.gift][0]} · ${M.elements[p.link]} link</small><strong>${j<0?'Buy':'Fuse'} · ${cost}g</strong>`
      return btn('buy-'+p.serial,info,[2,+p.serial,slot],false,!enabled)
    }).join('')
    return `<section><div class="split"><h2>Shared draft</h2><strong>${g.gold[0]}g · ${g.stock.reduce((a,b)=>a+b)} left</strong></div>
      <div class="draftGrid"><div class="rosters"><small>COUNTER BOT · ${g.gold[1]}g</small>${team(1,true)}
      <small>YOUR TEAM · ${swap>=0?'Choose a second beast':(g.ember[0]?'Ember lit':'Buy duplicates to fuse')}</small>${team(0,true)}
      <nav>${btn('ember','Ember · 4g',[5,0,0],false,g.ember[0]||!W.room(g,4))}${btn('lock','Lock in',[6,0,0],true,g.stars.includes(0))}</nav>
      </div><div><p>Each copy taken adds 2g. Keep 10g per empty slot.</p><div id="offers">${items}</div></div></div></section>`
  }
  const score=s=>2*g.gate[s]+g.hp.slice(s*4,s*4+4).reduce((a,b)=>a+b,0)
  function log(){
    if(!g.beat)return 'Quick beats Held · Held beats Guard · Guard beats Quick'
    const moves=[0,1].map(s=>`${s?'BOT':'You'} · ${g.last[s*2+1]?'Held ':''}${kinds[g.last[2*s]]} (${g.initiative[s]})`)
    return `Beat ${g.beat} · ${moves[g.first]} first / ${moves[1-g.first]}${g.edge<2?' · '+(g.edge?'Your':'BOT')+' Gate −14':''}`
  }
  function battle(){
    const k=g.beat%4,p=W.card(g.cards[k]),c=C[p.id],en=g.energy[k]+W.relay(g,k)
    const summary=liveMoves(c)
    const pace=`<div class="paceRow"><small>PACE</small>
      <div id="pace" role="group" aria-label="Order pace">
        <button id="quick" aria-pressed="${!hold}">Quick +2 SPD</button>
        <button id="held" aria-pressed="${!!hold}">Held −2 SPD</button>
      </div><small>Guard has priority</small></div>`
    const actions=!g.hp[k]?btn('move-4','Pass',[8,4,0],true):
      btn('move-0','Strike',[8,0,hold])+btn('move-1','Guard',[8,1,0])+
      btn('move-2',g.cd[k]?'Skill · CD '+g.cd[k]:'Skill',[8,2,hold],false,g.cd[k])+
      btn('move-3',g.used[k]?'Ultimate used':'Ultimate · '+c.cost+'⚡',[8,3,hold],false,g.used[k]||en<c.cost)
    return `<section><div class="split"><h3>Counter BOT · ${g.gate[1]} Gate</h3><b>Round ${1+Math.floor(g.beat/4)} · Beat ${g.beat+1} / 12</b></div>
      ${team(1,false)}<div class="clash">${log()}</div>${team(0,false)}
      <div class="split"><h3>You · ${g.gate[0]} Gate</h3><small>${g.botLock==='0'.repeat(64)?'Waiting for BOT':'BOT ORDER COMMITTED'} · Slot ${k+1} · ${M.gifts[p.gift][0]}${W.relay(g,k)?' · +2⚡ relay':''}</small></div>
      ${g.hp[k]?pace:''}
      <nav class="movesLive" aria-label="Submit order">${actions}</nav>
      ${g.hp[k]?`<div class="moveNotes">
        <p><b>Skill · ${c.skill}</b> ${summary.skill}</p>
        <p><b>Ult · ${c.ult}</b> ${summary.ult}</p>
      </div>`:'<p>This beast has fallen. Pass to advance.</p>'}</section>`
  }
  function end(){
    const k=g.pieces.findIndex(x=>x[0]>57),p=W.card(g.cards[k]),receipt=state.receipt
    const link=(url,label)=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`
    const tally={L1:0,ER:0,callback:0}
    for(const r of state.steps)if(r.state==='read')tally[r.name==='callback'?'callback':r.network]++
    const live=state.mode==='DEVNET'
    const rows=state.steps.map(r=>`<li>${r.network} · ${r.name} · slot ${r.slot} <code>${state.mode==='DEVNET'&&r.link?link(r.link,r.signature):r.signature}</code></li>`)
    return `<section class="ritual"><small>${receipt?'L1 FINALIZED · KEEPER ISSUED':'ER FINISHED · L1 SETTLEMENT PENDING'}</small>
      <h2>${['Victory','Counter BOT wins','Draw'][g.winner]}</h2>
      <h3>${score(0)} — ${score(1)}</h3><p>HP + twice Gate · ${g.seq} actions</p>
      <strong class="receiptTotals">${live?'':'Simulated · '}${tally.L1} L1 · ${tally.ER} ER · ${tally.callback} VRF callback${tally.callback===1?'':'s'} · ${g.beat} beats</strong>
      <div class="trophy">${frame(p,'mini')}</div><b>${title(p)} · ${g.stars[k]}★</b>
      <code>${g.history}</code>
      ${receipt?'':btn('settle','Commit & seal Keeper',null,true)}
      ${live?`<nav>${link(address(W.P),'Program')}${link(state.deploy,'Deployment')}
        ${link(address(state.game),'Match PDA · '+short(state.game))}
        ${receipt?link(address(state.keeper),'Keeper PDA · '+short(state.keeper))+link(state.steps.find(r=>r.name==='keeper').link,'Keeper transaction'):''}</nav>`:'<small>SIMULATION · NO EXPLORER PROOF</small>'}
      <details id="transactions"><summary>Signatures · ${rows.length} · ${state.mode==='MOCK'?'Simulated RPC':'ER via devnet-as RPC'}</summary><ol>${rows.join('')}</ol></details></section>`
  }
  function render(){
    const scroll=$('offers')?.scrollTop||0
    const stage=!g?'join':!g.phase?'pack':g.phase===1?'draft':g.phase===2?'battle':state.receipt?'sealed':'final'
    if(panel.dataset.stage!==stage)window.scrollTo(0,0)
    panel.dataset.matchId=state.matchId;panel.dataset.stage=stage;panel.dataset.beat=g?.beat??0;panel.dataset.seq=g?.seq??0
    panel.innerHTML=!g?`<section class="ritual"><small>MYTHRUSH · SINGLE PLAYER VS COUNTER BOT</small>
      <h2>The Rollup Arena</h2><img src="assets/seal.png" alt="Sealed pact">
      <p>Open a MagicBlock VRF print, draft a team and play 12 beats on the Ephemeral Rollup. Settle on Solana devnet for a Keeper.</p>
      ${btn('join','Create match '+state.matchId,null,true)}
      <p>A temporary browser key signs your moves. Keep this tab open. No wallet needed.</p></section>`:
      !g.phase?seals():g.phase===1?market():g.phase===2?battle():end()
    revealed=false
    if($('offers'))$('offers').scrollTop=scroll
    if(g&&g.phase<3){
      const seconds=Math.min(g.expires,g.deadline||g.expires)
      const time=document.createElement('small');time.id='cutoff'
      time.textContent=`${g.phase?'Window':'Session'} closes ${new Date(seconds*1000).toISOString().slice(11,19)} UTC · ER Clock`
      panel.prepend(time)
    }
  }
  panel.addEventListener('click',e=>{
    const b=e.target.closest('button')
    if(!b||b.disabled||busy||failed)return
    if(b.id==='join')return run(async()=>{
      await session()
      badge('pulse','Signing seat authorization')
      const signature=await W.sign(privateKey,W.challenge(state.admin,state.game,player))
      accept(await api('join',{player,signature}))
    })
    if(b.id==='settle')return run(async()=>accept(await api('settle',{})))
    if(b.dataset.cmd)return run(()=>act(b.dataset.cmd.split(',').map(Number)))
    const [op,index]=b.id.split('-'),i=Number(index)
    if(op==='pick')pick=i
    if(op==='quick'||op==='held')hold=Number(op==='held')
    if(op==='swap'){
      if(swap>=0&&i!==swap)return run(()=>act([4,swap,i]))
      swap=swap===i?-1:i
    }
    render()
    if(op==='quick'||op==='held'||op==='pick')$(b.id).focus({preventScroll:true})
  })
  $('sync').onclick=()=>run(reconnect)
  window.addEventListener('offline',()=>{failed=true;panel.inert=true;badge('pulse','Offline · reconnect to resume')})
  run(reconnect)
})()
