'use strict'
const {execFileSync}=require('child_process'),fs=require('fs'),a=require('assert/strict')
const folder='evidence-v2/'
fs.mkdirSync(folder+'review',{recursive:true})
const rows=[]
for(const view of ['desktop','mobile']){
  const w=view==='desktop'?900:312
  const shots=fs.readdirSync(folder).filter(k=>k.startsWith(view+'-')&&k.endsWith('.png'))
  for(const src of shots){
    const jpg='review/'+src.replace('.png','.jpg')
    const png=fs.readFileSync(folder+src)
    const dim=[png.readUInt32BE(16),png.readUInt32BE(20)]
    a.deepEqual(dim,view==='desktop'?[1440,900]:[780,1688])
    execFileSync('ffmpeg',['-nostdin','-loglevel','error','-y','-i',folder+src,'-vf','scale='+w+':-1:flags=lanczos','-q:v','2','-pix_fmt','yuvj444p',folder+jpg],{stdio:'inherit'})
    rows.push({src,dim,jpg,w})
  }
}
fs.writeFileSync(folder+'review-index.json',JSON.stringify(rows,null,2))
console.log(rows.length)
