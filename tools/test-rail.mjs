import assert from 'node:assert/strict'
import {configure,dt,ground,make,rackCrest,stepLock} from '../dist/physics.mjs'
import {blockRim,move,rackBody,rackContact,rigidModel} from '../dist/rigid.mjs'
import {rackPatch} from '../dist/rail.mjs'
import {highlight} from '../dist/highlight.mjs'

function top(opts={}){
 const cfg={build:'WR/5-70/DB',x:0,z:0,rpm:7500,tilt:0,tiltDir:90,height:0,down:0,speed:0,bearing:0,...opts}
 const s=make(0,cfg,()=>.5)
 rigidModel.init(s,cfg)
 return s
}
const energy=s=>.5*(s.mass*(s.vx**2+s.vy**2+s.vz**2)+s.I*s.w**2+s.relI*s.dq**2+s.transverse*(s.tx**2+s.ty**2+s.tz**2))
for(const inf of [false,true]){
 configure(inf,1,0,0)
 const db=top()
 assert.equal(rackBody(db,1,0,.009,.00999),null)
 const cap=rackBody(db,1,0,.009,.0101)
 assert.equal(cap.part,'disk')
 assert.equal(cap.ay,1)
 assert.ok(Math.abs(cap.depth-.0001)<1e-10)
 const bevel=rackBody(db,1,0,.011,.0108)
 assert.equal(bevel.part,'disk')
 assert.ok(Math.abs(bevel.ay-1/Math.sqrt(5))<1e-10)
 assert.equal(rackBody(top({build:'WR/5-70/B'}),1,0,.011,.0108),null)
 const side=rackBody(db,1,0,.015,.018)
 assert.equal(side.part,'ratchet')
 assert.equal(side.ay,0)
 // A high-flying top crosses the pitch line without touching the gear,
 // the guard or the floor. A missing tooth overlap cannot create a wall.
 const fly=top({x:175,height:50,bearing:90,speed:1})
 fly.touched=true
 const events=[]
 move(fly,dt,events)
 assert.ok(!events.length&&fly.vx===1&&Math.abs(fly.vy+9.81*dt)<1e-10)
 // Vary phase, signed lean and position. Resolve the deepest part, then
 // verify the new support plane separates that part at the same pose.
 let contacts=0
 for(const build of ['WR/5-70/DB','DS/3-60/F','PW/9-60/GF']){
  for(let k=1;k<=750;k++){
   const s=top({build,tilt:k%101,tiltDir:37*k%360})
   s.p=k*.037;s.q=k%11*.015
   s.vx=1;s.vz=-.2;s.vy=-.4
   s.y=(k%23)*.001
   const dist=.003+.0001*(k*13%230)
   const crest=rackCrest(0),patch=rackPatch(s,1,0,dist,crest-s.y)
   if(!patch)continue
   contacts++
   const E=energy(s)
   assert.ok(patch.ay>=-1e-12&&patch.depth>0)
   assert.ok(Math.abs(Math.hypot(patch.ax,patch.ay,patch.az)-1)<1e-9)
   blockRim(s,1,0,dist,0,dt,[])
   assert.ok(energy(s)<=E+1e-10)
   const next=rackPatch(s,1,0,dist-s.x,crest-s.y)
   if(next?.part===patch.part)assert.ok(next.depth<1e-7,JSON.stringify({patch,next}))
  }
 }
 assert.ok(contacts>200)
 configure(inf)
 const wizard=top({x:-130,rpm:6500,tilt:16,speed:3,bearing:280})
 const log=[]
 for(let k=1;k<4800&&!wizard.out;k++){
  move(wizard,k*dt,log);stepLock(wizard,k*dt,log)
 }
 assert.ok(log.some(e=>e[1]==='RimRail'&&e[3]==='disk'))
 assert.ok(log.some(e=>e[1]==='Rail'&&e[3]!==null))
 console.log(inf?'Infinity':'Xtreme',contacts,'rail contacts, disk, bevel, phase, flight and energy passed')
}
for(const t of [.001,.8,2,80]){
 const bout=Object.freeze({t,finish:'Burst',events:[[t-.05,'Hit']]})
 const clip=highlight(bout)
 assert.ok(clip.start>=0&&clip.start<t&&clip.end>t)
 assert.ok(clip.rate(t)<clip.rate(t+.3))
}
console.log('Instant replay window covers finish and stays inside the recorded motion')
