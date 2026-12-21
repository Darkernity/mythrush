const {spawn} = require('node:child_process')
const fs = require('node:fs'), path = require('node:path')
const assert = require('node:assert/strict')
const dir = path.resolve(__dirname,'..'), root = path.dirname(dir), name = path.basename(dir)
const pause = ms=>new Promise(r=>setTimeout(r,ms))
const views = {desktop:[1440,900,1],mobile:[390,844,2]}
process.chdir(dir)
function save(file,data,pretty=true) {
  const raw = Buffer.isBuffer(data) || typeof data==='string' ? data : JSON.stringify(data,null,pretty?2:0)+'\n'
  fs.writeFileSync(file,raw)
  assert(fs.readFileSync(file).equals(Buffer.from(raw)),file)
}
async function run(fn) {
  const base='http://mythrush.test'
  const scratch=fs.mkdtempSync(path.join(dir,'.cdp-'))
  const flags=['--headless=new','--disable-crashpad-for-testing','--disable-breakpad','--no-sandbox','--no-zygote','--single-process','--in-process-gpu','--disable-dev-shm-usage','--disable-background-networking',
    '--disable-extensions','--disable-sync','--disable-component-update','--no-first-run','--no-default-browser-check',
    '--enable-unsafe-swiftshader','--remote-debugging-pipe','--user-data-dir='+scratch+'/profile','about:blank']
  const compat={}
  if (process.env.OFFLINE_IPC==='1') {
    const lib=path.join(scratch,'offline.so')
    require('node:child_process').execFileSync('cc',['-shared','-fPIC','-o',lib,'verify/offline.c','-ldl'],{stdio:'inherit',env:{...process.env,TMPDIR:scratch}})
    compat.LD_PRELOAD=lib
  }
  const child=spawn(process.env.CHROME||'chromium',flags,{stdio:['ignore','ignore','pipe','pipe','pipe'],
    env:{...process.env,...compat,HOME:scratch,TMPDIR:'/proc/self/cwd/'+path.basename(scratch),XDG_CONFIG_HOME:scratch,XDG_CACHE_HOME:scratch}})
  const resources=[],errors=[],warnings=[],queue=new Map()
  let id=0,sessionId,chunk='',stderr='',fatal,device
  for(const pipe of child.stdio.slice(3))pipe.on("error",e=>console.error(e.message,stderr))
  child.stderr.on('data',s=>stderr=(stderr+s).slice(-2400))
  child.stdio[4].setEncoding('utf8')
  child.stdio[4].on('data',s=>{
    const parts=(chunk+s).split('\0')
    chunk=parts.pop()
    for (const raw of parts) {
      const msg=JSON.parse(raw), p=msg.params
      if(msg.method==='Fetch.requestPaused'){
        const url=new URL(p.request.url),relative=decodeURIComponent(url.pathname).slice(1)
        const type={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
          '.woff2':'font/woff2','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp'}[path.extname(relative)]
        const file=path.resolve(root,relative)
        if(url.origin!==base||!file.startsWith(root+'/')||!type||!fs.existsSync(file)){
          errors.push('Unserved '+relative)
          send('Fetch.failRequest',{requestId:p.requestId,errorReason:'BlockedByClient'})
        }else{
          const bytes=fs.readFileSync(file)
          resources.push({relative,type,size:bytes.length})
          send('Fetch.fulfillRequest',{requestId:p.requestId,responseCode:200,
            responseHeaders:[{name:'Content-Type',value:type}],body:bytes.toString('base64')})
        }
      }
      if (msg.id) {queue.get(msg.id)?.(msg);queue.delete(msg.id)}
      if (msg.method==='Runtime.exceptionThrown') errors.push(p.exceptionDetails.exception?.description || p.exceptionDetails.text)
      if (msg.method==='Runtime.consoleAPICalled' && p.type==='error') errors.push(p.args.map(v=>v.value || v.description))
      if (msg.method==='Log.entryAdded' && p.entry.level==='error') errors.push(p.entry.text)
      if (msg.method==='Log.entryAdded' && p.entry.level==='warning') warnings.push(p.entry.text)
    }
  })
  function send(method,params={},context=sessionId) {
    if (fatal) return Promise.reject(fatal)
    return new Promise((resolve,reject)=>{
      const key=++id
      const timer=setTimeout(()=>{queue.delete(key);reject(Error(method+' timeout: '+stderr))},20000)
      queue.set(key,r=>{clearTimeout(timer);r.error?reject(Error(method+' '+r.error.message)):resolve(r.result)})
      child.stdio[3].write(JSON.stringify({id:key,method,params,sessionId:context})+'\0')
    })
  }
  const closed=new Promise(resolve=>child.once('exit',(code,sig)=>{
    fatal=Error('Chromium exit '+(sig||code)+' '+stderr)
    for(const cb of queue.values())cb({error:fatal})
    queue.clear();resolve()
  }))
  async function js(expression) {
    const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true})
    if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text)
    return r.result.value
  }
  async function until(expr,ms=20000) {
    for(let start=Date.now();Date.now()<start+ms;) {
      if(errors.length)throw Error(JSON.stringify(errors))
      if(await js(expr))return
      await pause(30)
    }
    throw Error('Timeout '+expr+' '+await js('document.body.innerText.slice(0,500)'))
  }
  async function go(view,query='',old=false) {
    const [width,height,deviceScaleFactor]=views[view] || view
    device={width,height,deviceScaleFactor,mobile:width===390}
    await send('Emulation.setDeviceMetricsOverride',device)
    await send('Emulation.setTouchEmulationEnabled',{enabled:device.mobile})
    const url=base+'/'+(old?'fx-ult-b6':name)+'/index.html?'+query
    const nav=await send('Page.navigate',{url})
    assert(!nav.errorText,nav.errorText)
    await until(old?'!!document.querySelector("#replay:enabled")':'window.mythrush?.ready')
  }
  async function coord(selector) {
    const point=await js(`(()=>{const el=document.querySelector(${JSON.stringify(selector)});const r=el.getBoundingClientRect();const x=r.x+r.width/2,y=r.y+r.height/2;return {x,y,width:r.width,height:r.height,visible:el.contains(document.elementFromPoint(x,y)),text:el.innerText.trim()||el.ariaLabel}})()`)
    assert(point.visible,selector+' '+JSON.stringify(point))
    return point
  }
  async function tap({x,y}) {
    if(device.mobile) {
      await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
      await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    }else {
      for (const type of ['mousePressed','mouseReleased']) await send('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1})
    }
  }
  async function click(sel) {
    const p=await coord(sel)
    await tap(p)
    return p
  }
  async function snap(file,format='png') {
    const opt={format,fromSurface:true}
    if(format==='jpeg')opt.quality=97
    const buf=Buffer.from((await send('Page.captureScreenshot',opt)).data,'base64')
    if(file)save(file,buf)
    return buf
  }
  try {
    const page=(await send('Target.getTargets')).targetInfos.find(t=>t.type==='page')
    sessionId=(await send('Target.attachToTarget',{targetId:page.targetId,flatten:true})).sessionId
    for (const domain of ['Page','Runtime','Log']) await send(domain+'.enable')
    await send('Fetch.enable',{patterns:[{urlPattern:'http*'}]})
    await fn({resources,send,go,js,until,errors,warnings,coord,tap,click,snap,flags:flags.filter(x=>!x.startsWith('--user-data-dir'))})
    assert.deepEqual(errors,[])
  } catch(e){console.error(e);throw e} finally {
    const expire=setTimeout(()=>child.kill('SIGKILL'),1500)
    await send('Browser.close',{},null).catch(()=>{})
    await closed;clearTimeout(expire)
    fs.rmSync(scratch,{recursive:true,force:true})
  }
}
module.exports={save,run,views,pause}
