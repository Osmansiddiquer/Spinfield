import assert from 'node:assert/strict'
import {configure,simulate,startBattle,frameTime,finishSeconds} from '../dist/physics.mjs'
import {rigidBattle} from '../dist/rigid.mjs'
assert.equal(finishSeconds,3)
for(const speed of [.1,.25,.5,1,2]){
 const t=1.363
 let now=frameTime(t-.003*speed,.016,speed,t)
 assert.ok(Math.abs(now-t-.013)<1e-10)
 now=frameTime(now,2.986,speed,t)
 assert.ok(now<t+finishSeconds)
 now=frameTime(now,.002,speed,t)
 assert.ok(now>t+finishSeconds)
}
for(const inf of [false,true]){
 configure(inf)
 const pair=[{x:-96,z:18,bearing:208,speed:.38,height:14,down:.25,tilt:10,rpm:inf?8500:7800},
 {x:98,z:-43,bearing:20,speed:.22,height:14,down:.25,tilt:6,rpm:8000}]
 if(!inf){
  // The former winner fixture now clears the guard. A restart must
  // never start the three-second winner celebration or award points.
  const out=startBattle([{...pair[0],rpm:8500},pair[1]],7)
  out.advanceTo(150)
  assert.equal(out.reason,'Outside stadium')
  assert.equal(out.finish,'Restart')
  assert.equal(out.winner,-1)
  assert.equal(out.points,0)
  assert.equal(out.survivor,undefined)
 }
 for(const run of [startBattle,simulate,rigidBattle]){
  const r=run(pair,inf?2:7)
  r.advanceTo?.(150)
  assert.ok(r.winner>=0)
  const orig=JSON.stringify([r.events,r.t,r.points,r.winner,r.finish,r.frames.length])
  const start=r.survivor(0)
  const end=r.survivor(3)
  assert.ok(end.every(Number.isFinite))
  assert.notDeepEqual(start,end)
  assert.deepEqual(start,r.survivor(0))
  assert.deepEqual(end,r.survivor(3))
  assert.equal(orig,JSON.stringify([r.events,r.t,r.points,r.winner,r.finish,r.frames.length]))
 }
}
console.log('Three real seconds across five speeds. Winner motion leaves both results and match events unchanged.')

const {winnerPose}=await import('../dist/finish.mjs')
for(const inf of [false,true]){
 configure(inf)
 const r=startBattle([{x:-96,z:18,bearing:208,speed:.38,height:14,down:.25,tilt:10,rpm:inf?8500:7800},
 {x:98,z:-43,bearing:20,speed:.22,height:14,down:.25,tilt:6,rpm:8000}],inf?2:7)
 r.advanceTo(150)
 const terminal=r.currentPose(r.winner)
 assert.deepEqual(winnerPose(r,0),terminal)
 for(let n=0;n<=180;n++){
  const t=n/60,p=winnerPose(r,t)
  assert.ok(Math.abs(p[4]-terminal[4]*(1-t/3)**2)<1e-8)
  if(n>0&&n<180){
   const omega=(winnerPose(r,t+.0001)[3]-winnerPose(r,t-.0001)[3])/.0002
   assert.ok(Math.abs(omega-p[4])<1e-4)
  }
 }
 assert.deepEqual(winnerPose(r,3),winnerPose(r,4))
 for(const j of [4,7,8,9])assert.equal(Math.abs(winnerPose(r,3)[j]),0)
 assert.deepEqual(r.currentPose(r.winner),terminal)
}
console.log('Post-score winner spin and phase agree over the whole finish window.')
