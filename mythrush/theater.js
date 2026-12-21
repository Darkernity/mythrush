'use strict'
// Adapter for the original B6 stage. Disable just the glyph renderer, not the dim or mask.
function Theater({print,icon,short}){
  const B=Blitz,$=id=>document.getElementById(id)
  const frozen={3:'Q',18:'G',19:'Y',21:'B'}
  const stage=$('stage'),casts=$('casts'),floating=$('floaters')
  const ink={loss:'−',heal:'+',shield:'Ward +',block:'Block ',gate:'Gate −',strip:'Ward −',clear:'Clear '}
  let before,active,entry,boxes={},drawCost,work,shown,cut,stageKey='',aids,stats
  const elem=(k)=>$('unit-'+k)
  async function init(){
    results=()=>{}
    for(const part of Object.values(parts))part.path='../fx-ult-b6/'+part.path
    await prepare()
    await Flourish.prepare()
  }
  function attach(start,quality){
    before=start
    low=quality==='Low'
    active=null;stageKey=''
    stage.hidden=false
    boxes={}
    for(const s of [0,1])for(let k=0;k<4;k++){
      const key=''+s+k,im=elem(key).querySelector('img'),b=im.getBoundingClientRect()
      const ratio=im.naturalWidth/im.naturalHeight||B.C[start[s].units[k][0]].width/B.C[start[s].units[k][0]].height
      const w=Math.min(b.width,b.height*ratio),h=w/ratio
      boxes[key]={x:b.left+(b.width-w)/2,y:b.top+(b.height-h)/2,w,h}
    }
  }
  function place(b){return `left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px`}
  function fit(key){
    const a=entry.actor,s=a?.s,j=entry.i
    const caster=''+s+j,enemy=''+a?.side+a?.slot
    // The ally is a real lane mate, then another living ally. No substitute card if none live.
    const ally=[j^2,0,1,2,3].find(k=>k!==j&&entry.prior[s]?.units[k][1]>0)
    const friend=ally===undefined?null:''+s+ally
    const mode=[key,caster,enemy,friend,innerWidth,innerHeight,low].join('/')
    if(mode===stageKey)return
    stageKey=mode
    bodyFocus(!!key)
    Object.assign(stage.style,{left:'0px',top:'0px',width:'100%',height:'100%'})
    casts.innerHTML=''
    aids={}
    if(key){
      act=friend?moves[key]:{...moves[key],split:null}
      portrait=innerHeight>innerWidth*1.16
      W=portrait?780:1280;H=portrait?1440:720
      scale=min(innerWidth/W,(innerHeight-(portrait?180:172))/H,1)
      const left=(innerWidth-W*scale)/2,top=portrait?44:48+(innerHeight-172-H*scale)/2
      Object.assign(stage.style,{left:left+'px',top:top+'px',width:W*scale+'px',height:H*scale+'px'})
      dpr=low?1:min(2,devicePixelRatio)
      const res=low?(portrait?1:.75):dpr
      canvas.width=Math.round(W*scale*res);canvas.height=Math.round(H*scale*res)
      sx=canvas.width/W;sy=canvas.height/H;c=canvas.getContext('2d');resetPose()
      dir='QY'.includes(key)?1:-1;reverse=false
      const x=n=>dir>0?n:W-n
      function slot(who,kind,cx,cy,w){
        const r=cards[kind],h=w*r.height/r.width,b={kind,x:x(cx)-w/2,y:cy-h/2,w,h}
        if(who){
          const [side,k]=who,u=entry.prior[side].units[k]
          const rect={x:b.x*scale,y:b.y*scale,w:w*scale,h:h*scale}
          aids[who]={...rect,x:left+rect.x,y:top+rect.y}
          casts.insertAdjacentHTML('beforeend',`<div style="${place(rect)}" class="focusCard ${side==='1'?'enemy':''}">
          <div class="stat"><b>${icon('life')}<span id="fh${who}">${u[1]}</span></b><em>${icon('rain')}<span id="fe${who}">${u[3]}</span></em></div>
          ${print(u[0])}</div>`)
        }
        return b
      }
      const target=dir>0?'N':'W'
      if(portrait){
        origin=slot(caster,key,.26*W,.24*H,.42*W)
        partner=slot(friend,act.ally,.185*W,.65*H,.27*W)
        victim=slot(enemy,target,.74*W,.56*H,.42*W)
      }else{
        origin=slot(caster,key,410,313,316)
        partner=slot(friend,act.ally,135,523,184)
        victim=slot(enemy,target,974,372,348)
      }
      src=point(origin,act.focus);dst=point(victim,'armor');aid=point(partner,'center')
      prepareTextures();prepareMask()
    }else{
      const ratio=low?.75:min(devicePixelRatio,2)
      canvas.width=Math.round(innerWidth*ratio);canvas.height=Math.round(innerHeight*ratio)
    }
  }
  function bodyFocus(enabled){
    document.body.classList.toggle('closeup',enabled)
  }
  function update(state){
    for(let s=0;s<2;s++){
      text('gate'+s,state[s].gate)
      state[s].units.forEach(([id,hp,shield,en],j)=>{
        const k=''+s+j,prior=before[s].units[j]
        text('hp'+k,hp);text('en'+k,en);text('fh'+k,hp);text('fe'+k,en)
        if(hp!==prior[1]||state===before||state===entry.prior){
          const bar=$('bar'+k)
          if(bar)bar.style.width=(hp*100/(prior[8]))+'%'
        }
        if(shield!==prior[2]||state===before)text('status'+k,shield?'Ward '+shield:'')
      })
    }
  }
  function text(k,t){const el=$(k);if(el&&el.textContent!==String(t))el.textContent=t}
  function counters(){
    let html='',other=[[],[]]
    for(const [k,d] of Object.entries(entry.numbers)){
      const msg=Object.entries(d).map(([name,v])=>`<b class="${name}">${ink[name]}${v}</b>`).join('')
      const box=active?aids[k]:boxes[k]
      if(!box){other[k[0]].push(`<span>${short(before[k[0]].units[k[1]][0])} ${msg}</span>`);continue}
      const x=box.x+box.w/2,y=box.y+box.h*.38
      html+=`<div class="pop" style="left:${x}px;top:${y}px;--pw:${box.w}px">${msg}</div>`
    }
    if(other.flat().length)html+=`<div class="sweep">${other.map((v,s)=>v.length?`<div>${s?'Rival':'You'} · ${v.join(' ')}</div>`:'').join('')}</div>`
    if(floating.innerHTML!==html)floating.innerHTML=html
    floating.style.opacity=0
  }
  function mount(e){
    const a=e.actor
    entry=e
    if(!stats||!stageKey)stats=Object.fromEntries(Object.keys(boxes).map(k=>[k,parseFloat($('bar'+k).style.width)/100]))
    active=a?.kind==='Ultimate'?frozen[a.id]:null
    fit(active)
    counters()
    const c0=B.C[a?.id]
    const title=a?(a.s?'Rival · ':'You · ')+short(a.id)+' · '+(a.kind==='Ultimate'?c0.ult:a.kind==='Skill'?c0.skill:a.kind):'Ongoing effects'
    text('moveTitle',title)
    text('moveLine',a?.interrupted?'Charge interrupted':a?.weather?`${a.weather.name} · ${a.weather.text}`:a?.kind??'Field and status damage')
    text('cue',a?short(a.id)+' · '+a.kind:'Ongoing effects')
    text('weather',a?.weather?.name||'')
    work=active?act:Flourish.begin(canvas,boxes,e,low)
    shown=cut=false
    return {duration:work.end,draw}
  }
  function reset(){update(entry.prior)}
  function draw(ms){
    const start=performance.now()
    if(active){
      const elapsed=ms-act.hit
      const t=!cut&&elapsed>=act.cut&&elapsed<act.stop?act.hit:ms
      cut||=t>=act.hit&&t<act.hit+act.cut
      paint(t)
    }else work.draw(ms)
    drawCost=performance.now()-start
    if(!shown&&ms>=work.react){shown=true;update(entry.after)}
    floating.style.opacity=shown?1-smooth(step(work.end*.82,work.end,ms)):0
    if(shown)floating.style.transform=`translateY(${-out(step(work.react,work.end,ms))*22}px)`
  }
  function close(){
    stage.hidden=true;casts.innerHTML='';floating.innerHTML='';bodyFocus(false)
    canvas.getContext('2d').clearRect(0,0,canvas.width*3,canvas.height*3)
    stats=work=active=null;stageKey=''
  }
  // Deterministic fixtures live only in ?lab=fx. Both sides still go through normalize + resolve.
  function fixture(id,kind){
    const g=B.create(Digest.H('MR2/lab/101'),'Counter'),key=frozen[id]
    const mate={Q:10,G:5,Y:3,B:9}[key]??(id===14?9:14)
    const rival=['G','B'].includes(key)?0:8
    const line=(...ids)=>[...new Set([...ids,1,6,17,2,4])].slice(0,4).map(k=>B.unit(g.cards[Market.index[k]],Market.index[k]))
    g.sides[0].team=line(id,id===1?9:2,mate,12)
    if(g.sides[0].team[2].id!==mate&&id!==mate)g.sides[0].team=line(id,1,mate,12)
    g.sides[1].team=line(rival,12,20,4)
    for(const p of g.sides)for(const u of p.team)u.hp-=22
    g.sides[0].team[0].en=B.C[id].cost
    if(id===19)g.sides[0].team[0].water=3
    if(id===6)g.sides[0].team[0].wind=3
    g.phase='battle';g.plan=B.normalize(g,1,{kind:'Strike',hold:true})
    const order=B.normalize(g,0,{kind}),scratch=B.copy(g),frames=[]
    const log=B.resolve(scratch,[order,g.plan],0,frames)
    const entry=Rush.scenes(log,frames).find(f=>f.actor?.s===0)
    return {entry,g,order,before:log.before}
  }
  const counts=()=>({drawMs:drawCost,paints:1,otherCalls:active?0:9,drawImage:active?imageCalls:work.calls,fillRect:active?fillCalls:0,masks:active?maskCalls:0})
  const snapshot=()=>work?{id:entry.actor?.id,kind:entry.actor?.kind,duration:work.end,hit:work.hit,react:work.react,
    shown,numbers:entry.numbers,after:entry.after,buffer:[canvas.width,canvas.height],labels:floating.textContent}:null
  return {init,attach,mount,close,reset,snapshot,counts,fixture}
}
