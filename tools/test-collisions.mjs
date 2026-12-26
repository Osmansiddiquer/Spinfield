// Physics checks independent of finish frequencies and selected replays.
import assert from 'node:assert/strict'
import {specs,make,shape,applyImpulse,configure,racks} from '../dist/physics.mjs'
import {contact,rotor,impulse,solve,solveParts} from '../dist/dynamics.mjs'
import {railImpulse,rackContact,rigidModel} from '../dist/rigid.mjs'
const near=(x,y,tol=1e-10)=>assert.ok(Math.abs(x-y)<tol,JSON.stringify({x,y,tol}))
const body=(i,u=0,v=0)=>({
 ...make(i,{rpm:8500,tilt:0,x:0,z:0,height:0,speed:0,bearing:0,down:0},()=>.5),
 ...rotor(specs[i],u,v),ux:u,uz:v,wall:[0,'Rail',i,null]
})
const energy=s=>.5*(s.mass*(s.vx**2+s.vy**2+s.vz**2)+s.transverse*(s.tx**2+s.ty**2+s.tz**2)+
 s.I*s.w**2+s.relI*s.dq**2)
const vec=s=>[s.vx,s.vy,s.vz,s.w,s.tx,s.ty,s.tz,s.dq]
const axis=s=>[s.nx,s.ny,s.nz]
// Textbook head-on collisions, unequal masses in a translating frame.
// The impulse through both mass centers must not change either spin.
for(const e of [0,.36,1])for(const boost of [-7,0,3]){
 const a=body(0,.15),b=body(1,-.07)
 a.vx=boost+2;b.vx=boost-1
 const w=a.w,A=contact({},a,0,0,0),B=contact({},b,0,0,0)
 const j=solve(A,B,-1,0,0,e,.095)
 near(j,3*(1+e)*a.mass*b.mass/(a.mass+b.mass))
 a.w+=impulse(A)/a.I;b.w+=impulse(B)/b.I
 near(a.vx,boost+2-j/a.mass);near(b.vx,boost-1+j/b.mass)
 near(a.w,w);near(b.w,w);near(a.tx,0);near(b.tz,0)
 assert.equal(solve(contact({},a,0,0,0),contact({},b,0,0,0),-1,0,0,e,0)<1e-12,true)
}
// A horizontal impulse above and below the center gives opposite torques.
for(const h of [-.006,.006]){
 const a=body(0)
 const c={s:a,x:0,y:h,z:0,jx:.09,jy:0,jz:0}
 near(impulse(c),0);near(a.tz,-.09*h/a.transverse)
}
let total=0,worst=0
for(const r of [true,false])for(const m of [true,false])for(let e=-10;e<=10;e++)for(let z=-10;z<=10;z++)for(const sign of [-1,1]){
 const bodies=[0,1].map(i=>({...body(i,(i?e:z)*.02,sign*.16),vx:i?-1:1,vz:i?2*sign:0}))
 function point(i){
  const s=bodies[i],part=shape(s,i?m:r)
  return contact({},s,(i?-1:1)*(part.ring?.018:.024),part.ring?-.005:.003,(i?e:z)*.00055,part.w,part.I)
 }
 const a=point(0),b=point(1),v=a.vx-b.vx
 const E=energy(a.s)+energy(b.s)
 const j=solveParts(a,b,r,m,-1,0,0,.36,.095)
 if(v<=0){assert.equal(j,0);continue}
 total++
 near(a.jx+b.jx,0);near(a.jy+b.jy,0);near(a.jz+b.jz,0)
 assert.ok(j>0&&Math.hypot(a.jy,a.jz)<=.095*j+1e-12)
 applyImpulse(a.s,r,impulse(a),0);applyImpulse(b.s,m,impulse(b),0)
 assert.ok(energy(a.s)+energy(b.s)<=E+1e-11)
 const end=point(0).vx-point(1).vx
 worst=Math.max(Math.abs(end+.36*v),worst)
 near(end,-.36*v)
}
assert.equal(total,2394)
console.log(total,'closing blade/ratchet contacts, worst normal speed error (m/s)',worst)
configure()
let mesh=0,normalError=0
for(let i=-10;i<=10;i++)for(let j=-10;j<=10;j++)for(const vz of [-2,0,2]){
 const s={...body(0,i*.03,j*.03),x:.1763,vx:1,vz,w:8000*Math.PI/30}
 const p=rackContact(s,1,0,s.gear)
 assert.ok(p.overlap>0)
 const E=energy(s),n=axis(s)
 railImpulse(s,0,[],1,0,p,racks[0])
 const after=contact({},s,p.x,p.y,p.z)
 const {slip,normal,tangent}=s.wall[4]
 assert.ok(normal>0&&Math.abs(tangent)<=normal*1.6/.3+1e-12)
 assert.ok(Math.abs(after.vz)<=Math.abs(slip)+1e-10)
 assert.deepEqual(axis(s),n)
 near(after.vx,0);normalError=Math.max(normalError,Math.abs(after.vx))
 assert.ok(energy(s)<=E+1e-11);mesh++
}
console.log(mesh,'tilted gear contacts, worst residual normal speed (m/s)',normalError)
// Exercise the actual geometric collision detector with two circular proxies.
// Reversing input order must not change which body receives each impulse.
function hit(swap,gap){
 const a=body(0),b=body(1)
 for(const [i,s] of [a,b].entries()){
  s.x=(i?1:-1)*(.023+gap/2);s.vx=i?-2:2
  s.y=.02;s.p=0;s.r=.023
  s.vertices=Array.from({length:360},(_,k)=>[.023*Math.cos(k*Math.PI/180),.023*Math.sin(k*Math.PI/180)])
 }
 const events=[],E=energy(a)+energy(b)
 rigidModel.collide(...(swap?[b,a]:[a,b]),0,events)
 assert.equal(events.some(e=>e[1]==='Hit'),gap<0)
 assert.ok(energy(a)+energy(b)<=E+1e-11)
 if(gap<0){assert.ok(a.vx<b.vx);assert.ok(a.w<8500*Math.PI/30&&b.w<8500*Math.PI/30)}
 return [...vec(a),...vec(b)]
}
for(const gap of [-.0001,.0001]){
 const normal=hit(false,gap),swapped=hit(true,gap)
 normal.forEach((v,i)=>near(v,swapped[i],1e-8))
}
console.log('Analytic, sign, energy, separation, detector and body-order checks passed')
