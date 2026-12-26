// Collision panels follow the sloped clear shrouds in geometry.mjs.
// Gaps between panels and the launch opening remain open.
import {arena,ground,floor,stockFloor} from './physics.mjs'
import {contact,solve,impulse} from './dynamics.mjs'
const {abs,hypot,sqrt,max}=Math
// Heights are local metres above the shell before the bowl-depth lift.
// Keep panel feet on their mounts. At stock steepness the roof and lip
// scale exactly with the diameter. Changing grade moves the shell as one.
export function coverTransform(size,part){
 const pivot=stockFloor(.19)
 const [base,top]=part==='ends'?[.028,.104]:part==='infinity'?[.026,.105]:
  part==='xtreme'?[.022,.107]:[pivot,.113]
 const scale=1+(size-1)*(top-pivot)/(top-base)
 return {scale,offset:base*(1-scale)}
}
let size,inf,faces=[],lipTop,roof
function build(){
 size=arena.size;inf=arena.infinity;faces=[]
 let transform=coverTransform(size,inf?'infinity':'xtreme')
 const lip=coverTransform(size,'lip')
 lipTop=(inf?.113:.107)*lip.scale+lip.offset
 roof=lipTop+.001*size
 const sx=size*.001,sz=sx*arena.aspect
 function panel(x,z,X,Z,x1,z1,X1,Z1,lo,hi){
  const dx=(X-x)*sx,dz=(Z-z)*sz,width=hypot(dx,dz)
  const tx=dx/width,tz=dz/width
  let nx=tz,nz=-tx
  if(nx*x*sx+nz*z*sz<0){nx=-nx;nz=-nz}
  const y=lo*.001*transform.scale+transform.offset,h=(hi-lo)*.001*transform.scale
  const run=nx*sx*(x1-x)+nz*sz*(z1-z)
  const d=hypot(run,h),ny=-run/d
  nx*=h/d;nz*=h/d
  const a=tx*x*sx+tz*z*sz,b=tx*x1*sx+tz*z1*sz
  faces.push({nx,ny,nz,offset:nx*x*sx+ny*y+nz*z*sz,y,h,tx,tz,a,b,
   width,end:tx*(X1-x1)*sx+tz*(Z1-z1)*sz})
 }
 const points=inf?[[-177,-247],[177,-247],[212,-216],[212,216],[177,247],[-177,247],[-212,216],[-212,-216]]:
  [[-137,-203],[137,-203],[211,-129],[211,164],[172,204],[115,204],[94,185],[-94,185],[-115,204],[-172,204],[-211,164],[-211,-129]]
 const profile=inf?[[1,26],[1,59],[.94,87],[.81,102],[.74,105]]:
  [[1.03,22],[1.018,49],[.957,88],[.903,103],[.87,106],[.82,107]]
 for(let i=0;i<points.length;i++){
  if(!inf&&[3,4,6,8,9].includes(i))continue
  const [x,z]=points[i],[X,Z]=points[(i+1)%points.length]
  for(let j=1;j<profile.length;j++){
   const [a,lo]=profile[j-1],[b,hi]=profile[j]
   panel(a*x,a*z,a*X,a*Z,b*x,b*z,b*X,b*Z,lo,hi)
  }
 }
 transform=coverTransform(size,'ends')
 if(inf)for(const sign of [-1,1]){
  const ends=[[173,240,28],[164,215,64],[134,167,98],[90,126,104]]
  for(let j=1;j<ends.length;j++){
   const [a,z,lo]=ends[j-1],[b,w,hi]=ends[j]
   panel(-a,sign*z,a,sign*z,-b,sign*w,b,sign*w,lo,hi)
  }
 }
}
// Circular launch lip in geometry.lip. Infinity cancels the long-axis
// stretch on this piece. Resolve its cross-section in the local radial
// plane, including the inside corner and underside of the opening.
function opening(s,x,y,z){
 const R=hypot(x,z),inner=(arena.infinity?.154:.159)*arena.size
 const top=lipTop
 if(y<top-.007*size-.033||y>roof+.033||R<inner-.032||R>inner+.023*arena.size+.032)return
 const X=x/R,Z=z/R,radial=X*s.nx+Z*s.nz
 let depth=Infinity,angle,ring
 // The support distance along n depends on the axle projection.
 // Spin about the axle is always tangent to the chosen ring.
 function test(t){
  const u=Math.cos(t),v=Math.sin(t),dot=u*radial+v*s.ny,k=sqrt(max(0,1-dot*dot))
  const d=u*(R-inner)+v*(y-top)
   -size*Math.min(-.007*v,0,.004*u+.001*v,.023*u-.005*v)
  let reach=-Infinity,best
  for(const section of s.rings){
   const p=(section[0]-s.height)*dot+section[1]*k
   if(p>reach){reach=p;best=section}
  }
  const tip=-s.height*dot+s.tip*k
  if(tip>reach){reach=tip;best=null}
  if(d+reach<depth){depth=d+reach;angle=t;ring=best}
  return depth<=0
 }
 let step=Math.PI/12
 for(let i=0;i<24;i++)if(test(i*step))return
 for(let i=0;i<8;i++){
  step*=.5
  const mid=angle
  if(test(mid-step)||test(mid+step))return
 }
 const u=Math.cos(angle),nx=X*u,ny=Math.sin(angle),nz=Z*u
 const dot=radial*u+ny*s.ny,k=sqrt(max(0,1-dot*dot))
 const arm=(ring?ring[0]:0)-s.height,r=ring?ring[1]:s.tip
 const q=k>1e-8?r/k:0
 return {nx,ny,nz,depth,a:arm*s.nx+q*(nx-dot*s.nx),
  b:arm*s.ny+q*(ny-dot*s.ny),c:arm*s.nz+q*(nz-dot*s.nz)}
}
const patch={}
export function coverContact(s,t,events){
 if(!s.touched)return false
 const H=s.height,x=s.x+H*s.nx,z=s.z+H*s.nz
 const lift=arena.depth*floor(.19)-stockFloor(.19)
 const y=ground(s.x,s.z)+s.y+H*s.ny-lift
 const rx=abs(x)/arena.size,rz=abs(z)/(arena.size*arena.aspect)
 if(size!==arena.size||inf!==arena.infinity)build()
 const edge=y>.066?opening(s,x,y,z):null
 // A shot through the open top can fall back in. Only an assembly
 // clearing the outer perimeter is a non-scoring out-of-stadium exit.
 if(!edge&&(y>roof+.03||s.aboveCover)){
  s.aboveCover=true
  if(rx>(arena.infinity?.212:.218)+s.r/arena.size||rz>(arena.infinity?.247:.218)+s.r/(arena.size*arena.aspect)){
   s.out='Outside'
   return true
  }
  if(y>roof)return true
  s.aboveCover=false
 }
 if(!edge&&(y<.039||y>roof+.032||max(rx,rz)<.126-.032/arena.size))return false
 let depth=edge?.depth??0,hit=edge
 for(const f of faces){
  if(y<f.y-.032||y>f.y+f.h+.032)continue
  const {nx,ny,nz}=f
  const gap=f.offset-x*nx-y*ny-z*nz
  if(gap>.032||gap<0)continue
  const dot=nx*s.nx+ny*s.ny+nz*s.nz,k=sqrt(max(0,1-dot*dot))
  for(const [h,r] of s.rings){
   const arm=h-H,d=arm*dot+r*k-gap
   if(d<=depth)continue
   const factor=k>1e-8?r/k:0
   const a=arm*s.nx+factor*(nx-dot*s.nx),b=arm*s.ny+factor*(ny-dot*s.ny),c=arm*s.nz+factor*(nz-dot*s.nz)
   const portion=(y+b-d*ny-f.y)/f.h
   if(portion<0||portion>1)continue
   const along=(x+a)*f.tx+(z+c)*f.tz-f.a-(f.b-f.a)*portion
   if(along<0||along>f.width+(f.end-f.width)*portion)continue
   hit={a,b,c,nx,ny,nz};depth=d
  }
 }
 if(hit){
  const {a,b,c,nx,ny,nz}=hit
  s.x-=nx*depth;s.z-=nz*depth
  s.y=y+lift-H*s.ny-ny*depth-ground(s.x,s.z)
  contact(patch,s,a,b,c)
  if(solve(patch,null,-nx,-ny,-nz,.36,.095)){
   s.w+=impulse(patch)/s.I
   if(t-(s.lastCover??-1)>.012)events.push([t,'Cover',s.i,s.x,s.z])
   s.lastCover=t
  }
  if(edge)return true
 }
 return false
}
