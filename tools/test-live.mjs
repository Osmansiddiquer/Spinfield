import assert from 'node:assert/strict'
import {configure,startBattle,simulate,adjudicate,stepLock,applyImpulse,specs,joint,dt,TAU} from '../dist/physics.mjs'

const pair=[
 {x:-96,z:18,bearing:208,speed:.38,height:14,down:.25,tilt:10,rpm:8500},
 {x:98,z:-43,bearing:20,speed:.22,height:14,down:.25,tilt:6,rpm:8000}
]
// Controlled direct approaches avoid a rail encounter before first impact.
const direct=(speed=2.5)=>[-1,1].map(side=>({x:65*side,z:0,rpm:side<0?8500:8000,
 tilt:side<0?10:6,tiltDir:side<0?270:90,bearing:side<0?90:270,height:0,down:0,speed}))
const high=pair.map(c=>({...c,rpm:30000,height:1830}))
const capped=startBattle(high)
for(const k of [0,10]){
 assert.equal(capped.frames[k+2],914.4/1000)
 assert.equal(capped.frames[k+4],8500*TAU/60)
}
assert.equal(high[0].rpm,30000)
assert.throws(()=>startBattle([{...pair[0],height:NaN},pair[1]]),RangeError)

for(const infinity of [false,true]){
 configure(infinity)
 const burstSeed=infinity?1:2
 const approach=direct(infinity?2.5:3)
 for(const seed of [4,11,18,73,12345,burstSeed]){
  const live=startBattle(approach,seed)
  assert.equal(live.rigid,true)
  assert.equal(live.frames.length,20)
  assert.equal(live.t,Infinity)
  assert.equal(live.winner,undefined)
  live.advanceTo(.01)
  assert.equal(live.frames.length,60)
  assert.ok(live.events.every(e=>e[0]<=.01))
  const ref=simulate(approach,seed,true)
  live.advanceTo(ref.t-dt/2)
  assert.equal(live.finish,undefined)
  live.advanceTo(ref.t+dt/2)
  const {advanceTo,currentPose,frames,...result}=live
  assert.deepEqual({...result,frames:new Float64Array(frames)},ref)
  const count=frames.length
  live.advanceTo(150)
  assert.equal(frames.length,count)
  if(seed===burstSeed){
   assert.equal(live.finish,'Burst')
   assert.equal(live.points,2)
   const e=live.events.find(e=>e[1]==='Burst')
   assert.equal(e[2],1-live.winner)
   assert.equal(e[0],live.t)
   assert.ok(e[6].unlocked<live.t&&e[6].gap>=joint.clearance)
  }
 }
 const air=startBattle([-1,1].map(side=>({x:35*side,z:0,bearing:side<0?90:270,
  speed:2,height:914.4,down:.25,tilt:0,rpm:8500})))
 air.advanceTo(.02)
 assert.equal(air.finish,'Restart')
 assert.equal(air.points,0)
 assert.equal(air.winner,-1)
}
for(const other of ['Burst','Over','Xtreme','Spin']){
 for(const finishes of [['Burst',other],[other,'Burst']]){
  const tie=adjudicate(...finishes)
  assert.equal(tie.finish,'Draw')
  assert.equal(tie.points,0)
  assert.equal(tie.winner,-1)
 }
}
for(const i of [0,1]){
 const s={...specs[i],i,p:0,w:800,q:0,dq:0,peak:0,out:''},events=[]
 applyImpulse(s,true,-.00025,0)
 for(let k=1;k<=240;k++)stepLock(s,k*dt,events)
 assert.ok(s.peak>0&&s.q===0&&!s.out)
 applyImpulse(s,true,-.0008,241*dt)
 let k=241
 while(!s.separation&&k<480)stepLock(s,++k*dt,events)
 assert.ok(s.separation&&!s.out)
 assert.equal(events.filter(e=>e[1]==='Burst').length,0)
 const earlier={...s,out:'Over'}
 while(k<720){
  stepLock(earlier,++k*dt,events)
  stepLock(s,k*dt,events)
 }
 assert.equal(earlier.out,'Over')
 assert.equal(s.out,'Burst')
 assert.equal(events.filter(e=>e[1]==='Burst').length,1)
}
console.log('Player caps, live timing, early contact, lock travel, separation and finish ordering passed.')

const {pocketDepth}=await import('../dist/physics.mjs')
const {rollPose}=await import('../dist/roll.mjs')
const {burstMotion,piecePose}=await import('../dist/finish.mjs')
for(const inf of [false,true]){
 configure(inf)
 for(const end of inf?[-1,1]:[1])for(const side of [-1,1]){
  const cfg=[{x:125*side,z:60*end,rpm:8500,tilt:1,height:inf?35:28,down:0,bearing:end>0?180:0,speed:3},
   {x:-105*side,z:-35*end,rpm:8000,tilt:0,height:0,down:0,bearing:0,speed:0}]
  const high=startBattle(cfg,2026)
  high.advanceTo(.15)
  assert.equal(high.finish,'Restart')
  assert.equal(high.reason,'Early exit')
  const [x0,aim,down,height]=!inf?(side<0?[80,40,2,0]:[80,20,2,0]):
   end<0?(side<0?[80,30,1,4]:[85,40,2,0]):(side<0?[85,40,2,0]:[85,30,2,0])
  const legal={...cfg[0],x:x0*side,bearing:(360+(end>0?180-aim*side:aim*side))%360,down,height}
  const r=startBattle([legal,cfg[1]],2026)
  r.advanceTo(.15)
  assert.equal(r.finish,'Over')
  assert.equal(r.points,2)
  assert.equal(r.firstContact,null)
  const [x,z,,,,u,v]=r.currentPose(0),lean=Math.hypot(u,v),k=.024*Math.sin(lean)/(lean||1)
  assert.ok(pocketDepth('Over',x+k*u,z+k*v)>=specs[0].r)
  assert.ok(side*x>0&&end*z>0)
  cfg[0].height=0
  const low=startBattle(cfg,2026)
  low.advanceTo(.075)
  assert.ok(!low.events.some(e=>e[1]==='Entry'&&e[3]==='Over'))
 }
 const burst=startBattle(direct(inf?2.5:3),inf?1:2)
 burst.advanceTo(150)
 const [, ,i,,, ,split]=burst.events.find(e=>e[1]==='Burst')
 const motion=burstMotion(burst.currentPose(i),specs[i],split,joint.travel)
 assert.ok(motion.landings.length)
 for(const path of motion.paths){
  for(let k=0;k<=240;k++)assert.ok(piecePose(path,k/240).every(Number.isFinite))
 }
 const spin=startBattle(direct(inf?2.5:3),inf?22:48)
 spin.advanceTo(150)
 assert.equal(spin.finish,'Spin')
 const loser=1-spin.winner,terminal=spin.currentPose(loser)
 assert.equal(terminal[4],0)
 const start=rollPose(spin,loser,specs[loser],0)
 for(const j of [0,1,2,3,4,5,6])assert.ok(Math.abs(start[j]-terminal[j])<1e-9)
 for(let k=1;k<=180;k++){
  const next=rollPose(spin,loser,specs[loser],k/60)
  assert.ok(next.every(Number.isFinite))
  assert.equal(next[4],0)
 }
 assert.deepEqual(rollPose(spin,loser,specs[loser],0),start)
 assert.deepEqual(spin.currentPose(loser),terminal)
}
console.log('Both bowls, all six side pockets, and both finish animations passed.')
// Sample the actual live axis either side of contact, at solver resolution.
// The angle can continue precessing during the impact step. The later
// deflection must also be present, including when the hit lifts a Bey.
for(const inf of [false,true]){
 configure(inf)
 for(const seed of [1,2,3,18,73]){
  const approach=direct()
  const probe=startBattle(approach,seed)
  probe.advanceTo(1)
  const hit=probe.events.find(e=>e[1]==='Hit')
  assert.ok(hit&&hit[2]>.02)
  const step=Math.round(hit[0]/dt)
  const live=startBattle(approach,seed)
  assert.equal(live.rigid,true)
  function axes(offset){
   live.advanceTo((step+offset+.01)*dt)
   return [0,1].map(i=>live.currentPose(i).slice(5,7))
  }
  const before=axes(-1),contact=axes(0),later=axes(1)
  for(const i of [0,1]){
   const [x,z]=contact[i]
   assert.ok(Math.hypot(...before[i])>.05)
   assert.ok(Math.hypot(x-before[i][0],z-before[i][1])<.0002)
   assert.ok(Math.hypot(x-later[i][0],z-later[i][1])>.001)
  }
 }
}
console.log('Continuous tilt through first impact and subsequent deflection passed on both stadiums.')
