import {simulate,configure,racks} from './dist/physics.mjs'
import assert from 'node:assert/strict'
let runs=[[],[],[]]
for(let k=1;k<=100;k++){
 let seed=Math.imul(k,2654435761)>>>0
 let settings=[{x:-96,z:18,bearing:208,speed:.38,height:14,down:.25,tilt:10,rpm:8500},{x:98,z:-43,bearing:20,speed:.22,height:14,down:.25,tilt:6,rpm:8000}]
 settings.quick=true
 runs.forEach((arr,g)=>{
  configure(false,1,g)
  let r=simulate(settings,seed),contacts=r.events.filter(e=>e[1]==='Rail'),c=contacts.filter(e=>e[3]!==null).length,d=r.events.filter(e=>e[1]==='Dash').length
  assert(r.t<150&&r.t>0)
  const a={c,all:contacts.length,d,finish:r.finish,t:r.t}
  arr.push(a)
 })
}
for(let [j,arr] of runs.entries()){
 let result={},sum=k=>arr.reduce((x,v)=>x+v[k],0)
 for(let v of arr)result[v.finish]=(result[v.finish]||0)+1
 console.log(racks[j].name,sum('c'),sum('all'),sum('c')/sum('all'),sum('d'),sum('t'),result)
}
const rates=runs.map(arr=>arr.reduce((n,v)=>n+v.c,0)/arr.reduce((n,v)=>n+v.all,0))
assert(rates[0]<rates[1]&&rates[1]<rates[2])
