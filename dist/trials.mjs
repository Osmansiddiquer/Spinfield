import {study} from './playbook.mjs'
import {randomized,stockPair} from './random.mjs'
export function powerAt(size,spin=1,push=spin){
 const bands=study.bands?.[Math.round(size*100)]
 if(bands)return {rpm:bands[spin][0],speed:bands[push][1]}
 const rpm=Math.min(16000,Math.round((7000+(size-1)*1700+(spin-1)*1400)/100)*100)
 const speed=Math.min(3,Math.round(100*((size<=3?1.05+(size-1)*.55:2.15+(size-3)*.22)+.27*(push-1))+1e-8)/100)
 return {rpm,speed}
}
function practice(n,seed,size){
 const index=n*47%225
 const ids=[index%15,Math.floor(index/15)],k=Math.floor(n/225)%9
 const [x,y]=ids
 const builds=stockPair(n,seed)
 return scaled(ids.map((id,i)=>{
  const [x0,z0,aim,tilt,lean]=study.tactics[id].setup
  const spin=i?(2*x+2*y+Math.floor(k/3))%3:(x+2*y+k)%3
  const push=i?(x+2*y+2*k)%3:(x+y+k)%3
  return {build:builds[i],x:i?-x0:x0,z:i?-z0:z0,tilt,bearing:(aim+i*180)%360,tiltDir:(lean+i*180)%360,
   height:0,down:.2,autoHeight:false,...powerAt(size,spin,push)}
 }),1,size)
}
import {configure,simulate,dashPreset} from './physics.mjs'
// Analysis only. The simulated normal impulse has units of N·s.
export const hardHit=e=>e[1]==='Hit'&&e[2]>=.10
export const preset={name:'Infinite Dash',inf:true,grip:2,size:1,cfg:dashPreset.release}
export const nominalHeight=size=>Math.round(14+(1372-14)*(size-1)/5)
export function scaled(cfg,base,size){
 const p=cfg.map(c=>({...c,x:Math.round(c.x/base*size),z:Math.round(c.z/base*size)}))
 for(let c of p)if(c.autoHeight)c.height=nominalHeight(size)
 let [a,b]=p
 if(Math.hypot(a.x-b.x,a.z-b.z)<58){
  if(Math.hypot(a.x,a.z)<Math.hypot(b.x,b.z))[a,b]=[b,a]
  const r=Math.hypot(a.x,a.z)||1
  b.x=Math.round(a.x-60*a.x/r);b.z=Math.round(a.z-60*a.z/r)
 }
 return p
}
export const seedFor=i=>Math.imul(i+1,2654435761)>>>0
export function releaseFor(setup,size,seed){
 if(setup.practice)return practice((Math.imul(seed,244002641)-1)>>>0,seed,size)
 if(setup.random)return scaled(randomized((Math.imul(seed,244002641)-1)>>>0,seed),1,size)
 const p=scaled(setup.cfg,setup.size,size)
 if(setup.vary){
  let state=seed^0xd518d2c9
  function jitter(limit){
   state=(Math.imul(state,1664525)+1013904223)>>>0
   return Math.floor(state/4294967296*(2*limit+1))-limit
  }
  for(const c of p){
   const adjusted=c.rpm+100*jitter(3)
   c.rpm=c.rpm>16000||c.rpm<3000?Math.max(1,adjusted):Math.min(16000,Math.max(3000,adjusted))
   c.bearing=(360+c.bearing+jitter(2))%360
   c.tilt=Math.min(30,Math.max(0,c.tilt+jitter(1)))
   c.speed=Math.min(3,Math.max(0,(Math.round(c.speed*100)+jitter(5))/100))
  }
 }
 return p
}
export function runCell(setup,size,grade,n,offset=0){
 configure(setup.inf,size,setup.grip,grade,setup.center,setup.bounce,setup.friction,setup.pattern,setup.relief,setup.lining,setup.width)

 const out={size,grade,n,offset,clashes:0,hits:0,hard:0,duels:0,otherHard:0,fourPlus:0,over:0,xtreme:0,empty:0,repeat:0,dashes:0,peak:-1,seed:null,sq:0,seconds:0}
 for(let k=offset;k<offset+n;k++){
  const seed=seedFor(k),cfg=releaseFor(setup,size,seed)
  cfg.quick=true
  const r=simulate(cfg,seed)
  let duel=0,hit=0
  for(let e of r.events){
   if(e[1]==='Hit'){hit++;if(e[8])duel++;if(hardHit(e)){out.hard++;if(!e[8])out.otherHard++}}
   if(e[1]==='Dash')out.dashes++
  }
  const count=setup.inf?duel:hit
  if(count>out.peak){out.peak=count;out.seed=seed}
  out.duels+=duel;out.hits+=hit;out.clashes+=count;out.sq+=count*count
  out.seconds+=r.t
  if(count>=2)out.repeat++
  if(duel>=4)out.fourPlus++
  if(!count)out.empty++
  if(r.selfExit){if(r.finish==='Over')out.over++;else out.xtreme++}
 }
 out.seconds=+out.seconds.toFixed(4)
 return out
}
