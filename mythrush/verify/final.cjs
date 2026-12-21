'use strict'
// Read-only consistency check of the retained evidence. No timed runs or downloads.
const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto')
const {summary,table}=require('./report.cjs')
const read=f=>fs.readFileSync(f,'utf8'),sha=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')
const data=f=>JSON.parse(read('evidence/'+f+'.json'))
const status=read('STATUS.md')
for(const f of ['STATUS.md','FX-LIST.md','NUMBERS.md','PARITY.md','PROGRESS.md']){
 const md=read(f)
 for(const [,url] of md.matchAll(/\]\(([^)]+)\)/g)){
  if(url.startsWith('http'))continue
  assert(fs.existsSync(decodeURIComponent(url.split('?')[0])),url)
 }
}
assert.equal(read('evidence/before.sha256'),read('evidence/after.sha256'))
const originals=read('evidence/before.sha256').trim().split('\n')
assert.equal(originals.length,452)
for(const l of originals)assert.equal(sha('../'+l.slice(66)),l.slice(0,64))
assert.equal(data('frozen').length,80)
for(const r of data('frozen'))assert.equal(sha('../fx-ult-b6/'+r.file),r.expected)
assert.match(read('evidence/tests.tap'),/# tests 124\n# suites 0\n# pass 124\n# fail 0\n# cancelled 0\n# skipped 0/)
const {verified}=require('../adapter')
assert.equal(sha('layout.js'),sha('../inputs/chain-live-2026-12-16/client/layout.js'))
for(const v of ['desktop','mobile']){
 const proof=data(v+'-proof')
 assert.deepEqual(proof.errors,[])
 assert.deepEqual(proof.warnings,[])
 assert.equal(proof.end.turn.beat,1)
 assert.equal(proof.end.view,'battle')
 assert.equal(proof.end.archive.pulls.length,1)
 assert(proof.log.every(step=>step.edge.includes('DEMO SEED · VRF PENDING / ER PENDING')))
 assert(proof.log.some(step=>step.selector==='#proof'&&step.view==='proof'))
 assert(proof.log.some((step,i)=>step.selector==='#home'&&step.view==='title'&&proof.log[i-1].view==='proof'))
 assert.deepEqual(proof.shots.proof.links,Object.values(verified.explorer).map(href=>({href,target:'_blank',rel:'noopener noreferrer'})))
 assert(proof.shots.proof.text.includes(verified.label))
 for(const x of [verified.program,verified.match.pda,verified.pack.pda,verified.keeper.pda])assert(proof.shots.accounts.text.includes(x))
 for(const s of verified.signatures)assert(proof.shots.signatures.text.includes(s.signature))
 for(const name of ['title','proof','accounts','signatures']){
   const row=proof.shots[name],file='evidence/'+v+'-'+name+'.png'
   const png=fs.readFileSync(file),[width,height,scale]=v==='mobile'?[390,844,2]:[1440,900,1]
   assert.equal(sha(file),row.sha256,file)
   assert.equal(png.readUInt32BE(16),width*scale)
   assert.equal(png.readUInt32BE(20),height*scale)
   assert.deepEqual(row.page,[width,height])
   assert.deepEqual(row.primary,[name==='title'?'play':'home'])
   assert.deepEqual(row.missing,[])
   if(row.scroll)assert.equal(row.scroll.width,row.scroll.contentWidth)
   assert.doesNotMatch(row.text,/\bLIVE\b/)
 }
 console.log(v,'devnet proof, 4 screenshots, DEMO at beat',proof.end.turn.beat)
 const movie=data(v+'.mp4'),probe=data(v+'.probe').streams[0]
 assert.deepEqual(movie.info,probe)
 assert.equal(movie.title.text,'Devnet proof')
 assert(movie.title.visible&&movie.title.edge.includes('DEMO SEED · VRF PENDING / ER PENDING'))
 assert.equal(movie.samples[0],0)
 assert.equal(movie.log[0].tag,'title')
 assert.equal(movie.log[0].repeat,27)
 assert.equal(probe.r_frame_rate,'24/1')
 assert.equal(probe.codec_name,'h264')
 assert.equal(+probe.nb_read_frames,v==='mobile'?612:1024)
 assert.equal(movie.sha256,sha('evidence/'+v+'.mp4'))
 let n=0
 for(const shot of movie.log){
   assert.equal(shot.n,n)
   n+=shot.repeat
 }
 assert.equal(n,+probe.nb_read_frames)
 assert.deepEqual(movie.errors,[])
 const walk=data(v+'-walk')
 assert.deepEqual(walk.errors,[])
 assert.equal(walk.archive.actions.length,12)
 assert.equal(walk.archive.interventions.length,3)
 assert.equal(Object.keys(walk.checks).length,23)
 for(const [name,row] of Object.entries(walk.checks)){
   const png=fs.readFileSync('evidence/'+v+'-'+name+'.png')
   assert.equal(png.readUInt32BE(16),row.viewport[0]*row.viewport[2])
   assert.equal(png.readUInt32BE(20),row.viewport[1]*row.viewport[2])
   assert.deepEqual(row.page,row.viewport.slice(0,2))
   assert.equal(row.primary.length,1)
   assert.equal(row.outside.length+row.small.length+row.missing.length,0)
 }
 console.log(v,n,'frames',walk.log.length,'walk checkpoints')
}
const {readGhost}=require('../engine')
assert.deepEqual(readGhost(read('evidence/download.bp2.txt')),data('export').packet)
for(const f of ['export','site','slots','fx/index','fxcheck'])assert.deepEqual(data(f).errors,[])
assert.equal(data('slots').rows.length,132)
const headings=data('headings')
assert.deepEqual(headings.errors,[])
assert.deepEqual(headings.groups.map(g=>g.width),[1440,390,360,320])
for(const g of headings.groups){
 assert.equal(g.dock,g.width===1440?185:199)
 assert.equal(new Set(g.rows.map(r=>r.id)).size,22)
 assert.equal(g.rows.length,110)
 assert(g.rows.every(r=>r.gap>0 && r.inset>0 && r.clearance>0))
}
assert.equal(new Set(data('fx/index').items.map(y=>y.kind+y.id)).size,66)
const {items,closeups}=data('fx/index')
assert.deepEqual(closeups,{views:['desktop','mobile'],quality:'High',heroes:[0,1,4,5,13]})
assert.equal(items.reduce((n,s)=>n+s.samples.length,0),154)
assert.equal(fs.readdirSync('evidence/fx').filter(f=>f.endsWith('.jpg')).length,18)
const baseline=data('impact-before'),audit=data('impact')
assert.deepEqual(baseline.errors,[])
assert.deepEqual(audit.errors,[])
assert.equal(baseline.effects,sha('evidence/run-2/source/effects.js'))
assert.equal(audit.effects,sha('effects.js'))
assert.equal(audit.atlas,sha('assets/paint/impacts.webp'))
assert.equal(audit.rows.length,72)
assert.equal(baseline.rows.length,18)
const ids=items.filter(a=>a.kind==='Ultimate'&&![3,18,19,21].includes(a.id))
assert.equal(ids.length,18)
for(const item of ids){
 const previous=baseline.rows.find(r=>r.id===item.id)
 const coverage=r=>{
   const frame=r.samples.find(s=>s.ms===item.samples[2]).values[r.target]
   return frame.solid/frame.area
 }
 for(const view of ['desktop','mobile']){
   let high
   for(const quality of ['High','Low']){
     const r=audit.rows.find(s=>s.id===item.id&&s.view===view&&s.quality===quality)
     for(const k of ['hit','react','duration','numbers']){
       assert.deepEqual(r[k],item[k]);assert.deepEqual(previous[k],item[k])
     }
     assert.equal(r.counts.length,Math.floor(item.duration/5)+1)
     assert.equal(r.peak,Math.max(...r.counts,...r.samples.map(f=>f.calls)))
     assert.equal(r.target,previous.target)
     assert.equal(r.limit,quality==='High'?120:40)
     assert.deepEqual(r.samples.map(f=>f.ms),previous.samples.map(f=>f.ms))
     assert.equal(r.maxPlate,0)
     assert.equal(r.samples.length,9)
     assert(r.samples.every(f=>Object.values(f.values).every(v=>v.area>0&&v.solid/v.area<.5)))
     assert(coverage(r)>0&&coverage(r)<coverage(previous))
     if(quality==='High'){assert(r.peak<=120);high=r.peak}
     else assert(r.peak<=40&&r.peak<high)
   }
 }
}
const review=data('review-index')
assert.equal(fs.readdirSync('evidence/review').filter(f=>f.endsWith('.jpg')).length,72)
assert.equal(new Set(review.map(f=>f.file)).size,72)
for(const f of review){
 assert.equal(sha(f.source),f.original)
 assert.equal(sha(f.file),f.sha256)
 const bytes=fs.readFileSync(f.file),i=bytes.indexOf(Buffer.from([255,192]))
 assert(i>0)
 assert.equal(bytes.readUInt16BE(i+7),f.file.includes('/fx-')?1400:f.file.includes('/mobile-')?390:960)
}
const frames=data('fxcheck').groups.flatMap(g=>g.results)
assert.equal(frames.length,128)
assert(frames.every(f=>f.b6===f.page&&f.pixels===0))
assert.equal(frames.reduce((n,r)=>n+r.total,0),84283904)
const balance=data('balance')
for (const [k,first,wins] of [['before',6000,243],['after',6000,305],['fresh',16000,292]]){
 const g=balance[k].games
 assert.equal(g.length,720);assert(g.every(([s],i)=>s===first+i))
 assert.equal(g.filter(row=>row[1]===0).length,wins)
}
for(const n of [1,2,"polish"]){
 const dir='run-'+n,m=data(dir+'/summary'),base='evidence/'+dir+'/source/'
 const groups=m.groups.map(r=>summary(data(dir+'/'+r.id)))
 assert.equal(groups.length,17)
 assert.deepEqual(groups,m.groups)
 assert(status.includes(table(groups)))
 assert.equal(m.over33,groups.reduce((s,r)=>s+r.over33,0))
 assert.equal(m.verdict,groups.some(r=>r.failed.length)||m.over33>3?'FAIL':'PASS')
 assert.deepEqual(m.hashes,data(dir+'/plan').hashes)
 if(n===2){
   const changed=Object.keys(m.hashes).filter(f=>sha(f)!==m.hashes[f]).sort()
   assert.deepEqual(changed,['adapter.js','app.js','effects.js','index.html','style.css','verify/perf.cjs'])
   for(const file of changed)assert(fs.existsSync(base+file))
 }
 if(n==='polish'){
   const prev=data('run-2/summary')
   assert.deepEqual(m.matrix,prev.matrix)
   assert.deepEqual(m.flags,prev.flags)
   assert.equal(m.hashes['verify/report.cjs'],prev.hashes['verify/report.cjs'])
   assert.equal(m.hashes['assets/paint/impacts.webp'],audit.atlas)
   assert.equal(m.hashes['effects.js'],audit.effects)
   const heaviest=data('new-commands').filter(r=>!r.low).sort((a,b)=>b.integral-a.integral)[0]
   assert.equal(heaviest.id,6)
   for(const r of groups.filter(r=>r.id.includes('-Kunpeng-'))){
     const [view,,quality]=r.id.split('-')
     const lab=audit.rows.find(x=>x.id===6&&x.view===view&&x.quality===quality)
     assert.equal(r.calls,lab.peak)
   }
   for(const [file,digest] of Object.entries(m.hashes))assert.equal(sha(file),digest,file)
 }
 for(const [file,digest] of Object.entries(m.hashes)){
   assert.equal(sha(fs.existsSync(base+file)?base+file:file),digest,file)
 }
 console.log(dir,m.verdict,'over33',m.over33,'groups passed',groups.filter(r=>!r.failed.length).length)
}
console.log('Verified documents, 452 originals, both proof walks, game walks and films, 18 contact sheets, 72 lab audits, 72 review copies, 132 casts, 128 comparisons, 2160 games and all performance records.')

