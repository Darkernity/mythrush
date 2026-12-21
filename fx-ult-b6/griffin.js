'use strict';
function crags({ms,residual}){
 if(ms<act.branch)return;
 const vein=focus('vein'),w=partner.w,h=partner.h;
 const u=step(480,960,ms),snap=out(step(980,1020,ms));
 const overshoot=5*(1-smooth(step(1020,1085,ms)));
 const scale=.28+.72*out(step(0,.85,u));
 for(const s of [-1,1]){
   const open=s*.48*w,lock=s*(s<0?.335:.315)*w-s*overshoot;
   const end=at(aid,open,h*(s<0?-.02:-.055));
   const a=portrait?at(vein,(s<0?-.35:.28)*origin.w,(s<0?.35:.42)*origin.h):
     at(vein,(reverse?-1:1)*246+s*.21*w,reverse?-93:-148+s*15);
   const b=portrait?at(end,s*.52*w,(s<0?-.18:-.22)*h):
     at(end,(reverse?-1:1)*(s===(reverse?-1:1)?-.16:.42)*w,(reverse?-.31:-.83)*h);
   // Finish the wide lateral detour before descending beside the lion.
   // Keep the last part moving until the open arrival at 960 ms.
   const v=portrait?u:u+.247*sin(PI*u)**2;
   const p=bez(vein,a,b,end,v);
   if(!portrait){
     const spread=sin(PI*step(.152,1,u))**2;
     p[0]+=spread*w*(s<0?(reverse?-.11:-.032):reverse?.14:.15);
     if(!reverse){
       if(s>0)p[0]+=.138*w*sin(PI*step(615,748,ms))**2;
       p[1]+=spread*h*(s<0?.078:.13)
     }
   }
   // Keep the two principal tracks separated through the tight part of
   // the portrait turn, without moving either endpoint.
   if(portrait&&s<0)p[0]+=.286*w*sin(PI*step(0,.79,u))**2;
   if(portrait&&s>0)p[0]-=w*(.21*sin(PI*step(.28,1,u))**2+.124*sin(PI*step(.72,1,u)));
   if(portrait){
     const skirt=sin(PI*step(.18,.94,u))**2;
     p[1]+=(s<0?.315:.28)*h*skirt;
     p[0]+=w*(s<0?.112:.241)*sin(PI*step(.23,.851,u))**2
   }
   p[0]+=snap*(lock-open);
   const rot=(s<0?-.06:.07)+s*(1-u)*.28;
   const leftPivot=portrait?.385-.061*snap:.385-(reverse?0:.097*smooth(step(860,960,ms))*(1-snap));
   sprite(s<0?'shellLeft':'shellRight',p,w*(s<0?.50:.54)*scale,h*(s<0?.86:.88)*scale,rot,residual,s<0?leftPivot:.655-.161*snap,s<0?.53:.516);
 }
 if(!low&&ms>=1020&&ms<1100){
   for(const k of [-.14,.16])sprite('impactSparks',at(aid,0,k*h),w*.24,w*.24,k*10,.65*(1-step(1020,1100,ms)),.78,.22)
 }
}
function diveArc(u,w,h){
 const wing=focus('wing'),base=lerp(wing,src,.5),pivot=at(base,reverse?-.55*w:portrait?-.262*w:-.553*w,reverse?-51:portrait?-40:-63);
 let center,r,k;
 if(reverse){
   const a=step(0,.35,u),b=step(.35,.68,u),d=step(.68,1,u);
   const apex=[238,182],far=[730,197];
   center=u<.35?bez(pivot,[333,307],[280,251],apex,a):
     u<.68?bez(apex,[378,186],[518,194],far,b):
     bez(far,[815,237],[918,260],dst,d);
   r=.23+1.11*smooth(step(.08,.37,u))+.22*smooth(step(.44,.55,u))+1.98*smooth(step(.59,1,u));
   k=.729+.071*smooth(step(.55,.68,u))+.20*smooth(step(.69,1,u))
 }else{
   center=portrait?bez(pivot,[.319*W,.16*H],[.258*W,.256*H],dst,u):
     bez(pivot,at(pivot,-121,-4),at(dst,187,39),dst,u);
   r=.34-(portrait?.18:.69)*smooth(step(.16,.86,u))+.23*smooth(step(.86,1,u));
   k=.55+.45*out(step(0,.52,u));
   if(portrait){
     const sweep=out(step(0,.107,u))*(1-smooth(step(.12,.44,u)));
     center=at(center,-101*sweep,-60*sweep)
   }
 }
 const size=w*1.47*k,high=h*1.139*k;
 // The blade has one concave back. Its cutting edge, not its hollow middle,
 // follows the shoulder at the very end of the dive.
 const arrive=smooth(step(.65,1,u)),flip=reverse?-1:1;
 center=at(center,flip*(portrait?.032:.121)*w*arrive,-h*(portrait?.026:.002)*arrive+(reverse||portrait?0:15*sin(PI*u)));
 sprite('arcSlash',center,size,high,r,1,.48,.50);
 for(let i=0;i<(low?1:2);i++){
   const f=(1-u)*i*.124,rot=r-.3+sin(u*4+i)*.65;
   const pt=at(center,flip*(.145+i*.114+f)*w*k,(-.20+.38*i-.175*u)*h*k);
   sprite('featherSharp',pt,w*(.413+i*.081)*k,w*(.046+.064*abs(cos(5*u+i)))*k,rot,step(0,.155,u))
 }
}
attacks.G=function({ms,t,age,charge,fly,contact,flash,shake,residual,elapsed}){
 const wing=focus('wing'),eye=focus('eye'),beak=focus('beak'),vein=focus('vein');
 const w=victim.w,h=victim.h,p=at(dst,sin(38*rad)*shake,cos(38*rad)*shake);
 const start=out(charge),power=1-smooth(step(420,589,t));
 if(power>0){
   sprite('call',eye,86,11,0,power*out(step(0,110,t)),.82,.46);
   sprite('call',beak,153*start,59*start,-.15,power,.94,.5);
   sprite('featherSharp',wing,origin.w*.68*start,74,-.58,power);
   sprite('impactSparks',src,128*start,101*start,-.11,power,.782,.23);
   sprite('impactSparks',vein,113*start,66*start,.64,power,.75,.24)
 }
 if(elapsed<0)return;
 if(!contact){diveArc(fly,w,h);return}
 const axis=-38*rad;
 if(flash){
   sprite('char',p,w*1.55,w*.384,axis);
   sprite('clawCut3Cut',p,w*1.445,w*.305,axis);
   sprite('impactSparks',p,w*.46,w*.43,-.05,.97,.826,.23);
   return
 }
 const u=out(step(0,306,age)),a=1-smooth(step(55,385,age)),flight=step(0,984,age);
 const cooled=1-smooth(step(213,852,age));
 sprite('arcSlash',at(p,w*(portrait?.055-.014*u:.071-.21*u),h*(.016+.049*u)),w*1.54,h*1.12,(portrait?.303+.025*u:.194-.19*u)+(low?.11:0),a,low?.514:.5,low?.486:.5);
 if(!low)sprite('tempered',at(p,w*.07*u,h*.245*u),w*(1.58-.14*u),w*(1.15-.16*u),axis,.9*cooled);
 sprite('clawCut3',at(p,w*.07*u,h*.245*u),w*(1.58-.14*u),w*(1.15-.16*u),axis,.875*residual+.125*cooled,low?.508:.5,low?.48:.5);
 if(ms>=1060){
   sprite('impactSparks',at(p,w*(.111-.038*u),h*(-.11+.207*u)),w*1.16,h,axis+Math.PI/4,1-smooth(step(74,402,age)),low?.616:.64,.40);
   for(let i=0;i<(low?1:2);i++){
     const r=flight*(i?5.4:-4.5);
     const q=at(p,w*(.12+i*.24-.52*flight),h*(-.22-.17*i+.91*flight**2));
     sprite('featherSharp',q,w*(.32+.098*i),w*(.024+.092*abs(cos(2*r+i))),.25+r+i,residual)
   }
   debris(p,age/911,245,48,3.72,3.62,368,411,['#ffa61b','#fbe3a8','#ad5c16'])
 }
};
