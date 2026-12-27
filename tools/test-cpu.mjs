import {randomPair,planLaunch,readLaunch,candidatesFor} from '../dist/opponent.mjs'
import {book} from '../dist/cpu-data.mjs'
import {configure,simulate} from '../dist/physics.mjs'
import {blades,resolve} from '../dist/catalog.mjs'
import assert from 'node:assert/strict'
assert.deepEqual(book.keys,blades.map(b=>b.key))
assert.equal(book.trials.length,2*book.N*blades.length)
for(const row of book.trials){
 assert.equal(row.length,2+book.tactics.length)
 assert.ok(row.every(Number.isFinite))
}
let state=729019
const rng=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
let prev=[]
for(let i=0;i<500;i++){
 const pair=randomPair(prev,rng)
 assert(pair[0]!==pair[1]&&pair.every((k,j)=>k!==prev[j]&&resolve(k).stock))
 prev=pair
}
for(const infinity of [false,true]){
 configure(infinity)
 for(const a of blades)for(const b of blades)for(let level=0;level<=2;level++)for(let previous=-1;previous<8;previous++){
  const left={x:100,z:-15}
  const {launch}=planLaunch({keys:[a.key,b.key],infinity,previous:previous<0?null:previous,level,left,rng})
  assert(Math.hypot(left.x-launch.x,left.z-launch.z)>=58)
  assert(Math.hypot(launch.x,launch.z/(infinity?1.15:1))<=151.5)
  assert.equal(launch.build,b.key)
  assert.deepEqual([launch.rpm,launch.speed],book.bands[level])
  assert.ok(launch.rpm<=8500&&launch.height<=914.4)
  assert(Object.values(launch).every(v=>typeof v!=='number'||Number.isFinite(v)))
 }
}
console.log('Passed 500 shuffles and 7,776 launch checks.')
// An anticipated reply must still respect the opponent's current slot.
// Other current controls cannot change its value or rank.
for(const infinity of [false,true]){
 const options={keys:[blades[0].key,blades[1].key],level:2,infinity,previous:2,rng:()=>.5}
 const left={x:-75,z:30}
 const plans=candidatesFor({...options,left})
 for(const [i,id] of book.reads.entries()){
  const [,x,z,bearing,tilt,tiltDir]=book.tactics[id]
  assert.equal(readLaunch({x,z:z*(infinity?1.15:1),bearing,tilt,tiltDir,speed:1.32},infinity),i)
 }
 assert.equal(readLaunch({x:-96,z:18,bearing:208,tilt:10,tiltDir:270,speed:.38},infinity),6)
 const changed={...left,tilt:15,tiltDir:270,bearing:130,rpm:5000,speed:3}
 assert.deepEqual(plans,candidatesFor({...options,left:changed}))
 const replies=plans.map(p=>p.id)
 assert.equal(planLaunch({...options,left,replies}).id,replies[0])
 const next=planLaunch({...options,left:plans[0].launch,replies})
 assert.ok(next.id!==replies[0])
}
// Compare against a random guide tactic at the same power and initial phase.
// The player repeats a known opening. This tests anticipation, not general win rate.
if(!process.argv.includes('--checks-only'))for(const infinity of [false,true]){
 configure(infinity)
 let totals=[0,0],n=192
 for(let j=0;j<n;j++){
  const keys=randomPair([],rng),id=book.reads[j%6]
  const [,x,z,bearing,tilt,tiltDir]=book.tactics[id],seed=Math.imul(j+93211,2246822519)>>>0
  const left={x,z:Math.round(z*(infinity?1.15:1)),bearing,tilt,tiltDir,rpm:8400,speed:1.32,build:keys[0],height:14,down:.25}
  const previous=readLaunch(left,infinity)
  assert.equal(previous,j%6)
  for(const [i,level] of [0,2].entries()){
   const {launch}=planLaunch({keys,infinity,previous,level,left,rng})
   const cfg=[left,{...launch,rpm:8400,speed:1.32}]
   cfg.quick=true
   const r=simulate(cfg,seed,true)
   totals[i]+=r.winner<0?.5:r.winner
  }
 }
 console.log(infinity?'Infinity':'Xtreme',{n,random:totals[0],expert:totals[1]})
}
