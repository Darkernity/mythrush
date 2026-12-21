'use strict'
// Run from mythrush/. Runner logs in this directory can still be changing.
const fs=require('node:fs'),crypto=require('node:crypto'),a=require('node:assert/strict')
function walk(dir){
  return fs.readdirSync(dir,{withFileTypes:true}).flatMap(x=>{
    const entry=dir+'/'+x.name
    if(dir==='.'&&(x.name==='SHA256SUMS'||x.name.startsWith('.')||/\.(log|nohup|err|start|end|rc)$/.test(x.name)||/^run-.*\.sh$/.test(x.name)))return []
    if(x.isDirectory())return walk(entry)
    a.ok(x.isFile(),entry)
    return [entry]
  })
}
a.ok(fs.existsSync('v2/manifest.cjs'))
const files=walk('.').sort()
const manifest=files.map(f=>crypto.hash('sha256',fs.readFileSync(f))+'  '+f+'\n').join('')
if(process.argv.includes('--write'))fs.writeFileSync('SHA256SUMS',manifest)
a.equal(fs.readFileSync('SHA256SUMS','utf8'),manifest)
console.log('SHA256SUMS',files.length,'entries verified')
