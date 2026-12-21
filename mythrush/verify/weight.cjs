'use strict'
// Static work count, separate from the timed run. Exercise the same drawing loop with a counting sink.
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict')
const {save}=require('./browser.cjs')
const width=1440,height=900
const sandbox={innerWidth:width,innerHeight:height,Atlas:require('../atlas'),console,document:{createElement:()=>({}),getElementById:()=>({})},parts:{},Blitz:require('../engine'),Rush:require('../model')}
vm.createContext(sandbox)
for(const p of ['../fx-ult-b6/stage.js','effects.js','theater.js'])vm.runInContext(fs.readFileSync(p,'utf8'),sandbox)
const fixture=vm.runInContext('Theater({}).fixture',sandbox)
const begin=vm.runInContext('Flourish.begin',sandbox)
const boxes={}
for(const s of [0,1])for(let j=0;j<4;j++)boxes[''+s+j]={x:170+j*240,y:s?90:436,w:146,h:190}
const results=[]
for(const low of [false,true])for(const item of sandbox.Atlas){
 if([3,18,19,21].includes(item.id))continue
 const e=fixture(item.id,'Ultimate').entry
 let n=0
 const ctx={setTransform(){},clearRect(){},save(){},restore(){},drawImage(){n++},scale(){},clip(){}}
 const work=begin({width,height,getContext:()=>ctx},boxes,e,low)
 let peak=0,integral=0
 for(let t=0;t<=work.end;t+=5){
   n=0;work.draw(t);assert.equal(n,work.calls)
   peak=Math.max(peak,n);integral+=n
 }
 results.push({id:item.id,name:sandbox.Blitz.C[item.id].name,low,peak,integral})
}
save('evidence/new-commands.json',results)
console.log(results.sort((a,b)=>b.peak-a.peak).slice(0,4))

