import assert from 'node:assert/strict'
import {configure,dt,ground,make,shape,stepLock} from '../dist/physics.mjs'
import {move,rigidModel} from '../dist/rigid.mjs'
import {bodyPatch,floorPatches,rimImpulse,supportFloor} from '../dist/roll.mjs'
import {contact} from '../dist/dynamics.mjs'
import {blades} from '../dist/catalog.mjs'
import {vertices} from './floor-mesh.mjs'

function top(tilt,build='DS/3-60/F',x=0){
 const c={x,z:0,tilt,tiltDir:90,rpm:7000,build,height:14,speed:0,down:.25,bearing:0}
 const s=make(0,c,()=>.5)
 rigidModel.init(s,c)
 return s
}
// Independent reference. For a tilt toward +X rotate around Y, then Z.
// Inspect *all* local vertices of the drawn blade and ratchet.
function reference(s,mesh,flat=false){
 let height=-Infinity
 for(const part of ['blade','ratchet']){
  const p=s.p-(part==='ratchet'?s.q:0),co=Math.cos(p),sn=Math.sin(p)
  const offset=part==='ratchet'?.001*s.bit.lift:s.offset
  for(const [u,h,v] of mesh[part]){
   const x=(co*u-sn*v)*1e-6,y=h*1e-6+offset,z=(sn*u+co*v)*1e-6
   const bed=flat?0:ground(s.x+s.ny*x+s.nx*y,s.z+z)
   height=Math.max(height,bed+s.nx*x-s.ny*y)
  }
 }
 return height
}
function normalSpeed(s,p){
 const b=shape(s,p.part!=='blade'),h=s.height
 return contact({},s,p.x-h*s.nx,p.y-h*s.ny,p.z-h*s.nz,b.w,b.I).vy
}
const energy=s=>(s.mass*(s.vx**2+s.vy**2+s.vz**2)+s.I*s.w**2+s.relI*s.dq**2+
 s.transverse*(s.tx**2+s.ty**2+s.tz**2))/2
configure(false,1,0,0)
let worst=0,checks=0,closing=0,opening=0
for(const {key} of blades){
 const mesh=vertices(key)
 for(const tilt of [55,75,93,132]){
  const s=top(tilt,key)
  for(let i=0;i<360;i+=6){
   s.p=i*Math.PI/180
   s.q=(i%11)*.025
   const p=bodyPatch(s,0)
   if(p.part==='gear')continue
   worst=Math.max(worst,Math.abs(reference(s,mesh,true)-p.height))
   checks++
   if(p.part!=='blade')continue
   const a={...s,vy:0},v=normalSpeed(a,p),E=energy(a)
   const j=rimImpulse(a,p,0,.25,0)
   if(v<-.001){
    closing++
    assert.ok(j>0&&Math.abs(normalSpeed(a,p)+.25*v)<1e-8)
   }else if(v>.001){
    opening++
    assert.equal(j,0)
   }
   assert.ok(energy(a)<=E+1e-10)
  }
 }
}
console.log({checks,worst,closing,opening})
assert.ok(checks>2300&&worst<2e-6&&closing>500&&opening>500)
// A braking lower-ring impact opens the joint. The same torque on a
// seated blade is carried by both parts through the one-way stop.
for(const part of ['ratchet','blade']){
 const s=top(0)
 s.vy=-1
 const p={part,x:.018,y:.012,z:0,mu:.23}
 const E=energy(s)
 assert.ok(rimImpulse(s,p,0,0,0)>0)
 assert.ok(energy(s)<E)
 assert.equal(s.dq>0,part==='ratchet')
 assert.ok(Math.abs(normalSpeed(s,p))<1e-8)
}
// At the transition between tip and body support, both carry load.
let lo=5,hi=70,s,edge,tip
for(let i=0;i<55;i++){
 const a=(lo+hi)/2
 s=top(a)
 const scale=s.tip/Math.sqrt(s.nx*s.nx+.0025)
 edge=scale*s.nx*s.nx
 tip={x:scale*s.ny*s.nx,y:-edge,z:0,mu:s.mu,part:'tip'}
 if(bodyPatch(s,0).height>edge)hi=a
 else lo=a
}
s.w=0;s.vy=-1
const contacts=[...floorPatches(s,0,edge-1e-8),tip],E=energy(s)
supportFloor(s,contacts,0,0,0)
assert.ok(tip.load>0&&contacts.some(p=>p!==tip&&p.load>0))
assert.ok(energy(s)<E)
for(const p of contacts)assert.ok(normalSpeed(s,p)>-1e-4,normalSpeed(s,p))
const mesh=vertices('DS/3-60/F')
for(const inf of [false,true])for(const size of [1,6]){
 configure(inf,size)
 const a=top(55,'DS/3-60/F',35*size)
 const events=[]
 for(let k=1;k<500&&!a.onRim;k++){
  move(a,k*dt,events)
  if(!a.onRim)stepLock(a,k*dt,events)
 }
 assert.ok(a.onRim)
 const error=Math.abs(reference(a,mesh)-a.y-ground(a.x,a.z))
 console.log(inf?'Infinity':'Xtreme',size,'first impact error (mm)',1000*error)
 assert.ok(error<2e-6)
}
