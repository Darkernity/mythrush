'use strict';
function silk(p,w,h,rotation,phase,alpha){
 if(w<1||alpha<=.002)return;
 const tex=parts.scroll.img,divs=low?3:6;
 const hinge=i=>h*.145*sin(i*6.66/divs+phase);
 if(low&&dirtyMask!==7)dirty(p[0],p[1],.5*w+.65*h,.5*w+.65*h);
 resetPose();pose(p,rotation,alpha);
 for(let i=0;i<divs;i++){
   const x=w*(i/divs-.5),y=hinge(i),dx=w/divs,overlap=i===divs-1?0:1.25;
   if(diagnose)diagnose('main','scrollStrip',p,dx,h,rotation,alpha,i,divs);
   c.save();c.transform(1,(hinge(i+1)-y)/dx,0,1,x,y);
   imageCalls++;c.drawImage(tex,tex.width*i/divs,0,tex.width/divs,tex.height,0,-h/2,dx+overlap,h);
   c.restore()
 }
 c.restore()
}
function unbind({ms}){
 const w=partner.w,charm=focus('jade'),lock=at(aid,0,.042*partner.h);
 const snap=ms>=1050,flight=step(1090,1215,ms),toss=out(flight);
 const keep=1-smooth(step(1195,1255,ms)),slant=.065;
 if(ms<1255){
   sprite('under',lock,1.04*w,.56*w,slant,1-smooth(step(1090,1215,ms)));
   for(const s of [-1,1]){
     const width=w*(s<0?.405:.445),height=w*(s<0?.275:.295);
     // Register the opposing jaws, then let each half spin around its own mass.
     const along=s*(.481*width+(snap?.0275:-.013)*w);
     const dir=(s<0?202:24)*rad,travel=w*(s<0?.40:.38)*toss;
     const p=at(lock,along*cos(slant)+travel*cos(dir),along*sin(slant)+travel*sin(dir));
     p[1]=min(p[1],partner.y+.80*partner.h);
     const scale=1-.14*toss;
     sprite(s<0?'shackleLeft':'shackleRight',p,width*scale,height*scale,
        slant+(s<0?-1.35:1.42)*toss,keep)
   }
 }
 if(ms<540)return;
 const u=step(540,1050,ms);
 function path(f){
   if(!portrait)return bez(charm,at(charm,147,0),at(lock,-36,-143),lock,f);
   const edge=[.974*W,.331*H],corner=[.976*W,.438*H];
   if(f<.33)return bez(charm,at(charm,105,-24),at(edge,-6,-103),edge,f/.33);
   if(f<.62)return lerp(edge,corner,(f-.33)/.29);
   return bez(corner,at(corner,-58,64),at(lock,101,-71),lock,(f-.62)/.38)
 }
 if(ms<1113){
   const p=path(u),rim=portrait?smooth(step(.19,.33,u))*(1-smooth(step(.70,.84,u))):0;
   const tail=path(max(0,u-(portrait?.128:.315)));
   const ht=(.13+.29*out(step(0,.29,u)))*w*(1-.78*rim);
   const rot=angle(tail,p)+.066;
   sprite('jade',p,17+dist(tail,p)*1.21,ht,rot,1-smooth(step(1050,1113,ms)),.986,.286)
 }
 if(!snap)return;
 if(ms<1145){
   const f=smooth(step(1090,1145,ms));
   sprite('severFlash',lock,w*(.54-.20*f),w*(.68-.26*f),-.45+toss*.23,1-f,.64,.51);
 }
 if(ms>=1090&&ms<1215)debris(lock,(ms-1090)/225,637,18,-.87,6.21,w*.58,w*.33,['#ddecff','#97ffd9','#abb5c6']);
 if(ms>=1215&&ms<1780){
   const q=step(1215,1780,ms);
   sprite('jade',at(lock,-w*.055,w*(.1-.25*q)),.69*w,.45*w,2.54+q*1.3,1-smooth(step(.37,1,q)));
   if(!low)for(let i=0;i<6;i++){
     const theta=i*2.4,d=w*(.19+.262*q);
     sprite('gem',at(lock,cos(theta)*d,sin(theta)*d-w*.21*q),w*.085,w*.095,theta+q*5,1-q)
   }
 }
}
attacks.B=function(state){
  const {ms,t,charge,age,fly,elapsed,contact,flash,shake,residual}=state;
  const hoof=focus('hoof'),charm=focus('jade'),w=victim.w,h=victim.h;
  const surge=out(charge),power=1-smooth(step(440,648,t));
  if(power>0){
    sprite('brush',hoof,origin.w*.677*surge,origin.w*.378*surge,-.32-surge*.37,power,.24,.58);
    sprite('eye',src,19+45*surge,27+103*surge,0,power*min(t/82,1));
    sprite('gem',charm,39*surge,50*surge,-.22,power);
    sprite('scroll',src,104*charge,67*charge,-.35,power,.92,.5)
  }
  if(elapsed<0)return;
  const top=at(dst,-w*.08,-h*.30),u=fly*(.56+.44*fly);
  const pos=arc(src,top,u,portrait?-31:-67,portrait?-76:0);
  const size=out(step(0,.50,fly));
  const wrap=smooth(step(.73,1,fly)),returning=smooth(step(206,704,age));
  const p=at(dst,shake*.24,shake*.97077),ink=at(p,-.074*w,.002*h);
  const drift=out(step(0,204,age)),f=step(0,1,1-residual);
  const roll=1-smooth(step(406,828,age));
  const inkLife=1-smooth(step(20,419,age));
  if(flash){
    // A local paper exposure. Geometry, splatter and seal detail are atlas pixels.
    sprite('paperTear',at(ink,0,-.02*h),w*(portrait?1.06:1.12),h*.84,-.015,1);
    sprite('brushCut',ink,w*(portrait?1.16:1.30),h*.89,-.83);
    sprite('vermilionCut',ink,w*(portrait?1.24:1.48),h*1.16,.032);
    const press=w*.616*(1.28-.28*out(step(1040,1080,ms)));sprite('sealCut',p,press,press,-.038);
    return
  }
  const length=w*(.277+.907*size),breadth=w*(.176+.303*size);
  if(wrap>0){
    const left=at(ink,-.301*w*wrap,.042*h);
    const right=at(ink,.301*w*wrap,.008*h);
    for(const [a,sg] of [[left,-1],[right,1]]){
      const q=lerp(top,a,wrap);
      sprite('brush',q,h*.877,w*(portrait?.535:.57),sg*1.425,wrap*roll);
      silk(q,w*(1.092-.34*returning),w*.417,sg*1.55,fly*8+sg*returning,wrap*roll)
    }
  }
  const spin=portrait?mix(-1.17,.22,smooth(step(.48,1,fly))):-.295+.58*fly;
  const pos2=at(pos,0,drift*42);
  sprite('brush',pos2,length*(portrait?1.008:1.092),breadth*1.46,spin-.11,size*roll);
  silk(pos2,length,breadth,spin,fly*8.4+drift,roll);
  const press=contact?1:0;
  if(!press)return;
  const stamp=lerp(top,p,press*press),base=w*(.29+.323*press);
  if(contact){
    sprite('brush',portrait?at(ink,.024*w,0):ink,w*(portrait?1.076:1.123),h*(.781-.08*returning),-.72-.22*drift,residual);
    sprite('vermilion',ink,w*((portrait?1.214:1.29)+(portrait?.014:.046)*drift),h*(1.057+.066*drift),-.022,residual*(1-.43*returning));
    if(!low)sprite('vermilion',at(ink,-.011*w,.03*h),w*1.18,h*.985,.22,inkLife*.89);
  }
  sprite('seal',stamp,base,base,.23*(1-press)-.039,press*residual);
  if(age>0){
    debris(p,age/850,37,58,-1.94,5.88,425,296,['#ffca52','#297098','#be301c','#edcd76']);
    for(let i=0;i<(low?1:3);i++){
      const u=step(420,956,age),phi=(i-1)*1.9-1.64;
      const q=at(ink,w*cos(phi)*(.25+.174*u),w*sin(phi)*(.265+.25*u)+u*u*h*.48);
      const s=w*(.212+.048*i);
      sprite(i===0?'page2':'page',q,s*(.36+.64*abs(cos(u*6+i))),s*1.14,phi+f*3.95,residual*out(u))
    }
  }
};
