// Laboratory solver. No time constant or prescribed return direction.
import {resolve,defaults} from './catalog.mjs'
import {rotor,drift,contact,solve,impulse,meshImpulse} from './dynamics.mjs'
import {dt,step,arena,ground,groove,slope,floor,stockFloor,tractionAt,fit,make,shape,support,
 boundary,passage,stepLock,applyImpulse,adjudicate} from './physics.mjs'
const {sin,cos,atan2,abs,min,max,sqrt,hypot}=Math
const gradient={x:0,z:0}

// Reuse contact data in the fixed-step loop.
const left={},right={},tip={}
function collideAt(a,b,A,B,px,py,pz,nx,ny,nz,t,events){
 // Both impulse arms end at exactly the same point in space.
 function rim(c,s,part){
  return contact(c,s,px-s.x-s.height*s.nx,
   py-ground(s.x,s.z)-s.y-s.height*s.ny,pz-s.z-s.height*s.nz,part.w,part.I)
 }
 rim(left,a,A);rim(right,b,B)
 const j=solve(left,right,nx,ny,nz,.36,.095)
 if(!j)return
 const la=impulse(left),lb=impulse(right)
 applyImpulse(a,A.ring,la,t);applyImpulse(b,B.ring,lb,t)

 if(j>.003||A.ring||B.ring){
  const hit=[t,'Hit',j,(a.x+b.x)/2,(a.z+b.z)/2,A.ring?0:B.ring?1:-1,la,lb]
  events.push(hit)
 }
}
// Transform the horizontal separation normal into the tilted part plane
// before finding support. Rotate the support back into world coordinates.
function rimSupport(s,part,x,z){
 const k=(s.nx*x+s.nz*z)/(1+s.ny)
 const u=x-k*s.nx,v=z-k*s.nz,n=hypot(u,v)
 if(!n)return [0,0,0]
 const [r,h]=support(part,u/n,v/n)
 const X=(r*u-h*v)/n,Z=(r*v+h*u)/n
 const Y=-s.nx*X-s.nz*Z
 return [r*n,(Z+s.nz*Y/(1+s.ny))*x-(X+s.nx*Y/(1+s.ny))*z,Y]
}
function collide(a,b,t,events){
 let dx=b.x-a.x,dz=b.z-a.z,d=hypot(dx,dz)
 if(d>.092)return
 // Project each tilted axis to blade height. Test rim elevation facing the other top.
 const ax=a.nx,az=a.nz,bx=b.nx,bz=b.nz
 const ah=.024+a.offset,bh=.024+b.offset
 dx+=bh*bx-ah*ax;dz+=bh*bz-ah*az;d=hypot(dx,dz)
 if(d>a.r+b.r+.003)return
 const ay=ground(a.x,a.z)+a.y+ah*a.ny-a.r*(ax*dx+az*dz)/(d||1)
 const by=ground(b.x,b.z)+b.y+bh*b.ny+b.r*(bx*dx+bz*dz)/(d||1)
 const dh=ay-by
 if(abs(dh)>.030)return
 let upper=dh>0?a:b,under=abs(dh)>.0076,bit=abs(dh)>.014
 if(under){
  let adjust=(bit?.017:.008)*(upper===a?1:-1)
  dx+=adjust*(upper===a?ax:bx);dz+=adjust*(upper===a?az:bz);d=hypot(dx,dz)
 }
 if(abs(dh)>.022&&d<.026){
  a.firstContact??=t
  // Resolve the overlap through equal and opposite displacements.
  const gap=.030-abs(dh)
  const down=min(upper===a?b.y:a.y,gap*upper.mass/(a.mass+b.mass))
  upper.y+=gap-down
  const lower=upper===a?b:a
  lower.y-=down
  collideAt(a,b,shape(a,a===upper),shape(b,b===upper),upper.x,
   ground(lower.x,lower.z)+lower.y+(.024+lower.offset)*lower.ny,upper.z,
   0,upper===a?1:-1,0,t,events)
  return
 }
 const A=shape(a,under&&upper===a),B=shape(b,under&&upper===b)
 let phi=atan2(dz,dx),m=Infinity,nx,nz,ra,rb,ha,hb,ya,yb
 for(let k=-8;k<=8;k++){
  let x=cos(phi+k*.05),z=sin(phi+k*.05)
  let [f,g,y1]=bit&&upper===a?[.006,0,0]:rimSupport(a,A,x,z)
  let [h,l,y2]=bit&&upper===b?[.006,0,0]:rimSupport(b,B,-x,-z)
  let overlap=f+h-dx*x-dz*z
  if(overlap<=0)return
  if(overlap<m){m=overlap;nx=x;nz=z;ra=f;rb=h;ha=g;hb=l;ya=y1;yb=y2}
 }
 a.firstContact??=t
 const yA=ground(a.x,a.z)+a.y,yB=ground(b.x,b.z)+b.y
 let inv=1/a.mass+1/b.mass
 a.x-=nx*m/(a.mass*inv);a.z-=nz*m/(a.mass*inv)
 b.x+=nx*m/(b.mass*inv);b.z+=nz*m/(b.mass*inv)
 a.y=max(0,yA-ground(a.x,a.z));b.y=max(0,yB-ground(b.x,b.z))
 // Average the two facing support points. The height bands come from
 // the collision proxies for blade, ratchet and bit.
 const drop=bit?.017:.008
 const hA=ah-(A.ring?drop:0),hB=bh-(B.ring?drop:0)
 const px=(a.x+b.x+hA*ax+hB*bx+(ra-rb)*nx-(ha-hb)*nz)/2
 const pz=(a.z+b.z+hA*az+hB*bz+(ra-rb)*nz+(ha-hb)*nx)/2
 const py=(yA+hA*a.ny+ya+yB+hB*b.ny+yb)/2
 collideAt(a,b,A,B,px,py,pz,-nx,0,-nz,t,events)
}

// Project the wall normal into the plane of the spinning gear. Its
// wall-facing generator moves up or down as the axle leans. Intersect
// that line with the rack tooth band, using the same dimensions as
// geometry.mjs (metres here). This is a continuous pitch surface.
export function rackContact(s,nx,nz,distance,nose=false){
 const along=nx*s.nx+nz*s.nz
 const k=sqrt(max(1e-15,1-along*along))
 const qx=(nx-along*s.nx)/k,qy=-along*s.ny/k,qz=(nz-along*s.nz)/k
 const r=s.gear,base=s.bit.lift*.001
 const low=s.bit.id.startsWith('G')?.00035:.00395+base,high=.00965+base
 const wallX=s.x+distance*nx,wallZ=s.z+distance*nz
 const pitchY=ground(s.x,s.z)+s.y-ground(wallX,wallZ)+r*qy
 const lo=max(low,(.0005-pitchY)/s.ny),hi=min(high,(.0092-pitchY)/s.ny)
 const smooth=s.ny<=0||nose||(arena.infinity&&abs(wallX)<.002*arena.size)
 const overlap=smooth?0:max(0,hi-lo)
 // The leading end touches first. If parallel use the middle of the band.
 const h=overlap?(along>0?hi:along<0?lo:(lo+hi)/2):(low+high)/2
 const reach=r*k+h*along
 return {reach,overlap:overlap*s.ny,fraction:overlap/(high-low),
  x:(h-s.height)*s.nx+r*qx,y:(h-s.height)*s.ny+r*qy,z:(h-s.height)*s.nz+r*qz}
}
const wall={}
export function railImpulse(s,t,events,nx,nz,patch,rack){
 const {x,y,z,overlap,fraction}=patch
 contact(wall,s,x,y,z)
 const closing=wall.vx*nx+wall.vz*nz
 // With no compressive contact there is no rack traction. The rack
 // cannot pull a departing gear back, even when their heights overlap.
 const j=solve(wall,null,-nx,0,-nz,overlap?0:rack.bounce,0)
 if(j)s.w+=impulse(wall)/s.I
 if(!overlap||!j){
  s.onRail=false;s.travel=0;return
 }
 contact(wall,s,x,y,z)
 // The flank widens from .56 to .86 mm over 1.60 mm of tooth depth.
 // Its slope bounds the tangential load for a compressive normal impulse.
 const slip=wall.vx*nz-wall.vz*nx
 const budget=min(j*1.60/.30,fraction*s.mass*(rack.traction*dt+rack.coupling*closing))
 const jt=meshImpulse(wall,nz,-nx,budget)
 if(!jt)return
 s.w+=impulse(wall)/s.I
 if(s.wall[3]===null){
  s.wall[3]=t
  s.wall[4]={overlap,slip,tilt:atan2(s.nx*nx+s.nz*nz,s.ny),normal:j,tangent:jt}
 }
 if(!s.onRail){s.onRail=true;s.travel=0;s.ride=false}
 const vt=s.vx*nz-s.vz*nx
 s.travel+=max(0,vt)*dt
 if(!s.ride&&vt>1.55&&s.travel>.017){
  events.push([t,'Dash',s.i,s.x,s.z]);s.ride=true
 }
}
const resolveWall={patch:rackContact,react:railImpulse}

// A glancing contact with one post can deflect a Bey into the tray or
// back into play. Do not cancel an entry just because its chord touched
// the side. Use the two endpoints of the same lip the renderer draws.
export function resolvePosts(s,p,t,events){
 const h=.024+s.offset,arm=h-s.height
 for(const along of [0,p.length]){
  const x=p.side*(p.x0+along*p.nz),z=p.end*(p.z0-along*p.nx)
  const dx=s.x+h*s.nx-x,dz=s.z+h*s.nz-z,d=hypot(dx,dz)
  if(d>=s.r||!d)continue
  const nx=dx/d,nz=dz/d,alt=ground(s.x,s.z)+s.y
  s.x+=(s.r-d)*nx;s.z+=(s.r-d)*nz
  s.y=alt-ground(s.x,s.z)
  contact(wall,s,arm*s.nx-s.r*nx,arm*s.ny,arm*s.nz-s.r*nz)
  if(solve(wall,null,nx,0,nz,.36,.095)){
   s.w+=impulse(wall)/s.I
   events.push([t,'Post',s.i,x,z])
  }
 }
 const depth=(p.side*(s.x+h*s.nx)-p.x0)*p.nx+(p.end*(s.z+h*s.nz)-p.z0)*p.nz
 const along=(p.side*(s.x+h*s.nx)-p.x0)*p.nz-(p.end*(s.z+h*s.nz)-p.z0)*p.nx
 // A grazing trajectory can pass beside a post on the bowl side.
 // The lip is a finite segment, never an infinite scoring plane.
 if(along<0||along>p.length||depth<0&&s.vx*p.side*p.nx+s.vz*p.end*p.nz<=0){
  s.passage=null
  events.push([t,'Return',s.i,s.x,s.z])
  return false
 }
 if(depth>=s.r){
  s.out='Over'
  events.push([t,'Pocket',s.i,'Over',s.x,s.z])
 }
 return true
}
export function move(s,t,events){
 let {aspect:A,size:S,depth:D,infinity:inf}=arena
 // x,z locate the bit axis. Integrate center-of-mass motion, then
 // recover the bit position after the axis rotates, including in flight.
 const h=s.height,X=s.nx,Y=s.ny,Z=s.nz,alt=ground(s.x,s.z)+s.y
 drift(s,dt)
 s.vy-=9.81*dt
 s.x+=s.vx*dt+h*(X-s.nx);s.z+=s.vz*dt+h*(Z-s.nz)
 s.y=alt+(s.vy+4.905*dt)*dt+h*(Y-s.ny)-ground(s.x,s.z)
 const r=hypot(s.x,s.z/A),u=hypot(s.ux,s.uz)

 // The bowl ends at the rack. Continuing the mathematical bowl
 // beyond an open gate would push a clearing Bey back into the stadium.
 const inTray=!!s.passage
 const bed=(s.passage?.gate==='Over'?(inf?.026:.0273):(inf?.029:.0332))
  +D*floor(.19)-stockFloor(.19)
 const surface=inTray?bed-ground(s.x,s.z):0
 if(s.y<surface+.005){
  const sl=inTray?0:slope(r/S)*D/S
  let gx=sl*s.x/(r||1),gz=sl*s.z/((r||1)*A*A)
  if(!inTray&&arena.pattern){groove(s.x,s.z,gradient);gx+=gradient.x;gz+=gradient.z}
  const ny=1/sqrt(1+gx*gx+gz*gz),nx=-gx*ny,nz=-gz*ny
  const cosine=s.nx*nx+s.ny*ny+s.nz*nz
  const lean2=max(0,1-cosine*cosine)
  // Approximate the contact patch by a rounded edge on a circular bit.
  // Project the downhill edge onto the plane perpendicular to the axle.
  let radius=s.tip
  if(s.bit.id==='P'||s.bit.id==='GP')radius+=.00135*min(1,max(0,(sqrt(lean2)-.085)/.095))
  const scale=radius/sqrt(lean2+.0025)
  const edge=surface+scale*lean2/ny
  if(s.y<=edge){
   s.y=edge;s.touched=true
   const arm=scale*cosine-h
   contact(tip,s,arm*s.nx-scale*nx,arm*s.ny-scale*ny,arm*s.nz-scale*nz)
   const traction=s.mu*(arena.friction/100)*tractionAt(r/S)
   const j=solve(tip,null,nx,ny,nz,s.grounded?0:arena.bounce/100,traction)
   if(j){
    s.w+=impulse(tip)/s.I
    // Empirical rolling and spin losses, separate from contact torque.
    const scrape=s.bit.id==='DB'&&sqrt(lean2)>.47?95:0
    s.w-=dt*tractionAt(r/S)*arena.friction*.01*(s.drag*fit.loss+7*u+scrape)
   }
   s.grounded=true
  }else s.grounded=false
 }else s.grounded=false
 s.w-=dt*.000017*s.w*s.w*fit.loss
 // Phase in the shortest-rotation frame used by the 3D renderer.
 // The correction removes the frame rotation as the axis precesses.
 s.p+=s.w*dt+(s.nz*X-s.nx*Z)/(1+s.ny)
 if(!s.passage||!passage(s,t,events)){
  if((inf?-abs(s.z)/A:s.z)<-(inf?.095:.096)*S||r>.16*S)boundary(s,t,events,resolveWall)
  else {s.onRail=false;s.ride=false}
 }
 if(!s.out&&(s.w<=0||s.grounded&&u>.84)){s.w=0;s.out='Spin'}
}

export function rigidBattle(config,seed=1,playerRules=false){
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const [a,b]=config.map((c,i)=>{
  const s=make(i,c,rand)
  return Object.assign(s,rotor(resolve(c.build||defaults[i]),s.ux,s.uz),{grounded:false,resolvePosts})
 })
 const frames=[],events=[]
 function record(){
  for(const s of [a,b])frames.push(s.x,s.z,s.y,s.p,s.w,s.ux,s.uz,s.vx,s.vz,s.vy)
 }
 record()
 let k=0
 while(k<4800*150){
  const t=++k*dt
  move(a,t,events);move(b,t,events)
  if(!a.out&&!b.out)collide(a,b,t,events)
  if(playerRules&&(!a.touched||!b.touched)&&(a.firstContact!==null||a.out||b.out)){
   if(!config.quick)record()
   return {...adjudicate('','',true),t,reason:a.firstContact!==null?'Early contact':'Early exit',
    events,frames:new Float64Array(frames),firstContact:a.firstContact,selfExit:false,rigid:true}
  }
  for(const s of [a,b]){
   if(!s.out&&s.w<=0){s.w=0;s.out='Spin'}
   stepLock(s,t,events)
  }
  if(!config.quick&&(k%step===0||a.out||b.out))record()
  if(a.out||b.out)break
 }
 const result=adjudicate(a.out,b.out)
 const selfExit=['Over','Xtreme'].includes(result.finish)&&a.firstContact===null
 return {...result,selfExit,t:k*dt,firstContact:a.firstContact,peaks:[a.peak,b.peak],
  frames:new Float64Array(frames),events,rigid:true}
}
