import assert from 'node:assert/strict'
import {studyReply} from '../dist/counter.mjs'
import {planLaunch,readLaunch} from '../dist/opponent.mjs'
import {blades} from '../dist/catalog.mjs'
for(const infinity of [false,true]){
 const keys=[blades[infinity?3:1].key,blades[infinity?7:0].key]
 const left={build:keys[0],x:-96,z:18,speed:.38,bearing:208,tiltDir:270,tilt:10,rpm:8500,height:14,down:.25}
 const earlier={...left,x:-60,z:0,speed:1.32,bearing:90,tilt:0,height:0}
 const previous=readLaunch(left,infinity),passes=[]
 const replies=studyReply({keys,infinity,left,previous,earlier},ids=>passes.push(ids))
 assert.deepEqual(passes.map(row=>row.length),[6,24,8,8,4,4,4,4])
 assert.deepEqual(replies,passes.at(-1))
 for(const ids of passes){
  assert.equal(new Set(ids).size,ids.length)
  const plan=planLaunch({keys,infinity,previous,left,level:2,replies:ids})
  assert.equal(plan.id,ids[0])
  assert.equal(plan.launch.rpm,8400)
 }
 console.log(infinity?'Infinity':'Xtreme','progressive search, memory and legal replies passed')
}
