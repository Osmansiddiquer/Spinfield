import {rigidModel} from './rigid.mjs'
import {defaults,resolve} from './catalog.mjs'
// SI throughout. Positive phase clockwise as seen from above. x right, z toward exit.
export const PI=Math.PI, TAU=2*PI, dt=1/4800, fps=240, step=4800/fps, stride=10;
// Two finite arguments in the inner loop, scaled to keep the same rounding.
function hypot(x,y){let l=Math.max(Math.abs(x),Math.abs(y));if(!l)return 0;let a=x/l,b=y/l;return l*Math.sqrt(a*a+b*b)}
const {sin,cos,atan2,abs,min,max,sqrt}=Math;
export const specs=defaults.map(resolve)
export const rail=.182, gear=.0057, bend=.049, sweep=1.055, cx=(rail-bend)*cos(sweep),cz=-(rail-bend)*sin(sweep);
// Stop each return before the tangent turns parallel to the long axis.
// The same endpoints define the last tooth, the tapered face and release.
export const trimAngle=4*PI/180
const pointLength=.009
function returnPath(b){
 const c=(rail-b)*cos(sweep),h=(rail-b)*sin(sweep)
 const half=c-b*cos(trimAngle),lip=h+b*sin(trimAngle)
 return {b,c,h,half,lip,tip:lip-pointLength}
}
export const infinityReturn=returnPath(.0545)
export const stockCenter=57.7
export const arena={pattern:0,relief:1.5,lining:100,width:100,bounce:15,friction:100,center:stockCenter,infinity:false,size:1,aspect:1,depth:1,grip:0,grade:1}
// 0 stock, 1 high, 2 max. A more compliant rack accepts a broader
// range of approach velocities, dissipating more of their normal component.
export const racks=[
 {name:'Stock',approach:1.28,reverse:.7,reach:.0065,bounce:.48,traction:61,coupling:.25},
 {name:'High',approach:2.6,reverse:1.65,reach:.008,bounce:.30,traction:100,coupling:.42},
 {name:'Max',approach:4.6,reverse:3.4,reach:.0095,bounce:.14,traction:170,coupling:.64}
]
export const fit={loss:3.6,lock:1}
export function configure(infinity=false,size=1,grip=0,grade=1,center=stockCenter,bounce=15,friction=100,pattern=0,depthPct=1.5,lining=100,width=100){
 if(!(lining>=0&&lining<=100&&width>=10&&width<=100))throw RangeError("Invalid insert")
 if(!Number.isInteger(pattern)||pattern<0||pattern>1||!(depthPct>=0&&depthPct<=4))throw RangeError("Invalid floor pattern")
 if(!Number.isFinite(bounce)||bounce<0||bounce>85||!Number.isFinite(friction)||friction<0||friction>250)throw RangeError('Surface settings out of range')
 if(!Number.isFinite(center)||center<5||center>80)throw RangeError('Center radius must be 5–80%')
 if(arena.center!==center)custom=center===stockCenter?null:makeProfile(center)
 Object.assign(arena,{lining,width,pattern,relief:depthPct,infinity,size,grip,grade,center,bounce,friction,aspect:infinity?1.15:1,depth:size*grade})
}
// Scale the radius and height together to hold the local grade fixed.
// The insert follows the floor at its support, with fixed thickness.
export function liftAt(r,depth){
 return custom?depth*floor(r)-stockFloor(r):(depth-1)*stockFloor(r)
}
export function insertLift(inf,depth){return liftAt(inf?.15:.17,depth)}
export const patterns=['Smooth','Spiral grooves']
// A concentric low-friction insert with a smooth blend across the outer fifth.
export function tractionAt(radius,surface=arena){
 if(surface.lining===100)return 1
 const u=radius/(rail*surface.width*.01)
 if(u>=1)return 1
 const edge=max(0,(u-.8)*5),w=edge*edge*(3-2*edge)
 return 1-(1-surface.lining*.01)*(1-w)
}
// Four rounded troughs in a single continuous dish. Use the same height
// field for ballistics, surface forces, drawing and the editor cross section.
export const spiralTurn=1.1
const turn=a=>a.infinity?1.5:spiralTurn
export const armAngle=(u,a=arena)=>-.79+turn(a)*u
export function grooveRadius(a=arena){
 // Leave a smooth annulus inside the shoulder, including at small settings.
 // Keep clear of the dash ramps even when the center radius is stretched.
 const radius=a.center===stockCenter?.105:rail*a.center/100
 return Math.min(.98*radius,a.infinity?.094:.103)*a.size
}
// Finer control at the shallow end of the Infinity slider. Keep the
// original full-depth setting accessible for slow orbit experiments.
function depthRatio(a){
 const d=a.relief
 if(!a.infinity)return .035*d
 return d<=2?.004*d*d:.016+.124*((d-2)/2)**2
}
export function grooveDepth(a=arena){
 return a.pattern ? depthRatio(a)*grooveRadius(a) : 0
}
const gradient={x:0,z:0}
export function groove(x,z,grad=null,a=arena){
 if(grad){grad.x=0;grad.z=0}
 if(!a.pattern||!a.relief)return 0
 const R=grooveRadius(a),X=x/R,Z=z/(a.aspect*R),q=X*X+Z*Z
 if(q>=1)return 0
 const u=sqrt(q),D=depthRatio(a)*R
 // sin²(2(θ-φ)) written in Cartesian form. The soft denominator
 // merges the four grooves into one smooth low point at the axis.
 const angle=2*armAngle(u,a),c=cos(angle),s=sin(angle),den=q+.19
 const b=(2*X*Z*c-(X*X-Z*Z)*s)/den
 // A shallow common basin opens into four broad, banked mouths.
 // Both the displacement and its first derivative vanish at the perimeter.
 // Lower the side banks along the line joining the two Infinity exits.
 // Only the cross-slope changes, preserving the shared low point.
 const p=.26*.26,denom=p+X*X
 const factor=a.infinity?1-.8*p/denom:1
 const edge=1-q**3,w=edge*edge,shape=1-5*b*b*factor
 if(grad){
  const l=((X*X-Z*Z)*c+2*X*Z*s)/den
  const dB=-2*turn(a)/(u||1)*l*den-2*b,scale=D/R
  const radial=12*(q**2)*edge*shape,bank=2*w*b*5*factor/den
  grad.x=scale*(radial*X+bank*(2*(Z*c-X*s)+dB*X))
  if(a.infinity)grad.x+=scale*w*5*b*b*2*.8*p*X/(denom*denom)
  grad.z=scale*(radial*Z+bank*(2*(X*c+Z*s)+dB*Z))/a.aspect
 }
 return -D*w*shape
}
export function ground(x,z){return arena.depth*floor(hypot(x,z/arena.aspect)/arena.size)+(arena.pattern?groove(x,z):0)}
export function stockFloor(r){return .55*r*r+.072*max(0,r-.105)+1.25*max(0,r-.131)**2+.00095*Math.exp(-(((r-.107)/.0038)**2))}
function stockSlope(r){let q=(r-.107)/.0038;return 1.1*r+(r>.105?.072:0)+2.5*max(0,r-.131)-.5*q*Math.exp(-q*q)}
// Radius in the unscaled circular coordinate system. Keep the original
// equation exact at 57.7% so existing seeds and batch studies still replay.
let custom=null
export function transition(){return custom?.c??.105}
function makeProfile(percent){
 const c=rail*percent/100
 const narrow=max(0,1-c/.105),wide=max(0,(c-.105)/(.8*rail-.105))
 // A smaller dish blends into a rounded cone. Its tangent starts at zero
 // at the axis, reaches full slope at c and is constant beyond that point.
 const w=(1-narrow)**2,cone=(1-w)*.15
 const a=w*(.55-.39*wide),b=w*(.072+.34*wide),d=1.25*w
 const shoulder=c+.026,bead=.00095*w*min(1,max(0,(c-.025)/.025))
 const outer=rail-c
 const scale=stockFloor(rail)/(a*rail*rail+b*outer+d*(rail-shoulder)**2+cone*(rail-c/2))
 return {c,cone,a,b,d,shoulder,bead,scale}
}
export function floor(r){
 if(!custom||r>=rail)return stockFloor(r)
 const {a,b,c,d,cone,scale,bead,shoulder}=custom
 const arc=r<c?r*r/(2*c):r-c/2
 const q=(r-c-.002)/.0038
 return scale*(a*r*r+b*max(0,r-c)+d*max(0,r-shoulder)**2+cone*arc)+bead*Math.exp(-q*q)
}
export function slope(r){
 if(!custom||r>rail)return stockSlope(r)
 const {a,b,c,d,cone,scale,bead,shoulder}=custom
 const q=(r-c-.002)/.0038
 return scale*(2*a*r+(r>c?b:0)+2*d*max(0,r-shoulder)+cone*min(1,r/c))-2*bead*q*Math.exp(-q*q)/.0038
}
// Lean points from the bit toward the blade center, clockwise from -Z.
// Use exact cardinal components for reproducible stock launches.
export function lean(i,config){
 const angle=config.tilt*PI/180,dir=config.tiltDir??(i?90:270)
 if(!angle)return [0,0]
 if(dir===90||dir===270)return [dir===90?angle:-angle,0]
 if(dir===0||dir===180)return [0,dir===0?-angle:angle]
 return [angle*sin(dir*PI/180),-angle*cos(dir*PI/180)]
}
function make(i,config,rand){
 let sign=i?1:-1, {rpm}=config, a=rand()*TAU, [ux,uz]=lean(i,config);
 let x=sign*(.093+rand()*.008),z=-sign*(.01+.038*rand()),vx=sign*(rand()*.36-.17),vz=-sign*(.18+rand()*.28)
 if(config.speed!==undefined){
  x=config.x/1000;z=config.z/1000;
  vx=config.speed*sin(config.bearing*PI/180);vz=-config.speed*cos(config.bearing*PI/180)
 }
 // Keep a stable object layout across builds and contacts during large batches.
 const model=config.build?resolve(config.build):specs[i]
 return {I:model.I,bit:model.bit,rat:model.rat,blade:model.blade,bladeI:model.bladeI,drag:model.drag,gear:model.gear,mass:model.mass,mu:model.mu,offset:model.offset,r:model.r,relI:model.relI,resistance:model.resistance,ring:model.ring,ringI:model.ringI,tip:model.tip,vertices:model.vertices,
 touched:(config.height??14)<=0,separation:null,cause:null,chain:null,dash:undefined,dashWall:null,flight:null,lastMesh:undefined,lastWall:undefined,lineExit:null,passage:null,streak:0,wall:null,firstContact:null,i,x,z,vx,vz,
 y:(config.height??14)/1000,vy:-(config.down??.25),w:rpm*TAU/60,p:a,ux,uz,tiltRateX:0,tiltRateZ:0,q:0,dq:0,peak:0,cool:0,out:'',onRail:false,travel:0,ride:false};
}

// Positive q means that the clockwise blade has advanced relative to its ring.
// w is spin averaged by inertia. q and dq are the internal relative coordinate and rate.
// The joint's effective release travel, spring torque, friction and damping are estimates.
export const joint={travel:25*PI/180,preload:.135,spring:.14,friction:.021,damping:.00016,
 // Estimated axial clearance and share of elastic work released along the axle.
 clearance:.001,axialFraction:.04}
export function stepLock(s,t,events){
 if(s.out)return
 if(s.separation){
  // Unlocking and clearing the joint are distinct events. The blade and
  // lower assembly keep their relative spin while the gap opens.
  const split=s.separation
  split.gap+=dt*split.speed
  split.turn+=dt*s.dq
  s.p+=dt*s.dq*s.ringI/s.I
  if(split.gap>=joint.clearance){
   s.out='Burst'
   events.push([t,'Burst',s.i,s.x,s.z,s.cause,{...split,dq:s.dq}])
  }
  return
 }
 if(s.q===0&&s.dq===0)return
 let q0=s.q
 let restoring=(joint.preload+joint.spring*s.q)*fit.lock*(s.resistance??1)
 let free=s.dq-dt*(restoring+joint.damping*s.dq)/s.relI
 s.dq=Math.sign(free)*max(0,abs(free)-dt*joint.friction*fit.lock/s.relI)
 s.q+=s.dq*dt
 if(s.q<=0){s.q=0;s.dq=0}
 if(s.q>=joint.travel){
  s.q=joint.travel
  const bladeMass=s.blade.g/1000,lowerMass=s.mass-bladeMass
  const reducedMass=bladeMass*lowerMass/s.mass
  const work=(joint.preload+.5*joint.spring*s.q)*s.q*fit.lock*(s.resistance??1)
  const speed=sqrt(2*joint.axialFraction*work/reducedMass)
  s.separation={unlocked:t,gap:0,turn:0,speed}
 }
 s.peak=max(s.peak,s.q)
 // Adjust blade phase without changing total angular momentum.
 s.p+=(s.q-q0)*s.ringI/s.I
 if(q0||s.q||s.dq)events.push([t,'Lock',s.i,s.q,s.dq])
}
function shape(s,ring){
 let part=ring?s.ring:s.vertices,angle=s.p-(ring?s.q+(s.separation?.turn??0):0)
 return {part,x:cos(angle),z:sin(angle),I:ring?s.ringI:s.bladeI,
  w:s.w+(ring?-s.bladeI:s.ringI)*s.dq/s.I,ring}
}
function support(o,nx,nz){
 let x=o.x*nx+o.z*nz,z=o.x*nz-o.z*nx,best=-1,h=0
 for(let k=0;k<o.part.length;k++){
  let v=o.part[k],d=v[0]*x+v[1]*z
  if(d>best){h=v[1]*x-v[0]*z;best=d}
 }
 return [best,h]
}
export function applyImpulse(s,ring,L,t){
 s.w+=L/s.I
 let delta=ring?-L/s.ringI:L/s.bladeI
 s.dq+=delta
 if(s.q===0&&s.dq<0)s.dq=0
 if(delta>0&&!s.separation)s.cause={part:ring?'Ratchet':'Blade',L,t}
}
// Passive telemetry. A pass needs two independent releases from opposite
// Infinity arcs and a real, head-on contact. It never changes either velocity.
export const dashPreset={seed:2958530500,release:[{"tiltDir":270,"x":-143,"z":16,"tilt":2,"rpm":10400,"speed":2.15,"bearing":280,"down":0.2,"height":0},{"tiltDir":90,"x":143,"z":-16,"tilt":2,"rpm":10400,"speed":2.15,"bearing":100,"down":0.2,"height":0}]}
function crossing(a,b,t,j){
 const A=a.lineExit,B=b.lineExit
 a.lineExit=b.lineExit=null
 if(!A||!B||A.end===B.end||j<=.003)return
 if(t-Math.min(A.t,B.t)>.16*arena.size)return
 if(a.vz*A.end>=0||b.vz*B.end>=0)return
 if(hypot(a.x+b.x,a.z+b.z)>.16*arena.size)return
 const av=hypot(a.vx,a.vz),bv=hypot(b.vx,b.vz)
 if(a.vx*b.vx+a.vz*b.vz>-.8*av*bv)return
 return {speed:hypot(a.vx-b.vx,a.vz-b.vz),exits:[A,B]}
}
// Reduced gyroscopic response. A hit changes angular velocity, never
// orientation in the contact step. Integrate a damped tilt rate exactly.
// The response time and contact heights are estimates.
const tiltTime=.035,tiltDecay=Math.exp(-dt/tiltTime),tiltStep=tiltTime*(1-tiltDecay)
function deflect(s,x,y,z,jx,jy,jz){
 // Clockwise spin points down. Project -(r × J) on the horizontal plane.
 const dx=z*jy-y*jz,dz=y*jx-x*jy
 const impulse=hypot(dx,dz)
 if(!impulse)return
 const turn=atan2(impulse,max(.0009,s.I*s.w))
 const scale=turn/(impulse*tiltTime)
 s.tiltRateX+=dx*scale;s.tiltRateZ+=dz*scale
}
function collide(a,b,t,events){
 let dx=b.x-a.x,dz=b.z-a.z,d=hypot(dx,dz)
 if(d>.092)return
 // Project each tilted axis to blade height. Test rim elevation facing the other top.
 let ua=hypot(a.ux,a.uz),ub=hypot(b.ux,b.uz)
 let ax=a.ux*sin(ua)/(ua||1),az=a.uz*sin(ua)/(ua||1)
 let bx=b.ux*sin(ub)/(ub||1),bz=b.uz*sin(ub)/(ub||1)
 dx+=.024*(bx-ax)+b.offset*bx-a.offset*ax;dz+=.024*(bz-az)+b.offset*bz-a.offset*az;d=hypot(dx,dz)
 if(d>a.r+b.r+.003)return
 let dh=ground(a.x,a.z)+a.y-ground(b.x,b.z)-b.y+.024*(cos(ua)-cos(ub))+a.offset*cos(ua)-b.offset*cos(ub)
 dh-=(a.r*(ax*dx+az*dz)+b.r*(bx*dx+bz*dz))/(d||1)
 if(abs(dh)>.030)return
 let upper=dh>0?a:b,under=abs(dh)>.0076,bit=abs(dh)>.014
 if(under){
  let adjust=(bit?.017:.008)*(upper===a?1:-1)
  dx+=adjust*(upper===a?ax:bx);dz+=adjust*(upper===a?az:bz);d=hypot(dx,dz)
 }
 if(abs(dh)>.022&&d<.026){
  a.firstContact??=t
  upper.y+=.030-abs(dh);upper.vy=max(.03,-.23*upper.vy);return
 }
 let A=shape(a,under&&upper===a&&!bit),B=shape(b,under&&upper===b&&!bit)
 let phi=atan2(dz,dx),m=Infinity,nx,nz,ra,rb,ha,hb
 for(let k=-8;k<=8;k++){
  let x=cos(phi+k*.05),z=sin(phi+k*.05)
  let [f,g]=bit&&upper===a?[.006,0]:support(A,x,z)
  let [h,l]=bit&&upper===b?[.006,0]:support(B,-x,-z)
  let overlap=f+h-dx*x-dz*z
  if(overlap<=0)return
  if(overlap<m){m=overlap;nx=x;nz=z;ra=f;rb=h;ha=(A.ring?1:.54)*g;hb=(B.ring?1:.54)*l}
 }
 a.firstContact??=t
 let inv=1/a.mass+1/b.mass
 a.x-=nx*m/(a.mass*inv);a.z-=nz*m/(a.mass*inv)
 b.x+=nx*m/(b.mass*inv);b.z+=nz*m/(b.mass*inv)
 let vn=(b.vx-a.vx)*nx+(b.vz-a.vz)*nz+A.w*ha+B.w*hb
 if(vn>=0)return
 let j=-1.36*vn/(inv+ha*ha/A.I+hb*hb/B.I)
 const dual=arena.infinity?crossing(a,b,t,j):undefined
 let vt=(b.vz-a.vz)*nx-(b.vx-a.vx)*nz-(A.w+j*ha/A.I)*ra-(B.w+j*hb/B.I)*rb
 let f=max(-.095*j,min(.095*j,-vt/(inv+ra*ra/A.I+rb*rb/B.I)))
 let ix=nx*j-nz*f,iz=nz*j+nx*f
 for(let s of [a,b]){
  let sign=s.i?1:-1,r=s.i?rb:ra,h=s.i?hb:ha,L=j*h-f*r
  s.vx+=sign*ix/s.mass;s.vz+=sign*iz/s.mass
  if(bit&&upper===s)s.w+=L/s.I
  else applyImpulse(s,s.i?B.ring:A.ring,L,t)
  const lift=max(0,min(.19,-sign*dh*18+.11))*j
  s.vy+=lift/s.mass
  // Effective contact height relative to the center of mass.
  const arm=upper===s&&under?(bit?-.014:-.005):.003
  deflect(s,-sign*r*nx,arm,-sign*r*nz,sign*ix,lift,sign*iz)
  if(j>.012){s.ride=false;s.cool=.008;cancelRide(s)}
 }
 if(j>.003||A.ring||B.ring){
  const hit=[t,'Hit',j,(a.x+b.x)/2,(a.z+b.z)/2,A.ring?0:B.ring?1:-1,j*ha-f*ra,j*hb-f*rb]
  if(dual)hit.push(dual)
  events.push(hit)
 }
}
// Experimental rail skip. The bend's centripetal load can push a meshed gear
// up the lip. Divert part of the approach speed into vertical speed, then
// integrate gravity. Nothing here teleports to another rail or awards a hit.
export const hop={enabled:true,load:29,angle:.205}
function cancelRide(s){s.streak=0;s.chain=null;if(s.flight)s.flight.interrupted=true}
function takeoff(s,t,events,vt,nx,nz,b,S,end){
 let normalLoad=s.mass*vt*vt/(b*S-s.gear)
 if(!hop.enabled||s.flight||s.streak<.18*S||normalLoad<hop.load||s.y>.0004)return false
 let ramp=hop.angle+.18*(s.ux*nx+s.uz*nz)
 let horizontal=vt*cos(ramp)
 s.vx=horizontal*nz;s.vz=-horizontal*nx;s.vy=vt*sin(ramp)
 s.flight={end,t,cleared:false,interrupted:false,first:s.streak}
 s.streak=0;s.chain=null;s.onRail=false;s.ride=false;s.travel=0
 events.push([t,'Hop',s.i,s.x,s.z,normalLoad,vt,s.vy])
 return true
}
function flightWall(s,t,events){
 let f=s.flight,{size:S,aspect:A,depth:D,infinity:inf}=arena
 let X=s.x/S,Z=s.z/(A*S)
 if(!f.cleared&&X*f.end>=0){
  const crest=inf?rackCrest(hypot(X,Z)):.029+insertLift(false,D)
  let clearance=ground(s.x,s.z)+s.y-crest
  if(clearance<0){
   // A low attempt clips the insert. Deflect down into the playfield.
   s.vx*=.48;s.vz=-f.end*abs(s.vx)*.58;s.vy=min(0,s.vy)
   s.flight=null;s.cool=.02;return false
  }
  f.cleared=true
  events.push([t,'Clear',s.i,s.x,s.z,clearance])
 }
 if(s.y<=0||t-f.t>.4){
  if(f.cleared&&!f.interrupted&&X*f.end>0&&Z*f.end>0){
   s.chain={time:t,from:f.end,distance:0,last:t,landed:false}
  }
  s.flight=null;return false
 }
 // Outer guard is banked inward above the teeth. Rebound along its
 // 3-D normal, losing energy. No gear acceleration until re-engagement.
 let r=hypot(X,Z),norm=hypot(X,Z/A),nx=X/norm,nz=Z/(A*norm)
 let depth=(r-rail)*S*r/norm+s.gear
 if(depth>0){
  if(admit(s,Math.sign(Z),s.vx*nx+s.vz*nz,t,events,rail)&&passage(s,t,events))return true
  s.x-=depth*nx;s.z-=depth*nz
  let slope=.46,closing=s.vx*nx+s.vz*nz+s.vy*slope
  let j=1.05*max(0,closing)/(1+slope*slope)
  s.vx-=j*nx;s.vz-=j*nz;s.vy-=j*slope
 }
 return true
}
function reengage(s,t,events,vt,end,arc){
 let S=arena.size,c=s.chain
 if(!c)return
 if(t-c.last>.032*S||vt<1.45){s.chain=null;return}
 if(!c.landed){
  if(s.x*c.from<=0||s.z*c.from<=0||s.y>.001)return
  c.landed=true
  events.push([t,'Recatch',s.i,s.x,s.z,vt])
 }
 c.last=t;c.distance+=vt*dt
}

// The redirect is inside the bowl. Crossing it alone cannot score.
// The throat dimensions follow the front edges of the rendered pockets.
export function pocket(gate){
 const {size:S,aspect:A,infinity:inf}=arena
 const center=gate==='Xtreme'
 return {
  z:(center?(inf?.174:.167):.137)*S*A,
  lo:center?0:(inf?.079:.095)*S,
  hi:(center?(inf?.064:.088):(inf?.176:.181))*S
 }
}
// Test the tip at the local rack against the same sections used by track().
// No minimum exit speed, energy multiplier, prior-hit test or finish odds.
export function rackCrest(radius){
 return arena.depth*floor(radius)+max(.010,.0092+arena.grip*.0015)
}
// Side pocket lips in tray coordinates (millimetres). The renderer and
// collision model share the two endpoints. Mirror at x=0 and, on BX-46, z=0.
export function overLip(infinity){
 return infinity?[[88,167],[158,112]]:[[95,162],[157,111]]
}
function overPlane(side,end){
 const [[x0,z0],[x1,z1]]=overLip(arena.infinity)
 const S=arena.size*.001,A=arena.aspect
 const dx=(x1-x0)*S,dz=(z0-z1)*A*S,length=hypot(dx,dz)
 return {side,end,x0:x0*S,z0:z0*S*A,nx:dz/length,nz:dx/length,length}
}
function overDepth(p,x,z){
 return (p.side*x-p.x0)*p.nx+(p.end*z-p.z0)*p.nz
}
export function pocketDepth(gate,x,z){
 return gate==='Over'?overDepth(overPlane(Math.sign(x),Math.sign(z)),x,z):abs(z)-pocket(gate).z
}
// While a circular blade straddles the lip, its chord must fit between
// both posts. A diagonal knockout need not keep a constant x coordinate.
// The rigid-body model tracks the tip and blade center separately.
function bladeCenter(s){
 if(s.nx===undefined)return s
 const h=.024+s.offset
 return {x:s.x+h*s.nx,z:s.z+h*s.nz,r:s.r,vx:s.vx,vz:s.vz}
}
function throughSide(s,p){
 s=bladeCenter(s)
 const d=overDepth(p,s.x,s.z)
 const along=(p.side*s.x-p.x0)*p.nz-(p.end*s.z-p.z0)*p.nx
 const half=sqrt(max(0,s.r*s.r-d*d))
 return along>=half&&along<=p.length-half&&s.vx*p.side*p.nx+s.vz*p.end*p.nz>0
}
function admit(s,end,v,t,events,radius){
 if(v<=0||s.z*end<=0||!arena.infinity&&end<0)return false
 // A tilted tip must also clear the edge on its low side.
 const drop=s.nx===undefined?0:s.tip*sqrt(s.nx*s.nx+s.nz*s.nz)
 if(ground(s.x,s.z)+s.y-drop<rackCrest(radius))return false
 const x=abs(bladeCenter(s).x),center=pocket('Xtreme')
 if(x+s.r<=center.hi&&s.vz*end>0){
  s.passage={gate:'Xtreme',end,...center}
 }else{
  const plane=overPlane(Math.sign(s.x),end)
  if(!throughSide(s,plane))return false
  s.passage={gate:'Over',...plane}
 }
 s.onRail=false;s.ride=false;s.lineExit=null;s.flight=null
 events.push([t,'Entry',s.i,s.passage.gate])
 return true
}
function passage(s,t,events){
 const p=s.passage,side=p.gate==='Over',center=bladeCenter(s)
 if(side&&s.resolvePosts)return s.resolvePosts(s,p,t,events)
 if(side?!throughSide(s,p):s.vz*p.end<=0||abs(center.x)+s.r>p.hi){
  s.passage=null;return false
 }
 const depth=side?overDepth(p,center.x,center.z):center.z*p.end-p.z
 if(depth>=s.r){
  s.out=p.gate;events.push([t,'Pocket',s.i,p.gate,s.x,s.z])
 }
 return true
}
function boundary(s,t,events,resolveWall=null){
 const gear=s.gear
 const {infinity:inf,size:S,aspect:A}=arena
 let X=s.x/S,Z=s.z/(S*A),side=Math.sign(X),end=inf&&Z>0?1:-1
 let r=hypot(X,Z),nx=X/r,nz=Z/r,wall=rail,arc=false
 const path=infinityReturn
 const b=inf?path.b:bend,c=inf?path.c:cx,h=inf?path.h:-cz
 // The center of a meshed gear reaches the rounded corner slightly
 // ahead of the tooth itself. Use the taper beyond that offset.
 const nose=inf&&Z*end<=path.lip&&abs(X)<path.half+(gear+.00012)/S
  &&(abs(X)<=path.half||Z*end<path.lip-gear*sin(trimAngle)/(S*A*A))
 if(nose){
  // Closest point on the near face of the V, in physical coordinates.
  // The bit has a finite radius even at the zero-width vertex.
  const {half,lip,tip}=path,length=pointLength*A,dz=(Z*end-tip)*A
  // A flying bit can skim the low end. Only the part of the taper
  // reaching its altitude can block it. Entry still requires crest clearance.
  let start=0
  if(s.y>0){
   const altitude=ground(s.x,s.z)+s.y
   const base=arena.depth*floor(tip)
   const top=arena.depth*floor(hypot(half,lip))+.010
   start=min(1,max(0,(altitude-base)/(top-base)))
  }
  const along=max(start,min(1,(abs(X)*half+dz*length)/(half*half+length*length)))
  const dx=abs(X)-along*half,dy=dz-along*length,d=hypot(dx,dy)
  const inside=dz>start*length&&abs(X)*length<dz*half
  if(!inside&&d*S>(resolveWall ? .046 : gear+.00012)){s.onRail=false;s.travel=0;return}
  const orient=inside?1:-1
  nx=d?orient*(side||1)*dx/d:-(side||1)
  nz=d?orient*end*dy*A/d:end*half*A/length
  wall=inside?-d:d;r=0;arc=true
 }else if(!inf&&Z*end>h&&abs(X)<c-b+gear/S){nx=0;nz=end;r=abs(Z);wall=h;arc=true}
 else if(Z*end>h&&abs(X)<abs(Z)/Math.tan(sweep)){
  let dx=X-(side||1)*c,dz=Z-end*h
  r=hypot(dx,dz);nx=dx/r;nz=dz/r;wall=b;arc=true
 }
 let norm=hypot(nx,nz/A);nx/=norm;nz/=A*norm
 let penetration=(r-wall)*S/norm+gear
 // Project the tilted gear onto the same stadium geometry.
 let patch,crest
 if(resolveWall){
  const distance=gear-penetration
  if(distance<=.046){
   const radius=hypot(X+nx*distance/S,Z+nz*distance/(S*A))
   crest=rackCrest(radius)
   if(resolveWall.blockRim(s,nx,nz,distance,radius,t,events))return
  }
  if(penetration<-.012){s.onRail=false;s.travel=0;return}
  patch=resolveWall.patch(s,nx,nz,gear-penetration,nose)
  penetration+=patch.reach-gear
 }
 if(resolveWall?penetration<0:penetration<-.00012||s.cool>0&&penetration<0){s.onRail=false;s.travel=0;return}
 let v=s.vx*nx+s.vz*nz,vt=s.vx*nz-s.vz*nx
 if((inf||Z>0)&&v>0){
  const u=wall-r
  const radius=nose?hypot(path.half,path.lip):arc?hypot(X+nx*norm*u,Z+nz*norm*A*u):rail
  if(admit(s,inf?end:1,v,t,events,radius)&&passage(s,t,events))return
 }
 // A trajectory above every part of the rail can enter a pocket or
 // reach the cover. Do not bounce it off an infinitely tall gear wall.
 if(resolveWall&&!patch.overlap&&ground(s.x,s.z)+s.y+patch.bottom>crest){
  s.onRail=false;s.travel=0;s.ride=false
  return
 }
 if(penetration>0&&s.y<=.010)s.touched=true
 if(penetration>0){
  const altitude=resolveWall?ground(s.x,s.z)+s.y:0
  s.x-=nx*penetration;s.z-=nz*penetration
  if(resolveWall)s.y=max(0,altitude-ground(s.x,s.z))
 }
 const rack=racks[arena.grip]
 // Count individual approaches, not every solver step during a ride.
 if(t-(s.lastWall??-1)>.012){
  s.lineExit=null
  s.wall=[t,'Rail',s.i,null];events.push(s.wall)
 }
 s.lastWall=t
 if(resolveWall){
  resolveWall.react(s,t,events,nx,nz,patch,rack)
  return
 }
 if(nose||s.cool>0||s.y>rack.reach+(s.bit.id.startsWith("G")?.002:0)||s.w<115||v>rack.approach||vt< -rack.reverse){
  if(v>0){let impulse=(1+rack.bounce)*v;s.vx-=impulse*nx;s.vz-=impulse*nz}
  return
 }
 // A meshing bit tends toward zero relative speed at the pitch circle.
 // Bounded tangential impulse debits axial angular momentum.
 let j=max(0,min((gear*s.w-vt)/(1/s.mass+gear*gear/s.I),s.mass*(rack.traction*dt+rack.coupling*max(v,0))));
 vt+=j/s.mass;s.w-=j*gear/s.I;
 if(s.wall[3]===null&&j>0&&vt>0)s.wall[3]=t
 if(!s.onRail){s.onRail=true;s.travel=0}
 if(t-(s.lastMesh??-1)>.013)s.streak=0
 s.streak=(s.streak||0)+max(0,vt)*dt;s.lastMesh=t
 reengage(s,t,events,vt,end,arc)
 s.travel+=abs(vt)*dt;
 // Infinity can complete a return in under 190 ms. Count each fresh
 // gear engagement once even if two clashes arrive within that interval.
 const newRun=inf?s.dashWall!==s.wall&&s.wall[3]!==null:!s.ride&&t-(s.dash||-1)>.19
 if(newRun&&vt>1.55&&(inf?s.streak:s.travel)>.017){s.dashWall=s.wall;events.push([t,'Dash',s.i,s.x,s.z]);s.ride=true;s.dash=t}
 if(arc&&side===-end&&abs(X)>=c&&abs(X)<c+.004&&takeoff(s,t,events,vt,nx,nz,b,S,end))return
 v=min(v,0);
 // At the last tooth the track stops providing centripetal force.
 // Use one step of tangential travel to catch a crossing between samples.
 const leaving=inf ? (Z*end-h)*A*S <= (b*S*sin(trimAngle)*A-gear*nz*end+max(0,vt)*abs(nx)*dt) : nz*end<.12
 if(arc&&!nose&&side===-end&&abs(X)<c&&leaving){
  // Tangent at the inner end of the arc releases into the other half.
  if(inf&&vt>1.55&&s.streak>.017&&s.wall[3]!==null){
   s.lineExit={t,end,speed:vt,travel:s.streak}
  }
  let chain=s.chain
  if(chain?.landed&&t-chain.last<.004&&chain.distance>(inf?.245:.68)*S&&vt>1.55&&s.blade.id==="DS"){
   events.push([t,'Dragonic Break',s.i,s.x,s.z,chain.distance,vt])
  }
  s.chain=null;s.streak=0
  if(!inf)v=-.05
  s.cool=.038;s.ride=false
 }
 if(!inf&&Z>0&&abs(X)<.015&&vt>1.6&&s.cool<=0){v=-.12;s.ride=false;s.cool=.009}
 s.vx=v*nx+vt*nz;s.vz=v*nz-vt*nx
}
function move(s,t,events){
 let {aspect:A,size:S,depth:D,infinity:inf}=arena
 let r=hypot(s.x,s.z/A),sl=slope(r/S)*D/S,gx=sl*s.x/(r||1),gz=sl*s.z/((r||1)*A*A);
 const cut=arena.pattern?groove(s.x,s.z,gradient):0
 const sculpted=arena.pattern&&(cut||gradient.x||gradient.z)
 if(sculpted){gx+=gradient.x;gz+=gradient.z}
 // The axis moves continuously, including during a hop after contact.
 if(s.tiltRateX||s.tiltRateZ){
  s.ux+=s.tiltRateX*tiltStep;s.uz+=s.tiltRateZ*tiltStep
  s.tiltRateX*=tiltDecay;s.tiltRateZ*=tiltDecay
  if(abs(s.tiltRateX)+abs(s.tiltRateZ)<1e-8)s.tiltRateX=s.tiltRateZ=0
 }
 const u=hypot(s.ux,s.uz)
 s.cool-=dt;
 let air=s.y>0||s.vy>0
 s.vy-=9.81*dt;s.y+=s.vy*dt;
 if(air)s.y+=D*floor(r/S)+cut-ground(s.x+s.vx*dt,s.z+s.vz*dt)
 if(s.y<=0){
  s.touched=true
  let g=9.81/(1+gx*gx+gz*gz);
  let impact=s.vy-gx*s.vx-gz*s.vz
  if(air&&impact<0){
   // The coefficient of restitution sets the recovered speed on contact.
   let normal=-impact*(1+arena.bounce/100)/(sculpted?1+gx*gx+gz*gz:1+sl*sl)
   s.vx-=gx*normal;s.vz-=gz*normal;s.vy+=normal
  }
  s.y=0;s.vy=air&&impact<-.36?max(0,s.vy):0;
  if(sculpted&&!air){
   // A tip following h(x,z) needs an extra vertical acceleration vᵀ Hess(h) v.
   // Estimate it from the change of slope along the current velocity.
   const X=s.x+s.vx*dt,Z=s.z+s.vz*dt
   const R=hypot(X,Z/A),next=slope(R/S)*D/S/(R||1)
   groove(X,Z,gradient)
   const curvature=((next*X+gradient.x-gx)*s.vx+(next*Z/(A*A)+gradient.z-gz)*s.vz)/dt
   if(curvature< -9.81){
    // The bank cannot pull the tip down. Leave along the tangent in free flight.
    s.vy=gx*s.vx+gz*s.vz-9.81*dt
    s.y=max(1e-10,D*floor(r/S)+cut-ground(X,Z)+s.vy*dt+4.905*dt*dt)
   }else g=(9.81+curvature)/(1+gx*gx+gz*gz)
  }
  if(!s.y){
   // Edge of tilted bit relative to local surface normal and contact patch.
   let ex=s.ux+gx,ez=s.uz+gz,scale=(s.bit.id==="P"||s.bit.id==="GP"?s.tip+.00135*min(1,max(0,(hypot(ex,ez)-.085)/.095)):s.tip)/sqrt(ex*ex+ez*ez+.0025),rx=ex*scale,rz=ez*scale;
   let sx=s.vx-s.w*rz,sz=s.vz+s.w*rx;
   let drag=s.mu*(arena.friction/100)*tractionAt(r/S)*g/sqrt(sx*sx+sz*sz+.0025);
   let ax=-drag*sx,az=-drag*sz;
   s.vx+=dt*(-gx*g+ax-.105*s.vx);s.vz+=dt*(-gz*g+az-.105*s.vz);
   s.w+=dt*(s.mass*(rx*az-rz*ax)/s.I-s.drag*fit.loss-7*u- (u>.57?125:0));
   if(s.bit.id==="DB"&&hypot(ex,ez)>.47)s.w-=dt*95;
   // Slow precession of a fast symmetric top, with dissipative alignment.
   let pre=9.81*s.mass*(.021+s.offset)/(s.I*max(45,s.w)),damp=s.w>105?.85:-1.3;
   let ux=s.ux;
   s.ux+=dt*(-pre*s.uz-damp*s.ux-.35*gx);s.uz+=dt*(pre*ux-damp*s.uz-.35*gz);
  }
 }
 s.w-=dt*.000017*s.w*s.w*fit.loss;
 s.p+=s.w*dt;s.x+=s.vx*dt;s.z+=s.vz*dt;
 if(s.passage&&passage(s,t,events)){}
 else if(s.flight&&flightWall(s,t,events)){}
 else if((inf?-abs(s.z)/A:s.z)<-(inf?.095:.096)*S||r>.174*S)boundary(s,t,events);
 else {s.onRail=false;s.ride=false}
 if(!s.out&&s.w<=0){s.w=0;s.out='Spin'}
}
// Stabilize extended Infinity rallies across JS engines whose trigonometric
// functions differ in their last bits. Snap every 1/240 s at nanometre scale.
function stabilize(s){
 const q=x=>Math.round(x*1e9)*1e-9
 s.x=q(s.x);s.y=q(s.y);s.z=q(s.z)
 s.vx=q(s.vx);s.vy=q(s.vy);s.vz=q(s.vz)
 s.ux=q(s.ux);s.uz=q(s.uz);s.w=q(s.w);s.p=q(s.p)
 s.q=q(s.q);s.dq=q(s.dq)
 s.tiltRateX=q(s.tiltRateX);s.tiltRateZ=q(s.tiltRateZ)
}
// Both the live arena and the offline tools use the same fixed-step solver.
// A round only acquires a result once it reaches a finish or the time limit.
// Live play, Lab, and CPU search share the same integration order.
function createRound(config,seed,playerRules,model){
 const advance=model?.move??move,impact=model?.collide??collide
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const a=make(0,config[0],rand),b=make(1,config[1],rand),events=[],frames=[]
 if(model){model.init(a,config[0]);model.init(b,config[1])}
 const limit=4800*150
 let k=0
 function record(){
  for(const s of [a,b])frames.push(s.x,s.z,s.y,s.p,s.w,s.ux,s.uz,s.vx,s.vz,s.vy)
 }
 record()
 // View-only access to the latest solver step between recorded frames.
 function currentPose(i){
  const s=i?b:a
  return [s.x,s.z,s.y,s.p,s.w,s.ux,s.uz,s.vx,s.vz,s.vy]
 }
 const round={frames,events,t:Infinity,advanceTo,currentPose}
 if(model)round.rigid=true
 function advanceTo(seconds){
  if(Number.isFinite(round.t))return
  const target=Math.min(limit,Math.floor(seconds*4800))
  while(k<target){
   const t=++k*dt
   advance(a,t,events);advance(b,t,events)
   if(!a.out&&!b.out)impact(a,b,t,events)
   // A contact before both releases touch the stadium voids a Player round.
   const outside=a.out==='Outside'||b.out==='Outside'
   const restart=outside||playerRules&&(!a.touched||!b.touched)&&(a.firstContact!==null||!!a.out||!!b.out)
   if(!restart){
    if(!a.out&&a.w<=0){a.w=0;a.out='Spin'}
    if(!b.out&&b.w<=0){b.w=0;b.out='Spin'}
    stepLock(a,t,events);stepLock(b,t,events)
   }
   if(!model&&arena.infinity&&k%step===0&&!a.out&&!b.out){stabilize(a);stabilize(b)}
   if(!config.quick&&(k%step===0||a.out||b.out||restart))record()
   if(a.out||b.out||restart||k===limit){
    Object.assign(round,adjudicate(a.out,b.out,restart),{firstContact:a.firstContact??null,peaks:[a.peak,b.peak],t})
    if(!config.quick){
     if(model&&(a.out==='Spin'||b.out==='Spin')){
      round.endRates=[a,b].map(s=>[s.tx,s.ty,s.tz,s.q])
     }
     followWinner(round,a,b,advance)
    }
    if(restart)round.reason=outside?'Outside stadium':a.firstContact!==null?'Early contact':'Early exit'
    round.selfExit=(round.finish==='Over'||round.finish==='Xtreme')&&round.firstContact===null
    return
   }
  }
 }
 return round
}

// The first terminal solver tick decides the round. If both Beys finish
// within the same 1/4800 s interval, neither receives points.
export function adjudicate(left,right,restart=false){
 const finishes=restart?['','']:[left,right]
 const winner=!!finishes[0]===!!finishes[1]?-1:finishes[0]?1:0
 const finish=restart?'Restart':winner<0?'Draw':left||right
 return {finishes,winner,finish,points:({Spin:1,Burst:2,Over:2,Xtreme:3,Draw:0,Restart:0})[finish]}
}

export const playerMaxRPM=8500,playerMaxHeight=914.4 // 3 ft in millimetres
function playerReleases(config){
 const releases=config.map(c=>{
  if(!Number.isSafeInteger(c.rpm)||c.rpm<1)throw RangeError('Invalid launch RPM')
  const height=c.height??14
  if(!Number.isFinite(height))throw RangeError('Invalid release height')
  return {...c,rpm:Math.min(c.rpm,playerMaxRPM),height:Math.max(0,Math.min(height,playerMaxHeight))}
 })
 releases.quick=config.quick
 return releases
}
export function startBattle(config,seed=1){
 return createRound(playerReleases(config),seed,true,rigidModel)
}

export function simulate(config,seed=1,playerRules=false){
 return runModel(config,seed,playerRules,playerRules?rigidModel:null)
}
export function runModel(config,seed,playerRules,model){
 const battle=createRound(playerRules?playerReleases(config):config,seed,playerRules,model)
 battle.advanceTo(150)
 const {advanceTo,currentPose,frames,...result}=battle
 const output={...result,frames:new Float64Array(frames)}
 if(battle.survivor)Object.defineProperty(output,'survivor',{value:battle.survivor})
 return output
}

export function score(result,ownRule=false){
 if(result.selfExit&&ownRule)return {finish:'Own',points:1}
 return {finish:result.finish,points:result.points}
}

// Shared geometry and part helpers for the rigid-body model.
export {make,shape,support,boundary,passage}

// After scoring, advance an independent copy of the surviving top. Neither
// its subsequent motion nor its events can affect the result or match CSV.
// Sample lazily so batch runs and the decision frame do no extra simulation.
export const finishSeconds=3
export function followWinner(result,a,b,advance){
 if(result.winner<0)return result
 const original=result.winner?b:a
 let s,k=0
 const path=[],events=[]
 function capture(){
  path.push([s.x,s.z,s.y,s.p,s.w,s.ux,s.uz,s.vx,s.vz,s.vy])
 }
 function survivor(age){
  const sample=Math.min(finishSeconds,Math.max(0,age))*fps
  if(!s){
   s={...original,wall:original.wall?.slice(),flight:original.flight&&{...original.flight},
    chain:original.chain&&{...original.chain},passage:original.passage&&{...original.passage}}
   capture()
  }
  while(path.length<=Math.ceil(sample)){
   for(let n=0;n<step&&!s.out;n++)advance(s,result.t+(++k)*dt,events)
   capture()
  }
  const i=Math.floor(sample),a=path[i],b=path[Math.ceil(sample)]
  return a.map((x,j)=>x+(sample-i)*(b[j]-x))
 }
 Object.defineProperty(result,'survivor',{value:survivor})
 return result
}

// Run the finish in real time. Only the fraction of the crossing frame
// before the decision uses the selected battle speed.
export function frameTime(previous,elapsed,speed,finish){
 if(previous>=finish)return previous+elapsed
 const next=previous+elapsed*speed
 return next<=finish?next:finish+(next-finish)/speed
}
