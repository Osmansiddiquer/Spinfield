// Evaluate the previous opening in a separate simulation. The real round seed
// and the player's next controls never enter this worker.
import {configure,simulate} from './physics.mjs?live=3'
import {candidatesFor} from './opponent.mjs'

export function studyReply({keys,infinity,previous,left},onProgress=()=>{}){
 configure(infinity)
 const choices=candidatesFor({keys,infinity,previous,level:2,left,rng:()=>0})
 let pool=choices.map(plan=>({plan,points:0}))
 for(let round=0;round<6;round++){
  // Same phase sample for every move in this pass, independent of the game.
  const seed=Math.imul(127+round,2654435761)>>>0
  for(const item of pool){
   const cfg=[left,item.plan.launch]
   cfg.quick=true
   const r=simulate(cfg,seed,true)
   item.points+=(r.winner===1?1:r.winner===0?-1:0)*(3+r.points)
  }
  const merit=item=>item.plan.value+item.points/(round+2)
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
