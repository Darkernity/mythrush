'use strict'
const a=require('node:assert/strict'),{pathToFileURL}=require('node:url')
const {run,save}=require('../verify/browser.cjs')
run(async({go,js,click,send,until,errors,warnings})=>{
  await go('desktop','')
  await click('#play')
  await until('document.body.dataset.pack==="sealed"')
  await click('#proceed')
  await until('document.body.dataset.pack==="done"')
  const first=await js('mythrush.snapshot().archive.pulls[0]')
  await go('mobile','')
  await click('#collection')
  await until('document.body.dataset.view==="collection"')
  a.deepEqual(await js('mythrush.snapshot().archive.pulls[0]'),first)
  await click('#card-1')
  await until('!!document.querySelector("dialog[open] #pin")')
  const url=pathToFileURL(process.cwd()+'/evidence-v2/index.html').href
  await send('Page.navigate',{url})
  await until('!!document.querySelector("#grid figure")')
  const results=[]
  for(const v of ['mobile','desktop']){
    await js("document.querySelector('.choice').scrollIntoView({block:'center'})")
    await click('button[data-view="'+v+'"]')
    await until('document.querySelector("button[aria-pressed=true]").dataset.view==="'+v+'"')
    const data=await js(`(async()=>{
      const images=[...document.images]
      for(const img of images)img.loading='eager'
      await Promise.all([...images.map(i=>i.decode()),document.fonts.ready])
      return {view:document.querySelector('button[aria-pressed="true"]').dataset.view,images:images.length,overflow:document.documentElement.scrollWidth-innerWidth}
    })()`)
    a.deepEqual(data,{view:v,images:32,overflow:0})
    results.push(data)
  }
  a.deepEqual(errors,[])
  save('evidence-v2/gallery-check.json',{normalProfilePersistence:true,results,errors,warnings})
})
