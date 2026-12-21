'use strict';
function springTide({ms,residual}){
 if(ms<act.branch)return;
 const pearl=focus('pearl'),w=partner.w,h=partner.h,age=ms-act.arrive;
 const end=at(aid,portrait?-.211*w:0,h*.245);
 function route(u){
   if(!portrait)return arc(pearl,end,u,55,reverse?69:-69);
   const edge=[.034*W,.383*H];
   return u<.49?bez(pearl,[.046*W,.239*H],[.039*W,.296*H],edge,u/.49):
     bez(edge,[.027*W,.49*H],[.082*W,.776*H],end,(u-.49)/.51)
 }
 if(age<185){
   const u=step(act.branch,act.arrive,ms),p=route(u),tail=route(max(0,u-(portrait?.152:.48)));
   const a=1-smooth(step(4,185,age)),size=out(step(0,.31,u));
   const h1=origin.w*(.125+.294*size)*(portrait?.165+.835*smooth(step(26,114,p[0])):1);
   sprite('spring',p,24+dist(tail,p)*1.19,h1,angle(tail,p),a,.94,.43);
   if(!low)sprite('buds',p,14+min(p[0]*1.20,35)*size,18+30*size,u*3,a)
 }
 if(age<0)return;
 const lift=out(step(0,221,age)),fall=1-residual;
 for(const sign of [-1,1]){
   const p=lerp(end,at(aid,sign*w*.288,-h*.045+fall*h*.18),lift);
   sprite('spring',p,w*(.42+.86*lift),w*(low?.60:.568),sign*(-.22-1.17*lift),residual);
   const u=step(0,728,age);
   if(!low)sprite('buds',at(p,sign*7,-h*.38*u),w*.36,w*.33,sign*(.3+u*2),lift*residual);
   if(!low)for(let i=0;i<5;i++){
     const q=(age/470+i*.214)%1,pt=at(aid,sign*(.3+.101*rnd(i))*w,(-.41+.8*q)*h);
     sprite('buds',pt,14,30,.1,sin(PI*q)*lift*residual)
   }
 }
}
// In the reverse formation the *tail* leaves the mouth. The spine is already
// extended when it turns, so the tangent can rotate without changing its mass.
function lightningSpine(t,w,turn){
 const u=step(440,740,t),d=smooth(step(760,880,t)),appear=out(step(440,594,t));
 let center,len,ht,r;
 if(reverse){
   const v=step(440,604,t),z=step(604,740,t);
   const entry=at(src,142,-105),top=[874,148];
   center=t<=604?bez(entry,[1148,222],[1064,192],top,v):
     bez(top,[692,150],[577,139],at(turn,148,2),z);
   r=mix(-.81,-PI,smooth(v))-.22*z;
   len=w*1.22*(.73+.27*smooth(u));ht=w*.628*(.71+.29*smooth(u))
 }else{
   const head=portrait?bez(src,[.705*W,.074*H],[.771*W,.169*H],turn,u):arc(src,turn,u,-42);
   r=portrait?mix(-.14,1.21,smooth(step(.005,.863,u))):-.29+.32*u;
   len=min(w*(portrait?1.04:1.31),dist(head,src)+54);ht=w*.63*appear;
   center=at(head,-.45*len*cos(r),-.45*len*sin(r));
   if(!portrait){
     center[0]+=69*out(step(0,.375,u))*(1-smooth(step(.38,1,u)));
     center[1]-=26*sin(u*PI)
   }
   if(portrait){
     const peel=out(step(0,.253,u));
     center[0]+=peel*(44+21*u+63*(1-smooth(step(.37,.60,u))));
     center[1]+=peel*(14-34*u-32*(1-smooth(step(.35,.61,u))))
   }
 }
 if(d>0){
   const final=reverse?-4*PI/3:PI/3;
   center=lerp(center,at(turn,cos(final)*92,sin(final)*92),d);
   r=mix(r,final,d);len*=1-.22*d;ht*=1-.24*d;
 }
 sprite('ridge',center,len,ht,r,1-d,.54,.425)
}
function downpour(p,w,h,t,age,flash){
 const sign=reverse?-1:1,theta=(reverse?120:60)*rad;
 const advance=step(740,1040,t),alpha=1-smooth(step(48,352,age));
 const fall=step(0,340,age);
 // The front (u=.86) moves continuously through the turn. Leave the tail
 // above the viewport while diving. Never shorten/straighten it at the top.
 const lead=(-.47+.94*advance*(.68+.32*advance)+.12*fall)*h;
 const tip=at(p,lead*cos(theta)-(portrait?.208*w*(1-smooth(step(882,1040,t))):0)-sign*.14*w*fall,lead*sin(theta));
 // With the middle veil removed, carry C over the exposed shoulder.
 // Move along the same rain axes. Keep the spear and A tip registration.
 if(low){
   const along=.02*1.36*h*advance,across=-.09*.52*w*advance;
   tip[0]+=cos(theta)*along-sin(theta)*across*sign;
   tip[1]+=sin(theta)*along+cos(theta)*across*sign
 }
 // Back and middle clusters, forked core, then the fast foreground needles.
 for(const i of [1,0,-1,2]){
   if(i===-1){
     sprite(flash?'boltSpearCut':'boltSpear',tip,1.36*h*(.64+.36*advance),w*.52,theta,
        alpha*out(step(740,835,t))*(flash?1:.88),.86,.50);
     continue
   }
   if(low&&i===1)continue;
   const start=[780,805,830][i],u=step(start,1040,t);
   if(t<start)continue;
   const r=[58,63,55][i]*rad,dir=reverse?PI-r:r;
   const side=sign*(portrait?[-.14,.18,.02]:[-.18,.18,.01])[i]*w;
   const drift=out(step(0,[530,625,415][i],age));
   const gust=portrait?w*(i===1?-.343*(1-smooth(step(882,1040,t))):i===2?.04*(1-drift):0):0;
   const strike=[.48,.42,.40][i];
   const run=(-.47+(strike+.47)*u*(.6+.4*u)+[.052,.106,.034][i]*drift)*h;
   const front=at(p,side+gust+cos(dir)*run-sign*[portrait?(low?.012:.056):.074,.109,.018][i]*drift*w,sin(dir)*run);
   if(low){
     const carry=i===2?.68+.32*u:u;
     const along=(i===2?(portrait?-.33:-.19)*.92:.01*1.38)*h*carry;
     const across=(i===2?(portrait?-1.29:-1.46)*.58:(portrait?.138:.13)*.72)*w*carry*sign;
     front[0]+=cos(dir)*along-sin(dir)*across;
     front[1]+=sin(dir)*along+cos(dir)*across;
     if(portrait)front[0]+=i===2?-.188*w*smooth(step(810,897,t))*(1-smooth(step(882,1040,t))):(.079-.023*smooth(step(1020,1040,t)))*w*u
   }
   const trailing=1-smooth(step(420,i===2?640:540,age));
   const key='rainBundle'+'ABC'[i]+(flash?'Cut':'');
   // Cross-axis registration follows the paint. Reversing the direction
   // also reverses the normal. Keep the foreground spray inside the turn.
   const cross=i===1?(portrait?.47:reverse?.62:.46):i===2?-.408:.5;
   const intensity=flash?[1,.85,.95][i]:[1,.82,.96][i];
   const anchor=i===1&&portrait?.93:i===1&&reverse?.90:i===2?.68:.86;
   sprite(key,front,h*[1.38,1.12,.92][i]*(.64+.36*u),w*[.72,.68,.58][i],
      dir,intensity*trailing*out(step(0,.48,u)),anchor,reverse?1-cross:cross)
 }
}
attacks.Q=function({t,age,contact,charge,elapsed,flash,shake,residual}){
 const w=victim.w,h=victim.h,p=at(dst,shake*.866,-shake*.5);
 const power=1-smooth(step(434,613,t)),ready=out(charge);
 if(power>0){
   const L=focus('hornL'),R=focus('hornR');
   // Affine registration maps the two open tips to the separate horn sockets.
   const mid=lerp(L,R,.5),a=lerp(mid,src,ready);
   if(ready>.001){
     const x=(mid[0]-a[0])/.88,y=(mid[1]-a[1])/.88;
     // The two bright tips are at u=.94, v=.25 and .75 after de-matting.
     const dx=(R[0]-L[0])/.50,dy=(R[1]-L[1])/.50;
     const tex=parts.hornFork.img;
     c.setTransform(x*sx,y*sy,dx*sx,dy*sy,a[0]*sx,a[1]*sy);
     c.globalAlpha=min(1,power*ready*1.15);imageCalls++;c.drawImage(tex,-.06,-.5,1,1);
     if(diagnose){diagnose('main','hornL',L);diagnose('main','hornR',R)}
   }
   const cloudPower=1-smooth(step(365,440,t));
   sprite('stormCloud',at(src,.06*origin.w,-.04*origin.w),origin.w*(.28+.46*charge),origin.w*(.14+.22*charge),-.42+.28*ready,step(60,170,t)*cloudPower*.92,.46,.54);
   if(!low)sprite('buds',focus('pearl'),60*ready,56*ready,-.23*charge,power)
 }
 if(elapsed<0)return;
 // Leave room to the right of Xuanwu even for the translucent spray at the
 // turn. The returning drift reaches zero ahead of contact.
 const wind=portrait?w*.443:0;
 const theta=reverse?2*PI/3:PI/3,turn=at(dst,(portrait?w*.048:0)-cos(theta)*h*.47,-sin(theta)*h*.47);
 if(t<880)lightningSpine(t,w,turn);
 if(contact&&!flash){
   const a=.78*(1-smooth(step(105,413,age)));
   sprite('splash',at(p,-.04*w,.18*h),w*.82,h*.50,-.09,a);
 }
 if(t>=740)downpour(at(p,wind*(1-smooth(step(882,1040,t))),0),w,h,t,age,flash);
 if(age>0){
   if(t<=1420)debris(at(p,0,.30*h),age/290,54,44,-1.52,3.32,187,188,['#9ddfff','#fff5ce','#97baf7']);
   if(!low&&age>295){
     const fall=step(295,640,age);
     sprite('rainBundleC',at(p,w*(-.141+.204*fall),h*(.08+.34*fall)),h*.77,w*.32,reverse?2.07:1.07,.65*residual*sin(PI*fall))
   }
 }
};
