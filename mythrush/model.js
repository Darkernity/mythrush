'use strict'
const Rush = (B=>{
  const {C,L,P,tuning:T,rules:R}=B
  const tier=id=>P.tiers[P.roles[id].tier]
  const art=id=>(id>=18?'../cards-new/':'../cards/')+C[id].file
  const short=id=>['Alpha','Fox King','Frostfang','Qinglong','Cerberus','Lion'][id]||C[id].name
  function profile(getStore,lab=false) {
    const key=lab?'mythrush.lab':'mythrush.v1'
    let store,raw,data,shared=false
    try{
      store=getStore()
      raw=store.getItem(key)
      const src=raw??(!lab&&store.getItem('blitz.static.1'))
      if(src && !lab){
        const {code,played,preference}=JSON.parse(src)
        data={...B.restore(src),code:typeof code==='string'?code:'',played:played>>>0,preference:preference??null}
      }
      shared=true
    }catch{}
    data??={book:L.seed(),archive:P.fresh(),code:'',played:0,preference:null}
    function save(){
      if(!shared)return
      try{
        if(store.getItem(key)!==raw)throw Error('Different tab')
        raw=JSON.stringify(data)
        store.setItem(key,raw)
        if(store.getItem(key)!==raw)throw Error('Write failed')
      }catch{shared=false}
    }
    function claim(seed,choice=null,expected=data.archive.pulls.length){
      if(data.archive.pulls.length!==expected)throw Error('Already opened')
      data.archive=B.draw(data.archive,seed,choice)
      save()
      return data.archive.pulls.at(-1)
    }
    function finish(g){
      if(g.phase!=='end'||g.saved)return
      g.saved=true
      const a=data.archive,bill=g.bills[0][0]
      const discovery=!bill.copies&&!a.discoveries.includes(bill.k)
      if(discovery)a.discoveries.push(bill.k)
      a.seals+=1+Number(discovery)
      g.earned=1+Number(discovery)
      for(const bills of g.bills)for(let s=0;s<2;s++)L.mark(data.book,bills[s].team.map(x=>x[0]),g.winner===s)
      data.played++
      data.code=B.ghost(g)
      save()
    }
    return {data,save,claim,finish,get shared(){return shared}}
  }
  // Shared text for the command dock, draft and collection.
  function detail(id,kind,u={},g=null){
    const speedMod=id===1?0:(u.card?.tempo||0)*(R.tempoPower||0)
    const c=C[id],a=c.power+([1,9,10,14].includes(id)?0:(u.stats?.skillDelta||0)+speedMod),b=c.finisher
    if(kind==='Pass')return 'Fallen. The opposing order still resolves.'
    if(kind==='Guard'&&R.riposte){
      const side=g?.sides[0],link=g?B.relay(side,g.beat%4).points:0
      const total=(u.shield||0)+R.guard+link+(u.card?.gift===1?8:0)+(side?.relics.includes(3)?6:0)
      return `Ward up to ${Math.min(40,total)} · Counter Quick ${R.riposte}, ultimate +${R.wardUlt}.`
    }
    if(kind==='Guard')return `Gain ${R.guard+(u.card?.gift===1?8:0)} shield and ${R.recover} energy. Clear bleed.`
    if(kind==='Strike'&&g&&R.riposte)return `${B.attack(g,g.sides[0].team,g.beat%4)} ATK${speedMod?' · speed '+(speedMod>0?'+':'')+speedMod:''} · +1 energy.`
    if(kind==='Strike')return `${g?B.attack(g,g.sides[0].team,g.beat%4):(u.stats?.atk??c.atk)} base damage. Gain ${R.recover} energy.`
    if(kind==='Skill')return [
      `${a} damage. Open first in slot 1 to cause bleed.`,`Copy an attack, base cap ${a}. Confuse.`,`${a} damage. Strip shields and expose.`,
      `${a} damage. Heal the weakest ally per element.`,`${a} damage and splash the next slot.`,`${a} base. Slot 4 hits harder and burns.`,
      `${a} damage. Store wind and optionally swap.`,`${a} damage. Poison can spread to neighbors.`,`${a} base. Punish stars and steal energy.`,
      `${a} base shield for all. Cleanse a poison or burn.`,`${a} shield plus a rear ward. Stronger at edges.`,`${a} base. Bind a rival in place next round.`,
      `${a} and burn. Stronger in a lit slot.`,`${a} plus poison. Hunt fire or higher stars.`,`Heal the weakest for ${a}+ and remove burn.`,
      `${a} base. Gain half the damage dealt to HP as shield.`,`${a} damage. Leap from dark to light to heal.`,`${a} base. Ember adds damage per dark ally.`,
      `${a} damage. Give the lane mate ${T.watchWard} shield.`,`${a} damage. Store water and block later heals.`,`${a} base. Cut a slower charge or steal the field.`,
      `${a} damage. Free an ally from control.`,
      `${a} damage. Mend 12 when at half health or less.`,`${a} damage and poison. The serpent bites the next slot for 8.`,
      `${a} damage. Free an ally from control.`,`${a} damage and leave a vortex.`
    ][id]
    return [
      `${b} base. Execute low HP to refund energy.`,`Reflect a single hit, base cap ${b}.`,`Hit both front slots for ${b} and freeze one.`,
      `${b} to all foes. Heal allies for ${T.rainHeal}.`,`Three bites for ${b} each. Punish shields.`,`${b} damage. Charged Brand can pierce the gate.`,
      `${b} + ${T.wind} per wind to all. Gain speed.`,`${b} to all plus ${T.venom} beats of poison.`,`${b} to all plus relic damage. Heal on kills.`,
      `Heal and shield all for ${b}. Weaken ultimates.`,`${b} shield for all. Counter and slow foes.`,`${b} to both front slots. Leave a vortex.`,
      `${b} base. Ignite a burning foe. Splash on kill.`,`${b} base. Add damage per poison stack.`,`Cleanse all and heal ${b}. Excess becomes shield.`,
      `Eat shields and energy. Deal ${b} plus shortages.`,`${b} to top attack. Paralyze and seek light.`,`Lane ${b} front. Dark targets take extra damage.`,
      `${b} damage. Give the lane mate ${T.cragsWard} shield.`,`${b} + ${T.breach} per water to all. Empty the reservoir.`,
      `Lane ${T.north[0]} / ${T.north[1]}. Cut charge or sweep the field.`,`${b} damage. Free each ally from one control.`,
      `${b} damage and burn. Stronger when nearly fallen.`,`${b} damage. Each poison stack adds 6, up to 18.`,
      `${b} damage. Heal the weakest ally for 18.`,`${b} to both front slots. Leave a vortex.`
    ][id]
  }
  const shieldTypes=['Guard','Shield','Field shield','Overflow','Sun Vault']
  function deltas(events){
    const result={}
    for(const e of events){
      const key=''+e.s+e.slot
      const add=(k,n)=>{if(n){const d=result[key]??={};d[k]=(d[k]||0)+n}}
      if(e.raw!==undefined){add('loss',e.amount);add('block',e.absorbed);add('gate',e.gate)}
      if(e.gate&&e.raw===undefined)add("gate",e.gate)
      if(e.type==="Heal")add('heal',e.amount)
      if(shieldTypes.includes(e.type))add('shield',e.amount)
      if(['Shatter','Devoured'].includes(e.type))add('strip',e.amount)
      if(e.type.startsWith('Cleanse'))add('clear',1)
    }
    return result
  }
  function windowOptions(g,j){
    if(g.phase!=='intervention')return []
    const u=g.sides[0].team[j],mate=g.sides[0].team[j^2]
    if(!B.alive(u))return []
    const a=['Bank']
    if(u.en>=R.aidFee){a.push('Cleanse');if(u.drag!==g.round&&mate.drag!==g.round)a.push('Swap')}
    return a
  }
  function scenes(log,frames){
    const sequence=[]
    function add(actor,from,to,after){
      const events=log.events.slice(from,to),numbers=deltas(events)
      if(actor&&!actor.skipped||Object.keys(numbers).length)
        sequence.push({actor,events,numbers,after,prior:frames[log.actors.indexOf(actor)]||log.before,i:log.i,round:log.round,n:log.n})
    }
    add(null,0,log.actors[0].from,frames[0])
    log.actors.forEach((actor,k)=>add(actor,actor.from,log.actors[k+1]?.from??log.tickStart,frames[k+1]))
    add(null,log.tickStart,log.events.length,frames[3])
    return sequence
  }
  return {art,short,detail,deltas,windowOptions,scenes,...(P?{tier,profile}:{})}
})(typeof module==='undefined'?Blitz:require('./engine'))
if(typeof module!=='undefined')module.exports=Rush
