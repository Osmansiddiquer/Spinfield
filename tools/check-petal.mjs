// Matched launches for a Lab part experiment only. No game inputs are changed.
// node tools/check-petal.mjs [pairs per stadium] [bit IDs...]
import {configure,make,dt,fps,step,stride} from '../dist/physics.mjs'
import {move,rigidModel,rigidBattle} from '../dist/rigid.mjs'
import {resolve} from '../dist/catalog.mjs'
const count=Number(process.argv[2]??120)
const ids=process.argv.length>3?process.argv.slice(3):['F','PF']
const builds=['DS/3-60/','PW/9-60/','DB/1-60/']
function launch(n,id){
 let seed=Math.imul(n+973212,136713)
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 return {x:-75-rand()*45,z:-40+rand()*80,bearing:360*rand(),speed:.25+1.05*rand(),
  height:14,down:.25,tilt:rand()*19,tiltDir:360*rand(),rpm:Math.round(7000+1500*rand()),
  build:builds[Math.floor(n/2)%3]+id}
}
function solo(c){
 const s=make(0,c,()=>.5),events=[]
 rigidModel.init(s,c)
 let speed=0,samples=0,passes=0,away=false,angle=0,seconds=0
 const petals=[]
 for(let k=1;k<=18/dt&&!s.out;k++){
  move(s,k*dt,events)
  if(k%step)continue
  if(k*dt<=2){speed+=Math.hypot(s.vx,s.vz);samples++}
  if(k*dt<6)continue
  seconds+=1/fps
  const h=.024+s.offset,x=s.x+h*s.nx,z=s.z+h*s.nz,r=Math.hypot(x,z)
  if(r>.080){away=true;angle=Math.atan2(z,x)}
  // Start outside 80 mm and bring the blade center inside 24 mm.
  // Require another excursion to count again. Clustering directions
  // avoids counting repeated back-and-forth runs as a flower.
  if(away&&r<.024){
   passes++;away=false
   if(petals.every(a=>Math.cos(a-angle)<.5))petals.push(angle)
  }
 }
 return {speed:speed/samples,passes,seconds,flower:+(petals.length>=3)}
}
function duel(c,n){
 const d={build:n%2?'KS/3-80/N':'KL/4-80/HN',x:0,z:0,bearing:0,speed:0,
  tilt:0,tiltDir:90,height:14,down:.25,rpm:8000}
 const r=rigidBattle([c,d],n+92323,true)
 const h=.024+resolve(d.build).offset,f=r.frames
 let last=-1,hits=0,late=0,center=0
 for(const [time,type] of r.events){
  if(type!=='Hit')continue
  const gap=time-last
  last=time
  if(gap<.1)continue
  hits++
  if(time<4)continue
  late++
  // Last recorded pose strictly before the hit. The defender can leave
  // the center, so use its actual blade center, not the hit midpoint.
  const k=(2*Math.max(0,Math.ceil(time*fps)-1)+1)*stride
  const u=f[k+5],v=f[k+6],a=Math.hypot(u,v),scale=a?h*Math.sin(a)/a:h
  if(Math.hypot(f[k]+scale*u,f[k+1]+scale*v)<.055)center++
 }
 return {hits,late,center,repeated:+(center>=2),exposure:Math.max(0,r.t-4)}
}
for(const inf of [false,true]){
 configure(inf)
 for(const id of ids){
  const sums={}
  for(let n=0;n<count;n++){
   const c=launch(n,id)
   const row={...solo(c),...duel(c,n)}
   for(const [k,v] of Object.entries(row))sums[k]=(sums[k]??0)+v
  }
  console.log(JSON.stringify({stadium:inf?'Infinity':'Xtreme',id,count,...sums}))
 }
}
