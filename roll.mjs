// Assembled-body support shared by live play and post-score motion.
import {arena,ground,finishSeconds,stride,fps,tractionAt} from './physics.mjs'
import {rotor,drift,contact,solve,impulse} from './dynamics.mjs'
const {sqrt,hypot,max,min}=Math
const substeps=20,dt=1/4800
const cache=new WeakMap()

// Axisymmetric support rings. Heights in metres from the end of the bit.
// The running tip is solved separately, with its original lean-dependent patch.
const profiles=new WeakMap()
function sections(s){
 let rings=profiles.get(s.bit)?.get(s.blade)?.get(s.offset)
 if(rings)return rings
 const o=s.offset,r=s.r,b=.001*s.bit.lift
 rings=[[s.bit.id.startsWith('G')?.00035:.00395+b,s.gear,.19],
  [.010+b,s.gear+.001,.19],[.0143+b,.018,.19],[.0201+o,.939*r,.24],
  [.02145+o,r,.24],[.02565+o,r,.24],[.0284+o,.888*r,.24],[.03+o,.016,.20]]
 if(s.bit.id==='DB')rings.unshift([.0064,.0116,.19])
 if(!profiles.has(s.bit))profiles.set(s.bit,new WeakMap())
 const blades=profiles.get(s.bit)
 if(!blades.has(s.blade))blades.set(s.blade,new Map())
 blades.get(s.blade).set(s.offset,rings)
 return rings
}
function surface(x,z){
 const d=.0001
 const a=ground(x-d,z)-ground(x+d,z),b=ground(x,z-d)-ground(x,z+d)
 const length=hypot(a,2*d,b)
 return [a/length,2*d/length,b/length]
}
// Support is measured relative to the bit origin. Project the surface
// normal onto the plane of each ring to locate its low edge. Check the
// bowl at the actual edge, including the slope change around the ridge.
export function bodyPatch(s,bed=null){
 const {nx:X,ny:Y,nz:Z,height:H}=s
 const cx=s.x+H*X,cz=s.z+H*Z
 const [a,b,c]=bed===null?surface(cx,cz):[0,1,0]
 const dot=a*X+b*Y+c*Z
 const k=1/max(1e-9,sqrt(max(0,1-dot*dot)))
 const dx=(dot*X-a)*k,dy=(dot*Y-b)*k,dz=(dot*Z-c)*k
 let best=-Infinity,x,y,z,mu
 const rings=s.rings??sections(s)
 for(let j=0;j<rings.length;j++){
  const ring=rings[j],h=ring[0],r=ring[1]
  const ry=h*Y+r*dy,rx=h*X+r*dx,rz=h*Z+r*dz
  const depth=(bed??ground(s.x+rx,s.z+rz))-ry
  if(depth>best){best=depth;x=rx;y=ry;z=rz;mu=ring[2]}
 }
 return {height:best,x,y,z,mu}
}
export function rimHeight(spec,x,z,u,v){
 const s={...spec,...rotor(spec,u,v),x,z}
 return bodyPatch(s).height-ground(x,z)
}
// A non-adhesive Coulomb contact on the rim, cap, ratchet or shoulder.
// Use the full arm from the center of mass for BOTH velocity and torque.
export function rimImpulse(s,patch,bed,elasticity){
 const {x,y,z,mu}=patch,H=s.height
 let [a,b,d]=bed===null?surface(s.x+x,s.z+z):[0,1,0]
 // For an axisymmetric ring, axial spin is tangent to the contact.
 // The bowl normal at the edge can differ from the one used to select
 // the support point, especially on the ridge. Remove any component
 // along that tangent so a fast spin cannot create a normal impact.
 const tx=s.ny*z-s.nz*y,ty=s.nz*x-s.nx*z,tz=s.nx*y-s.ny*x
 const t2=tx*tx+ty*ty+tz*tz
 if(t2>1e-16){
  const component=(a*tx+b*ty+d*tz)/t2
  a-=component*tx;b-=component*ty;d-=component*tz
  const length=hypot(a,b,d)
  if(length<1e-10)return 0
  a/=length;b/=length;d/=length
 }
 const c=contact({},s,x-H*s.nx,y-H*s.ny,z-H*s.nz)
 const grip=arena.friction*.01*tractionAt(hypot(s.x+x,(s.z+z)/arena.aspect)/arena.size)
 const j=solve(c,null,a,b,d,elasticity,grip*mu)
 if(j)s.w+=impulse(c)/s.I
 return j
}
export function initRings(s){s.rings=sections(s)}
function advance(s,c){
 const X=s.nx,Z=s.nz
 drift(s,dt)
 s.p+=s.w*dt+(s.nz*X-s.nx*Z)/max(1e-8,1+s.ny)
 s.X+=dt*s.vx;s.Z+=dt*s.vz
 s.Y+=dt*(s.vy-4.905*dt);s.vy-=9.81*dt
 // Retain the rolled body inside the enclosing guard. A second exit
 // cannot affect the result. Use the normal of the elliptical boundary.
 const A=arena.aspect,R=hypot(s.X,s.Z/A),limit=.182*arena.size-s.r*.5
 if(R>limit){
  const n=hypot(s.X,s.Z/(A*A)),x=s.X/n,z=s.Z/(A*A*n)
  s.X*=limit/R;s.Z*=limit/R
  contact(c,s,s.r*x,0,s.r*z)
  if(solve(c,null,-x,0,-z,.23,.14))s.w+=impulse(c)/s.I
 }
 s.x=s.X-s.nx*s.height;s.z=s.Z-s.nz*s.height
 const patch=bodyPatch(s)
 const tip=ground(s.x,s.z)+s.tip*hypot(s.nx,s.nz)
 const bottom=max(tip,patch.height)+s.height*s.ny
 if(s.Y<=bottom){
  s.Y=bottom
  const e=s.vy<-.25?arena.bounce/100:0
  if(tip>patch.height){
   patch.x=patch.z=patch.y=0
   patch.mu=s.mu
  }
  const j=rimImpulse(s,patch,null,e)
  if(j){
   const L=hypot(s.I*s.w,s.transverse*s.tx,s.transverse*s.ty,s.transverse*s.tz)
   const f=max(0,1-.00065*arena.friction*.01*j/max(1e-12,L))
   s.w*=f;s.tx*=f;s.ty*=f;s.tz*=f
  }
 }
}
function track(bout,i,spec){
 const frames=bout.frames,k=frames.length-2*stride+i*stride,prev=k-2*stride
 const [x,z,h,p,,u,v,vx,vz,vy]=frames.slice(k,k+stride)
 const s={...spec,...rotor(spec,u,v),ux:u,uz:v,x,z,p,vx,vy,vz,w:0}
 if(bout.endRates){
  const [tx,ty,tz]=bout.endRates[i]
  Object.assign(s,{tx,ty,tz})
 }else if(prev>=0){
  const a=rotor(spec,frames[prev+5],frames[prev+6])
  const delta=max(1/4800,bout.t-(frames.length/(2*stride)-2)/fps)
  // omega_perp = n cross dn/dt, using the final two recorded axes.
  s.tx=(a.ny*s.nz-a.nz*s.ny)/delta
  s.ty=(a.nz*s.nx-a.nx*s.nz)/delta
  s.tz=(a.nx*s.ny-a.ny*s.nx)/delta
 }
 s.X=x+s.height*s.nx;s.Z=z+s.height*s.nz
 s.Y=ground(x,z)+h+s.height*s.ny
 initRings(s)
 const c={},poses=[]
 function capture(){
  const x=s.X-s.height*s.nx,z=s.Z-s.height*s.nz
  poses.push([x,z,s.Y-s.height*s.ny-ground(x,z),s.p,s.w,s.ux,s.uz,s.vx,s.vz,s.vy])
 }
 capture()
 return sample=>{
  while(poses.length<=Math.ceil(sample)){
   for(let j=0;j<substeps;j++)advance(s,c)
   capture()
  }
  const j=Math.floor(sample),t=sample-j,a=poses[j],b=poses[Math.ceil(sample)]
  return a.map((val,k)=>val+t*(b[k]-val))
 }
}
export function rollPose(bout,i,spec,age){
 let paths=cache.get(bout)
 if(!paths){paths=[];cache.set(bout,paths)}
 paths[i]??=track(bout,i,spec)
 // Smoothly slow the presentation clock to rest within the finish window.
 // The path follows the integral of the same rate shown on the instruments.
 const t=min(finishSeconds,max(0,age)),u=t/finishSeconds
 const rate=(1-u*u)**2
 const time=t*(1-2*u*u/3+u**4/5)
 const pose=paths[i](time*fps)
 pose[4]=0 // Residual rocking after a stop is not competitive spin.
 for(const j of [7,8,9])pose[j]*=rate
 return pose
}
