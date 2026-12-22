'use strict'
// Layer timing and the two ray textures follow the approved ui-rebuild sample.
// Everything except light and seal fragments stays on a fixed, pre-laid-out plane.
function packView({store,seed,button,print,icon,play,skip,enter,home,edge,lab}){
  const {P,C,rules}=Blitz,{tier,detail,short}=Rush
  const root=document.querySelector('#pack')
  const $=id=>document.getElementById(id)
  const on=(el,v)=>el.setAttribute('aria-hidden',String(!v))
  let choices=[],chosen,stepNo=0,ledger=[],state,rank,id,claimAt
  const book=()=>store.data.archive
  const label=(s,txt)=>`<span id="${s}" aria-hidden="true">${txt}</span>`
  function preparePack(){
    // Pre-layout only the choices and rarity layers. No advance inventory writes.
    let last=book()
    for(let k=0;k<4&&last.seals&&last.misses!==3;k++){
      last=Blitz.draw(last,seed+k)
      if(!last.misses)break
    }
    choices=P.pity(last,seed+last.pulls.length-book().pulls.length)
    stepNo=0
    root.innerHTML=`<header>${button('home','Back')}<div class="pity"><span class="pips"><i></i><i></i><i></i></span>
      <div class="stack">${[0,1,2,3].map(i=>label('pity'+i,i===3?'Core choice ready':'Core choice in '+(3-i))).join('')}</div></div>
      <small id="seals" class="stack">${Array.from({length:Math.min(6,book().seals+1)},(_,j)=>label("remaining"+(book().seals-j),(book().seals-j)+" left")).join("")}</small></header>
      <div id="light">${P.tiers.map((t,i)=>`<div id="light${i}" class="rays" style="--tone:${t.color}" aria-hidden="true"><div></div><img src="assets/rays${i}.png" alt=""><img src="assets/rays${i}.png" alt=""></div>`).join('')}</div>
      <div class="pane" id="closed">
        <h2 class="ornament">The Beast Within</h2>
        <div class="seal"><img class="piece left" src="assets/seal.png" alt="Sealed pact"><img class="piece right" src="assets/seal.png" alt=""><img class="seam" src="assets/fracture.png" alt=""></div>
      </div>
      <div class="pane" id="prizes">${P.pool.map(k=>C[k]).map(c=>`<div aria-hidden="true" class="prize" id="prize${c.id}" style="--tone:${tier(c.id).color}">
      ${print(c.id)}<div class="ribbon">${tier(c.id).name}<div>${icon('spark').repeat(1+P.roles[c.id].tier)}</div></div></div>`).join('')}
      <b id="new">New</b></div>
      <div class="pane" id="cores"><h2 class="ornament">Choose your core</h2><div class="hand">
      ${choices.map(k=>button('core-'+k,print(k)+`<small style="color:${tier(k).color}">${tier(k).name}</small>`,'core')).join('')}</div>
      <div class="stack">${choices.map(k=>label('role'+k,short(k)+' · '+detail(k,'Ultimate'))).join('')}</div></div>
      <div id="packActions">${button('proceed',`<span class="stack">${Object.entries({sealed:'Break the seal',opening:'Skip',done:'Build your team',...Object.fromEntries(choices.map(k=>['pick'+k,'Claim '+short(k)]))}).map(([k,v])=>label(k,v)).join('')}</span>`,'gold')}
      ${button('more','Open another')}${button('pick','Choose a core')}${lab?button('reset','Reset'):''}</div>`
    ledger=[...root.querySelectorAll('.prize')]
    if(!book().seals){enter();return}
    if(book().misses===3)choose(choices[0]);else set('sealed')
  }
  const stack=(el,key)=>{for(const e of el.children)on(e,e.id===key)}
  function set(value){
    state=value
    document.body.dataset.pack=state
    root.dataset.phase=state
    const a=book()
    stack($('pity0').parentNode,'pity'+a.misses)
    root.querySelectorAll('.pips i').forEach((el,i)=>el.classList.toggle('lit',a.misses>i))
    if(!$('remaining'+a.seals))$('seals').insertAdjacentHTML('beforeend',label('remaining'+a.seals,a.seals+' left'))
    stack($('seals'),'remaining'+a.seals)
    on($('closed'),['opening','sealed'].includes(state))
    on($('cores'),state==='choosing')
    on($('prizes'),['opening','done'].includes(state))
    on($('light'),['opening','done'].includes(state))
    on($('more'),state==='done'&&a.seals>0&&a.misses<3)
    on($('pick'),state==='done'&&a.seals>0&&a.misses===3)
    on($('home'),state!=='opening')
    stack($('proceed').firstChild,state==='choosing'?'pick'+chosen:state)
    claimAt=a.pulls.length
  }
  function choose(k){
    chosen=k
    for(const n of choices)$('core-'+n).setAttribute('aria-pressed',n===k)
    stack($('role'+chosen).parentNode,'role'+chosen)
    set('choosing')
  }
  function open(){
    const a=book(),pull=store.claim(seed+stepNo,a.misses===3?chosen:null,claimAt)
    stepNo++
    id=pull.id;rank=pull.tier
    on($('new'),!a.pulls.some(p=>p.id===id))
    for(const el of ledger)on(el,el.id==='prize'+id)
    stack($('light'),'light'+rank)
    set('opening')
    edge()
    const [glow,outer,inner]=$('light'+rank).children
    const left=root.querySelector('.left'),right=root.querySelector('.right'),crack=root.querySelector('.seam'),prize=$('prizes')
    const duration=rules.durations[rank]
    const light=(el,v,alpha,angle=0)=>{
      el.style.transform=`rotate(${angle}deg) scale(${v})`
      el.style.opacity=alpha
    }
    function draw(ms){
      const u=ms/duration,flash=[.16,.22,.31,.37][rank]
      const charge=Math.min(1,u/flash),swell=out(step(flash,flash+.19,u)),decay=smooth(step(flash+.14,1,u))
      const factor=[.36,.52,.81,1][rank]
      const burst=out(step(flash-.065,flash+.15,u))
      left.style.transform=`translateX(${-39*burst}%) rotate(${-12*burst}deg)`
      right.style.transform=`translateX(${46*burst}%) rotate(${16*burst}deg)`
      left.style.opacity=right.style.opacity=1-burst
      light(crack,1+.44*burst,charge**2*(1-burst))
      light(outer,.38+.36*charge+.37*swell-.12*decay,(.16+.84*charge-.2*decay)*factor,21*charge+11*swell)
      light(inner,.26+.55*charge+.41*swell,rank>1?.94*charge*(1-decay)*factor:0,-55*charge-20*swell)
      light(glow,.45+.53*charge+.29*swell-.13*decay,(.18+.82*charge-.45*decay)*factor)
      prize.style.opacity=u>=flash?1:0
      $('closed').style.opacity=u<flash?1:0
      if(ms===duration)set('done')
    }
    play(duration,draw)
  }
  function command(op){
    if(op==='home')return home()
    if(op==='proceed'){
      if(state==='opening')return skip()
      if(state==='done')return enter()
      return open()
    }
    if(op==='more')return open()
    if(op==='pick'){if(choices.join()!==P.pity(book(),seed+stepNo).join()){seed+=stepNo;return preparePack()}return choose(choices[0])}
    if(op.startsWith('core-'))return choose(+op.slice(5))
  }
  return {prepare:preparePack,command}
}
