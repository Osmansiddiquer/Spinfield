import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads'
import {configure,simulate} from '../dist/physics.mjs'
import {randomPair} from '../dist/opponent.mjs'
import {book} from '../dist/cpu-data.mjs'
// Compare first choices using independent phase seeds. Optional argument
// is the path to a previous checkout's dist/opponent.mjs. Both policies
// run with the current physics and the same launch powers.
import {pathToFileURL} from 'node:url'
const {planLaunch,readLaunch}=await import(process.argv[2]?pathToFileURL(process.argv[2]).href:'../dist/opponent.mjs')
const jobs=4
const n=288
if(!isMainThread){
 for(let i=workerData;i<n*2;i+=jobs){
  const infinity=i>=n,j=i%n,level=j%2?2:1
  const sec=(j>>1)%8
  let state=Math.imul(1028745+i,2246822519)
  const rng=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
  const keys=randomPair([],rng)
  configure(infinity)
  const [,x,z,bearing,tilt,tiltDir]=book.tactics[book.reads[sec%6]]
  const [rpm,speed]=book.bands[level]
  const left={x,z:Math.round(z*(infinity?1.15:1)),bearing,tilt,tiltDir,rpm,speed,build:keys[0],height:14,down:.25}
  if(sec>=6)Object.assign(left,{x:-96,z:18,tilt:10,bearing:208,tiltDir:270,speed:.38})
  if(sec===7)Object.assign(left,{tilt:Math.floor(20*rng()),bearing:Math.floor(360*rng()),speed:1.12,height:30})
  const previous=level===2?readLaunch(left,infinity):null
  const {launch,id}=planLaunch({keys,infinity,previous,level,left:{x:left.x,z:left.z},rng})
  if(launch.speed!==speed||launch.rpm!==rpm)throw Error('unequal power')
  const cfg=[left,launch];cfg.quick=true
  const r=simulate(cfg,Math.imul(204733+i,2654435761)>>>0,true)
  parentPort.postMessage({i,infinity,level,id,w:r.winner,score:r.winner<0?0:(2*r.winner-1)*r.points,finish:r.finish,self:r.selfExit&&r.winner===0})
 }
}else{
 const rows=[]
 await Promise.all(Array.from({length:jobs},(_,i)=>new Promise((ok,fail)=>{
 const w=new Worker(new URL(import.meta.url),{workerData:i,argv:process.argv.slice(2)})
 w.on('message',r=>rows[r.i]=r);w.on('error',fail);w.on('exit',code=>code?fail(Error(String(code))):ok())
 })))
 console.log('Win, loss, net finish points, and CPU self-exits. Remaining trials are draws or restarts.')
 for(const inf of [false,true])for(const level of [1,2]){
 const a=rows.filter(r=>r.infinity===inf&&r.level===level)
 console.log({inf,level,n:a.length,w:a.filter(r=>r.w===1).length,l:a.filter(r=>r.w===0).length,pts:a.reduce((s,r)=>s+r.score,0),self:a.filter(r=>r.self).length})
 }
}
