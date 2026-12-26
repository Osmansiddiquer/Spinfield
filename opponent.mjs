import {book} from './cpu-data.mjs?live=14'
import {blades,resolve} from './catalog.mjs'

const stock=blades.map(b=>b.key)
export function randomPair(previous=[],rng=Math.random){
 const pick=pool=>pool[Math.floor(rng()*pool.length)]
 const left=pick(stock.filter(k=>k!==previous[0]))
 return [left,pick(stock.filter(k=>k!==left&&k!==previous[1]))]
}

// Match the last observed release to one of the guide patterns and two common releases.
// Compare tilt vectors so the direction of a nearly vertical Bey matters less.
export function readLaunch(p,infinity){
 const rad=Math.PI/180
 const options=book.reads.map(id=>book.tactics[id])
 options.push(['Standard',-96,18,208,10,270],['Shallow',-75,-35,70,2,90])
 const costs=options.map(([,x,z,aim,tilt,lean])=>{
  const distance=Math.hypot(x-p.x,z-p.z/(infinity?1.15:1))
  const leanError=tilt**2+p.tilt**2-2*tilt*p.tilt*Math.cos((lean-p.tiltDir)*rad)
  return (distance/75)**2+leanError/400+Math.min(1,p.speed)*(1-Math.cos((aim-p.bearing)*rad))
 })
 return costs.indexOf(Math.min(...costs))
}

// Pool evidence across the arena, then weight a matching bit type, stock
// build, opponent type and observed opening. A single lucky burst on a
// rare matchup should have less influence than several consistent wins.
const type=k=>book.types.indexOf(resolve(k).bit.type)
function ratings(keys,infinity,read){
 const them=type(keys[0]),us=type(keys[1])
 const n=book.keys.length,offset=infinity?n*book.N:0
 const sum=book.tactics.map(()=>0)
 let total=0
 for(let i=0;i<n;i++){
  const sameType=type(book.keys[i])===us
  const build=book.keys[i]===keys[1]?9:sameType?3:1
  for(let t=0;t<book.N;t++){
   const row=book.trials[offset+t*n+i]
   const weight=build*(row[0]===them?1.8:1)*(read!=null&&row[1]===read?3:1)
   total+=weight
   // A void round often repeats when both openings are unchanged.
   for(let j=0;j<sum.length;j++){
    const score=row[j+2]
    sum[j]+=weight*(score===-1?-3:score)
   }
  }
 }
 return sum.map(v=>v/total)
}

export function candidatesFor({keys,infinity,previous,level,left,rng=Math.random}){
 const read=level===2?previous:null
 const scores=level?ratings(keys,infinity,read):null
 const candidates=[]
 const [rpm,speed]=book.bands[level]
 for(const [id,[name,x,z,aim,tilt,lean,hint,height=0]] of book.tactics.entries()){
  if(!level&&id>=20)continue
  const start={x:-x,z:Math.round(-z*(infinity?1.15:1))}
  // Current P1 controls are only used to reject an overlapping launch slot.
  if(Math.hypot(start.x-left.x,start.z-left.z)<58)continue
  const value=level?scores[id]+rng()*(level===1?.32:.12):0
  candidates.push({id,name,hint,value,read:read==null?null:book.tactics[book.reads[read]]?.[0]??['Standard','Shallow'][read-6],
   launch:{...start,build:keys[1],rpm,speed,tilt,tiltDir:(lean+180)%360,
    bearing:(aim+180)%360,height,down:.2,autoHeight:false}})
 }
 return candidates.sort((a,b)=>b.value-a.value)
}

export function planLaunch(options){
 const {level,rng=Math.random,replies=[]}=options
 const candidates=candidatesFor(options)
 if(level===2){
  for(const id of replies){
   const tested=candidates.find(c=>c.id===id)
   if(tested)return tested
  }
  return candidates[0]
 }
 const pool=level===1?Math.min(3,candidates.length):candidates.length
 return candidates[Math.floor(rng()*pool)]
}
