'use strict'
// Build review copies from the game captures and from decoded film sheets.
const fs=require('node:fs'),assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process'),{save}=require('./browser.cjs')
const sha=file=>require('node:crypto').createHash('sha256').update(fs.readFileSync(file)).digest('hex')
const dir='evidence/review',rows=[]
const staging=fs.mkdtempSync('evidence/preview-')
function copy(source,file,width){
 const dest=staging+'/'+file
 execFileSync('ffmpeg',['-nostdin','-v','error','-i',source,'-vf','scale='+width+':-1:flags=lanczos','-frames:v','1','-q:v','2','-pix_fmt','yuvj444p',dest],{stdio:'inherit'})
 const buf=fs.readFileSync(dest)
 const i=buf.indexOf(Buffer.from([255,192]))
 assert(i>=0)
 assert.equal(buf.readUInt16BE(i+7),width)
 rows.push({source,width,height:buf.readUInt16BE(i+5),original:sha(source),file:dir+'/'+file,sha256:sha(dest)})
}
for(const view of ['desktop','mobile']){
 for(const name of fs.readdirSync('evidence').filter(f=>f.startsWith(view+'-')&&f.endsWith('.png')))
   copy('evidence/'+name,name.replace('.png','.jpg'),view==='desktop'?960:390)
 copy('evidence/'+view+'-film.jpg','fx-'+view+'-film.jpg',1400)
}
for(const name of fs.readdirSync('evidence/fx').filter(f=>f.endsWith('.jpg')))
 copy('evidence/fx/'+name,'fx-'+name,1400)
assert.equal(rows.length,72)
// The independent review used a separate set of pre-polish JPEGs. Keep it
// intact, including its original ownership, under the same parent directory.
if(fs.existsSync(dir)&&!fs.existsSync(dir+'-neon'))fs.renameSync(dir,dir+'-neon')
if(!fs.existsSync(dir)){
 fs.chmodSync(staging,0o755)
 fs.renameSync(staging,dir)
}
else{
 for(const f of fs.readdirSync(staging))fs.renameSync(staging+'/'+f,dir+'/'+f)
 fs.rmdirSync(staging)
}
for(const row of rows)assert.equal(sha(row.file),row.sha256)
save('evidence/review-index.json',rows)
console.log('Verified',rows.length,'review copies')
