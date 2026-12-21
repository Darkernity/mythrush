'use strict'
// Separate fresh desktop game. Browser download, read it back from disk, then paste into a new view.
const {run,save,pause}=require('./browser.cjs'),fs=require('node:fs'),path=require('node:path')
const B=require('../engine'),assert=require('node:assert/strict')
run(async({send,go,js,click,until,errors,snap})=>{
  const scratch=fs.mkdtempSync(path.resolve('evidence/bp2-check-'))
  await send('Page.setDownloadBehavior',{behavior:'allow',downloadPath:scratch})
  const clicks=[]
  const state=()=>js('mythrush.snapshot()')
  async function tap(id){
    const point=await click('#'+id)
    await pause(46)
    const x=await state()
    clicks.push({id,point,view:x.view,beat:x.turn?.beat})
  }
  await go('desktop','seed=53')
  await tap('play');await tap('proceed');await tap('proceed');await tap('proceed')
  for(const id of [19,18,6,3]){
    await tap('offer-'+id);await tap('buy')
  }
  await tap('lock')
  for(let n=0;n<65;n++){
    const s=await state()
    if(s.view==='result')break
    const op={read:'ready',casting:'skip',intervention:'act',relic:'take',between:'lock'}[s.view]
    if(op){await tap(op);continue}
    assert.equal(s.view,'battle')
    const m=await js('document.querySelector("#move-Ultimate:enabled")?.id||document.querySelector("#move-Skill:enabled")?.id')
    if(m)await tap(m)
    await tap('cast')
  }
  const end=await state()
  assert.equal(end.view,'result')
  await tap('recap');await tap('ghost')
  const expected=await js('document.querySelector("#code").value')
  await tap('export')
  const name=scratch+'/mythrush.bp2.txt'
  for(let t=0;t<80&&!fs.existsSync(name);t++)await pause(50)
  const value=fs.readFileSync(name,'utf8')
  assert.equal(value,expected)
  const packet=B.readGhost(value)
  assert.equal(packet.seed,end.seed)
  assert.equal(packet.actions.length,end.turn.beat)
  save('evidence/download.bp2.txt',value)
  await go('desktop','seed=21')
  await tap('ghost')
  await click('#code')
  await send('Input.dispatchKeyEvent',{type:'keyDown',key:'a',code:'KeyA',modifiers:2,commands:['selectAll']})
  await send('Input.dispatchKeyEvent',{type:'keyUp',key:'a',code:'KeyA',modifiers:2})
  await send('Input.insertText',{text:value})
  await tap('verify')
  await until('document.querySelector("#parsed")?.textContent.includes("Seed 53")')
  const rounds=await js('document.querySelectorAll("#parsed article").length')
  assert.equal(rounds,packet.teams[0].length)
  save('evidence/export.json',{seed:end.seed,turn:end.turn,clicks,rounds,bytes:Buffer.byteLength(value),packet,errors})
  fs.rmSync(scratch,{force:true,recursive:true})
  console.log('Export and paste',packet.actions.length,rounds,Buffer.byteLength(value))
})

