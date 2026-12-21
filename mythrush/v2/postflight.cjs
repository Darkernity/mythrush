'use strict'
const fs=require('node:fs'),a=require('node:assert/strict'),crypto=require('node:crypto')
const S=require('./session')
const p='evidence-v2/',read=f=>fs.readFileSync(p+f),get=f=>JSON.parse(read(f)),sum=b=>crypto.hash('sha256',b)
const out={screens:0,pixels:0,views:[],snapshots:{},proof:{}}
const old=read('freeze/v1.sha256').toString().trim().split('\n')
for(const f of ['proof.js','proof.css','layout.js','cards.js']){
  const hash=old.find(l=>l.endsWith('  ./'+f)).slice(0,64)
  a.equal(sum(fs.readFileSync(f)),hash)
  out.proof[f]=hash
}
for(const tag of ['eval','eval-final',...Array.from({length:7},(_,j)=>'train'+(j+1))]){
  const prefix='balance/'+tag+'/'
  const lines=read(prefix+'frozen.sha256').toString().trim().split('\n')
  for(const line of lines){
    const file=line.slice(66),sha=line.slice(0,64)
    a.equal(sum(read(prefix+'source-'+file.replaceAll('/','-'))),sha)
    if(tag==='eval-final')a.equal(sum(fs.readFileSync(file)),sha)
  }
  out.snapshots[tag]=lines.length
}
const f=get('fxcheck.json')
a.deepEqual(f.errors,[]);a.equal(f.groups.length,16)
for(const group of f.groups){
  a.equal(group.results.length,8)
  a.deepEqual(group.before,group.after)
  for(const r of group.results){a.equal(r.pixels,0);a.equal(r.b6,r.page);out.pixels+=r.total}
}
for(const row of get('frozen.json'))a.equal(sum(fs.readFileSync('../fx-ult-b6/'+row.file)),row.expected)
const gallery=read('index.html').toString()
const perf=get('run-1/summary.json')
a.equal(perf.verdict,'PASS')
a.equal(perf.groups.length,17)
for(const [path,digest] of Object.entries(perf.hashes))a.equal(sum(fs.readFileSync(path)),digest,path)
for(const r of perf.groups){
  const raw=get('run-1/'+r.id+'.json')
  if(!['worldborn','chain'].includes(raw.scene))a.equal(raw.env.rims,8)
  a.deepEqual(raw.errors,[])
  a.deepEqual(require('./report.cjs').summary(raw),r)
}
out.performance={verdict:perf.verdict,groups:perf.groups.length,frames:perf.groups.reduce((n,r)=>n+r.frames,0),over33:perf.over33}
for(const v of ['desktop','mobile']){
  const log=get(v+'-walk.json'),film=get(v+'.mp4.json')
  a.deepEqual(log.errors,[]);a.deepEqual(film.errors,[])
  a.equal(sum(read(v+'.mp4')),film.sha256)
  a.equal(film.info.nb_read_frames,'951')
  a.equal(log.shots.length,25);a.equal(log.checks.length,25)
  a.equal(S.replay(read(v+'-match.bp3').toString()).head,log.head)
  for(const r of log.checks){
    a.equal(r.overflow,0);a.deepEqual(r.dups,[])
    if(!r.dialog)a.equal(r.primary.length,1)
  }
  const shots=get('review-index.json').filter(r=>r.src.startsWith(v+'-'))
  a.equal(shots.length,32)
  for(const {src,jpg,dim} of shots){
    a.ok(gallery.includes("['"+src.slice(v.length+1,-4)+"',"),src)
    const img=read(src)
    a.deepEqual([img.readUInt32BE(16),img.readUInt32BE(20)],dim)
    a.equal(read(jpg).readUInt16BE(0),0xffd8)
    out.screens++
  }
  out.views.push({v,beats:log.beats,clicks:log.log.length,errors:log.errors,primaryChecks:log.checks.length,frames:film.info.nb_read_frames})
}
a.equal(get('balance/comparison.json').different,0)
a.equal(get('balance/checks/summary.json').verdict,'PASS')
a.equal(get('rust.json').tested,40070)
a.equal(get('devnet-plan.json').preview.status,'PENDING')
a.deepEqual(get('browser-check.json').errors,[])
a.match(read('all-tests.tap').toString(),/# pass 141\n# fail 0/)
a.equal(sum(read('DESIGN.md')),read('preregister.sha256').toString().slice(0,64))
a.ok(fs.readFileSync('instance-sample/DESIGN.md').subarray(0,5380).equals(read('DESIGN.md')))
for(const filename of ['STATUS.md','PARITY.md','FX-LIST.md','NUMBERS.md',p+'README.md',p+'balance/REPORT.md']){
  const doc=fs.readFileSync(filename,'utf8').split('\n# Mythrush · Blitz v11')[0].split('\n# Mythrush 功能平价账')[0].split('\n# Mythrush · 22 兽')[0].split('\n# 逐兽数值核对')[0]
  for(const match of doc.matchAll(/\]\(([^)]+)\)/g)){
    const href=match[1].split('#')[0]
    if(href&&!href.includes('://'))a.ok(fs.existsSync(require('path').resolve(require('path').dirname(filename),href)),filename+' → '+href)
  }
}
for(const m of gallery.matchAll(/(?:href|src)="([^"$]+)"/g))a.ok(fs.existsSync(p+m[1]),m[1])
console.log(JSON.stringify({...out,verdict:'PASS'},null,2))
