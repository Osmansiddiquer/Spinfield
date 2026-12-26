import assert from 'node:assert/strict'
import {configure,dt,make,ground,startBattle,stepLock} from '../dist/physics.mjs'
import {move,rigidModel,rackBody} from '../dist/rigid.mjs'
import {rimImpulse,bodyPatch,rollPose} from '../dist/roll.mjs'
import {coverContact} from '../dist/cover.mjs'
import {blades,resolve} from '../dist/catalog.mjs'

function top(opts){
 const c={x:0,z:0,rpm:7000,tilt:55,tiltDir:90,height:14,down:.25,
  speed:.4,bearing:0,build:'DS/3-60/F',...opts}
 const s=make(0,c,()=>.5)
 rigidModel.init(s,c)
 return s
}
function gyro(rpm){
 // Point-supported limit. Integrate the fast-top prediction with the
 // measured spin decay instead of assuming constant angular speed.
 const s=top({rpm,build:'KS/3-80/N',tilt:12,height:0,down:0,speed:0})
 s.tip=0
 let angle=0,predicted=0
 for(let i=1;i<=4800;i++){
  const x=s.nx,z=s.nz
  predicted+=dt*s.mass*9.81*s.height/(s.I*s.w)
  move(s,i*dt,[])
  angle+=Math.atan2(s.nz*x-s.nx*z,s.nx*x+s.nz*z)
 }
 const error=Math.abs(angle/predicted-1)
 assert.ok(error<.01,JSON.stringify({rpm,angle,predicted,error}))
 return {rpm,angle,predicted,error}
}
function trial(n){
 let seed=Math.imul(n+137,2654435761)>>>0
 const u=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const keys=[n%12,(n%12+1+Math.floor(n/12)%11)%12]
 const cfg=keys.map((b,k)=>({build:blades[b].key,x:(2*k-1)*(60+50*u()),z:100*u()-50,
  bearing:360*u(),speed:1.2*u(),down:.45*u(),height:10+30*u(),
  rpm:Math.round(5500+3000*u()),tilt:20*u(),tiltDir:360*u()}))
 const r=startBattle(cfg,seed)
 r.advanceTo(150)
 return {r,cfg}
}
for(const inf of [false,true]){
 configure(inf,1,0,0,57.7,0,0)
 const rates=[2500,4000,6000,8000].map(gyro)
 assert.ok(Math.abs(rates[1].angle/rates[3].angle-2)<.05)
 console.log(inf?'Infinity':'Xtreme','radians in one second',rates.map(r=>r.angle),'max relative error',Math.max(...rates.map(r=>r.error)))
 configure(inf)
 // Pure axial rotation of a stationary circular support cannot launch
 // a top, including when the contact is partly on the bowl ridge.
 for(const tilt of [42,55,70,92,170]){
  const s=top({x:89,z:46,tilt,tiltDir:151,down:0,speed:0})
  const p=bodyPatch(s)
  assert.ok(rimImpulse(s,{...p,part:'gear'},null,.4)<1e-12)
  assert.ok(Math.abs(s.vy)<1e-9)
 }
 // A raised bit alone cannot clear a rail with the blade on the floor.
 const horizontal=top({tilt:90,height:26})
 assert.ok(rackBody(horizontal,1,0,.018,.01))
 horizontal.y=.06
 assert.equal(rackBody(horizontal,1,0,.018,.01),null)
 // A rising blade beneath the lip rebounds. The opening stays clear.
 const rimX=inf?.154:.159,lipY=inf?.106:.100
 const rising=top({tilt:0,height:0,x:rimX*1000,speed:0})
 rising.touched=true
 rising.y=lipY-.0299-ground(rising.x,rising.z)
 rising.vy=2
 const hits=[]
 assert.ok(coverContact(rising,0,hits))
 assert.ok(rising.vy<2&&hits.some(e=>e[1]==='Cover'))
 const flight=top({x:0,tilt:0,height:165})
 flight.touched=true
 assert.ok(coverContact(flight,0,[]))
 assert.ok(!flight.out)
 flight.x=.26
 assert.ok(coverContact(flight,.1,[]))
 assert.equal(flight.out,'Outside')
 // A genuinely large lean has to ride the rim and can recover in play.
 const s=top({speed:.55})
 let first=0,lowered=false
 for(let i=1;i<=12000&&!s.out;i++){
  move(s,i*dt,[]);stepLock(s,i*dt,[])
  if(s.onRim&&!first){
   assert.ok(Math.acos(s.ny)>.84&&s.w>300)
   first=i
  }
  if(first&&Math.acos(s.ny)<.76&&s.w>100)lowered=true
 }
 assert.ok(first&&lowered&&!s.out)
 // Low spin must cross zero, with no threshold based on tilt or RPM.
 const slow=top({tilt:0,height:0,speed:0,down:0,rpm:1})
 move(slow,dt,[])
 assert.ok(!slow.out&&slow.w>0)
 for(let i=2;i<4800&&!slow.out;i++)move(slow,i*dt,[])
 assert.equal(slow.out,'Spin');assert.equal(slow.w,0)

 const n=Number(process.argv[2]||132),offset=Number(process.argv[3]||0)
 const counts={},reasons={}
 let recovered=0,leaned=0,fast=0,contacts=0,own=0,overAfter=0
 for(let i=offset;i<n+offset;i++){
  const {r,cfg}=trial(i)
  counts[r.finish]=(counts[r.finish]||0)+1
  if(r.finish==='Restart')reasons[r.reason]=(reasons[r.reason]||0)+1
  if(r.selfExit)own++
  if(r.finish==='Over'&&r.firstContact!=null)overAfter++
  if(r.events.some(e=>e[1]==='Cover'))contacts++
  assert.ok(r.frames.every(Number.isFinite)&&r.t<150)
  const leanedBy=[false,false]
  let back=false,high=false
  for(let j=0;j<r.frames.length;j+=10){
   const f=r.frames,k=j/10%2,lean=Math.hypot(f[j+5],f[j+6])
   if(lean>.84){
    leanedBy[k]=true
    high||=f[j+4]>3000*Math.PI/30
   }
   if(leanedBy[k]&&lean<.4&&f[j+4]>30)back=true
  }
  if(leanedBy.some(Boolean))leaned++
  if(back)recovered++
  if(high)fast++
  for(const [player,finish] of r.finishes.entries()){
   if(finish!=='Spin')continue
   const terminal=r.currentPose(player),spec=resolve(cfg[player].build)
   assert.equal(terminal[4],0)
   const before=r.frames.at(-36+player*10)
   assert.ok(before>0)
   const snapshot=[r.t,r.points,r.winner,r.events.length]
   const start=rollPose(r,player,spec,0)
   for(let j=0;j<=180;j++){
    const p=rollPose(r,player,spec,j/60)
    assert.ok(p.every(Number.isFinite))
    assert.equal(p[4],0)
   }
   assert.deepEqual(rollPose(r,player,spec,0),start)
   assert.deepEqual(r.currentPose(player),terminal)
   assert.deepEqual(snapshot,[r.t,r.points,r.winner,r.events.length])
  }
 }
 console.log(JSON.stringify({inf,n,counts,reasons,leaned,fast,recovered,contacts,own,overAfter}))
}
