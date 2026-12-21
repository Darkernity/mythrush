'use strict'
const fs=require('node:fs'),assert=require('node:assert/strict')
const {save}=require('../verify/browser.cjs')
const peak=v=>Math.max(...v)
function stats(a){
  const v=[...a].sort((a,b)=>a-b)
  const q=k=>v[Math.ceil(v.length*k)-1]
  return {p95:q(.95),p99:q(.99),max:peak(v)}
}
function summary(g){
  const {rows,anchor,rounds,longTasks}=g
  const battle=!['worldborn','chain'].includes(g.scene),bar=rounds[2].first
  const measured=rows.slice(bar),warm=rows.slice(0,bar)
  const failed=[]
  const check=(condition,key)=>{if(!condition)failed.push(key)}
  check(rounds.length===7 && rounds[6].end===rows.length && bar===rounds[1].end,'rounds')
  for (const [i,row] of rows.entries()){
    const prev=i===0?anchor:rows[i-1].ts
    assert.equal(row.ts-prev,row.rafDelta)
    assert(row.rafDelta>0 && Number.isFinite(row.scriptMs))
  }
  const raf=stats(measured.map(f=>f.rafDelta)), script=stats(measured.map(f=>f.scriptMs))
  const draw=battle?stats(measured.filter(f=>f.paints).map(f=>f.drawMs)):'DOM/CSS (RAF + scriptMs + LayoutCount)'
  const long=measured.filter(f=>f.rafDelta>33.34)
  const over50=measured.filter(f=>f.rafDelta>50).length
  const count=measured.map(f=>f.drawImage+f.fillRect+f.otherCalls)
  const layout=rounds.slice(2).map(r=>r.after.LayoutCount-r.start.LayoutCount)
  const whole=rounds.slice(2).map(r=>r.after.LayoutCount-r.before.LayoutCount)
  const tasks=longTasks.filter(t=>t.start+t.duration>rows[bar-1].ts && t.duration>50)
  const limit=battle?(g.quality==='Low'?40:120):150
  const calls=peak(count)
  const {env}=g
  check(env.dpr===(g.view==='mobile'?2:1)&&env.viewport.join('x')===(g.view==='mobile'?'390x844':'1440x900'),'viewport')
  check(/HeadlessChrome\/156/.test(env.ua)&&/ANGLE.*Vulkan.*SwiftShader/i.test(env.renderer),'renderer')
  check(g.errors.length===0&&!env.missing.length&&!env.bitmapFallback.length,'decode / console')
  for(const r of rounds){
    const f=rows.slice(r.action,r.end)
    check(f.some(row=>row.ms===0)&&f.some(row=>row.ms===(battle?r.state.fx.duration:2100))&&f.at(-1).ms===null,'endpoints '+r.index)
    if(battle){
      const d=r.state.fx
      check(d.shown && r.state.lab==='done' && d.id===({Q:3,G:18,Y:19,B:21,Kunpeng:6})[g.scene] &&
        d.after.every((p,s)=>p.units.every((u,k)=>u[1]===r.hud[s][k])),'event / HUD '+r.index)
    }else{
      const v=r.state.archive
      check(r.state.shared && v.pulls.at(-1).q===8 && v.misses===0 && v.pulls.at(-1).tier===3 && r.state.phase==='done','reward '+r.index)
      if(g.scene==='chain')check(v.pulls.length===4 && v.pulls.at(-1).misses===3 && f.filter(t=>t.ms===780).length>=3 && v.pulls.slice(0,3).every(c=>c.tier===0),'chain '+r.index)
    }
  }
  check(raf.p95<=20,'RAF p95')
  check(raf.p99<=25,'RAF p99')
  check(raf.max<=42,'RAF max')
  check(long.length<=1 && long.length/measured.length<.005,'RAF >33.34')
  check(!long.some(f=>f.drawMs>5 || f.scriptMs>5),'slow callback on long RAF')
  check(!over50,'RAF >50')
  check(!tasks.length,'LongTask')
  check(peak(layout)<=2,'LayoutCount')
  check(script.p95<=(battle?2.5:4),'script p95')
  check(script.max<=(battle?8:10),'script max')
  check(calls<=limit,'Canvas commands')
  if(battle) {
    check(draw.p95<=2.5,'draw p95')
    check(draw.max<=8,'draw max')
  }
  return {id:g.id,mode:battle?'Hybrid (Canvas + DOM)':'DOM/CSS (RAF + scriptMs + LayoutCount)',warmFrames:warm.length,warmMax:peak(warm.map(f=>f.rafDelta)),
    frames:measured.length,draw,script,raf,over33:long.length,over50,long,tasks,layout,whole,calls,limit,
    verdict:failed.length?'FAIL':'PASS',failed}
}
const n=v=>v.toFixed(3), pair=m=>[m.p95,m.max].map(n).join(' / ')
function table(rows){
  return [
    '|组|预热 RAF max|正式帧|draw p95 / max|script p95 / max|RAF p95 / p99 / max|>33.34 / >50|峰值指令|LongTask|每轮 LayoutCount 增量|判定|',
    '|---|---:|---:|---|---|---|---:|---|---:|---|---|',
    ...rows.map(r=>'|'+[r.id,n(r.warmMax),r.frames,typeof r.draw==='string'?'DOM/CSS 合成':pair(r.draw),pair(r.script),
      [r.raf.p95,r.raf.p99,r.raf.max].map(n).join(' / '),r.over33+' / '+r.over50,typeof r.draw==='string'?'DOM/CSS':r.calls+' / '+r.limit,r.tasks.length,r.layout.join(' '),r.failed.length?'🔴 FAIL · '+r.failed.join(', '):'PASS'].join('|')+'|')].join('\n')
}
function report(dir,meta,groups,ended) {
  const totals=groups.reduce((n,g)=>n+g.over33,0)
  const complete=groups.length===17 && !!ended
  const verdict=complete?(groups.some(g=>g.failed.length)||totals>3?'FAIL':'PASS'):'MEASURING'
  const row={...meta,ended,verdict,over33:totals,groups}
  save(dir+'/summary.json',row)
  const notes=[
    '# '+meta.run+' · '+(verdict==='FAIL'?'🔴 ':'')+verdict,
    meta.started+' 至 '+(ended||'采集中')+' UTC。计时单位 ms。全套 >33.34 ms 共 '+totals+' 次，上限 3 次。最近秩分位，按未舍入值判门。',
    meta.cpu+' · '+meta.ua+' · '+meta.renderer,
    'Desktop 1440×900 @1，Mobile 390×844 @2。软件渲染结果不代表硬件 GPU 或真机表现。iOS/Android 真机与热降频未验。',
    table(groups),
    '战斗为 Hybrid (Canvas + DOM)，爆卡为 DOM/CSS (RAF + scriptMs + LayoutCount)。爆卡没有 Canvas 绘制，按 §2.5 计 RAF、整回调与事件、LongTask 和每次仪式的布局增量。原始帧的 paint 数与耗时只计特效绘制。逐组 JSON 保留完整时序、点击索引、视口、资源、CDP 指标、结算及所有异常帧。',
    '同一 CDP 会话串行加载。每组预热两次后连续计量五次，保留边界 Δ 和末次呈现，未截图、录制或开启 Tracing。Worldborn 用 84760 号演示流抽青龙，chain 用 32 号流连三低后直接取得 Q8 Worldborn，四次均等待 IndexedDB 事务完成。五选一已依新规则移除。窗口内的重置、选择和等待也纳入 RAF 与脚本统计。LayoutCount 取从施放或确认至末帧后两次 RAF 的差，chain 从首抽开始，整轮含准备期的差另存 whole。峰值指令为 drawImage + fillRect + 其他绘制，蒙版已含在 drawImage。'
  ]
  save(dir+'/REPORT.md',notes.join('\n\n')+'\n')
  return row
}
module.exports={summary,table,report}
if(require.main===module){
  for(const dir of process.argv.slice(2)){
    const doc=JSON.parse(fs.readFileSync(dir+'/summary.json'))
    const data=doc.groups.map(({id})=>summary(JSON.parse(fs.readFileSync(dir+'/'+id+'.json'))))
    assert.deepEqual(doc.groups,data)
    assert.equal(doc.over33,data.reduce((n,r)=>n+r.over33,0))
    assert.equal(doc.verdict,(doc.over33>3||data.some(x=>x.failed.length))?'FAIL':'PASS')
    console.log(dir,doc.verdict)
    console.log(table(data))
  }
}
