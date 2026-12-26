import {coverContact} from './cover.mjs'
import {floorPatches,supportFloor,initRings} from './roll.mjs'
// Player and Lab rigid-body solver. No time constant or prescribed return direction.
import {resolve,defaults} from './catalog.mjs'
import {rotor,drift,contact,solve,impulse,meshImpulse,solveParts} from './dynamics.mjs'
import {dt,arena,ground,groove,slope,floor,stockFloor,tractionAt,fit,shape,support,
 boundary,passage,runModel,applyImpulse,rackCrest,racks} from './physics.mjs'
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
 const j=solveParts(left,right,A.ring,B.ring,nx,ny,nz,.36,.095)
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
 const den=max(1e-12,1+s.ny),k=(s.nx*x+s.nz*z)/den
 const u=x-k*s.nx,v=z-k*s.nz,n=hypot(u,v)
 if(!n)return [0,0,0]
 const [r,h]=support(part,u/n,v/n)
 const X=(r*u-h*v)/n,Z=(r*v+h*u)/n
 const Y=-s.nx*X-s.nz*Z
 return [r*n,(Z+s.nz*Y/den)*x-(X+s.nx*Y/den)*z,Y]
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
  // A bit landing on a tilted crown sees the crown normal. A vertical
  // world normal would turn tangential blade speed into a launch impulse.
  const lower=upper===a?b:a,sign=upper===a?1:-1
  const {nx,ny,nz}=lower
  const ux=upper.x-lower.x,uz=upper.z-lower.z
  const top=ground(upper.x,upper.z)+upper.y,base=ground(lower.x,lower.z)+lower.y
  const uy=top-base,along=ux*nx+uy*ny+uz*nz
  const radius=hypot(ux-along*nx,uy-along*ny,uz-along*nz)
  if(radius>lower.r+upper.tip)return
  const lip=lower.offset+(radius<.017?.030:.0284)
  const gap=lip-along
  if(gap<0||along<lower.offset+.020)return
  a.firstContact??=t
  const down=gap*upper.mass/(a.mass+b.mass),up=gap-down
  upper.x+=nx*up;upper.z+=nz*up;lower.x-=nx*down;lower.z-=nz*down
  upper.y=top+ny*up-ground(upper.x,upper.z)
  lower.y=base-ny*down-ground(lower.x,lower.z)
  collideAt(a,b,shape(a,a===upper),shape(b,b===upper),upper.x,
   top+ny*up,upper.z,sign*nx,sign*ny,sign*nz,t,events)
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
 const lo=s.ny>0?max(low,(.0005-pitchY)/s.ny):low,hi=s.ny>0?min(high,(.0092-pitchY)/s.ny):high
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
 if(!overlap||closing<=0){
  if(solve(wall,null,-nx,0,-nz,rack.bounce,0))s.w+=impulse(wall)/s.I
  s.onRail=false;s.travel=0;return
 }
 // The modeled flank widens from .56 to .86 mm over 1.60 mm.
 const budget=fraction*s.mass*(rack.traction*dt+rack.coupling*closing)
 const j=meshImpulse(wall,nx,nz,budget,1.60/.30)
 const {slip,tangent:jt}=wall
 s.w+=impulse(wall)/s.I
 if(!jt)return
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
// A raised bit does not imply that a leaning blade has cleared the rack.
// Maximize outward reach on each ring subject to being below the crest.
// An edge above the crest can land on the lip. Its reaction must then
// include an upward component rather than teleporting it back inside.
export function rackBody(s,nx,nz,distance,crest){
 const {nx:X,ny:Y,nz:Z,height:H}=s,along=X*nx+Z*nz
 const m=hypot(X,Z),k=sqrt(max(0,1-along*along))
 if(!s.rings||distance>.046)return null
 const limit=crest-(ground(s.x,s.z)+s.y)
 if(limit<-.05)return null
 let patch=null,best=distance
 for(const [h,r] of s.rings){
  if(h<.013)continue // The gear band has its own mesh constraint.
  if(h*along+r*k<=best||h*Y-r*m>limit)continue
  let x=(nx-along*X)/(k||1),y=-along*Y/(k||1),z=(nz-along*Z)/(k||1)
  let up=0
  if(h*Y+r*y>limit&&m>1e-9){
   // cos(angle) along the upward generator in the ring plane.
   const c=max(-1,min(1,(limit-h*Y)/(m*r)))
   const b=sqrt(max(0,1-c*c)),dir=nx*Z-nz*X>=0?1:-1
   x=(-c*Y*X+b*dir*Z)/m;y=c*m;z=(-c*Y*Z-b*dir*X)/m
   up=max(0,(-Y*along-Math.abs(nx*Z-nz*X)*c/max(b,1e-9))/(m*m))
  }
  const reach=h*along+r*(nx*x+nz*z)
  if(reach<=best)continue
  best=reach
  const f=1/hypot(1,up)
  patch={x:(h-H)*X+r*x,y:(h-H)*Y+r*y,z:(h-H)*Z+r*z,
   ax:-nx*f,ay:up*f,az:-nz*f,depth:(reach-distance)*f,reach}
 }
 return patch
}
function blockRim(s,nx,nz,distance,radius){
 const patch=rackBody(s,nx,nz,distance,rackCrest(radius))
 if(!patch)return false
 const {x,y,z,ax,ay,az,depth}=patch
 const alt=ground(s.x,s.z)+s.y
 s.x+=ax*depth;s.z+=az*depth
 s.y=alt+ay*depth-ground(s.x,s.z)
 contact(wall,s,x,y,z)
 if(solve(wall,null,ax,ay,az,racks[arena.grip].bounce,.095))s.w+=impulse(wall)/s.I
 s.touched=true;s.onRail=false;s.ride=false;s.travel=0
 return true
}
const resolveWall={patch:rackContact,react:railImpulse,blockRim}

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
 // Phase in the shortest-rotation frame used by the 3D renderer.
 // The correction removes the frame rotation as the axis precesses.
 s.p+=s.w*dt+(s.nz*X-s.nx*Z)/max(1e-12,1+s.ny)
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
 // Once the body can reach the surface it competes with the tip
 // for support. The broad phase only skips rings with ample clearance.
 const tray=inTray?bed:null
 const patches=s.y<surface+.055&&(u>.20||r>.113*S||arena.pattern||D/S>1.1||s.bit.id.startsWith('G'))
  ?floorPatches(s,tray,ground(s.x,s.z)+s.y-.00001):null
 const rim=patches?.[0]
 const rimLevel=rim?rim.height-ground(s.x,s.z):-Infinity
 const grounded=s.grounded,wasOnRim=s.onRim
 s.onRim=false
 if(s.y<surface+.005||s.y<=rimLevel){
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
  if(rim&&s.y<=max(rimLevel,edge)&&rimLevel>=edge-.00001){
   s.y=max(rimLevel,edge);s.touched=true;s.onRim=true
   if(edge>=rimLevel-.00001)patches.push({x:scale*(cosine*s.nx-nx),
    y:scale*(cosine*s.ny-ny),z:scale*(cosine*s.nz-nz),part:'tip',mu:s.mu,normal:[nx,ny,nz]})
   supportFloor(s,patches,tray,wasOnRim?0:arena.bounce/100,t)
   // Rolling resistance is a small load-dependent moment. The deformation
   // lengths for metal and plastic are estimates. Sliding is handled above.
   let loss=0
   for(const p of patches)if(p.load){
    const arm=p.part==='tip'?s.drag*fit.loss*s.I/(9.81*s.mass):p.part==='blade'?.00005:.00012
    loss+=p.load*arm
   }
   if(loss){
    const L=hypot(s.I*s.w,s.transverse*s.tx,s.transverse*s.ty,s.transverse*s.tz)
    const f=max(0,1-loss*tractionAt(r/S)*arena.friction*.01/max(1e-12,L))
    s.w*=f;s.tx*=f;s.ty*=f;s.tz*=f
   }
   s.grounded=true
  }else if(s.y<=edge){
   s.y=edge;s.touched=true
   const arm=scale*cosine-h
   contact(tip,s,arm*s.nx-scale*nx,arm*s.ny-scale*ny,arm*s.nz-scale*nz)
   const traction=s.mu*(arena.friction/100)*tractionAt(r/S)
   const j=solve(tip,null,nx,ny,nz,grounded?0:arena.bounce/100,traction)
   if(j){
    s.w+=impulse(tip)/s.I
    // Empirical rolling and spin losses, separate from contact torque.
    s.w-=dt*tractionAt(r/S)*arena.friction*.01*(s.drag*fit.loss+7*u)
   }
   s.grounded=true
  }else s.grounded=false
 }else s.grounded=false
 s.w-=dt*.000017*s.w*s.w*fit.loss
 if(coverContact(s,t,events)){
  s.onRail=false;s.ride=false
 }else if(!s.passage||!passage(s,t,events)){
  if((inf?-abs(s.z)/A:s.z)<-(inf?.095:.096)*S||r>.182*S-.046)boundary(s,t,events,resolveWall)
  else {s.onRail=false;s.ride=false}
 }
 if(!s.out&&s.w<=0){s.w=0;s.out='Spin'}
}

export const rigidModel={
 init(s,config){
  const model=resolve(config.build||defaults[s.i])
  Object.assign(s,rotor(model,s.ux,s.uz),{grounded:false,resolvePosts,onRim:false})
  initRings(s)
 },
 move,collide
}
export function rigidBattle(config,seed=1,playerRules=false){
 return runModel(config,seed,playerRules,rigidModel)
}
