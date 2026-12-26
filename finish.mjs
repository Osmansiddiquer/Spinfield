import {arena, floor, pocket, specs, ground, finishSeconds, stride} from './physics.mjs'

// The BX-10 front wall is recessed between the two side pockets.
// Keep a full blade diameter plus clearance past the scoring plane even
// on the smallest model. Coordinates are in metres, measured from center.
export function frontWall(size){
 return Math.max(.197*size,.183*size+.035)
}

// Only the short settling animation uses this pose. Never modify a sampled
// position, outcome or clock in the solver.
export function catchPose(i,gate,x,z,vx,r=specs[i].r){
 const {infinity:inf,size:S,aspect:A,depth:D}=arena
 const center=gate==='Xtreme',dir=inf?Math.sign(z):1
 const far=center?(inf?.232*S*A:frontWall(S)):(inf?.211:.202)*S*A
 const margin=r+.002
 const limit=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
 const width=Math.min(.05*S,pocket(gate).hi-margin)
 const X=center?limit(x+vx*.019,-width,width):Math.sign(x)*(inf?.134:.15)*S
 const Z=limit((center?(inf?.208:.190):.170)*S*A,pocket(gate).z+margin,far-margin)
 const deck=center?(inf?.0319:.035):(inf?.0278:.0291)
 return {x:X,z:dir*Z,y:deck+(D-1)*floor(.190)}
}

// Presentation only. Evaluate from the terminal pose, independent of frame rate.
const clamp01=x=>Math.min(1,Math.max(0,x))
const smooth=x=>x*x*(3-2*x)
// Ease the independent post-score path to rest. The integral of (1-u)^2
// gives the path time, so the rendered phase and RPM agree even after a seek.
export function coast(age,duration=finishSeconds){
 const u=clamp01(age/duration)
 return [duration*u*(1-u+u*u/3),(1-u)**2]
}
export function winnerPose(bout,age){
 const [time,rate]=coast(age)
 const pose=bout.survivor(time)
 // The copied rotor can itself hit a terminal condition. Keep the winner's
 // visual spin continuous from the decision, independent of that second exit.
 const k=bout.frames.length-2*stride+bout.winner*stride
 const w=bout.frames[k+4]
 pose[3]=bout.frames[k+3]+w*time
 pose[4]=w*rate
 for(let j=7;j<10;j++)pose[j]*=rate
 return pose
}
export function tipped(bout,i){
 if(bout.finishes?.[i]!=='Spin')return false
 const k=bout.frames.length-2*stride+i*stride
 return Math.hypot(bout.frames[k+5],bout.frames[k+6])>.84
}
export function finishLabel(bout,rule){
 return rule.finish+' finish'+(tipped(bout,1-bout.winner)?' · Tip-over':'')
}
export function settleSpin(u,v,phase,w,t){
 const lean=Math.hypot(u,v)
 const dir=lean>1e-6?Math.atan2(v,u):phase
 const f=clamp01(t/.34),after=Math.max(0,t-.34)
 const rock=.16*Math.exp(-13*after)*Math.sin(35*after)
 const tilt=lean+(1.28-lean)*smooth(f)-rock
 const angle=dir+.62*(1-Math.exp(-t*8))+.055*Math.sin(28*t)*Math.exp(-t*6)
 const [time,rate]=coast(t,.85)
 return [tilt*Math.cos(angle),tilt*Math.sin(angle),phase+w*time,w*rate]
}

// Follow two bodies after the joint has cleared. The bit stays in the
// ratchet. Represent the blade and the base by separate contact envelopes.
export function burstMotion(frame,spec,split,lock){
 const [x,z,h,phase,w,u,v,vx,vz,vy]=frame
 const lean=Math.hypot(u,v),axis=lean?Math.sin(lean)/lean:1
 const frac=spec.blade.g/(1000*spec.mass)
 const rx=Math.cos(phase),rz=Math.sin(phase)
 const mass=frac*(1-frac)*spec.mass
 const energy=.5*spec.relI*split.dq**2+.5*spec.I*w*w
 // The fraction redirected from residual spin into recoil is illustrative.
 const kick=Math.min(2.8,Math.sqrt(.018*energy/mass))
 const dt=1/240,landings=[]
 const paths=[false,true].map(lower=>{
  const share=lower?-frac:1-frac,offset=lower?.01:.023+spec.offset
  const radius=lower?.017:spec.r
  let X=x+u*axis*offset,Z=z+v*axis*offset,Y=ground(x,z)+h+offset*Math.cos(lean)+share*split.gap
  let dx=vx+share*(rx*kick+u*axis*split.speed),dz=vz+share*(rz*kick+v*axis*split.speed)
  let dy=vy+share*split.speed*Math.cos(lean)
  let angle=phase-(lower?lock+split.turn:0)
  let spin=w+(lower?-spec.bladeI:spec.ringI)*split.dq/spec.I
  const track=[]
  let last=-1
  for(let k=0;k<=240;k++){
   const t=k*dt,blend=smooth(clamp01(t/.24))
   const tilt=lean*(1-blend)+blend*(lower?1.32:.095)+Math.sin(t*(lower?33:24))*Math.exp(-t*5)*(lower?.8:.49)
   const dir=Math.atan2(v,u)+(lower?-1:1)*blend*1.8
   const floorY=ground(X,Z)
   const minY=floorY+(lower?Math.max(.01*Math.cos(tilt),.0168*Math.abs(Math.sin(tilt))-.004*Math.cos(tilt)):.006+radius*Math.abs(Math.sin(tilt)))
   if(k&&Y<=minY&&dy<=0){
    Y=minY
    if(dy<-.62&&t-last>.075){landings.push({t,x:X,z:Z,lower});last=t}
    dy=dy<-.40?-dy*(lower?.41:.28):0
    const drag=Math.exp(-dt*15)
    dx*=drag;dz*=drag;spin*=drag
   }
   track.push([X,Y,Z,angle,tilt*Math.cos(dir),tilt*Math.sin(dir)])
   X+=dx*dt;Z+=dz*dt;Y+=dy*dt-4.905*dt*dt;dy-=9.81*dt
   angle+=spin*dt
   const A=arena.aspect,R=Math.hypot(X,Z/A),edge=.182*arena.size-radius
   if(R>edge){
    const nx=X/R,nz=Z/(A*R)
    X*=edge/R;Z*=edge/R
    const bounce=1.4*Math.max(0,dx*nx+dz*nz/A)
    dx-=bounce*nx;dz-=bounce*nz*A
   }
  }
  return {track,offset}
 })
 return {landings,paths}
}
export function piecePose(path,age){
 const k=clamp01(age)*240,j=Math.min(239,Math.floor(k))
 return path.track[j].map((value,i)=>value+(k-j)*(path.track[j+1][i]-value))
}
