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
 const pair=[{x:-96,z:18,bearing:208,speed:.38,height:14,down:.25,tilt:10,rpm:8500},
 {x:98,z:-43,bearing:20,speed:.22,height:14,down:.25,tilt:6,rpm:8000}]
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
