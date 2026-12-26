// Paired sensitivity check. No outcome-based selection or fitting.
import {blades} from '../dist/catalog.mjs'
import {configure,runModel} from '../dist/physics.mjs'
import {rigidBattle} from '../dist/rigid.mjs'
const n=Number(process.argv[2]||128),offset=Number(process.argv[3]||0)
function trial(i){
 let seed=Math.imul(i+137,2654435761)>>>0
 const u=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const keys=[i%12,(i%12+1+Math.floor(i/12)%11)%12]
 const config=keys.map((b,k)=>({build:blades[b].key,x:(2*k-1)*(60+50*u()),z:100*u()-50,
  bearing:360*u(),speed:1.2*u(),down:.45*u(),height:10+30*u(),
  rpm:Math.round(5500+3000*u()),tilt:20*u(),tiltDir:360*u()}))
 config.quick=true
 return {config,seed}
}
for(const inf of [false,true])for(const rigid of [false,true]){
 configure(inf)
 const counts={},reasons={}
 let posts=0,returns=0,entered=0,afterContact=0,back=0
 for(let i=offset;i<offset+n;i++){
  const {config,seed}=trial(i)
  const r=rigid?rigidBattle(config,seed,true):runModel(config,seed,true,null)
  counts[r.finish]=(counts[r.finish]||0)+1
  const entries=r.events.filter(e=>e[1]==='Entry'&&e[3]==='Over')
  if(entries.length)entered++
  if(r.events.some(e=>e[1]==='Post'))posts++
  if(r.events.some(e=>e[1]==='Return'))returns++
  if(entries.length&&r.finish!=='Over')back++
  if(r.finish==='Over'&&r.firstContact!==null)afterContact++
  if(r.finish==='Restart')reasons[r.reason]=(reasons[r.reason]||0)+1
 }
 console.log(JSON.stringify({inf,rigid,n,counts,entered,posts,returns,back,afterContact,reasons}))
}
