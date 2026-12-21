'use strict'
const {run,save}=require('./browser.cjs')
run(async({go,js,send,click})=>{
 await go('mobile','lab=chain&seed=0&inspect=1')
 await send('Performance.enable')
 const get=async()=>{await js('mythrush.settle()');return (await send('Performance.getMetrics')).metrics.find(m=>m.name==='LayoutCount').value}
 const rows=[]
 for(const op of ['proceed','finish','more','finish','more','finish','pick','core-12','core-19','proceed','finish']){
   const before=await get()
   if(op==='finish')await js('studio.finish()')
   else await click('#'+op)
   const after=await get()
   rows.push({op,delta:after-before})
 }
 console.log(rows);save('evidence/layout-'+process.argv[2]+'.json',rows)
})
