// Independent motion after a scored tip-over. No writes to the live round.
import {arena,ground,finishSeconds,stride,fps,tractionAt} from './physics.mjs'
import {rotor,drift,contact,solve,impulse} from './dynamics.mjs'
const {sin,cos,sqrt,hypot,max,min}=Math
const substeps=10,dt=1/(fps*substeps)
const cache=new WeakMap()

// Circular sections of the assembled part profile, measured up the axle
// from the tip. Include the ratchet and the upper lip for a full inversion.
function sections(s){
 const o=s.offset,r=s.r
 return [[0,s.tip,s.mu],[.010+s.bit.lift*.001,s.gear+.001,.19],
  [.014+o,.018,.19],[.0201+o,.939*r,.24],[.02145+o,r,.24],
  [.02565+o,r,.24],[.0284+o,.888*r,.24],[.03+o,.016,.20]]
}
function surface(x,z){
 const d=.0001
 const a=ground(x-d,z)-ground(x+d,z),b=ground(x,z-d)-ground(x,z+d)
 const length=hypot(a,2*d,b)
 return [a/length,2*d/length,b/length]
}
// Find the lowest point of each ring along the local surface normal.
// Use the actual bowl elevation at that point for the penetration test.
function support(s,rings){
 const [a,b,c]=surface(s.X,s.Z)
 const dot=a*s.nx+b*s.ny+c*s.nz
 const k=1/max(1e-9,sqrt(max(0,1-dot*dot)))
 const dx=(dot*s.nx-a)*k,dy=(dot*s.ny-b)*k,dz=(dot*s.nz-c)*k
 let best=-Infinity,x,y,z,mu
 for(const [h,r,m] of rings){
  const arm=h-s.height,rx=arm*s.nx+r*dx,ry=arm*s.ny+r*dy,rz=arm*s.nz+r*dz
  const depth=ground(s.X+rx,s.Z+rz)-ry
  if(depth>best){best=depth;x=rx;y=ry;z=rz;mu=m}
 }
 return {height:best,x,y,z,mu}
}
// The live solver checks the bit against the bowl. Apply the same visual
// floor clearance on the way into a roll so the rim never pops upward at t=0.
export function rimHeight(spec,x,z,u,v){
 const s=rotor(spec,u,v)
 s.X=x+s.height*s.nx;s.Z=z+s.height*s.nz
 return support(s,sections(spec)).height-s.height*s.ny-ground(x,z)
}
function advance(s,rings,c){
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
 const patch=support(s,rings)
 if(s.Y<patch.height){
  s.Y=patch.height
  const {x,y,z,mu}=patch
  const [a,b,d]=surface(s.X+x,s.Z+z)
  contact(c,s,x,y,z)
  const grip=arena.friction*.01*tractionAt(R/arena.size)
  const j=solve(c,null,a,b,d,c.vy<-.25?arena.bounce/100:0,grip*mu)
  if(j){
   s.w+=impulse(c)/s.I
   // Estimated rolling resistance from an offset normal load. Limit the
   // angular impulse so it cannot reverse the direction of rotation.
   const L=hypot(s.I*s.w,s.transverse*s.tx,s.transverse*s.ty,s.transverse*s.tz)
   const f=max(0,1-.00065*grip*j/max(1e-12,L))
   s.w*=f;s.tx*=f;s.ty*=f;s.tz*=f
  }
 }
}
function track(bout,i,spec){
 const frames=bout.frames,k=frames.length-2*stride+i*stride,prev=k-2*stride
 const [x,z,h,p,,u,v,vx,vz,vy]=frames.slice(k,k+stride)
 const s={...spec,...rotor(spec,u,v),ux:u,uz:v,p,vx,vy,vz,w:prev>=0?frames[prev+4]:0}
 if(prev>=0){
  const a=rotor(spec,frames[prev+5],frames[prev+6])
  const delta=max(1/4800,bout.t-(frames.length/(2*stride)-2)/fps)
  // omega_perp = n cross dn/dt, using the final two recorded axes.
  s.tx=(a.ny*s.nz-a.nz*s.ny)/delta
  s.ty=(a.nz*s.nx-a.nx*s.nz)/delta
  s.tz=(a.nx*s.ny-a.ny*s.nx)/delta
 }
 s.X=x+s.height*s.nx;s.Z=z+s.height*s.nz
 s.Y=ground(x,z)+h+s.height*s.ny
 const rings=sections(s),c={},poses=[]
 s.Y=max(s.Y,support(s,rings).height)
 function capture(){
  const x=s.X-s.height*s.nx,z=s.Z-s.height*s.nz
  poses.push([x,z,s.Y-s.height*s.ny-ground(x,z),s.p,s.w,s.ux,s.uz,s.vx,s.vz,s.vy])
 }
 capture()
 return sample=>{
  while(poses.length<=Math.ceil(sample)){
   for(let j=0;j<substeps;j++)advance(s,rings,c)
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
 for(const j of [4,7,8,9])pose[j]*=rate
 return pose
}
