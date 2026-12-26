// Axisymmetric rigid body, SI units. n points from bit to blade. Clockwise
// spin is -w n. (tx,ty,tz) is the angular velocity transverse to n.
const {sqrt,sin,cos,atan2,min,max}=Math
export function rotor(model,ux,uz){
 const angle=sqrt(ux*ux+uz*uz),k=angle?sin(angle)/angle:1
 // Estimate the transverse inertia from thin coaxial components and
 // parallel-axis offsets. Axial inertia alone doesn't determine it.
 const a=.024+model.offset,b=.016+model.offset,c=.007+.001*model.bit.lift
 const m=model.blade.g/1000,r=model.rat.g/1000,t=model.bit.g/1000
 const height=(a*m+b*r+c*t)/(m+r+t)
 const transverse=model.I/2+m*(a-height)**2+r*(b-height)**2+t*(c-height)**2
 return {height,transverse,nx:ux*k,ny:cos(angle),nz:uz*k,tx:0,ty:0,tz:0}
}

// Free motion of a symmetric top is a rotation around the conserved
// space-frame angular momentum L at |L| / I_perp. No tilt time constant.
export function drift(s,dt){
 const {nx,ny,nz,tx,ty,tz}=s
 if(tx===0&&ty===0&&tz===0)return
 const a=-s.I*s.w/s.transverse
 const x=tx+a*nx,y=ty+a*ny,z=tz+a*nz
 const speed=sqrt(x*x+y*y+z*z)
 if(!speed)return
 const theta=speed*dt,b=sin(theta)/speed,c=2*(sin(.5*theta)/speed)**2
 const dx=y*nz-z*ny,dy=z*nx-x*nz,dz=x*ny-y*nx
 const X=nx+b*dx+c*(y*dz-z*dy),Y=ny+b*dy+c*(z*dx-x*dz),Z=nz+b*dz+c*(x*dy-y*dx)
 const norm=1/sqrt(X*X+Y*Y+Z*Z)
 s.nx=X*norm;s.ny=Y*norm;s.nz=Z*norm
 // Reconstruct transverse velocity from the same L.
 s.tx=x-a*s.nx;s.ty=y-a*s.ny;s.tz=z-a*s.nz
 const r=sqrt(X*X+Z*Z),k=r?atan2(r,Y)/r:1
 s.ux=k*X;s.uz=k*Z
}

// Contact at world-space offset r from the mass center. The joint allows
// independent axial spin of the two parts while they share one tilt.
export function contact(c,s,x,y,z,w=s.w,I=s.I){
 c.s=s;c.x=x;c.y=y;c.z=z;c.I=I
 const wx=s.tx-w*s.nx,wy=s.ty-w*s.ny,wz=s.tz-w*s.nz
 c.vx=s.vx+wy*z-wz*y;c.vy=s.vy+wz*x-wx*z;c.vz=s.vz+wx*y-wy*x
 return c
}
// Inverse effective mass along d = 1/m + (r × d)ᵀ I⁻¹ (r × d).
// Save the normal lever to compute the normal/tangent coupling.
function response(c,x,y,z,normal){
 const s=c.s
 const a=c.y*z-c.z*y,b=c.z*x-c.x*z,d=c.x*y-c.y*x
 const axial=a*s.nx+b*s.ny+d*s.nz
 const inv=1/s.transverse,delta=1/c.I-inv
 if(normal){c.ax=a;c.ay=b;c.az=d;c.spin=axial}
 else c.cross=inv*(a*c.ax+b*c.ay+d*c.az)+delta*axial*c.spin
 return 1/s.mass+inv*(a*a+b*b+d*d)+delta*axial*axial
}

// Unit normal points toward A. A fixed surface has no second body.
// Resolve restitution, then dissipate sliding work in the tangent plane.
// Project the friction impulse to preserve the normal velocity constraint.
export function solve(A,B,x,y,z,e,mu){
 const vx=A.vx-(B?B.vx:0),vy=A.vy-(B?B.vy:0),vz=A.vz-(B?B.vz:0)
 const vn=x*vx+y*vy+z*vz
 if(vn>=0)return 0
 const kn=response(A,x,y,z,true)+(B?response(B,x,y,z,true):0)
 let j=-(1+e)*vn/kn
 let tx=vx-vn*x,ty=vy-vn*y,tz=vz-vn*z
 const slip=sqrt(tx*tx+ty*ty+tz*tz)
 let f=0
 if(mu>0&&slip>1e-12){
  tx/=slip;ty/=slip;tz/=slip
  const kt=response(A,tx,ty,tz,false)+(B?response(B,tx,ty,tz,false):0)
  const cross=A.cross+(B?B.cross:0),ratio=cross/kn
  // Stop at zero tangential velocity or the Coulomb limit. Also
  // bound dissipation by the slip after an inelastic normal solve.
  const speed=min(slip+j*cross,slip-vn*ratio)
  if(speed>0){
   f=min(speed/(kt-cross*ratio),1-mu*ratio>0?mu*j/(1-mu*ratio):Infinity)
   j+=ratio*f
  }
 }
 A.jx=x*j-tx*f;A.jy=y*j-ty*f;A.jz=z*j-tz*f
 if(B){B.jx=-A.jx;B.jy=-A.jy;B.jz=-A.jz}
 return j
}

// Apply J and the angular impulse r × J once. Return the signed clockwise
// axial part to the caller so the ratchet solver can distribute it.
export function impulse(c){
 const {s,x,y,z,jx,jy,jz}=c
 s.vx+=jx/s.mass;s.vy+=jy/s.mass;s.vz+=jz/s.mass
 const a=y*jz-z*jy,b=z*jx-x*jz,d=x*jy-y*jx
 const spin=a*s.nx+b*s.ny+d*s.nz
 s.tx+=(a-spin*s.nx)/s.transverse
 s.ty+=(b-spin*s.ny)/s.transverse
 s.tz+=(d-spin*s.nz)/s.transverse
 return -spin
}

// One-dimensional no-slip constraint along a meshing rack. The bounded
// impulse can transfer energy either way but cannot add kinetic energy.
export function meshImpulse(c,x,z,limit){
 const vt=c.vx*x+c.vz*z
 const k=response(c,x,0,z,true)
 const j=max(-limit,min(limit,-vt/k))
 c.jx=x*j;c.jy=0;c.jz=z*j
 return j
}
