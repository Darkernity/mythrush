'use strict'
const CardFace=(()=>{
  const M=MR2
  function frame(c,size='mini'){return Metal.card(c,size,'../')}
  function stats(c){
    const m=M.stats(c),top=[M.stats({...c,misses:0,q:8,x:0,tempo:-2}).hp,M.stats({...c,misses:0,q:8,x:6}).atk,M.templates[c.id].speed+2]
    const lo=[M.stats({...c,misses:0,q:0,x:6,tempo:2}).hp,M.stats({...c,misses:0,q:0,x:0}).atk,M.templates[c.id].speed-2]
    return `<div class="rollBox" style="--tone:${Metal.tones[c.tier]}">
      <small>${M.templates[c.id].element} · #${c.serial} · ${M.source[c.source]}${c.misses===3?' · Guaranteed':''}</small>
      <h3>${M.templates[c.id].name}</h3><div class="rollTrack"><b>Roll ${c.q}/8</b><span>${Array.from({length:8},(_,i)=>'<i class="'+(i<c.q?'on':'')+'"></i>').join('')}</span></div>
      <div class="rollGrid">${[m.hp,m.atk,m.speed].map((x,i)=>`<div>${['HP','ATK','SPD'][i]}${top[i]===x?' <b>MAX</b>':''}<strong>${x}</strong>${lo[i]}–${top[i]}</div>`).join('')}</div>
      <small>Attack and speed trade against health.</small>
      <p><b>${M.gifts[c.gift][0]}</b> · ${M.gifts[c.gift][1]}</p>
      <p><b>${M.elements[c.link]} link</b> · Pair behind ${M.elements[c.link]}.</p>
      <strong>${c.source===2?'Pool':'Deploy '+m.carry+'g'} · ${m.stars}★ max${c.tier>1?' · Free draft swap':''}</strong></div>`
  }
  return {stats,frame}
})()
function packView({store,seed,button,icon,play,skip,enter,home,edge,lab,fail,measure}){
  const {M,rules}=Blitz,root=document.querySelector('#pack'),$=id=>document.getElementById(id)
  const on=(el,v)=>el.setAttribute('aria-hidden',String(!v))
  const stack=(el,key)=>{for(const e of el.children)on(e,e.id===key)}
  const book=()=>store.data.archive
  const label=(s,txt)=>`<span id="${s}" aria-hidden="true">${txt}</span>`
  let pending=[],stepNo,state,busy=false,mounted
  function preparePack(){
    let a={...book(),pulls:book().pulls.slice()}
    if(!a.seals)return enter()
    stepNo=0;pending=[]
    for(let j=0;j<Math.min(4,a.seals);j++){
      const r=BookV2.receipt(a,Digest.H('MR2/demo/'+seed+'/'+(a.pulls.length+1)))
      pending.push(r);a.pulls.push(r);a.misses=M.nextMiss(BookV2.decode(r))
    }
    // A retry may restore exactly the same sealed set. Reuse decoded artwork
    // only for an identical set, and reset the fracture and all visibility.
    const bundle=JSON.stringify([a.seals,pending])
    if(mounted===bundle){
      for(const el of root.querySelectorAll('#closed,.piece,.seam,#prizes'))el.removeAttribute('style')
      set('sealed')
      return
    }
    mounted=bundle
    const cards=pending.map(BookV2.decode)
    root.innerHTML=`<header>${button('home','Back','quiet')}<div class="pity"><span class="pips"><i></i><i></i><i></i></span>
      <div class="stack">${[0,1,2,3].map(i=>label('pity'+i,i===3?'Guaranteed · Q6+':'Low tiers '+i+' / 3')).join('')}</div></div>${button('odds','Odds','quiet')}</header>
      <div id="light">${Metal.tones.map((tone,i)=>`<div id="light${i}" class="rays" style="--tone:${tone}" aria-hidden="true"><div></div><img src="assets/rays${i}.png" alt=""><img src="assets/rays${i}.png" alt=""></div>`).join('')}</div>
      <div class="pane" id="closed">
        <h2 class="ornament">The Beast Within</h2>
        <div class="seal"><img class="piece left" src="assets/seal.png" alt="Sealed pact"><img class="piece right" src="assets/seal.png" alt=""><img class="seam" src="assets/fracture.png" alt=""></div>
        <p>After three low rolls, the next seal grants<br>Cardinal or Worldborn with a roll of 6–8.</p>
      </div>
      <div class="pane" id="prizes">${cards.map((c,j)=>`<div aria-hidden="true" class="prize" id="prize${j}" style="--tone:${Metal.tones[c.tier]}">
      <div class="portrait">${CardFace.frame(c,'heroPrint')}<div class="ribbon">${M.tiers[c.tier]}<div>${icon('spark').repeat(1+c.tier)}</div></div></div>${CardFace.stats(c)}</div>`).join('')}</div>
      <div id="packActions">${button('proceed',`<span class="stack">${Object.entries({sealed:'Break the seal',opening:'Skip',done:'Choose your carry'}).map(([k,v])=>label(k,v)).join('')}</span>`,'gold')}
      <nav>${button('carry','Draft now')}${button('more','Open another')}<small class="stack" id="seals">${Array.from({length:pending.length+1},(_,j)=>label("remaining"+(book().seals-j),(book().seals-j)+" left")).join('')}</small></nav>${['worldborn','chain'].includes(lab)?button('reset','Reset'):''}</div>`
    set('sealed')
  }
  function set(value){
    state=value;document.body.dataset.pack=state;root.dataset.phase=state
    const a=book()
    stack($('pity0').parentNode,'pity'+a.misses)
    root.querySelectorAll('.pips i').forEach((el,i)=>el.classList.toggle('lit',a.misses>i))
    stack($('seals'),'remaining'+a.seals)
    on($('closed'),state!=='done')
    on($('prizes'),state!=='sealed')
    on($('light'),state!=='sealed')
    on($('more'),state==='done'&&a.seals>0)
    on($('carry'),state==='sealed')
    on($('home'),state!=='opening')
    on($('odds'),state!=='opening')
    stack($('proceed').firstChild,state)
  }
  async function open(){
    if(busy)return
    busy=true
    let pull
    try{pull=await store.claim(pending[stepNo])}catch(e){fail(e.message);return}finally{busy=false}
    const began=performance.now(),rank=pull.tier
    stack($('prizes'),'prize'+stepNo++)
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
    measure(performance.now()-began)
  }
  function command(op){
    if(busy)return
    if(op==='home')return home()
    if(op==='carry')return enter()
    if(op==='proceed'){
      if(state==='opening')return skip()
      if(state==='done')return enter()
      return open()
    }
    if(op==='more'){
      if(stepNo>=pending.length)preparePack()
      return open()
    }
  }
  return {prepare:preparePack,command}
}
