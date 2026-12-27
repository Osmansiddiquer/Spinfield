// The game sends past releases only. Keep every search independent of
// the true phase seed and return useful replies even in short rounds.
import {configure,simulate} from './physics.mjs'
import {candidatesFor} from './opponent.mjs?live=14'

export function studyReply({keys,infinity,previous,left,earlier},onProgress=()=>{}){
 configure(infinity)
 const choices=candidatesFor({keys,infinity,previous,level:2,left,rng:()=>0})
 let pool=choices.map(plan=>({plan,points:0,n:0}))
 const merit=item=>(2*item.plan.value+item.points)/(2+item.n)
 for(let round=0;round<7;round++){
  // Alternate a second observed launch into two passes, so changing
  // openings do not send the entire search after a single move.
  const opp=earlier&&(round===2||round===5)?earlier:left
  const seed=Math.imul(71471+round,2654435761)>>>0
  for(const [i,item] of pool.entries()){
   const launch=item.plan.launch
   if(Math.hypot(launch.x-opp.x,launch.z-opp.z)<58)continue
   const cfg=[opp,launch]
   cfg.quick=true
   const r=simulate(cfg,seed,true)
   item.points+=r.finish==='Restart'?-3:r.winner<0?0:(r.winner===1?1:-1)*(4+r.points)
   item.n++
   if(round===0&&i===5){
    const early=pool.slice(0,6).sort((a,b)=>merit(b)-merit(a))
    onProgress(early.map(e=>e.plan.id))
   }
  }
  pool.sort((a,b)=>merit(b)-merit(a))
  onProgress(pool.map(e=>e.plan.id))
  if(round===0)pool=pool.slice(0,8)
  if(round===2)pool=pool.slice(0,4)
 }
 return pool.map(e=>e.plan.id)
}
if(typeof self!=='undefined'&&typeof document==='undefined'){
 self.onmessage=e=>{studyReply(e.data,ids=>self.postMessage(ids));self.close()}
}
