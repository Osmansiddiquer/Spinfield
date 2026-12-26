import assert from 'node:assert/strict'
import {specs,configure,arena,dt,make,racks,startBattle,pocketDepth,ground} from '../dist/physics.mjs'
import {rotor,drift,contact,solve,impulse} from '../dist/dynamics.mjs'
import {rigidBattle,move,rackContact,railImpulse} from '../dist/rigid.mjs'
const near=(a,b,tol=1e-10)=>assert.ok(Math.abs(a-b)<tol,[a,b,tol].join(' '))
const body=(tilt=0,i=0)=>({
 ...make(i,{rpm:8000,tilt:0,height:0,down:0,x:0,z:0,bearing:0,speed:0},()=>.5),
 ...rotor(specs[i],tilt,0),ux:tilt,uz:0,wall:[0,'Rail',i,null]
})
function energy(s){
 return (s.I*s.w**2+s.transverse*(s.tx**2+s.ty**2+s.tz**2)+s.mass*(s.vx**2+s.vy**2+s.vz**2))/2
}
const angular=s=>['x','y','z'].map(d=>s.transverse*s['t'+d]-s.I*s.w*s['n'+d])
const momentum=s=>[s.vx*s.mass,s.vy*s.mass,s.vz*s.mass]
const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u]
function add(a,b){return a.map((x,i)=>x+b[i])}
function same(a,b){a.forEach((x,i)=>near(x,b[i]))}
function kick(c){c.s.w+=impulse(c)/c.s.I}
for(const tilt of [0,.2,-.43]){
 const s=body(tilt),n=[s.nx,s.ny,s.nz],L=angular(s)
 const r=[.019,.003,.001],j=[-.08,.001,.008]
 kick({s,x:r[0],y:r[1],z:r[2],jx:j[0],jy:j[1],jz:j[2]})
 same(angular(s),add(L,cross(r,j)))
 same(n,[s.nx,s.ny,s.nz])
 const E=energy(s),initial=angular(s)
 drift(s,dt)
 assert.ok(Math.hypot(s.nx-n[0],s.nz-n[2])>1e-5)
 for(let k=1;k<48000;k++)drift(s,dt)
 same(angular(s),initial);near(energy(s),E,2e-9)
 near(Math.hypot(s.nx,s.ny,s.nz),1)
}
const centered=body(.17)
kick({s:centered,x:0,y:0,z:0,jx:.09,jy:.03,jz:-.02})
drift(centered,.2)
near(centered.ux,.17);near(centered.uz,0)
console.log('Angular impulse, centered contact and 10 s torque-free motion passed')
let seed=97
const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
let tested=0
for(let k=0;k<2500;k++){
 const a=body(random()-.5),b=body(random()-.5,1)
 const ra=[.02,(random()-.5)*.02,(random()-.5)*.012]
 const rb=[-.02,(random()-.5)*.02,(random()-.5)*.012]
 a.vx=random()*5;b.vx=-random()*5
 a.vy=random()*3-1;b.vz=random()*3-2
 a.w*=random();b.w*=random()
 const A=contact({},a,...ra),B=contact({},b,...rb)
 const total=()=>add(add(angular(a),cross(ra.map(x=>-x),momentum(a))),
  add(angular(b),cross(rb.map(x=>-x),momentum(b))))
 const L=total(),P=add(momentum(a),momentum(b)),E=energy(a)+energy(b)
 const e=random(),mu=random()*.5,approach=A.vx-B.vx
 const j=solve(A,B,-1,0,0,e,mu)
 if(approach<=0){assert.equal(j,0);continue}
 assert.ok(j>0&&Math.hypot(A.jy,A.jz)<=mu*j+1e-12)
 kick(A);kick(B)
 same(add(momentum(a),momentum(b)),P);same(total(),L)
 assert.ok(energy(a)+energy(b)<=E+1e-12)
 near(contact({},a,...ra).vx-contact({},b,...rb).vx,-e*approach)
 tested++
}
assert.ok(tested>1500)
console.log(tested,'closing pairs passed momentum, angular momentum, restitution and energy tests')
for(const inf of [false,true]){
 configure(inf,1,0,0,57.7,50,0)
 const s=body(.18);s.vx=.15;s.y=.25
 const start=s.nx
 for(let k=0;k<900;k++)move(s,k*dt,[])
 near(s.y,.25-4.905*(900*dt)**2);near(s.nx,start)
 near(s.x,.15*900*dt)
 const fall=body();fall.y=1;fall.touched=false
 let apex=0
 for(let k=0;k<4200;k++){move(fall,k*dt,[]);if(fall.touched)apex=Math.max(apex,fall.y)}
 near(apex,.25,.002)
 const slide=body();slide.vx=.5
 for(let k=0;k<500;k++)move(slide,k*dt,[])
 near(slide.vx,.5)
 const fixture=(angle,height,v=1)=>{
  const s=body(angle);s.x=.1763;s.y=height;s.vx=v
  const c=rackContact(s,1,0,s.gear)
  const E=energy(s)
  railImpulse(s,0,[],1,0,c,racks[0])
  assert.ok(energy(s)<=E+1e-12)
  return {s,c}
 }
 const inward=fixture(-.35,.004),outward=fixture(.35,.004),flat=fixture(0,.004)
 assert.ok(inward.c.reach<flat.c.reach&&flat.c.reach<outward.c.reach)
 assert.ok(!inward.c.overlap&&outward.c.overlap>flat.c.overlap)
 assert.equal(inward.s.wall[3],null);assert.equal(outward.s.wall[3],0)
 assert.ok(outward.s.vz<0&&outward.s.w<body().w)
 assert.equal(fixture(0,.01).s.wall[3],null)
 assert.equal(fixture(0,0,-1).s.wall[3],null)
 console.log(inf?'Infinity':'Xtreme','±20° rail overlap (mm)',inward.c.overlap*1000,outward.c.overlap*1000)
 configure(inf)
 for(const end of inf?[-1,1]:[1])for(const side of [-1,1]){
  const cfg=[{x:125*side,z:60*end,rpm:8500,tilt:1,height:inf?35:28,down:0,bearing:end>0?180:0,speed:3},
   {x:-105*side,z:-35*end,rpm:8000,tilt:0,height:0,down:0,bearing:0,speed:0}]
  const lab=rigidBattle(cfg,2026),player=startBattle(cfg,2026)
  player.advanceTo(.1)
  assert.equal(player.finish,'Restart')
  assert.equal(player.reason,'Early exit')
  for(const r of [lab]){
   assert.equal(r.finish,'Over');assert.equal(r.points,2);assert.equal(r.firstContact,null)
   const [x,z,,,w,u,v]=r.frames.slice(-20),a=Math.hypot(u,v)
   const k=r.rigid?.024*Math.sin(a)/(a||1):0
   assert.ok(pocketDepth('Over',x+k*u,z+k*v)>=specs[0].r)
  }
  cfg[0].height=0
  const low=rigidBattle(cfg,2026)
  assert.ok(!low.events.some(e=>e[0]<.075&&e[1]==='Entry'&&e[3]==='Over'))
 }
 const cfg=[{rpm:8500,tilt:10},{rpm:8000,tilt:6}]
 const replay=rigidBattle(cfg,5)
 assert.deepEqual(replay,rigidBattle(cfg,5))
 let catches=0,hits=0
 for(let i=0;i<32;i++){
  const config=cfg.map(c=>({...c,rpm:3000+Math.round(5500*random()),tilt:random()*30,tiltDir:360*random()}))
  const r=rigidBattle(config,i*19177)
  assert.ok(r.t>0&&r.t<150&&r.frames.every(Number.isFinite))
  for(const e of r.events){
   if(e[1]==='Hit')hits++
   if(e[1]==='Rail'&&e[3]!==null){
    catches++;assert.ok(e[4].overlap>0&&e[4].normal>0&&e[4].slip*e[4].tangent<=0)
   }
  }
 }
 assert.ok(catches>0&&hits>0)
 console.log(inf?'Infinity':'Xtreme','32 rounds',hits,'impacts',catches,'gear engagements')
}
console.log('Both stadiums passed. All six Over pockets and Player early exits tested.')

// A grazing launch bypassed an endpoint and used to cross the extension
// of the scoring plane far beyond the stadium. A second case bounced
// between the two posts and exposed a missing tray floor.
const {blades}=await import('../dist/catalog.mjs')
configure(false)
for(const index of [1,11,12,18,19,211]){
 let seed=Math.imul(index+137,2654435761)>>>0
 const u=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const keys=[index%12,(index%12+1+Math.floor(index/12)%11)%12]
 const cfg=keys.map((b,k)=>({build:blades[b].key,x:(2*k-1)*(60+50*u()),z:100*u()-50,
  bearing:360*u(),speed:1.2*u(),down:.45*u(),height:10+30*u(),
  rpm:Math.round(5500+3000*u()),tilt:20*u(),tiltDir:360*u()}))
 const result=rigidBattle(cfg,seed,true)
 if(index===11||index===19){
  assert.ok(result.events.some(e=>e[1]==='Post'))
  assert.ok(result.events.some(e=>e[1]==='Return'))
 }
 if(index===19)assert.equal(result.finish,"Spin")
 for(let j=0;j<result.frames.length;j+=10){
  const [x,z,y]=result.frames.subarray(j,j+3)
  const altitude=y+ground(x,z)
  assert.ok(altitude>=-1e-8)
  // The cover is open at the top. Only a genuine overhead exit can
  // exceed this bound. A tray escape at floor level is still a failure.
  if(Math.hypot(x,z)>=.25){
   assert.ok([11,12].includes(index)&&altitude>.108)
   assert.equal(result.reason,'Outside stadium')
   assert.equal(result.finish,'Restart')
  }
 }
}
console.log('Post rebound, finite lip and chamber floor regressions passed.')
