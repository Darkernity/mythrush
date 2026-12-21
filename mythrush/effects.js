'use strict'
// Prepainted by tools/paint.cjs and tools/impacts.cjs. No filters in the draw loop.
const Flourish=(()=>{
 const art=[]
 const tiles=Object.fromEntries([
   'rake','bite','crescent','tails','mirror','leash',
   'maw','horizon','stars','sting','ice','gale',
   'scales','roots','lotus','shell','viper','tentacle',
   'ember','spring','bronze','wing','ruts','north'
 ].map((name,i)=>[name,i]))
 async function prepare(){
   await Promise.all([...Atlas.map(v=>v.id),'impacts'].map(async id=>{
     const image=new Image()
     image.src='assets/paint/'+id+'.webp'
     await image.decode()
     art[id]=typeof createImageBitmap==='function'?await createImageBitmap(image):image
   }))
 }
 function begin(canvas,boxes,e,low){
   const a=e.actor,passive=!a,guard=a?.kind==='Guard',strike=a?.kind==='Strike',ult=a?.kind==='Ultimate'
   const id=a?.id??e.events.find(t=>t.source!=null)?.source??10
   const recipe=Atlas[id],level=ult?2:strike?0:1
   const end=passive?490:guard?550:recipe.times[level],hit=Math.round(end*(ult?.534:strike?.448:.49)),react=hit+Math.round(end*.062)
   const cast=boxes[''+(a?.s??0)+e.i],c=canvas.getContext('2d')
   const [cx,cy]=recipe.points[level],x=cast.x+cast.w*cx,y=cast.y+cast.h*cy
   const key=a?''+a.side+a.slot:Object.keys(e.numbers)[0]
   const affected=[...new Set([key,...Object.keys(e.numbers)])].filter(k=>boxes[k])
   const w=cast.w,scale=ult?1.92:strike?1.15:1.53
   const paths=affected.map((k,j)=>{
     const t=boxes[k],tx=t.x+t.w*.5,ty=t.y+t.h*.405
     const L=Math.hypot(tx-x,ty-y),theta=L<.3*w?-Math.PI*.5:Math.atan2(ty-y,tx-x)
     const dx=Math.cos(theta),dy=Math.sin(theta),self=L<w
     function at(t,side=0){
       const u=sin(t*PI),z=u*(ult?1.23:strike?.61:1),osc=sin(t*PI*2),bend=k[1]===0?-1:1
       const amp=Math.min(L*.29,w*.79)
       let h=0,l=0
       switch(id){
         case 0:h=.41*t;l=.17*osc;break
         case 1:h=osc*.82;l=.55*cos(t*PI*2);break
         case 2:h=.12*Math.round(t*6)% .4;l=.17*sin(t*PI*6);break
         case 3:h=.22*sin(t*PI*5);l=-.22;break
         case 4:h=.65*cos(t*PI);l=.11;break
         case 5:h=-1.2*t;l=-.76;break
         case 6:h=1.25*osc;l=.47*sin(t*PI*4);break
         case 7:h=.65*sin(t*PI*3.5);break
         case 8:h=t<.59?.33:.33-2*(t-.59);l=-1.25*(1-t);break
         case 9:h=.7*sin(t*PI*4);l=.3;break
         case 10:h=.54*(1-Math.abs(t-.5)*4);break
         case 11:h=cos(t*tau*1.5);l=.69*sin(t*tau*1.5);break
         case 12:h=.72-t*2;l=osc*.32;break
         case 13:h=.48*(Math.abs((t*7)%2-1)*2-1);break
         case 14:h=1.17*(1-t);l=osc*.51;break
         case 15:h=-osc*t;l=cos(t*tau)*.87;break
         case 16:h=1.46*(1.13-t);l=.8*(1-t);break
         case 17:h=-.23*t;break
         case 18:h=-.87*osc*t;break
         case 19:h=.18*sin(t*PI*8);l=.52*sin(t*PI*4);break
         case 20:h=1.12*cos(PI*t)+.13*osc;break
         case 21:h=.8*sin(PI*t*2.6);l=.45*osc;break
       }
       if(self){h=.65;l=-.67}
       const across=z*((self?w:amp)*h*bend+side*w*.43)
       const along=z*(self?w:amp)*l
       const line=x+(tx-x)*t
       let offset=dx*along-dy*across
       // Ease wide bends inside the viewport in the two outside lanes.
       // Only the lateral offset changes. It is zero at launch and arrival.
       if(ult){
         const room=Math.max(1,(offset<0?line:innerWidth-line)-.39*w)
         const extra=Math.abs(offset)-room*.5
         if(extra>0)offset=Math.sign(offset)*room*(.5+.5*extra/(extra+room*.5))
       }
       return [line+offset,y+(ty-y)*t+dy*along+dx*across]
     }
     return {k,j,at,tx,ty,theta,t}
   })
   // Clear each protected nameplate once after compositing. A compound clip made
   // every translucent stamp pay for all eight cut-outs, including feather dust.
   const plates=Object.values(boxes).map(r=>[r.x-1,r.y+r.h*.854,r.w+2,r.h*.15])
   const tau=Math.PI*2,ratio=canvas.width/innerWidth,ratioY=canvas.height/innerHeight
   const atlas=art[id],state={end,hit,react,draw,calls:0}
   const seed=id*47+level*277
   const debris=Array.from({length:low?6:ult?id===6?36:27:13},(_,j)=>{
     const u=rnd(seed+41*j),angle=(rnd(seed+23*j)*2-1)*PI,speed=(.33+rnd(seed+63*j)*1.18)*scale
     return {u,angle,speed,spin:(rnd(seed+j)*2-1)*6,aspect:.37+u*.54}
   })
   function stamp(n,x,y,w,h,angle,alpha){
     if(alpha<=.006||w<=.1||h<=.1)return
     const dx=Math.cos(angle),dy=Math.sin(angle)
     c.setTransform(ratio*dx,ratioY*dy,-ratio*dy,ratioY*dx,x*ratio,y*ratioY)
     c.globalAlpha=Math.min(1,alpha)
     // Thin paths and feather flecks have wide transparent margins in the atlas.
     const height=n===4?192:n===5&&id!==15?320:512
     const painted=h*height/512
     c.drawImage(atlas,(n%3)*512,Math.floor(n/3)*512+(512-height)/2,512,height,-w*.5,-painted*.5,w,painted)
     state.calls++
   }
   function span(p,q,thick,alpha){
     stamp(4,(p[0]+q[0])/2,(p[1]+q[1])/2,dist(p,q)*1.75,thick,angle(p,q),alpha)
   }
   // All offsets are in the impact atlas' 300-unit print coordinates. Split
   // layers tighten, shear or recoil around the slot, never around the screen.
   function impact({tx,ty,t,j},a,f,support){
     const unit=t.w/300,open=out(step(0,.16,a)),release=smooth(step(.21,.83,a))
     const lift=sin(PI*a),size=(.82+.18*open+.1*release)*(j?.92:1)
     // Leave the final beat to the moving fragments and receding rim light.
     const pigment=f*(1-.65*smooth(step(.32,.78,a)))
     function mark(name,x=0,y=0,s=size,rot=0,alpha=1,h=s){
       const opacity=alpha*pigment
       if(opacity<.006)return
       const n=tiles[name],dx=cos(rot),dy=sin(rot)
       const u=unit*s,v=unit*h
       c.setTransform(ratio*dx*u,ratioY*dy*u,-ratio*dy*v,ratioY*dx*v,(tx+x*unit)*ratio,(ty+y*unit)*ratioY)
       c.globalAlpha=opacity
       c.drawImage(art.impacts,n%6*384,Math.floor(n/6)*384,384,384,-192,-192,384,384)
       state.calls++
     }
     if(support){
       if(id===10)mark('shell',0,22-22*open)
       else if(id===1)mark('mirror',0,57-12*lift,size*.53,-.15+lift*.3,.9)
       return
     }
     switch(id){
       case 0:{
         const cross=out(step(.04,.2,a))
         mark('crescent',-31*open,18,size*1.07,-.18+.71*a)
         mark('rake',54*(1-open)-27*release,22-44*(1-open)+19*release,1.04-.16*release)
         mark('bite',-46*(1-cross)+18*release,12-47*(1-cross)+16*release,1,.06,.22+.61*cross,1.28-.25*cross+.25*release)
         break
       }
       case 1:
         mark('tails',0,14-13*lift,.82+.23*open,-.05+.15*lift,1,.82+.14*open)
         mark('mirror',0,66+18*release,.4+.28*open+.34*release,.16-.57*a,1-.66*release)
         break
       case 2:mark('ice',0,52*(1-open)+63*release,size);break
       case 4:{
         // Stagger the upper, left and right bites. The muzzle advances along
         // its own chain and backs off again before the links unravel.
         const turns=[1.32,-.46,-2.75]
         mark('leash',0,94,.97,PI-.14,.95,.48+.23*release)
         for(const s of [-1,1])
           mark('leash',s*(75+26*release),-18,s*.82,1.03*s+.08,.94,.72-.24*open)
         for(let k=0;k<3;k++){
           const q=turns[k],bite=out(step(.05*k,.09+.05*k,a))
           const d=(k?151:113)-32*bite+29*release
           mark('maw',-cos(q)*d,10-sin(q)*d,.45,q-.14*(1-bite),.76+.24*bite,(k===2?-1:1)*(.53-.11*bite+.12*release))
         }
         break
       }
       case 5:{
         const sweep=out(step(0,.24,a))
         mark('horizon',-62+65*sweep+15*release,16*release,1.02+.4*sweep,0,1,1.17-.58*release)
         if(!low)mark('horizon',-22+48*release,25+37*release,1.22-.59*release,0,.48*lift,-.59)
         break
       }
       case 6:case 12:case 16:{
         for(const s of [-1,1]){
           const arc=(id===16?.53:id===12?.34:-.26)*lift
           mark(id===6?'gale':id===12?'ember':'wing',s*(12+27*lift),21-42*release,s*size,s*arc,1,size)
         }
         break
       }
       case 7:mark('scales',0,0,size,.24+1.84*a);break
       case 8:mark('roots',0,48*(1-open)+44*release,size,-.11+.26*a);break
       case 9:mark('lotus',0,31*(1-open)-22*release,size,.08*lift);break
       case 10:mark('viper',26*(1-open),-7*lift,size,.34-.87*lift);break
       case 11:mark('tentacle',0,0,size,1.56*a);break
       case 13:{
         // Keep the joint pinned to the seventh star as the barb swings.
         const q=-.25*(1-open)+.24*lift-.38*release
         mark('sting',130-130*cos(q)-73*sin(q),-73-130*sin(q)+73*cos(q),1,q)
         mark('stars',0,0,1,0,1-.33*release)
         break
       }
       case 14:mark('spring',0,23*(1-open)+16*release,size,0,1,size*(1+.14*lift));break
       case 15:mark('bronze',0,0,size*(1.19-.27*lift),-.2+.4*a);break
       case 17:mark('ruts',-71+78*open+37*release,0,size,.035,1,1.07-.21*lift);break
       case 20:mark('north',32-67*a,0,size,-.3+.71*a);break
     }
   }
   function draw(ms){
     state.calls=0
     c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,canvas.width,canvas.height)
     if(ms>=end)return
     c.save()
     const charge=step(0,hit*.48,ms),launch=hit*(strike?.23:.39)
     const fly=step(launch,hit,ms),age=step(hit,end,ms)
     const time=ms/end,fade=1-smooth(step(.57,1,age)),tail=(1-step(.04,.41,age))
     const energy=sin(PI*step(0,hit*1.16,ms))
     if(!passive){
       const size=w*(.18+smooth(charge)*.6)*scale
       stamp(3,x,y,size,size,time*5,energy)
       stamp(0,x,y,w*scale*.55,w*scale*.48,paths[0].theta,energy*(1-fly))
       const n=low?2:ult?8:4
       for(let j=0;j<n;j++){
         const az=tau*j/n+charge*2.9+id,dist=w*.69*(1-.85*charge)
         stamp(5,x+cos(az)*dist,y+sin(az)*dist,w*.2,w*.1,az+.8,energy*(1-fly))
       }
     }
     for(const path of paths){
       const {at,tx,ty,theta,j,t}=path
       const support=!!j&&a&&+paths[j].k[0]===a.s&&a.side!==a.s
       const weight=j?.71:1,reach=w*scale*weight
       if(!passive&&fly>0&&age<.41){
         const count=ms>=hit?(j?1:low?2:4):low?(j?1:paths.length>4?3:5):j?(support?2:4):ult?15:10
         // Hand the last part of the streak off to the silhouette.
         const handoff=ult?1-.76*smooth(step(.73,1,fly)):1
         const far=ult?.88:strike?.61:.73
         const z=fly*(2-fly)
         const progress=id===19?fly:fly*.74+z*.26
         for(let k=0;k<count;k++){
           const u=progress-Math.min(far,progress)*k/count,v=progress-Math.min(far,progress)*(k+1)/count
           span(at(v),at(u),reach*(.26+.32*(1-k/count)),(.78-.56*k/count)*tail*handoff)
         }
         if(ms<hit&&!j&&!strike&&!low&&[1,3,4,6,9,11,14,17,20].includes(id)){
           for(const sign of [-1,1]){
             const side=id===6?sign*1.38:sign
             for(let k=0;k<5;k++)span(at(progress*k/5,side),at(progress*(k+1)/5,side),reach*.32,.61*tail*handoff)
             stamp(0,...at(progress,side),reach*.47,reach*.47,theta,tail*.65*handoff)
           }
         }
         if(ms<hit&&!support){
           const aim=at(progress),dir=angle(at(progress*.96),aim)
           stamp(0,...aim,reach*.77,reach*.77,dir,tail*handoff)
           stamp(3,...aim,reach*.63,reach*.36,dir,tail*.8*handoff)
         }
       }
       if(ms>=hit||passive){
         const a=passive?time:age,f=passive?1-time:fade
         if(ult)impact(path,a,f,support)
         else{
           const size=reach*(.7+out(step(0,.18,a))*.42+.22*a)
           const rot=([1,7,11,15].includes(id)?1.9*a:0)+(strike?theta:0)
           const twist=rot+(id===20?-.32*sin(PI*a):id===0?.3*sin(PI*a*2):0)
           stamp(guard||support?3:passive?5:level,tx,ty,size,size,twist,f)
           if(!passive&&!support&&(!low||!j))
             stamp(3,tx,ty,reach*(.6+a*1.3),reach*.75,-theta,(1-step(.02,.36,a))*.91)
         }
         const flash=sin(PI*step(0,.66,a))
         for(const s of low&&j?[1]:[-1,1])stamp(3,tx+t.w*.51*s,ty,t.h*1.5,t.w*.46,PI*.5,flash*.89)
         if(j&&!low&&ult&&a>.26&&!support)for(let l=0;l<3;l++){
           const az=l*tau/3+id,d=out(a)*reach
           stamp(5,tx+cos(az)*d,ty+sin(az)*d,w*.24,w*.17,az+a*3,f)
         }
       }
     }
     if(age>0&&!passive){
       const {tx,ty,theta}=paths[0],sink=[8,10,15].includes(id)
       for(const {u,angle,speed,aspect,spin} of debris){
         // Stagger the 36 feathers instead of depositing all of them on the flash.
         const life=ult?(age-u*.52)/.48:age
         if(life<=0||life>=1)continue
         let a=angle
         if([5,6,12,16].includes(id))a=-PI*.5+a*.62
         if([2,18,19].includes(id))a=PI*.5+a*.66
         if(id===17||id===4)a=theta+a*.53
         if(id===20)a+=age*1.8
         const d=speed*w*(sink?1-out(age):out(life*.94)),sx=tx+d*cos(a),sy=ty+d*sin(a)+age*age*w*(id===9||id===14?1.5:.56)
         const len=w*(.069+u*.21)*scale*(ult?.73:1)
         stamp(5,sx,sy,len,len*aspect,a+spin*life,(.54+u*.46)*fade*(1-smooth(step(.68,1,life))))
       }
     }
     c.restore()
     c.setTransform(ratio,0,0,ratioY,0,0)
     for(const r of plates)c.clearRect(...r)
   }
   return state
 }
 return {prepare,begin,tiles}
})()
if(typeof module!=='undefined')module.exports=Flourish.tiles
