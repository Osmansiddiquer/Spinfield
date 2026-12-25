// Paired design. One round index always gives the same parts, blade seed and
// launch inputs on every field. Nine rounds cover each ordered matchup once.
import {blades,bits} from './catalog.mjs'
const byType=['Attack','Stamina','Balance'].map(t=>blades.filter(b=>bits.find(q=>q.id===b.bit).type===t))
export function randomized(n,seed){
 let state=(seed^0xef28ac17)>>>0
 function rand(){
  state=(state+0x6d2b79f5)>>>0
  let t=state;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61)
  return ((t^t>>>14)>>>0)/4294967296
 }
 const int=(a,b)=>a+Math.floor(rand()*(b+1-a)),m=(n*5+Math.floor(n/9))%9
 // Random orientations and positions on opposite halves. Stay inside the
 // placement envelope on both fields at nominal size. Units are millimeters.
 return [Math.floor(m/3),m%3].map((t,i)=>{
  const group=byType[t],build=group[int(0,group.length-1)].key
  let x,z
  do{x=int(30,150);z=int(-134,134)}while(x*x+z*z>150*150||Math.abs(z)>79+Math.min(55,(x-16)*.86))
  const mode=int(0,2)
  return {build,x:i?x:-x,z,rpm:100*int(30,160),tilt:int(0,30),tiltDir:int(0,359),bearing:int(0,359),speed:int(0,300)/100,
   height:mode===0?int(0,30):mode===1?int(0,1830):14,autoHeight:mode===2,down:int(0,40)/20}
 })
}
export function stockPair(n,seed){
 const m=(n*5+Math.floor(n/225))%9
 return [Math.floor(m/3),m%3].map((t,i)=>{
  const g=byType[t]
  return g[(seed>>>(i*12+5))%g.length].key
 })
}
