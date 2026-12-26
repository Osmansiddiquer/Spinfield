import assert from 'node:assert/strict'
import {configure,startBattle,simulate,adjudicate,stepLock,applyImpulse,specs,joint,dt,TAU} from '../dist/physics.mjs'

const pair=[
 {x:-96,z:18,bearing:208,speed:.38,height:14,down:.25,tilt:10,rpm:8500},
 {x:98,z:-43,bearing:20,speed:.22,height:14,down:.25,tilt:6,rpm:8000}
]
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
 for(const seed of [1,18,73,12345]){
  const live=startBattle(pair,seed)
  assert.equal(live.frames.length,20)
  assert.equal(live.t,Infinity)
  assert.equal(live.winner,undefined)
  live.advanceTo(.01)
  assert.equal(live.frames.length,60)
  assert.ok(live.events.every(e=>e[0]<=.01))
  const ref=simulate(pair,seed,true)
  live.advanceTo(ref.t-dt/2)
  assert.equal(live.finish,undefined)
  live.advanceTo(ref.t+dt/2)
  const {advanceTo,frames,...result}=live
  assert.deepEqual({...result,frames:new Float64Array(frames)},ref)
  const count=frames.length
  live.advanceTo(150)
  assert.equal(frames.length,count)
  if(seed===1){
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
