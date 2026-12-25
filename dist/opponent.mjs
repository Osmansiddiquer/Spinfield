import {book} from './cpu-data.mjs'
import {blades,resolve} from './catalog.mjs'

const stock=blades.map(b=>b.key)
export function randomPair(previous=[],rng=Math.random){
 const pick=pool=>pool[Math.floor(rng()*pool.length)]
 const left=pick(stock.filter(k=>k!==previous[0]))
 return [left,pick(stock.filter(k=>k!==left&&k!==previous[1]))]
}

// Match the last observed release to one of the guide's six tested patterns.
// Compare tilt vectors so the direction of a nearly vertical Bey matters less.
export function readLaunch(p,infinity){
 const rad=Math.PI/180
 const costs=book.reads.map(id=>{
  const [,x,z,aim,tilt,lean]=book.tactics[id]
  const distance=Math.hypot(x-p.x,z-p.z/(infinity?1.15:1))
  const leanError=tilt**2+p.tilt**2-2*tilt*p.tilt*Math.cos((lean-p.tiltDir)*rad)
  return (distance/75)**2+leanError/400+Math.min(1,p.speed)*(1-Math.cos((aim-p.bearing)*rad))
 })
 return costs.indexOf(Math.min(...costs))
}

export function candidatesFor({keys,infinity,previous,level,left,rng=Math.random}){
 const [them,us]=keys.map(k=>book.types.indexOf(resolve(k).bit.type))
 const stats=book.scores[(infinity?16:0)+4*us+them]
 const read=level===2?previous:null
 const candidates=[]
 for(const [id,[name,x,z,aim,tilt,lean,hint]] of book.tactics.entries()){
  const start={x:-x,z:Math.round(-z*(infinity?1.15:1))}
  // Launch slots cannot overlap. No other current P1 settings enter the policy.
  if(Math.hypot(start.x-left.x,start.z-left.z)<58)continue
  const row=stats[id]
  let value=row[0]/book.N
  if(read!=null)value=.53*value+.47*row[1+read]*book.reads.length/book.N
  // The old guide used larger bowls. Use its recommendations as a modest
  // preference alongside the new, stadium-specific trials.
  if(us<3&&them<3){
   const [rally,win]=book.pairs[them*3+us]
   if(id===win)value+=.38
   if(id===rally&&infinity)value+=.14
   for(const table of book.counters){
    const line=table[us*3+them]
    if(id===line[read==null?0:read+1])value+=.65/book.counters.length
   }
  }
  if((us===1||us===3)&&tilt<=2)value+=.28
  if(us===0&&[0,1,2,5,14].includes(id))value+=.25
  const noise=[0,1.25,.42][level]
  candidates.push({id,name,hint,value:value+rng()*noise,start,tilt,aim,lean})
 }
 candidates.sort((a,b)=>b.value-a.value)
 const [rpm,speed]=book.bands[level]
 return candidates.map(pick=>({id:pick.id,name:pick.name,hint:pick.hint,value:pick.value,
  read:read==null?null:book.tactics[book.reads[read]][0],
  launch:{...pick.start,build:keys[1],rpm,speed,tilt:pick.tilt,tiltDir:(pick.lean+180)%360,
          bearing:(pick.aim+180)%360,height:0,down:.2,autoHeight:false}}))
}

export function planLaunch(options){
 const {level,rng=Math.random,replies=[]}=options
 const candidates=candidatesFor(options)
 if(level===2){
  for(const id of replies){
   const tested=candidates.find(c=>c.id===id)
   if(tested)return tested
  }
 }
 const pool=[candidates.length,4,2][level]
 return candidates[Math.floor(rng()*Math.min(pool,candidates.length))]
}
