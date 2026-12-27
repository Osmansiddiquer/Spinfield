// The locally straight rack is a vertical face, 1 x 2 mm bevel and cap.
// Project each part separately into the outward/down plane. Find the
// shortest translation out of the rack, retaining its 3D impulse arm.
import {points} from './floor-points.mjs'
const {sin,cos,sqrt,max,hypot}=Math
// Radius and axial height of the outside profile, matching lowerAssembly.
// The ring sits above the 9.65 mm gear teeth. Dimensions are estimates.
export const disk=[[.0116,.0100],[.012,.0104],[.012,.0114],[.0116,.0118],[.0104,.0118],[.0104,.0100]]
function partContact(s,nx,nz,distance,limit,part,data,phase,offset){
 const X=s.nx,Y=s.ny,Z=s.nz,H=s.height
 const inv=1/max(1e-12,1+Y),co=cos(phase),sn=sin(phase)
 function furthest(side,up){
  const dx=side*nx,dy=-up,dz=side*nz
  const axial=dx*X+dy*Y+dz*Z
  let x,y,z
  if(data){
   // Inverse shortest-arc tilt followed by inverse rotation about the axle.
   const shift=(axial+dy)*inv
   const a=dx-X*shift,b=dz-Z*shift
   const u=a*co+b*sn,v=b*co-a*sn
   let best=-Infinity,k=0
   for(let i=0;i<data.length;i+=3){
    const d=u*data[i]+axial*data[i+1]+v*data[i+2]
    if(d>best){best=d;k=i}
   }
   const i=data[k]*1e-6,j=data[k+2]*1e-6,h=data[k+1]*1e-6+offset
   const rx=i*co-j*sn,rz=i*sn+j*co,ry=-X*rx-Z*rz
   x=rx+X*(h+ry*inv);y=ry+Y*h;z=rz+Z*(h+ry*inv)
  }else{
   // A smooth disk has no tooth drive or spin-induced normal speed.
   const a=dx-X*axial,b=dy-Y*axial,c=dz-Z*axial,len=hypot(a,b,c)
   let best=-Infinity
   for(const [r,h] of disk){
    const d=r*len+h*axial
    if(d<=best)continue
    best=d
    const k=len>1e-12?r/len:0
    x=X*h+k*a;y=Y*h+k*b;z=Z*h+k*c
   }
  }
  const face=side>=2*up
  return {x,y,z,r:x*nx+z*nz-distance-(face?0:.001),d:limit-y-(face?.002:0)}
 }
 const patch=(p,side,up,depth)=>({x:p.x-X*H,y:p.y-Y*H,z:p.z-Z*H,
  ax:-nx*side,ay:up,az:-nz*side,depth,part,reach:p.x*nx+p.z*nz})
 let a=furthest(1,0)
 if(a.r<=0)return null
 if(a.d>=a.r)return patch(a,1,0,a.r)
 let b=furthest(0,1)
 if(b.d<=0)return null
 if(b.r>=b.d)return patch(b,0,1,b.d)
 // Refine the supporting edge straddling the closest point. A negative
 // projection on any axis is clearance, even if both bounding boxes overlap.
 let best=a.r<b.d?patch(a,1,0,a.r):patch(b,0,1,b.d)
 for(let i=0;i<20;i++){
  const dr=a.r-b.r,dd=b.d-a.d,len=sqrt(dr*dr+dd*dd)
  if(len<1e-13)break
  const side=dd/len,up=dr/len
  const p=furthest(side,up),depth=p.r*side+p.d*up
  if(depth<=0)return null
  if(depth-(a.r*side+a.d*up)<1e-10){
   // Interpolate the actual contact along an edge crossing the lip.
   const t=Math.min(1,max(0,(a.r*up-a.d*side)/len))
   const q={x:a.x+t*(b.x-a.x),y:a.y+t*(b.y-a.y),z:a.z+t*(b.z-a.z)}
   if(depth<best.depth)best=patch(q,side,up,depth)
   break
  }
  if(depth<best.depth)best=patch(p,side,up,depth)
  if(p.d*side>p.r*up)b=p
  else a=p
 }
 return best
}
export function rackPatch(s,nx,nz,distance,limit){
 const X=s.nx,Y=s.ny,Z=s.nz,toward=X*nx+Z*nz
 const tilt=sqrt(X*X+Z*Z),radial=sqrt(max(0,1-toward*toward))
 let best=null
 function part(name,low,high,radius,data,phase,offset){
  low+=offset;high+=offset
  if((Y<0?high:low)*Y-tilt*radius>=limit||
     (toward<0?low:high)*toward+radius*radial<=distance)return
  const p=partContact(s,nx,nz,distance,limit,name,data,phase,offset)
  if(p&&(!best||p.depth>best.depth))best=p
 }
 const phase=s.p-s.q-(s.separation?.turn??0)
 if(s.bit.id==='DB')part('disk',.010,.0118,.012,null,0,0)
 part('ratchet',.0105,.0213,.0185,points[s.rat.id],phase,s.bit.lift*.001)
 part('blade',.017,.030,.0251,points[s.blade.id],s.p,s.offset)
 return best
}
