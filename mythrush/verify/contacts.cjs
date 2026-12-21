'use strict'
const {run,save}=require('./browser.cjs'),assert=require('node:assert/strict')
const fs=require('fs'),{execFileSync}=require('child_process')
const {C}=require('../engine'),atlas=require('../atlas')
fs.mkdirSync('work',{recursive:true})
const dir='evidence/fx'
fs.mkdirSync(dir,{recursive:true})
const heroes=[0,1,4,5,13]
function ffmpeg(args){
  execFileSync('ffmpeg',['-y','-threads','1','-v','error',...args],{stdio:['ignore','inherit','inherit']})
}
function sheet(files,name,cols,w=576){
  const scale=w?'scale='+w+':'+Math.round(w*900/1440)+':flags=lanczos,':''
  files.forEach((f,j)=>fs.copyFileSync(f,'work/tile'+j+'.jpg'))
  const path=dir+'/'+name+'.jpg'
  ffmpeg(['-i','work/tile%d.jpg','-vf',scale+'tile='+cols+'x'+Math.ceil(files.length/cols)+':nb_frames='+files.length+':padding=3:margin=3:color=0x433729','-frames:v','1','-q:v','2',path])
  assert(fs.readFileSync(path).length>10000)
}
function detail(view,items){
  const crops=[],mobile=view==='mobile'
  const phases=['Origin','Flight','Contact','Reaction','Afterglow']
  for(const id of heroes){
    const row=items.find(r=>r.kind==='Ultimate'&&r.id===id)
    const code=String(id).padStart(2,'0')
    row.samples.forEach((ms,i)=>{
      const src='work/'+(mobile?'mobile-':'')+'Ultimate-'+code+'-'+ms+'.jpg'
      const dst='work/crop-'+view+'-'+code+'-'+i+'.jpg'
      const crop=mobile?'288:340:0:'+([766,470,108,108,108][i]):'320:282:238:'+([398,188,44,44,44][i])
      const title=code+'   '+phases[i]+'   /   '+ms+' ms'
      ffmpeg(['-i',src,'-vf','crop='+crop+',pad=iw:ih+32:0:32:0x0d1625,drawtext=font=DejaVuSans:fontsize=16:fontcolor=0xffda93:x=12:y=8:text='+title,'-frames:v','1','-q:v','1',dst])
      crops.push(dst)
    })
  }
  sheet(crops,'closeups-'+view,5,0)
}
run(async({go,js,click,snap,errors})=>{
  await go('desktop','lab=fx&id=0&inspect=1')
  const items=[]
  for(const kind of ['Strike','Skill','Ultimate']){
    const hits=[],stages=[]
    for(const card of C){
      const id=card.id,code=String(id).padStart(2,'0')
      await js(`studio.select(${id},'${kind}')`)
      await click('#demo')
      await js('mythrush.settle()')
      const spec=await js('mythrush.snapshot().fx')
      assert.equal(spec.id,id)
      assert.equal(spec.kind,kind)
      assert.equal(spec.duration,atlas[id].times[['Strike','Skill','Ultimate'].indexOf(kind)])
      const {hit,react,duration}=spec
      const frozen=kind==='Ultimate'&&[3,18,19,21].includes(id)
      const t=kind==='Ultimate'?[hit*.29,hit*.714,frozen?hit+10:react-12,react+95,duration*.838]:[react-4]
      const files=[]
      for(const n of t.map(Math.round)){
        await js('studio.at('+n+');mythrush.settle()')
        const file=`work/${kind}-${code}-${n}.jpg`
        await snap(file,'jpeg')
        files.push(file)
      }
      hits.push(files[kind==='Ultimate'?2:0])
      stages.push(...files)
      items.push({id,name:card.name,kind,samples:t.map(Math.round),...spec})
      if(id%6===5||id===21){
        const suffix=(id-id%6)+'-'+id
        sheet(hits.splice(0),kind+'-'+suffix,2,800)
        if(kind==='Ultimate')sheet(stages.splice(0),'phases-'+suffix,5,560)
      }
      console.log(kind,id)
    }
  }
  detail('desktop',items)
  await go('mobile','lab=fx&id=0&inspect=1')
  for(const id of heroes){
    await js('studio.select('+id+',"Ultimate")')
    await click('#demo')
    const spec=items.find(r=>r.kind==='Ultimate'&&r.id===id)
    const fx=await js('mythrush.snapshot().fx')
    for(const k of ['id','kind','hit','react','duration','numbers'])assert.deepEqual(fx[k],spec[k])
    for(const t of spec.samples){
      await js('studio.at('+t+');mythrush.settle()')
      await snap('work/mobile-Ultimate-'+String(id).padStart(2,'0')+'-'+t+'.jpg','jpeg')
    }
  }
  detail('mobile',items)
  save(dir+'/index.json',{items,closeups:{views:['desktop','mobile'],quality:'High',heroes},errors})
})

