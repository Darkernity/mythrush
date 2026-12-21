'use strict'
const {run,save,views}=require('../verify/browser.cjs')
const A=require('node:assert/strict')
const fs=require('node:fs')
const publish=process.argv.includes('--evidence'),dir='evidence-v2/'
run(async({go,js,click,errors,warnings,snap,until})=>{
  for(const v of publish?Object.keys(views):['mobile']){
    const log=[],shots=[],checks=[],shot=async name=>{
      if(!publish||shots.includes(name))return
      await js('Promise.all([...document.images].map(i=>i.decode())).then(mythrush.settle)')
      const audit=await js(`(()=>{
        const ids=[...document.querySelectorAll('[id]')].map(e=>e.id),dialog=document.querySelector('dialog[open]')
        const primary=[...(dialog||document).querySelectorAll('button.gold:enabled')].filter(el=>el.checkVisibility({visibilityProperty:true}))
        return {dups:ids.filter((x,i)=>ids.indexOf(x)!==i),status:document.querySelector('footer').innerText,
          primary:primary.map(el=>el.id),dialog:!!dialog,overflow:document.documentElement.scrollWidth-innerWidth}
      })()`)
      A.deepEqual(audit.dups,[],name)
      A.match(audit.status,/LOCAL DEMO.*LIVE \/ PROOF|DEVNET RECORD · READ ONLY/)
      A.ok(audit.primary.length<=1 && (audit.dialog||audit.primary.length===1),name)
      checks.push({name,...audit})
      await snap(dir+v+'-'+name+'.png')
      shots.push(name)
    }
    const hit=async id=>{
      const selector='#'+id
      await js(`document.querySelector("${selector}")?.scrollIntoView({block:'nearest'})`)
      await until(`!!document.querySelector("${selector}:enabled")`)
      log.push({id,...await click(selector)})
      await js('mythrush.settle()')
    }
    const view=async name=>until(`document.body.dataset.view==='${name}'`)
    const reveal=async()=>{
      await until('document.body.dataset.pack==="opening"')
      await hit('proceed');await until('document.body.dataset.pack==="done"')
    }
    if(publish){
      for(const [seed,tier] of [[0,'kindred'],[8,'portent'],[3,'cardinal'],[84760,'worldborn']]){
        await go(v,'lab=walk&seed='+seed);await hit('play');await hit('proceed')
        await reveal()
        A.equal(await js('MR2.tiers[mythrush.snapshot().archive.pulls[0].tier].toLowerCase()'),tier)
        await shot(tier)
      }
      await go(v,'lab=walk&seed=32')
      await hit('play')
      await hit('odds');await shot('odds');await hit('close')
      for(let j=0;j<4;j++){
        await hit(j?'more':'proceed');await reveal()
        if(j===2)await shot('pity')
      }
      await shot('guaranteed')
      await hit('home');await hit('collection');await shot('collection')
      await hit('card-4');await shot('instance');await hit('pin')
      await hit('home');await hit('play');await shot('carry')
    }
    await go(v,'lab=walk&seed=84760')
    await shot('title')
    if(publish){
      await hit('architecture');await shot('architecture')
      await hit('proof');await shot('proof');await hit('home')
    }
    await hit('play');await shot('seal')
    await hit('proceed');await reveal();await hit('proceed')
    await hit('draft');await hit('buy');await hit('ember');await shot('draft')
    await hit('lock')
    for(let r=1;r<=3;r++){
      await view('read')
      await shot(r===3?'boss':'read')
      await hit('ready')
      for(let i=0;i<4;i++){
        await view('battle')
        await shot('battle')
        if(i===0&&r===1)await hit('charge')
        if(await js('!!document.querySelector("#move-Ultimate:enabled")'))await hit('move-Ultimate')
        await hit('cast')
        if(publish&&!shots.includes('ultimate')&&await js('mythrush.snapshot().fx?.kind==="Ultimate"')){
          await until('mythrush.snapshot().fx?.shown===true')
          await shot('ultimate')
        }
        if(await js('!!document.querySelector("#skip")'))await hit('skip')
        if(i===1){await view('intervention');await shot('intervention');await hit('act')}
      }
      if(r!==3){
        await view('relic');await shot('relic')
        await hit('take');await shot('between');await hit('lock')
      }
    }
    await view('result')
    await until('mythrush.snapshot().shared');await shot('result');await hit('recap');await shot('review')
    await hit('ghost');await hit('verify')
    await until('document.querySelector("#parsed").innerText.includes("Replay matched")')
    await shot('ghost')
    const code=await js('document.querySelector("#code").value')
    const g=require('./session').replay(code)
    A.equal(g.beat,12)
    if(publish){
      save(dir+v+'-match.bp3',code)
      save(dir+v+'-walk.json',{v,log,shots,checks,head:g.head,beats:g.beat,errors,warnings})
    }
    console.log(v,g.head,g.beat,log.length,errors)
  }
})
