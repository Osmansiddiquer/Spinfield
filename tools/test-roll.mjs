import assert from 'node:assert/strict'
import {configure,simulate} from '../dist/physics.mjs'
import {rigidBattle} from '../dist/rigid.mjs'
import {blades,resolve} from '../dist/catalog.mjs'
import {tipped} from '../dist/finish.mjs'
import {rollPose,rimHeight} from '../dist/roll.mjs'

// All 132 ordered, distinct pairs of stock Beys, identical releases and
// starting angles across the two solvers. No Player early-release restarts.
for(const infinity of [false,true]){
 configure(infinity)
 for(const run of [simulate,rigidBattle]){
  let spins=0,tips=0,fast=0,moving=0
  for(let n=0;n<132;n++){
   let seed=Math.imul(n+137,2654435761)>>>0
   const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
   const keys=[n%12,(n%12+1+Math.floor(n/12)%11)%12]
   const cfg=keys.map((b,k)=>({build:blades[b].key,x:(2*k-1)*(60+50*rand()),z:100*rand()-50,
    bearing:360*rand(),speed:1.2*rand(),down:.45*rand(),height:10+30*rand(),
    rpm:Math.round(5500+3000*rand()),tilt:20*rand(),tiltDir:360*rand()}))
   const r=run(cfg,seed,false)
   if(r.finish!=='Spin')continue
   spins++
   const i=1-r.winner
   if(!tipped(r,i))continue
   tips++
   const f=r.frames,k=f.length-20+10*i,w=f[k-16],spec=resolve(cfg[i].build)
   if(w*30/Math.PI>3000)fast++
   const score=[r.t,r.finish,r.winner,r.points,r.events.length],copy=f.slice()
   const pose=t=>rollPose(r,i,spec,t)
   const start=pose(0),middle=pose(.5)
   assert.equal(start[4],w)
   for(const j of [0,1,3,5,6])assert.ok(Math.abs(start[j]-f[k+j])<1e-9)
   assert.ok(Math.abs(start[2]-Math.max(f[k+2],rimHeight(spec,f[k],f[k+1],f[k+5],f[k+6])))<1e-9)
   let distance=0,last=start
   for(let j=1;j<=180;j++){
    const p=pose(j/60)
    assert.ok(p.every(Number.isFinite))
    assert.ok(Math.hypot(p[0],p[1]/(infinity?1.15:1))<.23)
    if(j<=90)distance+=Math.hypot(p[0]-last[0],p[1]-last[1])
    last=p
   }
   if(distance>.01)moving++
   assert.deepEqual(middle,pose(.5))
   assert.deepEqual(start,pose(0))
   assert.deepEqual(last,pose(3.5))
   for(const j of [4,7,8,9])assert.equal(Math.abs(last[j]),0)
   assert.deepEqual(score,[r.t,r.finish,r.winner,r.points,r.events.length])
   assert.deepEqual(f,copy)
  }
  assert.ok(tips>0&&moving>0)
  console.log(infinity?'Infinity':'Xtreme',run.name,{spins,tips,fast,moving})
 }
}
