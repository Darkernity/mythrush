'use strict';
// All positions are fractions of the intact print, nameplate and frame included.
const cards={
  Q:{name:'Heavenly Qinglong',path:'../cards/heavenly-qinglong.png',points:{mouth:[.787,.264],pearl:[.743,.483],hornL:[.465,.080],hornR:[.675,.095]}},
  G:{name:'Griffin',path:'../cards-new/griffin.jpg',points:{claw:[.302,.663],wing:[.752,.185],eye:[.272,.128],beak:[.196,.167],vein:[.245,.715]}},
  Y:{name:'Yinglong',path:'../cards-new/yinglong.jpg',points:{claw:[.620,.549],mouth:[.764,.270],wing:[.221,.144],dam:[.520,.290],left:[.220,.265],right:[.865,.295]}},
  B:{name:'Baize',path:'../cards-new/baize.jpg',points:{hoof:[.222,.684],eye:[.232,.249],jade:[.352,.425]}},
  N:{name:'Nidhogg',path:'../cards/nidhogg.png',points:{armor:[.548,.375]}},
  W:{name:'Bloodmoon Alpha',path:'../cards/bloodmoon-alpha.png',points:{armor:[.592,.355]}},
  L:{name:'Sunfall Lion',path:'../cards/sunfall-lion.png'},
  T:{name:'Xuanwu',path:'../cards/xuanwu.png'},
  K:{name:'Qilin',path:'../cards/qilin.png'}
};
const moves={},attacks={};
// Times are absolute milliseconds. Side effects keep their own arrivals inside hitstop.
function define(id,ally,name,focus,split,damage,launch,hit,stop,react,fade,end,branch,arrive,cut,tint,dim,hold,jitter) {
  moves[id]={id,ally,name,focus,split,damage,launch,hit,stop,react,fade,end,branch,arrive,cut,tint,dim,hold,jitter}
}
define('Q','T','Thousand-mile Rain','mouth','pearl',18,440,1040,90,1130,1680,2100,520,1060,35,'#040a14',.38,.25,2);
define('G','L','Gilded Crags','claw','vein',56,420,960,100,1120,1660,2080,480,960,40,'#0a0704',.45,.30,2.5);
define('Y','Q','Heaven Denied','claw',null,35,500,1060,105,1220,1760,2160,null,null,40,'#050c10',.42,.28,3);
define('B','K','Atlas of Spirits','eye','jade',54,440,1040,95,1190,1720,2120,540,1050,40,'#060b10',.35,.25,1.5);
const canvas=document.getElementById('effects'),fx=canvas;
const makeCanvas=(w,h)=>{const v=document.createElement('canvas');v.width=w;v.height=h;return v};
let textures=parts,compact;
// Low only. The clear bounds always cover the entire transformed quad.
// Alpha support narrows mask tests only, never the next frame's clear.
const PAD=2;
let prevDirty={full:true,empty:false,x0:0,y0:0,x1:0,y1:0},curDirty={...prevDirty};
let curAlpha=NaN,hornWindow=false,bufferW,bufferH;
function invalidate(){
 prevDirty.full=true;prevDirty.empty=false;curAlpha=NaN
}
function include(x0,y0,x1,y1){
 const l=max(0,floor(x0*sx)-PAD),t=max(0,floor(y0*sy)-PAD);
 const r=min(bufferW,Math.ceil(x1*sx)+PAD),b=min(bufferH,Math.ceil(y1*sy)+PAD);
 if(l>=r||t>=b)return;
 const d=curDirty;
 d.x0=min(d.x0,l);d.y0=min(d.y0,t);d.x1=max(d.x1,r);d.y1=max(d.y1,b);d.empty=false
}
function beginLow(){
 const d=prevDirty;
 if(d.full||!d.empty){
   c.setTransform(1,0,0,1,0,0);
   if(d.full)c.clearRect(0,0,fx.width,fx.height);
   else c.clearRect(d.x0,d.y0,d.x1-d.x0,d.y1-d.y0)
 }
 // Fail closed until the entire frame returns normally.
 d.full=true;d.empty=false;
 curDirty.full=false;curDirty.empty=true;
 curDirty.x0=bufferW;curDirty.y0=bufferH;curDirty.x1=curDirty.y1=0
}
function hornBounds(ready){
 if(ready<=.001)return;
 const L=focus('hornL'),R=focus('hornR'),mid=lerp(L,R,.5),a=lerp(mid,src,ready);
 const x=(mid[0]-a[0])/.88,y=(mid[1]-a[1])/.88;
 const dx=(R[0]-L[0])/.50,dy=(R[1]-L[1])/.50;
 // Extrema of the four affine corners at u=-.06,.94 and v=-.5,.5.
 include(a[0]+min(-.06*x,.94*x)-.5*abs(dx),a[1]+min(-.06*y,.94*y)-.5*abs(dy),
         a[0]+max(-.06*x,.94*x)+.5*abs(dx),a[1]+max(-.06*y,.94*y)+.5*abs(dy))
}
function alpha(a){
 if(hornWindow||curAlpha!==a)c.globalAlpha=curAlpha=a
}
function tightBox(u0=0,u1=1,v0=0,v1=1){
 return {u0,u1,v0,v1,midU:(u0+u1)*.5,midV:(v0+v1)*.5,halfU:(u1-u0)*.5,halfV:(v1-v0)*.5}
}
function scan(g,w,h){
 if(w<=0||h<=0||!g.getImageData)return tightBox();
 let data;
 try{data=g.getImageData(0,0,w,h).data}catch{return tightBox()}
 let l=w,r=-1,t=h,b=-1;
 for(let y=0,k=3;y<h;y++)for(let x=0;x<w;x++,k+=4)if(data[k]!==0){
   l=min(l,x);r=max(r,x);t=min(t,y);b=y
 }
 if(r<0)return tightBox();
 const u0=max(0,(l-1)/w),u1=min(1,(r+2)/w),v0=max(0,(t-1)/h),v1=min(1,(b+2)/h);
 return (u1-u0)*(v1-v0)>.98?tightBox():tightBox(u0,u1,v0,v1)
}
function scanParts(){
 const tile=makeCanvas(1,1),g=tile.getContext('2d',{willReadFrequently:true});
 for(const item of Object.values(parts)){
   const {img}=item,w=img.width,h=img.height;
   tile.width=w;tile.height=h;
   if(w>0&&h>0){
     g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,w,h);g.drawImage(img,0,0)
   }
   item.tight=scan(g,w,h)
 }
 tile.width=tile.height=0
}
// Resolve the five high-frequency materials once on first Low selection.
// Use the original alpha planes to retain subpixel streaks in the small
// buffers. No secondary rain, tempered underlay or new marks in these tiles.
function prepareTextures(){
 invalidate();
 if(!low){textures=parts;return}
 if(!compact){
   compact=Object.create(parts);
   for(const [key,res,opacity,spread] of [
    ['rainBundleA',.55,.40,.7],['rainBundleC',.65,.65,.55],
    ['current',.66,.75,0],['clawCut3',.5,.85,1.3],['impactSparks',.5,.85,.7]
   ]){
     const src=parts[key].img,w=Math.round(res*src.width),h=Math.round(res*src.height);
     const tile=typeof OffscreenCanvas==='function'?new OffscreenCanvas(w,h):makeCanvas(w,h);
     const g=tile.getContext('2d');
     g.setTransform(1,0,0,1,0,0);
     g.drawImage(src,0,0,w,h);g.globalAlpha=opacity;
     if(spread){
       g.drawImage(src,0,-spread,w,h);g.drawImage(src,0,spread,w,h)
     }else g.drawImage(src,0,0,w,h);
     const tight=scan(g,w,h),img=tile.transferToImageBitmap?.()??tile;
     compact[key]={img,tight};warm.getContext('2d').drawImage(img,0,0,1,1)
   }
 }
 textures=compact
}
const masks=[],warm=makeCanvas(1,1);
let W,H,scale,reverse,portrait,low,origin,partner,victim,src,dst,aid,dir,act;
let c,sx,sy,dpr,riverClip,pairMask,pairBits,dirtyMask,maskKey='',diagnose=null,track;
const PI=Math.PI,{sin,cos,abs,floor,min,max,hypot}=Math,rad=PI/180;
const clamp=x=>min(1,max(0,x)),step=(a,b,t)=>clamp((t-a)/(b-a)),mix=(a,b,u)=>a+(b-a)*u;
const smooth=u=>u*u*(3-2*u),out=u=>1-(1-u)**3;
const at=(p,x,y)=>[p[0]+x,p[1]+y],lerp=(a,b,u)=>[mix(a[0],b[0],u),mix(a[1],b[1],u)];
const angle=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0]),dist=(a,b)=>hypot(b[0]-a[0],b[1]-a[1]);
const arc=(a,b,u,h=0,w=0)=>at(lerp(a,b,u),w*4*u*(1-u),h*4*u*(1-u));
function bez(a,b,c,d,u){
 const v=1-u,A=v*v*v,B=3*v*v*u,C=3*v*u*u,D=u*u*u;
 return [A*a[0]+B*b[0]+C*c[0]+D*d[0],A*a[1]+B*b[1]+C*c[1]+D*d[1]]
}
const rnd=k=>{let n=sin(k*775.481+66)*38641.79;return n-floor(n)};
function point(slot,key){
 const [x,y]=key==='center'?[.5,.48]:cards[slot.kind].points[key];
 return [slot.x+slot.w*x,slot.y+slot.h*y]
}
const focus=key=>point(origin,key);
const texts={},tones={Q:['#ecffff','#071225','#79d9ff'],G:['#fff4bc','#291404','#ffa827'],
 Y:['#f1aa3b','#281806','#fffee7'],B:['#fffced','#430f10','#ffa650']};
function glyph(key,txt,ink,line='#080b16',rim){
 const v=makeCanvas(Math.ceil(txt.length*97+38),154),g=v.getContext('2d');
 g.setTransform(1,0,0,1,0,0);g.textBaseline='middle';g.textAlign='center';g.lineJoin='round';
 g.font='900 112px "Liberation Sans",Arial,sans-serif';
 g.lineWidth=17;g.strokeStyle=line;g.strokeText(txt,v.width/2,78);
 if(rim){g.lineWidth=6;g.strokeStyle=rim;g.strokeText(txt,v.width/2,77)}
 g.fillStyle=ink;g.fillText(txt,v.width/2,77);texts[key]={img:v,txt};
}
function prepareLabels(){
 for(const id in moves)glyph(id,'−'+moves[id].damage,...tones[id]);
 glyph('heal','+10','#bcffe5');glyph('shield','+22','#ffdd85');
 glyph('clear','CLEAR','#c5ffea');glyph('all','ALL','#fff6d9');glyph('guard','SHIELD','#fffbe3');
 const halo=makeCanvas(256,128),g=halo.getContext('2d');
 g.setTransform(1,0,0,1,0,0);g.scale(1,.5);
 const v=g.createRadialGradient(128,128,0,128,128,128);
 v.addColorStop(0,'#080512c7');v.addColorStop(.53,'#080512b8');
 v.addColorStop(.84,'#0805124b');v.addColorStop(1,'#08051200');
 g.fillStyle=v;g.fillRect(0,0,256,256);parts.under={img:halo};
}
async function prepare(){
 await Promise.all([...Object.values(cards),...Object.values(parts)].map(async file=>{
   const img=new Image();img.src=file.path;await img.decode();
   file.width=img.naturalWidth;file.height=img.naturalHeight;file.img=img
 }));
 prepareLabels();
 scanParts();
 const items=[...Object.values(parts),...Object.values(texts)];
 await Promise.all(items.map(async item=>{
   if(typeof createImageBitmap==='function'){
     try{item.img=await createImageBitmap(item.img)}catch(e){item.fallback=String(e)}
   }
 }));
 const g=warm.getContext('2d');g.setTransform(1,0,0,1,0,0);
 for(const {img} of items)g.drawImage(img,0,0,1,1);
}
// One feathered strip per nameplate. A two-pixel inset covers the bilinear
// footprint when a half-resolution Low strip is sampled back onto the stage.
function prepareMask(){
 invalidate();
 if(low){bufferW=fx.width;bufferH=fx.height}
 const key=[act.id,portrait,reverse,fx.width,fx.height,low].join('/');
 if(maskKey===key)return;
 maskKey=key;
 for(const m of masks)m.img.close?.();
 masks.length=0;riverClip=null;
 pairMask?.img.close?.();pairMask=null;
 const pad=low?3:1,k=low?.5:1;
 for(const b of [origin,partner,victim]){
   const own=b===origin,xPad=own?0:.04*b.w;
   const x=floor((b.x-xPad)*sx)-pad,r=Math.ceil((b.x+b.w+xPad)*sx)+pad;
   const y=floor((b.y+.78*b.h)*sy),z=floor((b.y+.86*b.h)*sy)-pad;
   const end=Math.ceil((b.y+(own?1.006:act.id==='Q'&&b===victim?1.28:1.08)*b.h)*sy)+pad;
   const edge=max(4,Math.ceil((own?(act.id==='Y'?.158:.023):.079)*b.w*sx));
   const w=r-x+2*edge,h=end-y+edge;
   const width=Math.ceil(w*k),height=Math.ceil(h*k);
   const tile=typeof OffscreenCanvas==='function'?new OffscreenCanvas(width,height):makeCanvas(width,height);
   const g=tile.getContext('2d');
   g.setTransform(1,0,0,1,0,0);
   const v=g.createLinearGradient(0,0,0,height);
   v.addColorStop(0,'#00000000');v.addColorStop(max(0,z-y)/h,'#000000ff');
   v.addColorStop((end-y)/h,'#000000ff');v.addColorStop(1,'#00000000');
   g.fillStyle=v;g.fillRect(0,0,width,height);
   const side=g.createLinearGradient(0,0,width,0);
   side.addColorStop(0,'#00000000');side.addColorStop(edge/w,'#000000ff');
   side.addColorStop(1-edge/w,'#000000ff');side.addColorStop(1,'#00000000');
   g.globalCompositeOperation='destination-in';g.fillStyle=side;g.fillRect(0,0,width,height);
   const img=tile.transferToImageBitmap?.()??tile;
   masks.push({img,x:x-edge,y,w,h,top:y/sy,bottom:(y+h)/sy,left:(x-edge)/sx,right:(r+edge)/sx});
   warm.getContext('2d').drawImage(img,0,0,1,1);
 }
 // Build one compact pair during layout, before the synchronous seek/repaint.
 if(low){
   const i=portrait?1:0,a=masks[i],b=masks[i+1],x=min(a.x,b.x),y=min(a.y,b.y);
   const w=max(a.x+a.w,b.x+b.w)-x,h=max(a.y+a.h,b.y+b.h)-y;
   const spring=!portrait&&act.id==='Q';
   const separate=w>=a.w+b.w||h>=a.h+b.h;
   // Two rounded erasures need not compose into one. The reversed river's
   // intersection is empty before masking (also checked by freeze).
   pairBits=portrait?6:3;
   if(w*h<=fx.width*fx.height*.25&&(separate||spring||(act.id==='Y'&&reverse))){
     const tile=typeof OffscreenCanvas==='function'?new OffscreenCanvas(w,h):makeCanvas(w,h);
     const g=tile.getContext('2d');
     g.setTransform(1,0,0,1,0,0);
     if(spring){
       // B4 already sampled this pair in tile coordinates.
       for(const m of [a,b])g.drawImage(m.img,m.x-x,m.y-y,m.w,m.h)
     }else{
       // Moving a scaled draw to a local origin can change filter rounding.
       // Sample one strip at its original FX coordinates, then copy 1:1.
       invalidate();
       c.save();c.setTransform(1,0,0,1,0,0);
       c.clearRect(x,y,w,h);
       for(const m of [a,b]){
         const l=max(0,m.x),t=max(0,m.y);
         const sw=min(fx.width,m.x+m.w)-l,sh=min(fx.height,m.y+m.h)-t;
         if(sw<=0||sh<=0)continue;
         c.drawImage(m.img,m.x,m.y,m.w,m.h);
         g.drawImage(fx,l,t,sw,sh,l-x,t-y,sw,sh);
         c.clearRect(l,t,sw,sh)
       }
       c.restore();invalidate()
     }
     const img=tile.transferToImageBitmap?.()??tile;
     pairMask={img,x,y,w,h};
     warm.getContext('2d').drawImage(img,0,0,1,1)
   }
 }
 if(act.id==='Y'){
   const gap=victim.w*.125,b=partner;
   const x=floor((b.x-gap)*sx),y=floor((b.y-gap)*sy);
   // Intersect the hole with the stage so even-odd cannot add an outside strip.
   riverClip=new Path2D();riverClip.rect(0,0,fx.width,fx.height);
   riverClip.rect(x,y,Math.ceil((b.x+b.w+gap)*sx)-x,Math.ceil((b.y+b.h+gap)*sy)-y)
 }
}
function dirty(x,y,rx,ry){
 for(let i=0;i<3;i++){
   if(dirtyMask&(1<<i))continue;
   const m=masks[i];
   if(y+ry>=m.top-2&&y-ry<=m.bottom+2&&x+rx>=m.left-2&&x-rx<=m.right+2)dirtyMask|=1<<i;
 }
}
let imageCalls=0,fillCalls=0,maskCalls=0;
function pose(p,r,a){
 if(low&&!curDirty.full){const R=victim.w+2;include(p[0]-R,p[1]-R,p[0]+R,p[1]+R)}
 c.save();c.translate(...p);c.rotate(r);c.globalAlpha*=clamp(a)
}
function sprite(key,p,w,h,r=0,a=1,u=.5,v=.5){
 if(a<=.002||w<.1||h<.1)return;
 if(diagnose)diagnose(track,key,p,w,h,r,a,u,v);
 if(!low){
   const C=cos(r),S=sin(r);
   c.setTransform(C*sx,S*sy,-S*sx,C*sy,p[0]*sx,p[1]*sy);
   c.globalAlpha=clamp(a);imageCalls++;c.drawImage(textures[key].img,-u*w,-v*h,w,h);
   return
 }
 const tex=textures[key],x=p[0],y=p[1];
 if(r===0){
   if(!curDirty.full)include(x-u*w,y-v*h,x+(1-u)*w,y+(1-v)*h);
   if(dirtyMask!==7){
     const q=tex.tight;
     dirty(x+(q.midU-u)*w,y+(q.midV-v)*h,q.halfU*w,q.halfV*h)
   }
   c.setTransform(sx,0,0,sy,x*sx,y*sy)
 }else{
   const C=cos(r),S=sin(r),ac=abs(C),as=abs(S);
   if(!curDirty.full){
     const cx=(.5-u)*w,cy=(.5-v)*h,X=x+C*cx-S*cy,Y=y+S*cx+C*cy;
     const rx=ac*.5*w+as*.5*h,ry=as*.5*w+ac*.5*h;
     include(X-rx,Y-ry,X+rx,Y+ry)
   }
   if(dirtyMask!==7){
     const q=tex.tight,cx=(q.midU-u)*w,cy=(q.midV-v)*h,hx=q.halfU*w,hy=q.halfV*h;
     dirty(x+C*cx-S*cy,y+S*cx+C*cy,ac*hx+as*hy,as*hx+ac*hy)
   }
   c.setTransform(C*sx,S*sy,-S*sx,C*sy,x*sx,y*sy)
 }
 alpha(clamp(a));imageCalls++;c.drawImage(tex.img,-u*w,-v*h,w,h)
}
function resetPose(){
 c.setTransform(sx,0,0,sy,0,0);c.globalAlpha=1;
 if(low)curAlpha=1;
}
function debris(p,t,seed,n,bearing,spread,speed,gravity,colors){
 if(low||t<0||t>1.08)return;
 const count=n;
 for(let i=0;i<count;i++){
   const k=seed+i*13,q=t/(.52+rnd(k)*.55);
   if(q>=1)continue;
   const theta=bearing+spread*(rnd(k+1)-.5),v=speed*(.38+.72*rnd(k+2));
   const d=(.085+q-.32*q*q)*v;
   const x=p[0]+d*cos(theta),y=p[1]+d*sin(theta)+gravity*q*q;
   const s=1.4+3.7*rnd(k+6),room=min(x,W-x,y,H-y);
   if(room<2*s||x>partner.x-3*s&&x<partner.x+partner.w+3*s&&y>partner.y-3*s&&y<partner.y+partner.h+3*s)continue;
   const C=cos(theta+q*3.4),S=sin(theta+q*3.4);
   c.setTransform(C*sx,S*sy,-S*sx,C*sy,x*sx,y*sy);
   c.globalAlpha=(1-smooth(step(.45,1,q)))*smooth(step(2*s,4*s,room));
   c.fillStyle=colors[i%colors.length];fillCalls++;c.fillRect(-s,-s*.3,s*2,s*.65);
 }
}
function label(p,key,size,a,slot){
 const {img,txt}=texts[key],w=size*img.width/112,h=size*img.height/112;
 if(diagnose)diagnose('label',txt,p,w,h,0,a,.5,.5,slot.kind);
 if(low){
   if(!curDirty.full)include(p[0]-w/2,p[1]-h/2,p[0]+w/2,p[1]+h/2);
   alpha(clamp(a))
 }else c.globalAlpha=clamp(a);
 imageCalls++;c.drawImage(img,p[0]-w/2,p[1]-h/2,w,h)
}
function results(ms){
 const age=ms-act.react,u=out(step(0,225,age)),a=1-smooth(step(act.fade-34,act.end-85,ms));
 if(age<0||a<=0)return;
 const k=.8+.2*out(step(0,62,age))+.22*sin(PI*step(0,208,age))-.075*u;
 const b=act.id==='B';
 const p=lerp(at(dst,0,b?-.11*victim.h:0),[victim.x+victim.w*.5,victim.y+victim.h*(b?.134:.225)],u);
 const size=victim.w*.212*k;
 label(p,act.id,size,a,victim);
 if('QY'.includes(act.id))label(at(p,0,-.71*size),'all',victim.w*.081,a,victim);
 if(!act.split)return;
 const start={Q:1130,G:1120,B:1235}[act.id];
 if(ms<start)return;
 const z=out(step(start,start+226,ms)),w=partner.w,shield=act.id==='G';
 const pos=lerp(aid,[aid[0],partner.y+partner.h*.305],z);
 const amp=.88+.12*z+.10*sin(PI*z),aa=b?1-smooth(step(1570,1780,ms)):a;
 if(aa<=0)return;
 label(pos,b?'clear':shield?'shield':'heal',amp*w*(b?.198:.295),aa,partner);
 label(at(pos,0,(shield?.19:-.188)*w),shield?'guard':'all',w*.121,aa,partner)
}
function paint(ms,{bare=false,art=false,mainOnly=false,sideOnly=false,raw=false}={}){
 imageCalls=fillCalls=maskCalls=0;dirtyMask=low?0:7;
 if(low)beginLow();
 else{invalidate();resetPose();c.clearRect(0,0,W,H)}
 try{
 if(ms>=0&&ms<act.end){
   const {launch,hit,end,stop,fade,dim,hold,jitter,cut}=act;
   const t=ms<hit?ms:max(hit,ms-stop);
   const charge=smooth(step(0,launch-100,t)),fly=step(launch,hit,t),age=t-hit;
   const contact=ms>=hit,flash=contact&&ms<hit+cut,locked=contact&&ms<hit+stop;
   const residual=1-smooth(step(fade,end,ms)),phase=step(hit+cut,hit+stop,ms);
   const shake=locked&&!flash?jitter*sin(phase*PI*({Q:6,G:5,Y:2.5,B:3}[act.id])):0;
   const qLowFade=low&&act.id==='Q'?1-smooth(step(160,360,age)):1;
   const dark=low&&!contact?0:flash?dim:contact?hold*(1-.64*smooth(step(0,238,age)))*residual*qLowFade:
      .08*charge+.085*smooth(step(.45,1,fly));
   const state={ms,t,age,charge,fly,contact,flash,residual,shake,elapsed:t-launch};
   
   const showResults=!art&&!bare;
   if(low){
     if(showResults&&dark>0){curDirty.full=true;curDirty.empty=false}
     hornWindow=act.id==='Q'&&ms>0&&!sideOnly&&t<613;
     if(hornWindow&&!curDirty.full)hornBounds(out(charge))
   }
   track='main';if(ms>0&&!sideOnly)attacks[act.id](state);
   if(low&&hornWindow)curAlpha=NaN;
   track='side';if(act.split&&!mainOnly)({Q:springTide,G:crags,B:unbind})[act.id](state);
   // Include the dim in the protected pixels, then place the number on top.
   if((showResults&&dark>0)||(!raw&&dirtyMask))c.setTransform(1,0,0,1,0,0);
   if(showResults&&dark>0){
     c.globalCompositeOperation='destination-over';if(low)alpha(dark);else c.globalAlpha=dark;
     if(riverClip){c.save();c.clip(riverClip,'evenodd')}
     c.fillStyle=act.tint;fillCalls++;c.fillRect(0,0,fx.width,fx.height);
     if(riverClip)c.restore();
     dirtyMask=7;
   }
   if(!raw&&dirtyMask){
     if(low)alpha(1);else c.globalAlpha=1;
     c.globalCompositeOperation='destination-out';
     let first=0;
     if(pairMask&&(dirtyMask&pairBits)===pairBits){
       const m=pairMask;maskCalls++;imageCalls++;c.drawImage(m.img,m.x,m.y,m.w,m.h);
       dirtyMask&=~pairBits;
       first=portrait?0:2;
       // When the pair was the entire set the reset below will be skipped.
       if(!dirtyMask)c.globalCompositeOperation='source-over'
     }
     for(let i=first;i<3;i++)if(dirtyMask&(1<<i)){
       const m=masks[i];maskCalls++;
       imageCalls++;c.drawImage(m.img,m.x,m.y,m.w,m.h)
     }
   }
   if(dirtyMask||dark>0)c.globalCompositeOperation='source-over';
   if(showResults&&ms>=act.react){resetPose();results(ms)}
 }
 }catch(error){
   if(low){
     // At most two nested saves in silk, one in the river clip. Canvas
     // restore on an empty stack is a no-op.
     c.restore();c.restore();c.globalCompositeOperation='source-over';invalidate()
   }
   throw error
 }
 if(low){const d=prevDirty;prevDirty=curDirty;curDirty=d}
}
