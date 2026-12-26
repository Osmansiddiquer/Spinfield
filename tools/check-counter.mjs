import {Worker,isMainThread,workerData,parentPort} from 'node:worker_threads'
import {studyReply} from '../dist/counter.mjs'
import {configure,simulate} from '../dist/physics.mjs'
import {planLaunch,randomPair,readLaunch} from '../dist/opponent.mjs'
import {book} from '../dist/cpu-data.mjs'
if(isMainThread){
 const scores=[[0,0,0],[0,0,0]]
 await Promise.all(Array.from({length:6},(_,i)=>new Promise((ok,fail)=>{
  const worker=new Worker(new URL(import.meta.url),{workerData:i})
  worker.on('message',([k,...pts])=>pts.forEach((p,j)=>scores[k][j]+=p))
  worker.on('error',fail);worker.on('exit',code=>code?fail(Error(String(code))):ok())
 })))
 console.log('Rows Xtreme / Infinity. Points (draw = 0.5) in 96 rounds each, random / trained / trained + search',scores)
}else{
 for(let n=workerData;n<96;n+=6){
  const infinity=n%2===1
  configure(infinity)
  let state=Math.imul(799+n,2246822519)
  const rng=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
  const keys=randomPair([],rng)
  const [,x,z,bearing,tilt,tiltDir]=book.tactics[book.reads[Math.floor(n/2)%6]]
  const left={x,z:Math.round(z*(infinity?1.15:1)),bearing,tilt,tiltDir,rpm:8400,speed:1.32,build:keys[0],height:14,down:.25}
  const options={keys,infinity,previous:readLaunch(left,infinity),level:2,left}
  const replies=studyReply(options)
  const plans=[planLaunch({...options,level:0,rng}),planLaunch({...options,rng}),planLaunch({...options,rng,replies})]
  for(let j=0;j<2;j++){
   const seed=Math.imul(13149+n*2+j,2654435761)>>>0
   parentPort.postMessage([+infinity,...plans.map(plan=>{
    const cfg=[left,{...plan.launch,rpm:8400,speed:1.32}]
    cfg.quick=true
    const r=simulate(cfg,seed,true)
    return r.winner<0?.5:r.winner
   })])
  }
 }
}
