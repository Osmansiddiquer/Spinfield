import {simulate,fit,configure} from './dist/physics.mjs'
const n=+(process.argv[2]||48),start=+(process.argv[3]||0)
function trials(loss,lock,exit){
 Object.assign(fit,{loss,lock,exit})
 let outcomes={Spin:0,Burst:0,Over:0,Xtreme:0,Draw:0},spin=[],KO=[],wins=0
 for(let i=start;i<start+n;i++){
  let seed=194791*(i+1)
  function u(){return (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296}
  let cfg=[-1,1].map(k=>({rpm:5800+3400*u(),tilt:3+14*u(),height:10+30*u(),down:.45*u(),speed:.15+.7*u(),bearing:(k<0?180:0)+90*(u()-.5),x:k*(62+50*u()),z:-k*55*u()}))
  cfg.quick=true
  let result=simulate(cfg,seed)
  outcomes[result.finish]++
  if(result.winner===0)wins++
  if(result.finish==='Spin')spin.push(result.t);else KO.push(result.t)
 }
 let median=a=>a.length?+a.sort((x,y)=>x-y)[Math.floor(a.length/2)].toFixed(2):null
 console.log(loss,lock,exit,outcomes,median(spin),median(KO),wins)
}
if(process.argv.length>4)trials(...process.argv.slice(4).map(Number))
else for(let p of [[1,1,1],[2.1,.7,.87],[2.8,.64,.82],[3.3,.75,.9]])trials(...p)
