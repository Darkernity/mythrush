'use strict'
// Layout stress test only. Use the game's own heading function and the real
// lineup styles, varying the text in all four slots without changing a match.
const {run, save} = require('./browser.cjs')
const {readFileSync} = require('node:fs')
const assert = require('node:assert/strict')
const source = readFileSync('app.js','utf8')
const markup = source.match(/^const icon=name=>.+$/m)[0] + '\n' +
  source.slice(source.indexOf('const icons='), source.indexOf('function board('))
function measure(heading) {
  const cells = Array.from(document.querySelectorAll('.enemy .intent'))
  const rows = []
  for (const {id} of Blitz.C) {
    const actions = ['Ultimate','Attack','Ward','Fallen',id===7||id===13?'Venom':'Skill']
    for (const action of actions) {
      for(const el of cells) el.innerHTML = heading(id,action)
      const rects = cells.map(el=>el.getBoundingClientRect())
      const gap = Math.min(...rects.slice(1).map((r,i)=>r.left-rects[i].right))
      const inset = Math.min(rects[0].left,innerWidth-rects.at(-1).right)
      const clearance = Math.min(...cells.map((el,i)=>el.parentElement.querySelector('.frame').getBoundingClientRect().top-rects[i].bottom))
      rows.push({id,action,label:cells[0].innerText,gap,inset,clearance})
    }
  }
  return {width:innerWidth,height:innerHeight,dock:document.querySelector('.dock').getBoundingClientRect().height,rows}
}
run(async({go,js,errors})=>{
  const groups=[]
  for(const v of ['desktop','mobile',[360,844,2],[320,844,2]]){
    await go(v,'lab=fx&id=0&inspect=1')
    const g=await js('(()=>{const {short}=Rush;'+markup+'\nreturn ('+measure+')(rivalHeading)})()')
    assert.equal(g.rows.length,22*5)
    assert.equal(g.dock,v==='desktop'?185:199)
    console.log(g.width, g.rows.reduce((a,r)=>r.gap<a.gap?r:a))
    for(const r of g.rows)assert(r.gap>0&&r.inset>0&&r.clearance>0,JSON.stringify(r))
    groups.push(g)
  }
  save('evidence/headings.json',{method:'CSS layout stress test. Same label on all four enemy cards in lab. Min adjacent gap, viewport inset and image clearance in CSS pixels. Fixed portrait height for varying widths. No game state changes.',groups,errors},false)
})
