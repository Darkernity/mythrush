'use strict';
// No side channel. The mobile breaker strikes with its lower lip while the
// centre of the roller follows a 40 degree vector through the diagonal corridor.
attacks.Y=function({ms,t,elapsed,age,contact,fly,flash,shake,residual}){
 const hub=focus('dam'),mouth=focus('mouth'),w=victim.w,h=victim.h;
 const draw=out(step(0,220,t)),gold=out(step(220,395,t)),breakup=out(step(0,172,elapsed));
 const power=1-breakup;
 if(power>0){
   const pull=lerp(src,hub,draw),pulse=step(400,500,t)*sin(t*.164);
   for(const side of [-1,1]){
     const tip=at(pull,side*36*draw,0);
     sprite('current',src,24+dist(src,tip),64+7*gold,angle(src,tip)+.09*side,power*min(1,t/47),.08,.49);
     const root=focus(side===1?'right':'left');
     sprite('wing',root,(54+68*gold)*draw,53,angle(root,hub),power,.12,.48)
   }
   sprite('wing',focus('wing'),96*draw,53,-.78,power);
   if(t>=220){
     sprite('damWall',at(hub,pulse*1.1,pulse*1.75),(.50+.34*gold)*origin.w,(.12+.25*gold+.025*pulse)*origin.w,.05,power,.48,.52);
     sprite('wing',mouth,dist(hub,mouth)*gold*1.17,50,angle(mouth,hub),power,.09,.46)
   }
 }
 if(elapsed<0)return;
 const spill=out(step(0,475,age)),washout=smooth(step(129,672,age));
 const growth=out(step(0,.62,fly)),surge=fly*(.56+.44*fly);
 const tilt=portrait?rad*40*smooth(step(500,660,t)):0;
 let center;
 if(portrait){
   const turn=[.45*W,.277*H],run=dst[0]-.032*w-turn[0];
   const finish=at(turn,run,run*Math.tan(rad*40));
   center=t<660?arc(hub,turn,step(500,660,t),-50):lerp(turn,finish,step(660,1060,t)**1.17);
   center=at(center,-.109*w*spill,h*.243*spill)
 }else center=arc(hub,at(dst,-.34*w,9),surge,15);
 const x=center[0]+shake*.81+(portrait?0:spill*w*.275);
 const y=max(center[1],portrait?0:284*(.36+.64*growth))+.586*shake+washout*.17*h;
 const wide=.56+.44*growth,high=(.36+.64*growth)*(1-.77*washout);
 const mass=1-smooth(step(295,670,age));
 const phase=fly*6+max(0,age)/98,rock=sin(phase);
 const force=out(step(0,244,age)),splash=1-smooth(step(75,529,age));
 const front=at(dst,shake*.81-.09*w+force*(portrait?-.01:.038)*w,shake*.586-.025*h);
 const k=portrait?.812:1;
 if(flash){
   sprite('currentCut',[x-w*.14,y+.132*h],w*1.65*k,h*.77,tilt+.06);
   sprite('rollerCut',[x,y],w*1.22*k,h*1.224,tilt-.045);
   sprite('crownCut',front,w*1.39*k,h*1.04,-.116);
   sprite('wing',at(front,-.088*w,-.035*h),w*1.24,52,-.96);
   return
 }
 if(mass>0){
   if(!low){
     const tail=lerp(hub,[x,y],.53+.41*spill);
     const breadth=dist(tail,[x,y])+w*(.83+.08*rock);
     sprite('current',at(tail,0,h*.13*high),breadth,h*.625*high,tilt+.08-.14*spill,mass*.92*growth)
   }
   // Redistribute just the inner water under the lip after thaw on Low.
   // The crest, trajectory and the five source rock pieces stay unchanged.
   const tuck=low&&portrait?smooth(step(0,140,age))*(1-smooth(step(178,280,age))):0;
   sprite('current',[x-.116*w*cos(phase),y+h*.116*high],w*1.27*wide*k,h*.83*high,tilt+.06*rock,mass,.5+.06*tuck,.5+.12*tuck);
   sprite('roller',[x,y-(portrait?0:.032*h*rock)],w*(1.09-.045*rock)*wide*k,h*1.229*high,tilt+(portrait?.025*rock:.114*rock-.061),mass);
   if(elapsed<225){
     const active=1-step(57,225,elapsed);
     sprite('wing',lerp(src,[x+w*.32,y+h*.205],breakup),w*breakup,83,tilt-.28,active);
     sprite('wing',lerp(hub,[x+.33*w,y-.14*h],breakup),w*.83*breakup,90,tilt+.31,active)
   }
 }
 if(!contact)return;
 if(ms>=1280){
   const q=step(1280,2060,ms);
   sprite('wetRunoff',at(dst,-.058*w,(-.11+.41*q)*h),w*.989,h*.855,-.08,.95*out(step(0,.18,q))*(1-smooth(step(.66,1,q))))
 }
 if(!low)sprite('roller',at(front,-w*.075,h*(.024+.2*washout)),w*1.27*(portrait?.923:1),h*(.96-.57*washout),.032+.133*force,.94*splash);
 sprite('crown',at(front,.026*w*force,-.066*h*force),w*(1.278+.08*force)*(portrait?.863:k),h*(1.078+.08*force),-.11-.043*force,splash);
 if(ms>=1165){
   for(let i=0;i<(low?2:5);i++){
     const u=step(0,574+55*i,age),s=w*(.077+.083*rnd(i+42));
     const q=at(front,w*((i-2)*.083+(i-1.56)*.173*u),h*(-.072-(.51+.32*rnd(i+6))*u+1.32*u*u));
     sprite('damRubble'+(i+1),q,s,s*.812,i+6.2*u,1-smooth(step(.48,1,u)))
   }
   debris(front,age/872,313,49,-1.12,2.46,287,390,['#f9efdc','#d6a05d','#aa8843'])
 }
};
