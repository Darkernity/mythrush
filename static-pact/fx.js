'use strict';
const FX=(()=>{
  const palette=[
    [.73,.24,'#ff5363','#9e192e'],[.64,.34,'#ff944a','#9652fa'],[.31,.38,'#84e6ff','#3761d3'],
    [.75,.28,'#50dcff','#3563da'],[.60,.30,'#b4fc74','#0a975b'],[.63,.29,'#ffc453','#e04c13'],
    [.68,.31,'#fbdb93','#3c9ac8'],[.73,.22,'#32eed5','#137d92'],[.34,.39,'#de80ff','#66249f'],
    [.68,.28,'#88ffd3','#ea86ac'],[.70,.37,'#42c5de','#1f628e'],[.52,.40,'#fa85b8','#663dba'],
    [.69,.20,'#ffab32','#d2250e'],[.43,.30,'#ef74ff','#6538c2'],[.36,.26,'#8ff8ff','#189bca'],
    [.50,.49,'#5bf99c','#ab792a'],[.66,.20,'#bce9ff','#5969eb'],[.28,.55,'#ffd065','#cd6416'],
    [.49,.34,'#ffd073','#995227'],[.54,.41,'#74efe6','#126897'],
    [.50,.36,'#95ffdf','#6054c2'],[.5,.39,'#ffe5ad','#3374be']
  ];
  function duration(kind){return {Skill:1050,Ultimate:1620,Strike:550,Guard:480,Reveal:1700,Aim:900,Pass:0}[kind]}

  const sky=document.querySelector('#sky'),storm=document.querySelector('#storm');
  const ctx=storm.getContext('2d',{willReadFrequently:true}),background=sky.getContext('2d',{alpha:false,willReadFrequently:true});
  const {cos,sin,PI,abs,floor,max,min,pow,sqrt}=Math,TAU=2*PI;
  const clamp=x=>min(1,max(0,x)),lerp=(a,b,t)=>a+(b-a)*t;
  const ramp=(x,a,b)=>clamp((x-a)/(b-a)),smooth=x=>x*x*(3-2*x);
  let W,H,D,tiny,low,particles,limit,ctxTime=0,plate,mistTexture,bloom,marble;
  const stats={peak:0,particles:0,limit:160};
  function rand(n){let x=Math.imul(n^0x5df48e83,0x45d9f3b);x=Math.imul(x^(x>>>16),0x45d9f3b);return ((x^(x>>>16))>>>0)/4294967296}
  const sample=Float32Array.from({length:16384},(_,k)=>rand(k));
  const at=(x,y)=>sample[(x&127)+((y&127)<<7)];
  function noise(x,y){
    const i=floor(x),j=floor(y),a=smooth(x-i),b=smooth(y-j);
    return lerp(lerp(at(i,j),at(i+1,j),a),lerp(at(i,j+1),at(i+1,j+1),a),b)
  }
  function fbm(x,y){
    let v=0,a=.48;
    for(let i=0;i<7;i++){
      v+=a*noise(x,y);
      const nx=1.76*x-.98*y+24;
      y=.98*x+1.76*y+12;x=nx;a*=.54
    }
    return v
  }
  function surface(w,h){
    const el=document.createElement('canvas');el.width=w;el.height=h;return el
  }
  function color(hex,alpha=1){return hex+Math.round(clamp(alpha)*255).toString(16).padStart(2,'0')}
  function gradient(c,x,y,r,tone,a){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color(tone,a));g.addColorStop(.3,color(tone,a*.48));g.addColorStop(1,color(tone,0));return g
  }
  function glow(x,y,r,tone,a=1,c=ctx){
    if(r<.4||a<.002)return;
    c.fillStyle=gradient(c,x,y,r,tone,a);c.fillRect(x-r,y-r,r*2,r*2)
  }
  function stroke(points,tone,w=1,a=1,c=ctx,fill=false){
    if(!points.length||a<=0)return;
    c.beginPath();c.moveTo(...points[0]);
    for(let i=1;i<points.length;i++)c.lineTo(...points[i]);
    if(fill){c.fillStyle=typeof tone==='string'?color(tone,a):tone;c.fill()}
    else{c.strokeStyle=typeof tone==='string'?color(tone,a):tone;c.lineWidth=max(.2,w);c.stroke()}
  }
  function oval(x,y,r,h,col,a,w=0,tilt=0,c=ctx){
    if(r<=0||h<=0||a<=0)return;
    c.beginPath();c.ellipse(x,y,r,h,tilt,0,TAU);
    if(w){c.lineWidth=w;c.strokeStyle=color(col,a);c.stroke()}
    else{c.fillStyle=typeof col==='string'?color(col,a):col;c.fill()}
  }
  function haze(){
    const el=surface(512,256),p=el.getContext('2d'),im=p.createImageData(el.width,el.height),d=im.data;
    for(let y=0;y<256;y++)for(let x=0;x<512;x++){
      const u=x/256-1,v=y/128-1,k=(y*512+x)*4;
      const f=fbm(u*3+13+noise(u*2,v*2),v*4+22+u*u*.9);
      const a=clamp(3*f-1.1-u*u-v*v);
      d[k]=d[k+1]=d[k+2]=255;d[k+3]=floor(a*(75+170*f))
    }
    p.putImageData(im,0,0);return el
  }
  const fogCache=new Map();
  function smoke(x,y,w,h,tone,a,angle=0){
    if(a<=.001)return;
    let tex=fogCache.get(tone);
    if(!tex){
      tex=surface(512,256);const c=tex.getContext('2d',{willReadFrequently:true});
      c.drawImage(mistTexture,0,0);c.globalCompositeOperation='source-in';c.fillStyle=tone;c.fillRect(0,0,512,256);
      if(fogCache.size>18)fogCache.delete(fogCache.keys().next().value);fogCache.set(tone,tex)
    }
    ctx.save();ctx.globalAlpha*=clamp(a);ctx.translate(x,y);if(!tiny&&!low)ctx.rotate(angle);ctx.drawImage(tex,-w/2,-h/2,w,h);ctx.restore()
  }
  // Bake a ridged cloud bank, stepped mountain silhouettes and broken sea
  // reflections once per viewport. No image data is sampled from the cards.
  function landscape(){
    const w=min(1280,W),h=min(H,860),el=surface(w,h),p=el.getContext('2d'),im=p.createImageData(w,h),d=im.data;
    const y0=.65;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      let u=x/w-.5,v=y/h,k=(y*w+x)*4,light=clamp(1-abs(u)*1.8);
      const sea=v>y0;
      if(sea)v=2*y0-v;
      const a=u*5.5+1,b=v*6-1.6*u*u,drift=noise(a*.8+13,b);
      const f=fbm(a+drift,b*1.4+drift*.25);
      const ridge=pow(clamp(1-abs(f-.54)*4),3);
      const rim=clamp(1-abs(v-.57)*1.95)*(.25+light*.75);
      const glint=sea?pow(noise(16*u,y*.9),3):0;
      const lum=(rim*(.4+1.8*f*f)+ridge*.19*rim+.06*f)*(sea?.33:.94);
      const grit=(rand(k)-.5)*5;
      d[k]=6+lum*45+rim*rim*30+grit+glint*26;
      d[k+1]=13+lum*98+grit+glint*48;
      d[k+2]=26+lum*123+grit+glint*52;d[k+3]=255
    }
    p.putImageData(im,0,0);
    const ox=w*.56,oy=h*.4,rad=min(w,h)*.118;
    glow(ox,oy,rad*2.5,'#8bdbff',.33,p);
    oval(ox,oy,rad,rad,'#c6f1ef',.27,0,0,p);
    oval(ox+rad*.12,oy-rad*.05,rad*.94,rad*.94,'#153552',.65,0,0,p);
    // A fixed star texture, independent from the per-frame particles.
    for(let i=1;i<470;i++){
      const x=rand(i+744)*w,y=rand(i+811)*h*.52,r=rand(i+900);
      oval(x,y,r,r,'#defaff',r*.76,0,0,p);
      if(r>.96)glow(x,y,6,'#9be0ff',.55,p)
    }
    for(let z=0;z<5;z++){
      const yBase=h*(.53+.056*z),a=z/5;
      for(let x=0;x<w;x++){
        const u=x/w,v=abs(u-.5)*2,rough=fbm(u*8,70+z*3);
        const edge=yBase-h*(.06+v*v*.23)*(rough*1.2+.2)-h*max(0,rough-.55)*.48;
        const tint=clamp(1.4-rough*.65-z*.22);
        p.fillStyle='rgb('+[6+tint*20,18+tint*42,34+tint*55].map(Math.floor).join(',')+')';
        p.fillRect(x,edge,1,yBase+h*.038-edge);
        p.fillStyle=color('#8fd2df',(rand(x*18+z)*.24)*tint);p.fillRect(x,edge,1,2+rand(x*4+z)*9);
      }
    }
    for(let i=0;i<2550;i++){
      const x=w*rand(i*6+10),z=rand(i*6+11),y=h*(.787+z*.213),r=rand(i*6+12);
      p.fillStyle=color('#82e6e4',pow(r,4)*.36*(1-z));p.fillRect(x,y,r*14+1,.6+r)
    }
    const vignette=p.createRadialGradient(w/2,h*.43,w*.07,w/2,h*.42,max(w,h)*.7);
    vignette.addColorStop(0,'#04122327');vignette.addColorStop(1,'#030913ee');p.fillStyle=vignette;p.fillRect(0,0,w,h);
    return el
  }
  // Turbulent brush grain is composited into the emissive paint only.
  function grain(){
    const el=surface(480,480),p=el.getContext('2d'),im=p.createImageData(480,480);
    for(let x=0;x<480;x++)for(let y=0;y<480;y++){
      const j=(x+y*480)*4,f=fbm(x/31,y/26),v=clamp((f-.21)*1.79+rand(j+14)*.26-.14);
      const p=pow(v,1.8)*255;
      im.data[j]=im.data[j+1]=im.data[j+2]=p;
      im.data[j+3]=110+rand(j)*95
    }
    p.putImageData(im,0,0);
    return el
  }
  function finish(){
    if(low)return;
    ctx.save();
    ctx.globalCompositeOperation='source-atop';
    ctx.globalAlpha=.33;
    if(!tiny)ctx.drawImage(marble,0,0,W,H);
    const half=bloom.getContext('2d',{willReadFrequently:true});
    half.globalCompositeOperation='copy';half.imageSmoothingEnabled=false;
    half.drawImage(storm,0,0,bloom.width,bloom.height);
    ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.56;
    ctx.drawImage(bloom,0,0,W,H);
    ctx.restore()
  }
  function resize(isLow){
    low=isLow;
    const dpr=min(1.5,devicePixelRatio||1);
    // Only the translucent FX buffer is resolution-limited. Prints, HUD and
    // landscape stay on their original layers, all coordinates in CSS pixels.
    const cap=low?405000:750000;
    const scale=min(dpr,sqrt(cap/(innerWidth*innerHeight)));
    const rebuild=W!==innerWidth||H!==innerHeight||sky.width!==Math.round(innerWidth*dpr);
    if(!rebuild&&D===scale)return;
    W=innerWidth;H=innerHeight;D=scale;tiny=W<=820;
    storm.width=Math.round(W*D);storm.height=Math.round(H*D);
    ctx.setTransform(storm.width/W,0,0,storm.height/H,0,0);
    ctx.lineJoin='round';ctx.lineCap='round';
    if(!rebuild)return;
    sky.width=Math.round(W*dpr);sky.height=Math.round(H*dpr);
    background.setTransform(dpr,0,0,dpr,0,0);
    if(!mistTexture){mistTexture=haze();marble=grain();mountain(true);mountain(false)}
    bloom=surface(Math.ceil(W/13),Math.ceil(H/13));
    plate=landscape();background.drawImage(plate,0,0,W,H)
  }
  function each(count,fn){
    const n=min(limit-particles,low?Math.ceil(count*.38):count);
    for(let i=0;i<n;i++)fn(i,n);particles+=n
  }
  function spray(x,y,r,t,col,n=42,vertical=0){
    each(n,i=>{
      const a=rand(i+111)*TAU,q=rand(i*2+204),dt=(t*1.4+q*.78)%1;
      const reach=r*(.28+q)*dt,X=x+cos(a)*reach,Y=y+(sin(a)+vertical)*reach+dt*dt*r*.24;
      const f=sin(dt*PI);
      stroke([[X,Y],[X+cos(a)*(1+q*r*.06),Y+(sin(a)+vertical)*q*r*.06]],q>.76?'#fff8d1':col,1+q,f*.94);
      if(q>.76&&!low)glow(X,Y,8,col,f*.87)
    })
  }
  function rain(t,col,n,dir=.19){
    each(n,i=>{
      const r=rand(i+200),y=H*((rand(i+401)+t*(1.25+r))%1),x=(W+H*dir)*rand(i+84)-y*dir;
      const len=(r*r*36+9)*(tiny?.55:1);
      stroke([[x,y],[x-dir*len,y+len]],col,r+.45,.25+.48*r)
    })
  }
  function ignite(path,col,w=2,intensity=1){
    if(!low){stroke(path,col,w*9,.07*intensity);stroke(path,col,w*4,.27*intensity)}
    stroke(path,col,w*1.95,.8*intensity);stroke(path,'#fffdeb',w*.78,intensity)
  }
  function bolt(x,y,b,v,col,w,seed,depth=2){
    const n=low?12:24,size=Math.hypot(b-x,v-y),path=[];
    for(let k=0;k<=n;k++){
      const r=k/n,f=sin(r*PI),q=(noise(k*.37,seed+31)-.5)*.36+(rand(k+seed*41)-.5)*.11;
      const X=lerp(x,b,r)+q*(v-y)*f,Y=lerp(y,v,r)-q*(b-x)*f;
      path.push([X,Y]);
      if(depth>0&&k>1&&k<n-2&&k%7===3){
        const dx=rand(k+seed)*2-1;
        bolt(X,Y,X+(b-x)*.16+size*.24*dx,Y+(v-y)*.24+size*.11*dx,col,w*.49,seed+k*4,low?0:depth-1)
      }
    }
    ignite(path,col,w,.9)
  }
  function shine(x,y,r,col){
    glow(x,y,r,col,.87);glow(x,y,r*.25,'#fffadd',.91);
    oval(x,y,r*1.1,r*.013,'#fff8db',.9);oval(x,y,r*.018,r*.5,'#fdf8de',.94)
  }
  function arc(x,y,r,h,col,t,width,tilt=0,start=0,len=TAU){
    const path=[];
    for(let j=0;j<=68;j++){
      const a=start+len*j/68,ro=1+.025*sin(a*9+t*13)+.015*cos(a*19-t*19);
      const U=r*ro*cos(a),V=h*ro*sin(a);
      path.push([x+U*cos(tilt)-V*sin(tilt),y+U*sin(tilt)+V*cos(tilt)])
    }
    ignite(path,col,width,.72)
  }
  function ribbon(ax,ay,bx,by,bow,width,col,t,seed=0){
    const dx=bx-ax,dy=by-ay,d=max(1,Math.hypot(dx,dy)),cx=-dy/d,cy=dx/d;
    const n=low?4:tiny?6:10;
    for(let k=0;k<n;k++){
      const path=[];
      for(let j=0;j<=38;j++){
        const p=j/38,f=sin(p*PI),off=f*(bow+width*((k/n-.5)*1.55+sin(p*12+seed+k*.4-t*8)*.45+noise(p*17,k+seed)*.3));
        path.push([ax+dx*p+cx*off,ay+dy*p+cy*off])
      }
      if(!k)ignite(path,col,max(.7,width*.07));
      else stroke(path,k===1?'#fff4cc':col,k===1?1:width*.22,k===1?.94:.38)
    }
  }
  function shard(x,y,len,w,a,col,feather=false){
    ctx.save();ctx.translate(x,y);ctx.rotate(a);
    const p=[[0,-len],[w*.63,-len*.55],[w*.58,0],[-w*.42,0],[-w*.74,-len*.35]];
    const g=ctx.createLinearGradient(-w,0,w*.5,-len);
    for(const [i,z] of ['#071d34',col,'#fffcea'].entries())g.addColorStop(i/2,z);
    stroke(p,g,1,1,ctx,true);
    stroke([p[0],[0,0],p[3]],'#ffffff',.7,.75);
    stroke([p[0],p[1],p[2]],col,1,.98);
    if(feather)for(let k=1;k<9;k+=tiny?2:1){
      const f=k/10;
      for(const d of [-1,1])stroke([[0,-f*len],[d*w*.7*sin(f*PI),-f*len-len*.22]],k%2?col:'#fff9ce',.9,.87)
    }
    ctx.restore()
  }


  function chain(x,y,b,v,t,col){
    const a=Math.atan2(v-y,b-x),size=Math.hypot(v-y,b-x),n=max(1,floor(size/15));
    for(let i=0;i<n;i++){
      const k=(i+t*2)%n/n,X=lerp(x,b,k),Y=lerp(y,v,k);
      oval(X,Y,10,i%2?4:2,'#091713',1,5,a);
      oval(X,Y,10,i%2?4:2,'#7e9c95',.87,2,a);
      oval(X,Y-1,9,i%2?3:1,col,.77,.9,a)
    }
  }
  function crack(x,y,r,col,seed){
    for(let k=0;k<7;k++){
      const a=k*TAU/7+rand(k+seed)*.6,L=r*(.3+rand(k+33)*.9);
      const path=[[x,y]];
      for(let j=1;j<=6;j++){
        const f=a+rand(k+13*j+seed)*.4;
        path.push([x+cos(f)*L*j/6,y+sin(f)*L*j/6])
      }
      stroke(path,'#031020',3,.86);stroke(path,col,1.2,.9)
    }
  }
  function shoulder(r,to){
    const x=r.left+r.width/2,y=r.top+r.height*.46;
    const dx=to.x-x,dy=to.y-y;
    const k=max(abs(dx)/(r.width*.5+7),abs(dy)/(r.height*.5+8),.001);
    return {x:x+dx/k,y:y+dy/k}
  }
  // A stationary, chiselled ridge. Cache the mineral faces, never the artwork.
  const stone=new Map();
  function mountain(snow){
    if(stone.has(snow))return stone.get(snow);
    const w=640,h=220,el=surface(w,h),p=el.getContext('2d'),im=p.createImageData(w,h),d=im.data;
    const peaks=[];
    for(let x=0;x<w;x++){
      const q=x/w,s=abs(q-.5);
      peaks[x]=h*(.64-(snow?.32:.49)*Math.exp(-s*s*21)-.38*(fbm(q*11,snow?7:63)-.5)-.14*sin(q*18+.8)**6-.09*noise(q*59,83)-.029*noise(x*.44,29))
    }
    for(let x=0;x<w;x++)for(let y=max(0,floor(peaks[x]));y<h;y++){
      const index=(y*w+x)*4,q=x/w,v=y/h,z=(y-peaks[x])/h;
      const tilt=.31*sin(q*29+v*2),f=fbm(q*31+v*tilt*10,13+v*4.1);
      const shoulder=noise(q*86+v*tilt*19,v*9.11);
      const facing=clamp(f*2.15+shoulder*.61-1.19);
      const ice=clamp(1-z*3+f*2-1.3);
      const grit=rand(index)*.14;
      const sun=clamp(.1+facing*.62+grit+ice*.68)*(1-z*.9);
      const rgb=snow?[12+sun*147,27+sun*171,54+sun*161]:[24+sun*184,17+sun*126,29+sun*43];
      for(let i=0;i<3;i++)d[index+i]=rgb[i];
      d[index+3]=clamp((1-v)*5)*clamp((.51-abs(q-.5))*12)*255
    }
    p.putImageData(im,0,0);
    stone.set(snow,el);return el
  }
  function ridge(x,y,w,h,snow){
    const terrain=mountain(snow);ctx.drawImage(terrain,x-w*.5,y-h*.5,w,h)
  }
  // Swept vanes, unequal edges and a bright, broken central shaft.
  function plume(x,y,len,angle,phase){
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    const edge=ctx.createLinearGradient(0,-len*.12,len*.3,len*.17);
    ['#fff4ac','#bf5c19','#faaf43','#fff8bd','#825023'].forEach((tone,i)=>edge.addColorStop(i/4,tone));
    const quill=[];
    for(let i=0;i<=18;i++){
      const u=i/18,bend=len*.145*u*u;
      quill.push([u*len,bend]);
      if(i>=17)continue;
      const span=len*.118*pow(sin((u+.025)*PI),.68);
      for(const side of [-1,1]){
        const w=span*(side===1?.72:1)*(rand(i+27)>.92?.6:1);
        const path=[[u*len,bend],[(u+.09)*len,bend+w*side*.76],[(u+.18*(1-u))*len,bend+w*side]];
        stroke(path,edge,len*.043);stroke(path,i%4===0?'#ffdd84':'#fff9db',.65,.61)
      }
    }
    stroke(quill,'#873600',2.2);stroke(quill,'#fff8b2',1.2);
    if(!low)glow(len,len*.145,len*.22,'#ffac35',phase);
    ctx.restore()
  }
  function goldFront({X,Y,R,bx,by,t,slant,grow,ult,reveal}){
    const broad=ult||reveal,w=broad?max(W*.72,R*3.1):R*2.37;
    const foot=Y+R*.37;
    glow(X,Y-R*.42,R*1.42,'#f09126',.77);
    ridge(X,Y-R*.11,w,R*1.78,false);
    if(broad)for(const s of [-1,1])ridge(X+s*R*1.34,Y+R*.28,w*.65,R*1.6,false);
    // Gold follows the fault lines uphill. Thin offshoots break away as ore.
    for(let k=0;k<(low?5:10);k++){
      const path=[],m=(k%2?1:-1),off=(.16+k*.076)*m;
      for(let j=0;j<=32;j++){
        const u=j/32*grow,q=noise(j*.27,k*9);
        const x=X+R*(off*(1-u*.83)+.16*(q-.5)+sin(k+u*9)*.043);
        const y=foot+R*(.32*rand(k+12)-u*(.93+.24*rand(k)));
        path.push([x,y])
      }
      stroke(path,'#3f2013',4,.85);ignite(path,k%2?'#f8a028':'#ffcb5a',1.2,.87);
      if(!low&&k%2===0)shine(...path.at(-1),R*.084,'#ffe4a7')
    }
    smoke(X,foot,R*3.3,R*.57,'#b76a33',.93,-.1);
    const count=low?4:broad?13:8;
    for(let i=0;i<count;i++){
      const p=(i+.5)/count,z=2*p-1;
      const fly=smooth(ramp(t,.12+p*.13,.6+p*.16));
      const side=reveal?(i%2?1:-1):slant;
      const x=reveal?X+side*R*(.37+.76*fly):lerp(X-side*R*.68,bx-side*R*.25,fly);
      const y=reveal?Y+R*(z-.29):lerp(Y+R*.11,by,fly)+R*(.93*z-.46)*sin(fly*PI);
      const a=side===1?0:PI;
      const len=R*(.26+rand(i+821)*.28);
      plume(x,y,len,a+side*(z*.61+.27*(fly-.6)),fly)
    }
    each(broad?66:38,i=>{
      const u=(t*1.57+rand(i+119))%1,y=foot-R*rand(i+191)*u*1.71;
      const x=X+R*((rand(i+321)-.5)*1.8+slant*u*u*.43);
      const r=(rand(i+44)+.25)*2.5;
      oval(x,y,r,r*.52,i%3?'#ffe497':'#e69224',sin(PI*u),0,u*9)
    });
    if(ult)for(let i=0;i<5;i++)plume(W*((i*.29+t*.75)%1),H*(.1+rand(i+501)*.78),R*.54,-.7+sin(t*4+i),.88)
  }
  function reservoir({X,Y,R,bx,by,t,slant,grow,ult,reveal}){
    const flood=smooth(ramp(t,.26,.64)),wide=ult||reveal;
    const y=Y+R*.43,w=wide?max(R*1.5,W*.51):R*1.21;
    glow(X,y,w*.98,'#db7331',.72*(1-flood));
    smoke(X,y,w*2,R*.74,'#824124',.84*(1-.67*flood),.03);
    // Desiccated plates part before any water arrives.
    for(let i=-4;i<5;i++)for(let j=0;j<(low?2:4);j++){
      const path=[],x=X+i*R*.244+R*.121*(j%2)+R*.04*rand(i*5+j),base=y+R*(j*.115-.095);
      for(let k=0;k<=6;k++){
        const a=k*PI/3+.52+.48*(rand(57*i+13*j+k%6)-.5);
        path.push([x+R*(.108+.074*rand(k%6+13*i+6*j))*cos(a),base+R*(.081*sin(a)+.038*rand(i*55+k%6))])
      }
      stroke(path,'#39231d',1,.89-flood*.55,ctx,true);stroke(path,'#efa45d',1.1,.81-flood*.63);
      if(i%2)crack(x,base,R*.11*(1-flood*.38),'#9b5720',i*17+j)
    }
    const rim=Y-R*(.16+grow*.61),opening=.24+flood*.63;
    for(const side of [-1,1]){
      const x=X+R*side*opening;
      const path=[[x,y],[x+side*R*.32,y-R*.18],[x+side*R*.54,rim],[x+side*R*.32,rim+R*.19],[x,rim+R*.04]];
      stroke(path,'#26303b',1,.94,ctx,true);stroke(path,'#fcb961',1.5,.89);
      smoke(x,rim+R*.28,R*1.62,R*.84,'#1576a3',.84,side*.57)
    }
    // A broad hanging pool becomes falling parallel cataracts, then a foaming bore.
    const sections=low?19:43;
    ctx.save();
    ctx.lineCap='butt';ctx.lineJoin='bevel';
    const curtain=ctx.createLinearGradient(0,rim,0,y);
    curtain.addColorStop(0,'#195470');curtain.addColorStop(.42,'#0c839f');curtain.addColorStop(.98,'#124467');
    const half=opening*R;
    stroke([[X-half,rim],[X+half,rim],[X+half*1.17,rim+(y-rim)*flood],[X-half*1.17,rim+(y-rim)*flood]],curtain,1,1,ctx,true);
    smoke(X,rim,half*3.9,R*.55,'#7ad7de',.87,-.08);
    for(let k=0;k<sections;k++){
      const u=k/(sections-1),q=u-.5;
      const x=X+q*R*opening*2.17,z=rand(k+764),start=rim+R*(.071*sin(u*14+5*t)+z*.085+.06*sin(u*21-6*t));
      const length=(y-start)*clamp(.07+flood*1.42-.5*z)*(.88+.17*z),fall=ctx.createLinearGradient(0,start,0,start+length+1);
      fall.addColorStop(0,'#b5fbeaa0');fall.addColorStop(.21,z>.64?'#87f8ffab':'#2198bdcc');fall.addColorStop(.77,'#1751769c');fall.addColorStop(1,'#c7fffb80');
      const trail=[];
      for(let j=0;j<=13;j++){
        const f=j/13;
        trail.push([x+R*(.18*q*f+.021*sin(u*34+f*7-t*12)),start+length*f])
      }
      stroke(trail,fall,R*(1+z*2.4)*opening/sections);
      const idx=floor(((z+2.7*t)%1)*9);
      stroke(trail.slice(idx,idx+4),k%3?'#83e8f5':'#faffe2',.54+1.16*z,.72)
    }
    ctx.restore();
    for(let i=0;i<7;i++){
      const x=X+half*(i-3)/3;
      smoke(x,rim+R*.06,R*.72,R*.55,'#61c6d0',.78,.12*i);
      smoke(x,y-R*.05,R*.91,R*.61,'#c2fbff',.97*flood,-i*.29)
    }
    if(flood>.3)each(28,i=>{
      const u=(t*2.7+rand(i+433))%1,x=X+half*(rand(i+522)-.5)*2.27;
      const y0=y-R*(.05+.28*sin(u*PI)*rand(i+71));
      oval(x,y0,1.86,2.86,'#d8fffb',.87*sin(PI*u))
    });
    const surge=smooth(ramp(t,.39,.78));
    if(surge>0){
      for(let j=0;j<(wide?3:1);j++){
        const q=clamp(surge*1.14-.21*j),target=reveal?X+(j%2?-1:1)*w:bx;
        const cx=lerp(X,target,q),cy=lerp(y,by,q)-R*.19*j;
        // A forward curling sheet with a ragged lip and a dark undercut.
        const size=R*(.34+.65*q),front=[];
        for(let k=0;k<37;k++){
          const u=k/36,a=u*3.7;
          const crest=noise(k*.37,8*t+j)*.12;
          front.push([cx+size*slant*(-.45+.87*u+.23*sin(a)),cy+size*(.31-.69*u-.21*sin(a*1.83)+crest)])
        }
        const trough=front.map(([x,y],k)=>[x-size*slant*(.24+.54*sin(k/36*PI)),y+size*.27]);
        const film=ctx.createLinearGradient(cx,cy-size*.54,cx,cy+size*.43);
        ['#ceeae4c0','#0d94b3d5','#082942e6','#0c678177'].forEach((v,k)=>film.addColorStop(k/3,v));
        stroke(front.concat(trough.slice().reverse()),film,1,1,ctx,true);
        for(let m=1;m<(low?4:10);m++){
          const u=m/11;
          const foam=front.map(([x,y],k)=>[lerp(x,trough[k][0],u),lerp(y,trough[k][1],u)+size*.09*noise(m,k*.39+t*9)]);
          stroke(foam,m%3?'#a3fdff':'#e8fbf4',.6+rand(m),.65-u*.48)
        }
        stroke(front,'#85ced6',3.1,.7);stroke(front,'#edfffb',1.2,.94);
        for(let k=2;k<37;k+=low?11:6)smoke(...front[k],R*.58,R*.39,k%3?'#96e3f7':'#ffffff',.87,-q);
        smoke(cx-size*.13*slant,cy,R*1.14,R*.7,'#6dd1e6',.72,-q)
      }
      spray(lerp(X,bx,surge),lerp(y,by,surge),R*.87,t,'#aef4ff',55,-1.03)
    }
    if(wide&&t>.34)rain(t,'#c3fff9',68,.08)
  }
  function polarWind({X,Y,R,bx,by,t,slant,ult,reveal}){
    const wide=ult||reveal,span=wide?W:R*2.89;
    const floorY=Y+R*.27;
    // Distinct green lower rim and violet folds trailing up into the north.
    for(let j=0;j<(low?1:3);j++){
      const n=low?54:126,base=[];
      const veil=ctx.createLinearGradient(0,Y-1.55*R,0,Y+.22*R);
      veil.addColorStop(0,'#4237de00');veil.addColorStop(.37,'#9860ff66');
      veil.addColorStop(.64,'#35d4c566');veil.addColorStop(1,'#9affdfa3');
      for(let k=0;k<n;k++){
        const u=k/n,x=X+(u-.5)*span;
        const a=8*u+3.2*t+j*.43;
        const y=Y-R*(.36+sin(a)*.21+.12*sin(a*2.7)+j*.129+.18*sin(u*PI));
        const top=y-R*(.57+.9*noise(u*27,j+4*t)),lean=R*.16*sin(a*.51);
        base.push([x,y]);
        stroke([[x,y],[x+lean*.54,(top+y)*.5],[x+lean,top]],veil,span/n*1.32);
        if(k%2===0)stroke([[x,y],[x+lean*.46,(top+y)*.5]],'#87ffca',1,.1+rand(k)*.28)
      }
      stroke(base,'#68ffc9',4,.22);stroke(base,'#83ffed',1.4,.71)
    }
    ridge(X,floorY,wide?W:R*3,R*1.4,true);
    smoke(X,floorY,span,R*.58,'#b1e2ff',.76,.05);
    // Compress lee-side eddies into long horizontal streaks.
    for(let i=0;i<(low?5:11);i++){
      const p=[],z=rand(i+613),v=(t*1.77+z)%1;
      for(let k=0;k<50;k++){
        const u=k/49,m=6*u+z*13-t*7;
        const x=X+slant*span*((u-.5)*.78+.69*(v-.5));
        const y=Y+R*(.81*z-.38+.29*sin(m)+.21*sin(m*1.55)*u);
        p.push([x,y])
      }
      stroke(p,'#c0e2fa',z*6+1,.19*sin(v*PI));
      stroke(p.slice(9),i%2?'#bbfdfb':'#e9ddff',.7+z,.76*sin(v*PI))
    }
    each(wide?109:68,i=>{
      const z=rand(i+68),q=(rand(i+371)+t*(.8+z*2.7))%1;
      const x=X+slant*span*(q-.5),y=(wide?H*rand(i+821):floorY+R*(rand(i+821)-.5)*1.47)+R*.16*sin(q*8+i);
      stroke([[x,y],[x-slant*R*(.02+.19*z*z),y+4*sin(q*7)]],i%4?'#f2ffff':'#ab97ff',.7+z*1.6,.48+z*.49)
    });
    smoke(bx,by,R*1.63,R*.78,'#edfaff',.8,.23*slant)
  }
  function atlas({X,Y,R,bx,by,t,grow,ult,reveal}){
    const wide=ult||reveal,w=wide?max(W*.49,R*1.3):R*1.25;
    const y=Y+R*.16,m=R*(wide?.31:.24),moonY=Y-R*(.24+.28*grow);
    const mx=reveal?X+.81*R:X+R*.39;
    glow(mx,moonY,m*2.65,'#9cddff',.84);
    const lunar=ctx.createRadialGradient(mx-m*.42,moonY-m*.46,m*.12,mx,moonY,m*1.1);
    lunar.addColorStop(0,'#fffdd6');lunar.addColorStop(.67,'#e9d6a5');lunar.addColorStop(1,'#9f876b');
    oval(mx,moonY,m,m,lunar,1);smoke(mx,moonY+m*.46,m*2.6,m*1.36,'#987456',.45,.16);
    smoke(X,y-R*.17,w*2,R*.49,'#132745',.94);
    // Gold ink emerges in contour courses, never a circular sigil.
    const sea=ctx.createLinearGradient(0,y,0,y+R*.91);
    sea.addColorStop(0,'#0c314cf4');sea.addColorStop(.7,'#082039c4');sea.addColorStop(1,'#0a162200');
    ctx.fillStyle=sea;ctx.fillRect(X-w,y,w*2,R*.91);
    for(let j=0;j<(low?3:6);j++){
      const top=[],foot=[],n=low?65:139;
      for(let k=0;k<=n;k++){
        const u=k/n,q=u*2-1,x=X+q*w*grow;
        const z=(.88-j*.12)*grow*(.23+abs(q)*.48);
        const height=z*(.92*noise(q*6,j+3)+.55*noise(q*17,j+47)+rand(k+j)*.102);
        const v=y-R*height;
        top.push([x,v]);foot.unshift([x,y]);
        if(k%3===0&&j<3)for(let m=0;m<4;m++){
          const depth=(m+.2*rand(k))/4;
          const line=y+R*height*depth;
          stroke([[x-R*.04,line],[x+R*.06*noise(u*24,m+t*8),line]],'#fcc968',1,.32)
        }
      }
      stroke(top.concat(foot),'#0d2636',1,.92,ctx,true);
      stroke(top,'#bc7b38',2.6,.77);stroke(top,'#ffdc86',1.18,.95);
      for(let k=1;k<n;k+=low?6:2){
        const [x,v]=top[k],depth=y-v,dx=R*(rand(j*121+k)-.5)*.17;
        stroke([[x,v],[x+dx*.3,v+depth*.39],[x+dx,v+depth*.58],[x+dx*1.4,y]],'#ffc85c',.8,.18+.38*rand(k))
      }
    }
    for(let k=0;k<(low?36:86);k++){
      const q=rand(k+281),x=mx+(rand(k+148)-.5)*m*(1.7+q*.76);
      const y1=y+R*(q*.82+.014*cos(k+15*t));
      const span=m*rand(k+43)*(.36+q);
      stroke([[x-span,y1],[x+span,y1]],k%3?'#dfaa5b':'#fff8c2',.74+q*1.16,.77*(1-q*.79))
    }
    for(const side of [-1,1]){
      const river=[];
      for(let k=0;k<48;k++){
        const q=k/47*grow;
        river.push([X+side*w*(1-q*.86+.14*sin(q*16+side)*q),y+R*(.67*q*q+.036*sin(q*21))])
      }
      stroke(river,'#ac7336',4,.54);stroke(river,'#ffdb80',1.52,.94);
      for(let j=0;j<4;j++){
        const [x,v]=river[9+8*j];
        const light=[];
        for(let m=0;m<12;m++){
          const q=m/11;
          light.push([x+side*R*q*(.35+.07*sin(m))+R*.04*noise(m,j),v+R*q*(.2-.42*q)])
        }
        stroke(light,'#efc175',1.16,.95);glow(...light.at(-1),11,'#ffda72',.95)
      }
    }
    if(!reveal)shine(bx,by,R*.23,'#ffde87');
    each(wide?58:29,i=>{
      const u=rand(i+151),z=(t*.8+rand(i+212))%1;
      const x=X+(u-.5)*w*2,v=y-R*(z*.74+.28*abs(u-.5));
      oval(x,v,1.35,.96,'#ffdb92',sin(z*PI))
    })
  }

  const phenomena=[goldFront,reservoir,polarWind,atlas];
  function attackFX(o){
    const {id,kind,a,b,from,to,stage}=o;
    const [, ,c,d]=palette[id];
    const ult=kind==='Ultimate',reveal=kind==='Reveal',aim=kind==='Aim',t=aim?ctxTime%1:o.t;
    const pulse=sin(t*PI),peak=pow(max(0,1-abs(t-.56)*2),.6);
    let X=W*.5,Y=stage?stage.top+stage.height*.49:H*.48;
    if(reveal){X=a.left+a.width*.5;Y=a.top+a.height*.44}
    if(!tiny&&!reveal)Y=lerp(Y,(from.y+to.y)/2,.39);

    const unit=tiny?min(W*.26,115):min(W*.151,H*.238);
    const R=unit*(reveal?1.35:ult?1.36:1)*(aim?1:.82+.18*peak);
    const A=a?shoulder(a,{x:X,y:Y}):from,B=b?shoulder(b,{x:X,y:Y}):to;
    const ax=A.x,ay=A.y,bx=reveal?X+R*.74:B.x,by=reveal?Y+R*.58:B.y;
    const f=clamp((t-.08)*2.2),slant=ax<bx?1:-1;
    const midY=Y+R*.33;
    ctx.save();
    if(aim){
      const dx=to.x-from.x,dy=to.y-from.y,w=o.hold?10:6;
      const bend=sin(ctxTime*3)*12+min(62,Math.hypot(dx,dy)*.18);
      ribbon(from.x,from.y,to.x,to.y,-bend,w,c,ctxTime,id);
      if(id===3||id===16)bolt(from.x,from.y,to.x,to.y,c,1.2,floor(ctxTime*9),1);
      each(36,i=>{
        const k=(i/36+ctxTime*1.48)%1,x=from.x+k*dx,y=from.y+k*dy,r=sin(k*PI);
        glow(x+dy*.13*r,y-dx*.13*r,2+rand(i)*6,c,.82)
      });
      shine(to.x,to.y,32,c);oval(to.x,to.y,14,14,c,.94,1.5);
      if(o.hold)arc(to.x,to.y,24,24,c,t,1,0,ctxTime*5,PI*1.45);
      ctx.restore();return
    }
    if(t>=1||t<=0){ctx.restore();return}
    ctx.globalAlpha=clamp(t*10)*clamp((1-t)*5);
    if(kind==='Guard'){
      if(a){
        for(let k=0;k<3;k++){
          ctx.strokeStyle=color(k?'#86e1fc':'#f6fbda',.78);ctx.lineWidth=k?1:3;
          const r=5+k*6*pulse;ctx.strokeRect(a.left-r,a.top-r,a.width+2*r,a.height+2*r)
        }
        shine(ax,ay,48,'#60e3ff')
      }
      ctx.restore();return
    }
    if(kind==='Strike'&&id>=18){
      const q=smooth(ramp(t,.03,.55)),x=lerp(ax,bx,q),y=lerp(ay,by,q)-R*.24*sin(PI*q);
      if(id===18)plume(x,y,R*.29,Math.atan2(by-ay,bx-ax),1);
      if(id===19){
        smoke(x,y,R*.7,R*.31,d,.94);oval(x,y,8,5,c,.95,0,Math.atan2(by-ay,bx-ax));spray(x,y,R*.23,t,c,13)
      }
      if(id===20)for(let i=-3;i<=3;i++)stroke([[x-R*.39*slant,y+i*5],[x,y+i*3],[x+R*.05*slant,y+i*2-6]],i%2?c:'#e2eaff',1.45,.84);
      if(id===21)for(let i=0;i<5;i++){
        const u=clamp(q-i*.055),p=lerp(ax,bx,u),v=lerp(ay,by,u)-R*.24*sin(PI*u);
        oval(p,v,5+i*3,2+i,c,.98-i*.14,1.24,.17*sin(i))
      }
      if(t>.48){spray(bx,by,R*.43,t,c,26);crack(bx,by,R*.28*peak,c,id)}
      ctx.restore();return
    }
    if(kind==='Strike'){
      const q=smooth(ramp(t,.01,.57)),x=lerp(ax,bx,q),y=lerp(ay,by,q)-R*.36*sin(q*PI);
      ribbon(ax,ay,x,y,-R*.22,7,c,t,id);shine(x,y,32,c);
      if(t>.48){spray(bx,by,R*.53,t,c,30);crack(bx,by,R*.35*peak,c,id)}
      ctx.restore();return
    }
    if((ult||reveal)&&id<18){
      // Wide weather fronts, no opaque cut or change of lens.
      glow(X,Y,max(W,H)*.72,d,pulse*.72);
      smoke(X-W*.16,Y-H*.16,W*1.33,H*.93,d,.66,-.19);
      smoke(X+W*.19,Y+H*.25,W*1.18,H*.64,c,.42,.12);
      for(let k=0;k<6;k++){
        const x=W*((k*.213+id*.173+t*.11)%1);
        const end=Y+(rand(id+k)-.5)*R;
        if(id===3||id===16||id===2||id===13)bolt(x,-20,x+R*.25,end,c,1.2,k+floor(t*12),1);
        else if(id===12||id===17||id===6||id===5)shard(x,H*(1.26-(t+k*.17)%1*1.55),R*.62,R*.064,(k-2)*.2,c,true);
        else smoke(x,end,W*.45,H*.28,k%2?d:c,.39,k*.7)
      }
    }
    if(!reveal){
      glow(ax,ay,R*.47,c,(1-f)*.88);
      smoke(lerp(ax,X,f),lerp(ay,Y,f),R*1.75,R,d,.5+peak*.3,-.23*slant)
    }
    const impact=clamp((t-.34)*6)*clamp((1-t)*3);
    const cycle=floor(t*12),grow=smooth(ramp(t,.04,.53));
    if(id>=18){
      if(ult||reveal){
        glow(X,Y,max(W,H)*.68,d,pulse*.75);
        smoke(X,Y-R*.61,W*1.44,R*2.78,d,.72,-.22)
      }
      phenomena[id-18]({X,Y,R,bx,by,t,slant,grow,ult,reveal})
    }
    switch(id){
      case 0:{ // Lunar occlusion, two closing rows of obsidian fangs
        const m=R*(ult?.67:.48),y=Y-R*.27;
        glow(X,y,m*2.1,c,.86);oval(X,y,m,m,'#c31930',1);
        smoke(X,y,m*2.1,m*1.8,'#590419',.94,t*.39);
        oval(X+m*(.72-t),y-m*.14,m*.85,m*.91,'#100d1a',.97);
        arc(X,y,m,m,c,t,1.9,0,t*3,PI*1.47);
        for(let k=0;k<11;k++){
          const x=X+(k-5)*R*.16,z=R*(.18+.32*rand(k+15));
          shard(x,Y+R*(.85-.3*grow),z*grow,R*.064,.24-.48*rand(k),'#ffbcaf');
          if(ult||k%2)shard(x,Y-R*(.87-.46*grow),z*grow,R*.06,PI+.22,c)
        }
        smoke(X,Y+R*.45,R*2.66,R*.64,'#b42332',.96);
        for(let k=0;k<11;k++)crack(X+(k-5)*R*.16,Y+R*.56,R*.085,c,k);
        glow(X,y-m*.7,m*.63,'#ff7641',.81);
        spray(X,Y+R*.37,R*.68,t,c,52,-.8);break
      }
      case 1:{ // Nine returning wisps and a cracked water mirror
        const y=Y+R*.19;
        oval(X,y,R*.82,R*.3,'#1d1739',.87);
        arc(X,y,R*.83,R*.3,d,t,2);
        for(let k=0;k<9;k++){
          const z=k/8-.5,q=t*5+z*1.7,x=X+z*1.64*R,Y1=Y-R*(.33+.23*cos(q+2.6)+.2*sin(k));
          ribbon(x,y,X+sin(q)*R*.7,Y1,z*R*.72,8+5*sin(k+1),k%2?c:'#ffeacd',t,k);
          shine(x,y,R*.14,c);
          glow(X+sin(q)*R*.7,Y1,R*.13,c,.93);
          smoke(x,y,R*.59,R*.36,'#ff472a',.58,z);
          if(ult)ribbon(x,y,x+sin(q)*R*.38,y+R*.35,z*R*.43,7,d,t)
        }
        crack(X,y,R*.55*peak,'#e7c8ff',id);break
      }
      case 2:{ // Fracture rolls out from one side under an aurora curtain
        for(let k=0;k<(low?17:46);k++){
          const q=k/(low?17:46),x=X+(q-.5)*R*2.8,y=Y-R*(.35+.17*sin(q*7+t*6));
          stroke([[x-R*.14,y-R*.9],[x,y]],q<.6?'#79ffcd':c,R*.04,.18+.12*sin(q*14))
        }
        smoke(X,midY,3*R,R,c,.67);
        for(let k=-4;k<5;k++)crack(X+k*R*.2,midY,R*.25,'#a4faff',k+14);
        for(let k=0;k<18;k++){
          const v=k/17-.5,r=smooth(ramp(t,k*.012,.35+.012*k));
          shard(X+v*R*1.8*slant,Y+R*(.56+.16*cos(k)),R*(.29+rand(k+14)*.94)*r,R*.106,(v+sin(k)*.14)*.93,k%2?c:'#2a88df')
        }
        if(ult)for(let k=0;k<8;k++)shard(X+R*(k-4)*.28,Y-R,R*.54*grow,R*.086,PI,c);
        crack(bx,by,R*.52*peak,'#d9fdff',id);break
      }
      case 3:{ // Rain breaks across the pearl, then forks into the far bank
        const x=X-R*.14*slant,y=Y-R*.15,z=R*(.074+.046*(1-grow));
        smoke(X,Y-R*.61,R*3.6,R*.99,'#162b52',.98);
        smoke(X,Y-R*.54,R*3.7,R*.88,c,.8,-.13);
        rain(t,'#a7f7ff',ult?87:67);
        glow(x,y,R*.61,'#1883ff',.85);
        if(!reveal)bolt(ax,ay,x,y,c,2.4,4+cycle,1);
        const strikes=ult?7:3;
        for(let k=0;k<strikes;k++){
          const dx=(k/(strikes-1)-.5)*R*2.7;
          if(t>.14+.04*k)bolt(X+dx,Y-R*1.04,k%2?x:bx,k%2?y:by,k%2?'#6ca7ff':c,k===2?3.2:1.5,cycle+k*31)
        }
        if(t>.32)bolt(x,y,bx,by,'#7ceaff',3,cycle+441);
        oval(x,y,z,z,'#a8ffff',1);shine(x,y,z*3.2,'#9fffff');
        for(let k=0;k<4;k++)arc(X,midY+R*k*.037,R*((k*.27+t)%1),R*.1,c,t,1);
        spray(bx,by,R*.54,t,'#acfaff',36,-.5);break
      }
      case 4:{ // Three infernal doors pulled against chains
        for(let k=-1;k<=1;k++){
          const x=X+k*R*.49,h=R*(.78-.12*abs(k))*ramp(t,.04+.09*(k+1),.38+.06*k),w=R*.211;
          const arch=[[x-w,Y+h*.45],[x-w,Y-h*.46],[x,Y-h*.71],[x+w,Y-h*.46],[x+w,Y+h*.45]];
          stroke(arch,'#0b1718',1,.98,ctx,true);ignite(arch,c,2);
          for(let i=-1;i<=1;i++)stroke([[x+i*w*.5,Y+h*.45],[x+i*w*.5,Y-h*.46]],'#92ac95',3,.62);
          for(let z=0;z<8;z++)smoke(x+w*(rand(k+z)*2-1),Y+h*.08,w*.9,h*1.36,'#5cc739',.79,(rand(z+k)-.5)*.6);
          glow(x,Y+h*.34,R*.31,'#46ff61',.82);
          smoke(x,Y+h*.29,w*3,h,c,.8,k*.13);
          chain(x,Y+h*.22,bx,by,t+k,c);
          if(ult)chain(x,Y-h*.41,x+k*W*.4,-10,t,c)
        }
        spray(X,midY,R,t,c,47,-1.3);break
      }
      case 5:{ // Solar limb, burning horizon and compression wave
        const y=Y-R*(.75-.94*grow),r=R*.55;
        glow(X,y,r*2.25,'#ff8632',.95);oval(X,y,r,r,'#ffad42',.99);
        oval(X,y,r*.97,r*.97,'#77210e',.96);
        smoke(X,y,r*2.25,r*2.3,'#ff8535',1,t);
        for(let k=0;k<7;k++)arc(X,y,r*(1+k*.025),r*(1+k*.025),k%2?'#ffe891':c,t,1.7,0,k+t*3,PI*.86);
        smoke(X,midY+R*.17,R*3.5,R,'#2a1420',.99);
        for(let k=0;k<12;k++)stroke([[X-R*(1.5-k*.066),midY+R*.004*k],[X+R*(1.5-k*.066),midY+R*.004*k]],k===2?'#fffed0':c,1,.74);
        if(ult)for(let k=0;k<3;k++)arc(bx,by,R*((t+k*.25)%1),R*.82,c,t,2);
        shine(X,midY,R*.38,c);spray(X,midY,R,t,c,48,-.8);break
      }

      case 6:{ // Water spout spirals into feathered jets
        for(let k=1;k<=6;k++){
          const y=Y+R*(.75-k*.22),r=R*(.14+.14*k),x=X+.13*R*sin(t*6+k);
          arc(x,y,r,r*.2,k<4?'#66e4ff':c,t,2.4,-.15,k+t*8,PI*1.6);
          smoke(x,y,r*2.6,R*.4,k%2?d:'#9cdffe',.64,-.24)
        }
        for(let k=0;k<(ult?17:9);k++){
          const f=(t*1.4+k*.27)%1,z=sin(f*8+k)*f;
          shard(X+R*z,Y+R*(.9-1.57*f),R*.22,R*.027,z*1.12,c,true)
        }
        if(ult)for(let k=0;k<5;k++)ribbon(X,Y+R*.5,X+(k-2)*R*.8,Y-R*.99,R*.46,11,c,t,k);
        break
      }
      case 7:{ // Twin sea walls coil shut around stone endpoints
        const y=Y+.07*R;
        for(let k=0;k<4;k++){
          const m=(1.2-.59*grow+.11*k);
          arc(X,y,R*m,R*m*.51,k%2?c:'#49afa8',t,k===0?4:2,.2*sin(t*5),k+t*4,PI*1.86)
        }
        for(let k=-1;k<=1;k+=2){
          const x=X+k*R*(1.3-grow*.76);
          shard(x,y+R*.23,R*.66,R*.22,-k*.33,'#287373');
          shine(x,y,R*.19,'#86ff63');
          smoke(x,y+R*.16,R*1.98,R*1.6,'#45cd80',.85,k*t)
        }
        if(ult)smoke(X,Y,W,H,'#52e398',.85,-t*.24);
        spray(X,y,R*.98,t,'#8aff9f',65,-.45);break
      }
      case 8:{ // Branch recursively, then pump sap back toward the source
        function root(x,y,angle,len,n){
          const b=x+cos(angle)*len,v=y+sin(angle)*len;
          const path=[[x,y],[(x+b)/2+cos(y)*len*.28,(y+v)/2],[b,v]];
          stroke(path,'#190e25',n*3,.99);stroke(path,'#ab734e',n*1.3,.61);stroke(path,c,n*.48,.86);
          if(n>1){
            root(b,v,angle+.47,len*.72,n-1);
            root(b,v,angle-.68,len*.78,n-1)
          }else if(!low)glow(b,v,7,c,.84)
        }
        for(let k=0;k<5;k++){
          const x=X+(k-2)*R*.37;
          smoke(x,Y,R*.65,R*1.5,k%2?d:c,.58,(k-2)*.49);
          root(X,midY,-PI*.5+(k-2)*.59,R*.52*grow,low?3:4);
          glow(x,midY,R*.23,c,.58)
        }
        for(let k=-1;k<=1;k++)ribbon(bx,by,ax,ay,k*R*.41,8,c,1-t,k);
        if(ult)root(X-R*.24,Y-R*1.14,PI*.44,R*.65*grow,4);
        spray(X,midY,R*.85,1-t,c,43);break
      }
      case 9:{ // Jade terraces with plum blossoms, ascending from the right
        for(let k=0;k<7;k++){
          const x=X+R*(.51-k*.18),y=Y+R*(.62-k*.14),w=R*.4*ramp(t,.025*k,.33+.025*k);
          const p=[[x-w,y],[x-w*.5,y-R*.09],[x+w,y-R*.09],[x+w*.5,y]];
          stroke(p,'#389b8b',1,.8,ctx,true);ignite(p,c,1.5)
        }
        for(let k=0;k<(ult?3:2);k++){
          const path=[];
          for(let j=0;j<22;j++){
            const q=j/21*grow,x=X+R*(q*1.63-.85),y=Y+R*(k*.35-.6+.23*sin(q*4)+rand(j)*.09);
            path.push([x,y]);
            if(j%4===3)for(let m=0;m<5;m++){
              const angle=m*TAU/5+t*2;
              oval(x+cos(angle)*7,y+sin(angle)*7,6,3,'#ffb9cc',.98,0,angle);
              glow(x,y,7,'#fff3ac',.93)
            }
          }
          stroke(path,'#5f303b',4,.84);stroke(path,'#f9c988',1,.96)
        }
        if(ult)for(let k=-2;k<=2;k++)shine(X+k*R*.37,Y,R*.21,c);
        spray(X,midY,R*.78,t,d,30,-.35);break
      }
      case 10:{ // Staggered courses of interlocked armored scutes
        const r=R*.21*grow;
        for(let row=0;row<3;row++)for(let k=-2;k<=2;k++){
          const x=X+R*(k+.5*(row%2))*.39,y=Y+R*(row-1)*.34;
          const path=Array.from({length:7},(_,z)=>[x+cos(z*TAU/6+PI/6)*r,y+sin(z*TAU/6+PI/6)*r]);
          const facet=ctx.createLinearGradient(x-r,y-r,x+r,y+r);
          ['#9de7ff','#236581','#172737','#436678','#e1d0ac'].forEach((s,k)=>facet.addColorStop(k*.25,s));
          stroke(path,facet,1,1,ctx,true);stroke(path,'#b8a681',3,.94);
          for(let j=0;j<6;j++)stroke([[x,y],path[j],path[j+1]],j%3===1?'#e1b77e':'#08161f',1,.37,ctx,true);
          stroke([path[2],path[4],path[0]],'#65796d',2,.8);
          stroke([path[1],path[0],path[5]],c,2,.9);
          glow(x,y,r,'#1896cf',.57)
        }
        for(let k=-1;k<=1;k++)ribbon(X-R*.6,midY,bx,by,k*R*.15,10,c,t);
        if(ult){ribbon(X-R,Y,X+R,Y-R*.26,-R*.91,24,c,t);crack(bx,by,R*.61,'#abedf4',id)}
        break
      }
      case 11:{ // Ink funnel, suction ripples and opposed curled arms
        for(let k=0;k<11;k++){
          const f=k/11,u=R*(1-f*.87);
          oval(X,Y+R*(f-.46)*.82,u,u*.23,'#100f27',.81,0,.18);
          arc(X,Y+R*(f-.46)*.82,u,u*.23,k%2?'#74b3ff':d,t,1.65,.18,t*13+k,5.44)
        }
        for(const s of [-1,1]){
          const path=[];
          for(let k=0;k<50;k++){
            const f=k/50*grow,a=f*4.81;
            path.push([X+s*R*(.19+sin(a)*.58+f*.68),Y+R*(.59-f*1.38+.2*cos(a))])
          }
          stroke(path,'#1d1539',R*.14);stroke(path,d,R*.09,.84);
          stroke(path.map(([x,y])=>[x+R*.033,y]),'#b37899',R*.022,.7);
          for(let j=0;j<5;j++)smoke(...path[j*9],R*.72,R*.53,j%2?'#1c0e37':'#007999',.81,j);
          for(let k=1;k<50;k+=4)oval(...path[k],R*.039,R*.023,c,.85,1.7,k*.16);
          if(ult)smoke(path.at(-1)[0],path.at(-1)[1],R*2,R*1.5,'#271136',.93)
        }
        spray(X,Y,R,1-t,'#5abce4',45);break
      }
      case 12:{ // Quills rise, fan open, drop in hot feathered sheets
        const n=ult?24:15,phase=t<.52?t*1.6:1-(t-.52)*.58;
        for(let k=0;k<n;k++){
          const angle=(k/(n-1)-.5)*2.6*phase,x=X+sin(angle)*R*.19,y=Y+R*.48;
          const r=R*(1-.25*abs(angle)+.33*rand(k))*grow;
          shard(x,y,r,R*.082,angle,k%3?c:'#ff6522',true);
          glow(x+sin(angle)*r,y-cos(angle)*r,R*.26,'#ff5814',.64)
        }
        for(let k=0;k<3;k++)smoke(X+R*(k-1)*.57,Y+R*.56,R,R*.85,k===1?'#ffcd52':d,.95,.6*k);
        if(ult)for(let k=0;k<9;k++){
          const x=W*(.12+rand(k)*.76),y=H*((k*.28+t*1.5)%1);
          ribbon(x-R*.09,y-R*.79,x,y,R*.13,12,c,t,k);shine(x,y,R*.18,c)
        }
        spray(X,midY,R*.92,t,'#ffe470',70,-1.38);break
      }
      case 13:{ // Seven distinct stars, belt parallax and a hooked stinger
        const trail=[[-.91,.29],[-.67,.04],[-.39,.13],[-.27,-.38],[.19,-.59],[.58,-.45],[.66,-.03]];
        const coords=trail.map(([x,y])=>[X+R*x,Y+R*y]);
        const n=min(7,1+floor(14*t));ignite(coords.slice(0,n),d,2);
        coords.slice(0,n).forEach(([x,y],i)=>shine(x,y,R*(.095+.061*cos(i*2-12*t)),c));
        if(n===7){
          const x=X+.66*R,y=Y-.03*R;
          ribbon(x,y,bx,by,R*.58,7,c,t);shard(x,y,R*.36,R*.096,3.65,c)
        }
        if(ult)for(let k=0;k<3;k++){const x=X+(k-1)*R*.26;shine(x,midY+k*R*.07,R*.23,'#ffe9ff');bolt(x,midY,bx,by,c,1.4,k+cycle,1)}
        for(const [x,y] of coords)smoke(x,y,R*.43,R*.6,'#e164ec',.6,t*2);
        spray(X,Y,R*.99,t,c,42);break
      }
      case 14:{ // Antler springs drip down to a branching delta
        for(const k of [-1,1]){
          const x=X+k*R*.81;
          ribbon(x,Y-R*.72,X,midY,-k*R*.35,10,c,t);
          for(let v=0;v<4;v++){
            const off=k*R*(.19+.13*v);
            ribbon(X+off,Y-R*.63,X+off*.82,Y-R*.13*v,k*R*.05,4,'#b2fffc',t,v);
            const dy=Y+R*((t+v*.29)%1-.6);
            oval(X+off,dy,3,6,'#e7fffd',.95);glow(X+off,dy,17,c,.85);
            if(ult)ribbon(X,midY,X+off*2,Y+R*.9,-k*R*.35,8,c,t)
          }
        }
        for(let k=0;k<5;k++){const q=(k*.2+t*1.7)%1;arc(X,midY,R*q,R*q*.19,c,t,2.1-q)}
        shine(X,midY,R*.35,c);spray(X,midY,R*.78,t,c,53,-.41);break
      }
      case 15:{ // Square-aperture cash spirals into the bronze stamp
        const r=R*(.31+.21*sin(t*PI));
        glow(X,Y,r*2.36,c,.83);
        const bronze=ctx.createLinearGradient(X-r,Y-r,X+r,Y+r);
        ['#271905','#a17033','#ffecb5','#9b6a2f','#293e2c','#e8b664','#493522'].forEach((s,k)=>bronze.addColorStop(k/6,s));
        oval(X,Y,r,r,bronze,1);
        oval(X,Y,r*.92,r*.92,'#071f16',1);
        for(let k=0;k<24;k++){
          const a=TAU*k/24-t*.32;
          stroke([[X+r*.83*cos(a),Y+r*.83*sin(a)],[X+r*.93*cos(a),Y+r*.93*sin(a)]],'#d49739',r*.043,.92);
          if(k%3===0)smoke(X+r*cos(a),Y+r*sin(a),r*1.15,r*.9,'#38b378',.88,a)
        }
        ctx.strokeStyle='#e9b968';ctx.lineWidth=4;
        ctx.strokeRect(X-r*.64,Y-r*.64,r*1.28,r*1.28);
        ctx.strokeStyle='#4ac493';ctx.lineWidth=2;
        ctx.strokeRect(X-r*.51,Y-r*.51,r*1.02,r*1.02);
        each(ult?37:21,k=>{
          const f=(k*.175+1-t*.89)%1,a=f*9.4+k*PI*1.13,x=X+cos(a)*R*f*1.3,y=Y+sin(a)*R*f*.88;
          const z=R*(.025+f*.058);
          const g=ctx.createLinearGradient(x-z,y-z,x+z,y+z);
          g.addColorStop(0,'#fcda83');g.addColorStop(.39,'#996226');g.addColorStop(.64,'#fdeaab');g.addColorStop(1,'#462811');
          oval(x,y,z,z,g,1);oval(x,y,z*.86,z*.86,'#f5d795',.85,1);
          ctx.fillStyle='#183331';ctx.fillRect(x-z*.38,y-z*.38,z*.76,z*.76)
        });
        if(ult)for(const k of [-1,1])for(let m=-2;m<=2;m++)shard(X+m*r*.36,Y+k*r*.9,r*.47,r*.12,k===1?0:PI,'#d69856');
        shine(X,Y,r*.55,c);break
      }
      case 16:{ // Vault high, then touch down in three hoof springs
        for(let k=-1;k<=1;k++){
          ribbon(ax,ay,bx,by,-slant*R*(1.08+k*.09),7,k?c:d,t,k);
          const x=X+k*.35*R,y=Y+R*(.55-k*.1);
          arc(x,y,R*.23,R*.063,c,t,2);
          if(t>.21+k*.06)bolt(x,-10,x,y,d,1.6,k+cycle*3,2);
          shine(x,y,R*.185,c)
        }
        for(const dir of [-1,1])for(let k=0;k<7;k++)
          shard(X+dir*R*k*.029,Y,R*(.48+.051*k)*grow,R*.053,dir*(.5+k*.155),k%2?c:'#ffe8ad',true);
        if(ult)for(let k=0;k<3;k++)bolt(X+k*67,Y-R,bx,by,c,2.6,k+cycle,2);
        break
      }
      case 17:{ // Foil paving races toward the anvil, leaving two ruts
        const van=Y-R*.46;
        for(let k=0;k<15;k++){
          const p=(k/15+t*1.8)%1,r=R*(.12+p*p),y=van+r*1.19;
          const metal=ctx.createLinearGradient(X-r,y,X+r,y);
          ['#382517','#936022','#301c08','#ecae3a','#422817','#8f642b','#211712'].forEach((s,k)=>metal.addColorStop(k/6,s));
          stroke([[X-r,y],[X+r,y],[X+r*.89,y-r*.17],[X-r*.89,y-r*.17]],metal,1,.94,ctx,true);
          smoke(X,y,2.2*r,r*.3,k%2?'#ef722b':'#703b0c',.85,.1*sin(k));
          stroke([[X-r,y],[X+r,y]],c,1.8,.87)
        }
        for(const k of [-1,1])ribbon(X+k*R*.09,van,X+k*R*.69,Y+R*.84,0,9,c,t);
        for(let k=0;k<16;k++)shard(X+(k-8)*.041*R,midY,R*rand(k+8)*grow,R*.038,(k-8)*.138,c);
        if(ult){crack(X,midY,R,c,id);smoke(X,midY,R*2.6,R,'#f47716',.98)}
        spray(X,midY,R,t,'#fff3a1',82,-.76);break
      }
    }
    if(impact>.06&&!reveal){
      ctx.globalAlpha*=impact;
      shine(bx,by,R*.31,c);spray(bx,by,R*.45,t,c,24);
      if(![9,10,14].includes(id))crack(bx,by,R*.31*peak,c,id+6);
      const marked=new Set();
      for(const {box:r,help} of o.rims?.length?o.rims:[{box:b,help:false}]){
        if(!r||marked.has(r))continue;
        marked.add(r);
        ctx.strokeStyle=color(help?'#80ffdb':c,.95);ctx.lineWidth=2.3;
        ctx.strokeRect(r.left-5,r.top-5,r.width+10,r.height+10);
        if(r!==b){
          const edge=shoulder(r,{x:X,y:Y});
          if(!help)crack(edge.x,edge.y,unit*.19,c,id);
          shine(edge.x,edge.y,unit*.14,help?'#98fabc':c)
        }
      }
    }
    ctx.restore()
  }
  function paint(ms,event,rects,id,view,isLow){
    low=isLow;particles=0;limit=low?64:160;ctxTime=ms/1000;
    ctx.clearRect(0,0,W,H);
    ctx.save();
    const scene=view==='market'||view==='end';
    const u=ctxTime*.19,light=id==null?'#5989b0':palette[id][2];
    if(!scene){
      ctx.globalCompositeOperation=tiny||low?'source-over':'screen';
      smoke(W*(.39+.21*sin(u)),H*.37,W*.95,H*.38,light,id==null?.21:.42,-.13);
      smoke(W*(.66+.16*cos(u*.85)),H*.6,W*.82,H*.25,'#7ea4c2',.37,.09);
      if(!low)smoke(W*.43,H*(.65+.06*cos(u)),W*1.4,H*.36,light,.26,-.14);
      ctx.globalCompositeOperation='source-over';
      if(!event||event.t>=1||event.kind==='Aim'){
        if(id===3||id===14||id===19)rain(ctxTime*.19,light,72);
        else if(id===20)each(49,i=>{
          const x=W*((rand(i+412)+ctxTime*.35)%1),y=H*rand(i+821)+10*sin(ctxTime*2+i);
          stroke([[x,y],[x-17,y+2]],light,1.2,.47)
        });
        else if(id===21)each(38,i=>{
          const p=(ctxTime*.31+rand(i+11))%1;
          oval(W*rand(i+44),H*(.48+rand(i+72)*.46),p*36,p*5,light,.53*sin(p*PI),.85)
        });
        else each(48,i=>{
          const x=W*((rand(i+17)+ctxTime*.02)%1),y=H*((rand(i+150)+1-(ctxTime*.047)%1)%1);
          glow(x,y,rand(i)*5+1,light,.55+.33*sin(i+ctxTime*3))
        })
      }
    }
    if(event){attackFX(event);if(event.kind!=='Aim'&&event.t<1)finish()}
    ctx.restore();
    // Punch the card apertures once, before presenting the frame. This keeps
    // expensive non-rectangular clipping out of the inner drawing loops.
    const pad=Math.ceil(1/D);
    for(const r of rects)ctx.clearRect(floor(r.left)-pad,floor(r.top)-pad,Math.ceil(r.width)+2*pad+1,Math.ceil(r.height)+2*pad+1);
    stats.particles=particles;stats.limit=limit;stats.peak=max(stats.peak,particles)
  }
  return {palette,duration,resize,paint,stats}
})();
