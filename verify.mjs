import {simulate,specs, floor, TAU, joint, applyImpulse, stepLock, hop, dt, pocket, score} from './dist/physics.mjs'
import assert from 'node:assert/strict'
const defaults=[{rpm:8500,tilt:10},{rpm:8000,tilt:6}]
let sample=simulate(defaults,5*19177)
assert.deepEqual(sample,simulate(defaults,5*19177))
assert(sample.events.some(e=>e[1]==='Dash'))
assert(sample.events.some(e=>e[1]==='Hit'))
let counts={},peak=1,maxRadius=0,minSep=1,maximum=0,peakGain=0,speed=0,high=0;
for(let n=0;n<128;n++){
 let cfg=n<32?defaults:[{rpm:[3000,6000,9000,12000][n%4],tilt:[0,15,30][n%3]},{rpm:[12000,8500,4200,3000][(n>>2)%4],tilt:[30,0,12][Math.floor(n/3)%3]}]
 let {frames:f,t,events,finish,points}=simulate(cfg,(n+1)*19177)
 assert(t<150&&t>0)
 assert.equal(points,{Spin:1,Burst:2,Over:2,Xtreme:3,Draw:0}[finish])
 counts[finish]=(counts[finish]||0)+1
 let E0,last
 for(let j=0;j<f.length;j+=20){
  let E=0;
  for(let i=0;i<2;i++){
   let k=j+10*i,s=specs[i],r=Math.hypot(f[k],f[k+1]),v=Math.hypot(f[k+7],f[k+8])
   E+=s.I*f[k+4]**2/2+s.mass*((v*v+f[k+9]**2)/2+9.81*(floor(r)+f[k+2]))
   speed=Math.max(v,speed);high=Math.max(high,f[k+2])
   maxRadius=Math.max(r,maxRadius)
   assert(r<.25)
   if(r>.183)assert(events.some(e=>e[1]==='Entry'&&e[2]===i&&e[0]<=j/4800+1e-5))
   assert(f[k+4]>=0)
   for(let u=k;u<k+10;u++) assert(Number.isFinite(f[u]))
  }
  // Test blade centers only when the facing rims overlap vertically.
  function axis(k){
   let a=Math.hypot(f[k+5],f[k+6]),m=Math.sin(a)/(a||1)
   return [f[k+5]*m,f[k+6]*m,Math.cos(a),floor(Math.hypot(f[k],f[k+1]))+f[k+2]]
  }
  let [ax,az,ay,ah]=axis(j),[bx,bz,by,bh]=axis(j+10)
  let dx=f[j+10]-f[j]+.024*(bx-ax),dz=f[j+11]-f[j+1]+.024*(bz-az),d=Math.hypot(dx,dz)
  let dh=ah-bh+.024*(ay-by)-(specs[0].r*(ax*dx+az*dz)+specs[1].r*(bx*dx+bz*dz))/d
  if(Math.abs(dh)<=.0076)minSep=Math.min(minSep,d)
  if(!j)E0=last=E;
  peakGain=Math.max(peakGain,(E-last)/E0)
  peak=Math.max(peak,E/E0);last=E
 }
 maximum=Math.max(maximum,t)
}
console.log({counts,peak,maxRadius,minSep,maximum,peakGain,speed,high})
assert(peak<1.005)
assert(minSep>.040)
assert(maxRadius<.25)
// Specific pocket trajectories below exercise both exit types.
for(const key of ['Spin','Burst','Xtreme'])assert(counts[key]>0)
for(let n=0;n<20;n++){
 let cfg=defaults.map((c,i)=>({...c,x:i?85:-120,z:i?-60:50,bearing:n*17,speed:i?3*n/19:.23,down:n/10,height:5*n}))
 let {frames:f}=simulate(cfg,42)
 cfg.forEach((p,i)=>{
  let j=i*10
  assert.equal(f[j],p.x/1000);assert.equal(f[j+1],p.z/1000);assert.equal(f[j+2],p.height/1000)
  assert(Math.abs(Math.hypot(f[j+7],f[j+8])-p.speed)<1e-10)
  assert.equal(f[j+9],-p.down)
 })
 assert(f.every(Number.isFinite))
}
const {configure}=await import('./dist/physics.mjs')
for(const inf of [false,true])for(const scale of [1,1.01,2.37,4]){
 configure(inf,scale)
 const settings=[{x:-96*scale,z:18*scale,bearing:208,speed:.38,height:14,down:.25,tilt:10,rpm:8500},{x:98*scale,z:-43*scale,bearing:20,speed:.22,height:14,down:.25,tilt:6,rpm:8000}]
 for(let seed of [1,7,73,18,12345,92851]){
  const r=simulate(settings,seed);assert(r.frames.every(Number.isFinite));assert(r.t<150)
  if(!inf&&scale===1&&seed===7)assert.equal(r.finish,'Burst')
  for(let k=0;k<r.frames.length;k+=10){
   let radius=Math.hypot(r.frames[k],r.frames[k+1]/(inf?1.15:1))
   assert(radius<.26*scale)
   if(radius>.187*scale)assert(r.events.some(e=>e[1]==='Entry'&&e[2]===(k/10)%2&&e[0]<=Math.floor(k/20)/240+1/240))
  }
 }
}

configure()
function strike(ring,L){
 let s={...specs[0],i:0,p:0,w:800,q:0,dq:0,peak:0},trace=[]
 applyImpulse(s,ring,L,0)
 for(let k=0;k<240&&!s.out;k++)stepLock(s,k*dt,trace)
 return s
}
assert.equal(strike(true,0).peak,0)
assert.equal(strike(false,-.0008).peak,0)
assert.equal(strike(true,.0008).peak,0)
assert.equal(strike(true,-.0008).out,'Burst')
let partial=strike(true,-.00025)
assert(partial.peak>0&&partial.peak<joint.travel&&partial.q===0&&!partial.out)
const setup=[{x:-96,z:18,bearing:208,speed:.38,height:14,down:.25,tilt:10,rpm:10500},{x:85,z:50,bearing:20,speed:0,height:14,down:.25,tilt:12,rpm:8000}]
const run=simulate(setup,18)
assert.deepEqual(run.events.filter(e=>!['Lock','Rail'].includes(e[1])).map(e=>e[1]),['Dash','Hop','Clear','Recatch','Dash','Dragonic Break','Hit','Burst'])
assert.equal(run.winner,0)
assert.equal(run.peaks[1],joint.travel)
assert.equal(run.events.find(e=>e[1]==='Burst')[5].part,'Ratchet')
hop.enabled=false
assert(!simulate(setup,18).events.some(e=>e[1]==='Dragonic Break'||e[1]==='Hop'))
hop.enabled=true
assert(!simulate([{...setup[0],rpm:7500},setup[1]],18).events.some(e=>e[1]==='Dragonic Break'))
console.log('Lock mechanics, rail sequence and controls verified')
for(const inf of [true,false])for(const scale of [1,1.59,4]){
 const cfg=setup.map(c=>({...c,x:c.x*scale,z:c.z*scale}))
 for(let g of [1,2]){
  configure(inf,scale,g)
  const r=simulate(cfg,18)
  assert(r.frames.every(Number.isFinite)&&r.t<150)
  for(const e of r.events.filter(e=>e[1]==='Rail'))assert(e[3]===null||e[3]>=e[0])
 }
}
configure()
console.log('Custom grip checks passed')
const {dashPreset}=await import('./dist/physics.mjs')
configure(true,1,2)
const duel=simulate(dashPreset.release,dashPreset.seed)
const clashes=duel.events.filter(e=>e[1]==='Hit'&&e[8])
assert.equal(clashes.length,8)
for(const i of [0,1])assert.equal(duel.events.filter(e=>e[1]==="Dash"&&e[2]===i).length,8)
let previous=0
for(const e of clashes){
 const {exits:[one,two],speed}=e[8]
 assert(one.end===-two.end&&speed>2.8)
 for(const pass of [one,two])assert(pass.t>previous&&pass.t<e[0]&&pass.speed>1.55&&pass.travel>.017)
 assert(Math.hypot(e[3],e[4])<.05)
 previous=e[0]
}
assert(previous<duel.t)
configure()
assert(!simulate(dashPreset.release,dashPreset.seed).events.some(e=>e[8]))
console.log('Eight independent Infinity clashes verified')
const {ground,slope,rail,arena}=await import('./dist/physics.mjs')
for(let inf of [false,true])for(let S of [1,1.01,2.37,3.99,4,4.01,5.35,5.99,6])for(let grade of [0,.5,1,1.62,2.5]){
 configure(inf,S,2,grade)
 assert(Math.abs(ground(rail*S,0)-grade*S*floor(rail))<1e-10)
 const e=1e-7,delta=(ground(rail*S+e,0)-ground(rail*S-e,0))/(2*e)
 assert(Math.abs(delta-grade*slope(rail))<1e-7)
 assert(Math.abs(ground(0,rail*S*arena.aspect)-ground(rail*S,0))<1e-10)
 const cfg=dashPreset.release.map(p=>({...p,x:Math.round(p.x*S),z:Math.round(p.z*S)}))
 const result=simulate(cfg,dashPreset.seed)
 assert(result.t<150&&result.frames.every(Number.isFinite))
 if(inf&&S===1)console.log({grade,t:result.t,finish:result.finish,clashes:result.events.filter(e=>e[8]).length})
}
configure()
console.log("Profile and fractional size checks passed")

for(const inf of [true,false]){
 configure(inf,1,0)
 for(const x of [0,125]){
  const r=simulate([{x,z:x?60:85,rpm:8500,tilt:1,height:55,down:0,bearing:180,speed:3},{x:-105,z:-35,rpm:8000,tilt:0,height:0,down:0,bearing:0,speed:0}],2026)
  assert.equal(r.finish,x?'Over':'Xtreme')
  assert.equal(r.firstContact,null);assert(r.selfExit)
  assert.equal(score(r).points,x?2:3)
  assert.deepEqual(score(r,true),{finish:'Own',points:1})
  const last=r.events.find(e=>e[1]==='Pocket')
  assert(Math.abs(last[5])-specs[0].r>=pocket(r.finish).z)
 }
}
const {runCell,preset,releaseFor}=await import('./dist/trials.mjs')
configure(true,4,2,2)
let corrected=simulate(releaseFor(preset,4,2800407833),2800407833)
assert(Math.abs(corrected.firstContact-.6404166666666667)<dt&&!corrected.selfExit)
const v={...preset,vary:true},testCell=runCell(v,3.25,.25,3,7000)
const best=simulate(releaseFor(v,3.25,testCell.seed),testCell.seed)
assert.equal(best.events.filter(e=>e[8]).length,testCell.peak)
assert.deepEqual(testCell,runCell(v,3.25,.25,3,7000))
console.log('Both self-exit types, gate regression and matched batches verified')

const {frontWall,catchPose}=await import('./dist/finish.mjs')
for(let inf of [false,true])for(let k=100;k<=600;k++)for(let gate of ['Xtreme','Over'])for(let i of [0,1]){
 const S=k/100
 configure(inf,S,0,k%3?1:2.5)
 const center=gate==='Xtreme',side=i?1:-1,dir=inf?side:1,rad=specs[i].r
 const p=catchPose(i,gate,side*(center?.03:.125)*S,dir*pocket(gate).z,side*3)
 const edge=center?(inf?.232*S*arena.aspect:frontWall(S)):(inf?.211:.202)*S*arena.aspect
 assert(p.z*dir+rad<edge&&p.z*dir-rad>=pocket(gate).z)
 assert(Math.abs(p.x)+rad<pocket(gate).hi&&Number.isFinite(p.y))
 if(!inf&&center)assert(p.z>.183*S)
}
configure(false,6,0,.29)
const six=simulate([{x:0,z:894,rpm:8500,tilt:1,height:100,down:0,bearing:180,speed:3},{x:-630,z:-210,rpm:8000,tilt:0,height:0,down:0,bearing:0,speed:0}],2026)
assert.equal(six.finish,'Xtreme')
assert.equal(frontWall(6),.197*6)
assert(six.frames.at(-19)<frontWall(6))
console.log('Pocket destinations verified for both players from 1× to 6×')

const cfg=[{x:-576,z:108,tilt:10,rpm:16000,height:14,down:.25,speed:.38,bearing:208},{x:510,z:300,tilt:12,rpm:16000,height:14,down:.25,speed:0,bearing:20}]
const wallCase=simulate(cfg,2582552960)
const railTime=1.640625
assert(wallCase.events.some(e=>e[0]===railTime&&e[1]==='Rail'&&e[2]===0))
assert(!wallCase.events.some(e=>e[0]<=railTime&&e[1]==='Entry'))
assert(Math.abs(wallCase.frames[393*20+8]-6.632632)<1e-6)
assert(wallCase.frames[394*20+8]<-3&&wallCase.t>2)
console.log('6× grounded front-rail approach rebounds')

const {blades,rats,bits,resolve,defaults:stockKeys}=await import('./dist/catalog.mjs')
const {scaled,nominalHeight}=await import('./dist/trials.mjs')
let n=0
for(const b of blades)for(const r of rats)for(const bit of bits){
 const s=resolve([b.id,r.id,bit.id].join('/'))
 assert(Math.abs(s.mass*1000-(b.g+r.g+bit.g))<.0001)
 assert(s.vertices.length>=12&&s.ring.length===40+2*r.lobes)
 assert(s.I>s.ringI&&s.resistance>0)
 n++
}
assert.equal(bits.filter(b=>!b.lab).length*blades.length*rats.length,1296)
assert.equal(n,1404)
assert.equal(bits.filter(b=>b.lab).length,1)
assert.equal(resolve('DS/3-60/PF').stock,false)
assert.equal(nominalHeight(6),1372);assert.equal(nominalHeight(1),14)
assert.deepEqual(scaled([{...cfg[0],autoHeight:true},cfg[1]],6,6).map(p=>p.height),[1372,14])
for(let [j,b] of blades.entries()){
 const inf=!!(j%2)
 configure(inf,6,j%3,.29)
 const input=cfg.map((p,i)=>({...p,height:1372,build:blades[(j+i)%blades.length].key}))
 const bout=simulate(input,2582552960)
 assert(bout.frames.every(Number.isFinite)&&bout.t<150)
 assert.equal(bout.frames[2],1.372)
 assert(bout.t>.4)
 const fall=Array.from({length:200},(_,k)=>bout.frames[k*20+2]).filter(Number.isFinite)
 const landing=fall.findIndex(h=>h<.002)
 assert(landing>108&&landing<140)
 assert(Math.max(...fall.slice(landing+1))>.01)
}
configure(true,1,2)
const custom={...preset,cfg:preset.cfg.map((p,i)=>({...p,build:i?'WR/5-70/DB':'PW/3-60/P'}))}
const trial=runCell(custom,1,1,2)
const trialReplay=simulate(releaseFor(custom,1,trial.seed),trial.seed)
assert.equal(trialReplay.events.filter(e=>e[8]).length,trial.peak)
console.log(n+' builds checked, 12 stock high drops and a custom batch replay passed')

// Flexible bowl: check rendered samples and rail alignment against the
// surface used for gravity, including the elliptical Infinity scale.
const {stockCenter,stockFloor,transition}=await import('./dist/physics.mjs')
const {stadium,reshape}=await import('./dist/geometry.mjs')
for(const inf of [false,true]){
 const bowl=stadium(inf),info=bowl.userData
 for(const S of [1,3.13,6])for(const grade of [0,1,2.5])for(const center of [5,20,37.4,57.7,68,80,57.7]){
  configure(inf,S,1,grade,center)
  bowl.scale.set(S,1,S*arena.aspect);reshape(bowl,arena.depth)
  assert.equal(floor(rail),stockFloor(rail))
  assert(Math.abs(floor(0))<1e-12&&Math.abs(slope(0))<1e-12)
  const attr=info.dish.geometry.attributes.position
  for(let j=0;j<=182;j++){
   const r=j/1000
   const y=attr.getY(j*225)*info.dish.scale.y+info.dish.position.y+bowl.position.y
   assert(Math.abs(y-1000*ground(r*S,0))<1e-4)
   assert(Math.abs(y-1000*ground(0,r*S*arena.aspect))<1e-4)
   if(j===182||Math.abs(r-transition())<1e-6)continue
   const e=1e-8
   if(j>0)assert(Math.abs(slope(r)-(floor(r+e)-floor(r-e))/(2*e))<1e-6)
  }
  const tooth=info.teeth.userData
  for(let j=0;j<info.teeth.count;j++){
   const actual=tooth.stock[16*j+13]+tooth.lift[j]
   assert(Math.abs(actual-4.85-1000*arena.depth*floor(tooth.radii[j]/1000))<1e-4)
  }
  if(center===20&&S===6&&grade===2.5){
   assert(transition()<.037&&slope(.0182)>.06)
   const match=simulate(releaseFor(preset,S,88),88)
   assert(match.frames.every(Number.isFinite)&&match.t<150)
  }
 }
}
const customCenter={...preset,center:20}
const centerRun=runCell(customCenter,2,1.3,2,37)
assert.equal(arena.center,20)
const centerReplay=simulate(releaseFor(customCenter,2,centerRun.seed),centerRun.seed)
assert.equal(centerReplay.events.filter(e=>e[8]).length,centerRun.peak)
configure()
assert.equal(arena.center,stockCenter)
console.log('Center sweep, mesh, teeth, slope derivatives and replay verified')

const {lean}=await import('./dist/physics.mjs')
for(const i of [0,1])for(let tiltDir=0;tiltDir<360;tiltDir++){
 const [u,v]=lean(i,{tilt:25,tiltDir})
 assert(Math.abs(Math.hypot(u,v)-25*Math.PI/180)<1e-12)
 assert(Math.abs((Math.atan2(u,-v)*180/Math.PI+360)%360-tiltDir)<1e-10)
 assert.deepEqual(lean(i,{tilt:0,tiltDir}),[0,0])
}
const angles=setup.map((p,i)=>({...p,tiltDir:i?180:0}))
const directed=simulate(angles,18)
for(let i=0;i<2;i++){
 const j=i*10
 assert.equal(directed.frames[j+5],0)
 assert.equal(directed.frames[j+6],(i?1:-1)*angles[i].tilt*Math.PI/180)
 assert.equal(directed.frames[j+7],run.frames[j+7])
 assert.equal(directed.frames[j+8],run.frames[j+8])
}
assert.notEqual(directed.t,run.t)
console.log('All 360 lean directions for each player verified independently of aim')

// The old speed threshold would reject both launches. A low pass into
// the same teeth must rebound. Neither test uses the other Bey to qualify.
for(const inf of [false,true]){
 configure(inf,1,0,1,57.7,15,100)
 const drop=(height)=>[{x:125,z:65,rpm:8500,tilt:1,height,down:0,bearing:180,speed:.45},{x:-105,z:-35,rpm:8000,tilt:0,height:0,down:0,bearing:0,speed:0}]
 const slow=simulate(drop(900),2026)
 assert.equal(slow.finish,'Over');assert(slow.selfExit)
 const low=simulate(drop(0),2026)
 assert(!low.events.some(e=>e[1]==='Entry'&&e[0]<.32))
}
const {seedFor}=await import('./dist/trials.mjs')
const {resolve:part}=await import('./dist/catalog.mjs')
const types=new Set(),ids=new Set()
for(let n=72000;n<72054;n++){
 const seed=seedFor(n),cfg=releaseFor({random:true},1,seed)
 const other=releaseFor({random:true},6,seed)
 types.add(cfg.map(p=>part(p.build).bit.type).join('/'))
 cfg.forEach((p,i)=>{
  ids.add(p.build)
  assert.equal(p.x*6,other[i].x);assert.equal(p.z*6,other[i].z)
  assert.equal(p.build,other[i].build);assert.equal(p.rpm,other[i].rpm)
 })
}
assert.equal(types.size,9);assert.equal(ids.size,10)
for(const b of [0,15,50,70,85]){
 configure(true,3,2,0,57.7,b,100)
 const cfg=[-1,1].map(sign=>({x:sign*160,z:0,rpm:8000,tilt:0,bearing:0,speed:0,height:1000,down:0}))
 const r=simulate(cfg,45),ys=[]
 for(let j=0;j<r.frames.length;j+=20)if(j/4800>.455&&j/4800<.90)ys.push(r.frames[j+2])
 const maxRise=Math.max(...ys)
 assert(Math.abs(maxRise-(b/100)**2)<.003)
 console.log(b+'% bounce, one metre vertical drop, rebound '+Math.round(maxRise*1000)+' mm')
}
let speeds=[]
for(const f of [0,50,100,250]){
 configure(true,3,2,0,57.7,50,f)
 const cfg=[-1,1].map(sign=>({x:sign*140,z:0,rpm:8000,tilt:0,bearing:0,speed:2,height:0,down:0}))
 const r=simulate(cfg,14)
 speeds.push(-r.frames[20*18+8])
}
assert(speeds.every((v,i)=>!i||v<speeds[i-1]))
const randomSetup={...preset,random:true,center:31,bounce:65,friction:82}
const rr=runCell(randomSetup,2.4,.37,9,72000)
const sim=simulate(releaseFor(randomSetup,2.4,rr.seed),rr.seed)
assert.equal(sim.events.filter(e=>e[1]==='Hit'&&e[8]).length,rr.peak)
assert.equal(arena.bounce,65);assert.equal(arena.friction,82)
console.log('Random matchup, bounce, traction, pocket and replay checks passed')
configure()
const {study}=await import('./dist/playbook.mjs')
const {powerAt}=await import('./dist/trials.mjs')
assert.equal(study.tactics.length,20)
assert.equal(study.pairs.length,9)
const plans=new Set(),spinPush=[new Set(),new Set()],stockTypes=new Set()
for(let n=0;n<225;n++){
 const setup={practice:true,random:true}
 const cfg=releaseFor(setup,1,seedFor(n)),big=releaseFor(setup,6,seedFor(n))
 plans.add(cfg.map(c=>[c.x,c.z,c.bearing,c.tilt,c.tiltDir].join()).join('/'))
 stockTypes.add(cfg.map(p=>part(p.build).bit.type).join('/'))
 cfg.forEach((p,i)=>{
  spinPush[i].add([p.rpm,p.speed].join())
  assert(p.rpm<big[i].rpm&&p.speed<big[i].speed)
  assert.equal(p.build,big[i].build)
  assert.equal(p.x*6,big[i].x)
 })
}
assert.equal(plans.size,225);assert.equal(stockTypes.size,9)
for(let set of spinPush)assert.equal(set.size,9)
for(let tier=0;tier<3;tier++){
 let {rpm,speed}=powerAt(study.a[0],tier)
 assert.deepEqual([rpm,speed],study.power[tier])
}
for(const plan of study.pairs.flat()){
 const [s,g,c,grip,b,f]=study.a
 configure(true,s,grip,g,c,b,f)
 const cfg=releaseFor({cfg:plan.cfg,size:s},s,plan.seed)
 const v=simulate(cfg,plan.seed)
 assert.equal(v.events.filter(e=>e[1]==='Hit'&&e[8]).length,plan.count)
 assert(v.frames.every(Number.isFinite))
}
console.log('Size-dependent practice settings and all guide samples passed')
configure()
const {grooveDepth,grooveRadius,groove,armAngle}=await import('./dist/physics.mjs')
// Screen coordinates have +Z down. The arms turn clockwise from the center out.
assert(armAngle(1)>armAngle(0))
for(const inf of [false,true])for(const size of [1,6]){
 const bowl=stadium(inf)
 for(const center of [5,57.7,57.8,80])for(const grade of [0,1,2.5])for(const pat of [1,0]){
  configure(inf,size,0,grade,center,60,250,pat,4)
  bowl.scale.set(size,1,size*arena.aspect);reshape(bowl,arena.depth)
  const {dish}=bowl.userData,attr=dish.geometry.attributes.position
  for(let i=0;i<attr.count;i+=59){
   const x=attr.getX(i)*size/1000,z=attr.getZ(i)*size*arena.aspect/1000
   const y=attr.getY(i)*dish.scale.y+dish.position.y+bowl.position.y
   assert(Math.abs(y-1000*ground(x,z))<.0002)
  }
  if(!pat){assert.equal(grooveDepth(),0);continue}
  const R=grooveRadius(),eps=R*1e-7,A=arena.aspect
  assert(R<size*transition())
  assert(Math.abs(groove(0,0)+grooveDepth())<1e-12)
  for(let i=0;i<=320;i++){
   const r=R*i/280,x=r*Math.cos(i),z=A*r*Math.sin(i),g={}
   const h=groove(x,z,g)
   assert(h<=1.6*grooveDepth()&&h>=-grooveDepth()-1e-12)
   if(r>R)assert(h===0&&g.x===0&&g.z===0)
   assert(Math.abs(g.x-(groove(x+eps,z)-groove(x-eps,z))/(2*eps))<1e-6)
   assert(Math.abs(g.z-(groove(x,z+eps)-groove(x,z-eps))/(2*eps))<1e-6)
  }
  for(let k=0;k<4;k++){
   let low=ground(0,0)
   for(let j=1;j<=100;j++){
    const a=armAngle(j/100)+k*Math.PI/2,r=R*j/100
    const h=ground(r*Math.cos(a),A*r*Math.sin(a))
    assert(h>=low-1e-12)
    if(j===50)assert(h<ground(r*Math.cos(a+.4),A*r*Math.sin(a+.4)))
    low=h
   }
  }
 }
}
configure()
console.log('Continuous spiral grooves, outer clearance, gradients and mesh passed')
const {insertPreset}=await import('./dist/insert.mjs')
const {tractionAt}=await import('./dist/physics.mjs')
for(let i=0;i<5;i++){
 const p=insertPreset(i)
 const result=runCell(p,6,p.grade,1,540001)
 const launch=releaseFor(p,6,result.seed)
 assert.equal(launch[0].rpm,i===4?16000:30000)
 assert.equal(launch[0].height,1372)
 assert.equal(launch[1].height,i===4?1372:1698)
 assert.equal(launch[1].x,i===4?687:8)
 assert(Math.abs(tractionAt(0)-p.lining*.01)<1e-8)
 assert.equal(tractionAt(.182),1)
 const replay=simulate(launch,result.seed)
 if(i===4){
  assert(replay.frames.every(Number.isFinite))
  assert(replay.events.some(e=>e[1]==='Hit'&&e[0]<6&&Math.hypot(e[3],e[4])<.12))
 }
 assert.equal(replay.events.filter(e=>e[1]==='Hit').length,result.hits)
 assert.equal(replay.events.filter(e=>e[1]==='Hit'&&e[2]>=.10).length,result.hard)
}
configure()
console.log('High-speed insert launches and replay checks passed')
const {infinityReturn}=await import('./dist/physics.mjs')
const rally=insertPreset(5)
const railModel=stadium(true)
for(const spiral of [false,true]){
 const pointZ=infinityReturn.tip*1000
 for(const size of [1,6]){
  configure(true,size,0,2.27,57.8,60,250,+spiral)
  railModel.scale.set(size,1,size*arena.aspect)
  reshape(railModel,arena.depth)
  for(const side of [-1,1])for(const {obj} of railModel.userData.sections){
   const wall=obj.geometry.attributes.position
   const tipY=1000*ground(0,side*pointZ*arena.aspect*size/1000)
   let found=false
   for(let j=0;j<wall.count;j++){
    if(Math.abs(wall.getZ(j)-side*pointZ)>1e-4)continue
    assert.equal(wall.getX(j),0)
    assert(Math.abs(wall.getY(j)+railModel.position.y-tipY)<1e-4)
    found=true
   }
   assert(found)
  }
 }
}
for(const size of [1,6]){
 configure(true,size,2,0,57.7,10,50,1,1)
 const pass=simulate(releaseFor(rally,size,1),1)
 assert(pass.frames.every(Number.isFinite))
}
// Measure heading after the last tooth and before the first contact.
for(const size of [1,6])for(const spiral of [0,1]){
 configure(true,size,2,size===1?1:0,57.7,size===1?15:10,size===1?100:50,spiral,1)
 const run=simulate(size===1?dashPreset.release:rally.cfg,dashPreset.seed)
 for(let player=0;player<2;player++){
  let inward=false
  for(let j=player*10;j<run.frames.length;j+=20){
   const [x,z,,,spin,,,vx,vz]=run.frames.subarray(j,j+9)
   if(Math.abs(z)/size<.095||Math.abs(z)/size>.115||Math.abs(x)/size>.022||vz*z>=0)continue
   const angle=Math.atan(Math.abs(vx/vz))*180/Math.PI
   assert(spin>0&&x*vx<0&&angle>3&&angle<5)
   inward=true;break
  }
  assert(inward)
 }
}
console.log('Pointed Infinity mesh and angled exits on both floors passed')
