import {disk} from './rail.mjs'
import {coverTransform} from './cover.mjs'
import {frontWall} from './finish.mjs'
import * as T from './three.module.min.js'
import {overLip,specs,TAU,PI,sweep,infinityReturn,trimAngle,cx,cz,bend,rail,floor,stockFloor,transition,arena,groove,grooveDepth,tractionAt,liftAt} from './physics.mjs'
const {cos,sin,abs,pow,sqrt,min,max}=Math;
const v=(x,y,z)=>new T.Vector3(x,y,z)
const group=(g)=>{let b=new T.Group();g?.add(b);return b}
function mesh(g,geo,mat,x=0,y=0,z=0){let o=new T.Mesh(geo,mat);o.position.set(x,y,z);g.add(o);return o}
const plain=(color,opacity=1)=>new T.MeshBasicMaterial({color,side:T.DoubleSide,transparent:opacity<1,opacity,depthWrite:opacity===1})
function box(g,m,x,y,z,w,h,d,a=0){let b=mesh(g,new T.BoxGeometry(w,h,d),m,x,y,z);b.rotation.y=-a;return b}
function cyl(g,m,t,b,y,h,n=80){return mesh(g,new T.CylinderGeometry(t,b,h,n),m,0,y,0)}
function ring(g,m,r,y,t,n=96){let o=mesh(g,new T.TorusGeometry(r,t,8,n),m,0,y);o.rotation.x=PI/2;return o}
// Studio light cards and a dark equatorial band on polished and molded surfaces.
function coat(color,metal=.1,opacity=1,rough=.3){
 return new T.ShaderMaterial({uniforms:{tint:{value:new T.Color(color)},metal:{value:metal},alpha:{value:opacity},rough:{value:rough}},side:T.DoubleSide,transparent:opacity<1,depthWrite:opacity===1,
 vertexShader:`varying vec3 n,eye,pos;
 void main(){
 vec4 local=vec4(position,1.);vec3 N=normal;
 #ifdef USE_INSTANCING
 local=instanceMatrix*local;N=mat3(instanceMatrix)*N;
 #endif
 vec4 p=modelViewMatrix*local;eye=-p.xyz;n=normalMatrix*N;pos=position;gl_Position=projectionMatrix*p;}`,
 fragmentShader:`varying vec3 n,eye,pos;uniform vec3 tint;uniform float alpha,metal,rough;
 float band(float x,float c,float w){return 1.-smoothstep(w,w+rough*.16,abs(x-c));}
 void main(){
 vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.),V=normalize(eye),R=reflect(-V,N);
 float f=pow(1.-abs(dot(N,V)),3.);
 float l=dot(N,normalize(vec3(-.6,.8,.75)));
 float env=.04+.18*(R.y+1.)+.17*cos(7.*R.x+R.z*3.);
 float strip=band(R.x+.52*R.y,-.44,.13)+.8*band(R.x-.18*R.z,.55,.09)+.45*band(R.x+R.y*.42,.04,.022)+1.2*band(R.y,.82,.095);
 env=env*(1.-.82*band(R.y,-.27,.15));
 vec3 base=tint*(.19+.76*max(l,0.)+.2*max(N.z,0.));
 vec3 spec=vec3(.88,.94,1.)*(strip*(.045+metal*.57)+f*.36);
 vec3 c=mix(base,tint*max(.028,env)*1.12,metal)+spec;
 c*=1.-metal*.22*smoothstep(.38,1.9,c.g);
 c*=.89;
 if(alpha<1.) c+=vec3(.03,.06,.11);
 gl_FragColor=vec4(c,min(1.,alpha+f*.33+strip*.095));
 #include <colorspace_fragment>
 }`})
}
const silver=coat(0xf6f6fc,.96,1,.33),steel=coat(0xa2a8b1,.91),polish=coat(0xffffff,.93,1,.09),dark=coat(0x323947,.55),black=coat(0x101218,.11),white=coat(0xe1e8f4,.05),light=plain(0xe8f6ff,.63)
function surface(g,rows,m,smooth=false){
 let a=[],idx=[],w=rows[0].length;
 rows.forEach((row,i)=>row.forEach(([x,y,z],j)=>{
  let p=i*w+j;a.push(x,y,z);if(i&&j)idx.push(p-w-1,p-1,p,p-w-1,p,p-w)
 }))
 let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(a,3));geo.setIndex(idx);
 if(!smooth)geo=geo.toNonIndexed();geo.computeVertexNormals();return mesh(g,geo,m)
}
function radial(g,profile,m,n=96,smooth=true){
 return surface(g,profile.map(([r,h])=>Array.from({length:n+1},(_,i)=>[r*cos(i*TAU/n),h,r*sin(i*TAU/n)])),m,smooth)
}
function poly(g,points,h,d,m,b=.18){
 let s=new T.Shape(points.map(([x,z])=>new T.Vector2(x,-z)));
 let geo=new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:b>0,bevelSegments:1,bevelSize:b,bevelThickness:b,curveSegments:8})
 let obj=mesh(g,geo,m,0,h);obj.rotation.x=-PI/2;return obj
}
function badge(g,spec){
 let canvas=document.createElement('canvas');canvas.width=canvas.height=512;
 let c=canvas.getContext('2d');c.translate(256,256)
 const neon='#'+spec.blade.light.toString(16).padStart(6,'0'),soft='#e5feff';
 const disc=(r,col)=>{c.fillStyle=col;c.beginPath();c.arc(0,0,r,0,TAU);c.fill()}
 disc(256,neon);disc(238,'#0b0f20');disc(196,soft);disc(187,'#'+new T.Color(spec.blade.color).multiplyScalar(.24).getHexString())
 c.save();for(let j=0;j<72;j++){c.rotate(TAU/72);c.fillStyle=j%3?neon:'white';c.fillRect(-3,202,6,j%3?18:28)}c.restore()
 function path(d,f,w=10){let p=new Path2D(d);c.strokeStyle='#0a1022';c.lineWidth=w;c.stroke(p);c.fillStyle=f;c.fill(p)}
 for(let j=0;j<3;j++){path('M-175 4 Q-178 -135 -3 -187 L-55 -134 Q20 -177 62 -156 L-55 -96 L-39 -125 Q-119 -93 -175 4',neon);c.rotate(TAU/3)}
 if(spec.blade.id==='DS'){
 path('M-149 20 L-22 -4 L27 -147 L39 -86 L140 -133 L48 -18 L134 -28 L-86 158 L-30 42 L-155 82 L-76 18Z',neon,23)
 path('M106 -106 L-12 12 L75 0 L-63 126 L-7 25 L-99 54Z',soft,6)
 }else if(spec.blade.id!=='HS'){
  const n=Math.max(3,spec.n)
  for(let k=0;k<n;k++){
   c.save();c.rotate(k*TAU/n)
   path('M-95 -69 L0 -178 L68 -87 L-2 -109 L-40 -58 Z',neon)
   c.restore()
  }
  disc(105,'#0a1021');disc(94,neon);disc(87,'#0d1525')
  c.fillStyle='white';c.font='italic 900 97px sans-serif';c.textAlign='center';c.fillText(spec.blade.id,-5,34,151)
 }else{
 path('M-127 126 Q-216 -32 -41 -145 L-59 -110 Q62 -177 157 -35 L90 -72 L138 -11 Q48 -59 6 -41 L-13 20 L-36 -30 Q-125 -1 -127 126',soft,22)
 path('M94 -135 L67 -42 L22 -1 L34 16 L-70 141 L-55 79 L-112 139 L-5 -13 L-31 -11Z',neon,15)
 path('M-61 91 L3 -1 L-10 1 L57 -67 L7 9 L21 4Z','#fff',2)
 }
 let tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 let m=new T.MeshBasicMaterial({map:tex});let o=mesh(g,new T.CircleGeometry(9.5,96),m,0,29.4);o.rotation.x=-PI/2
}
function lowerAssembly(ratchet,bit,s){
 const {rat,bit:b}=s
 const plastic=coat(b.color,.08),cap=coat(new T.Color(b.color).multiplyScalar(.42),.21)
 const mid=coat(rat.color,.1),rim=coat(new T.Color(rat.color).lerp(new T.Color(0xffffff),.3),.16),deep=coat(new T.Color(rat.color).multiplyScalar(.28),.28)
 const base=b.lift,gear=s.gear*1000,wide=b.id.startsWith('G')
 const foot=group(bit)
 let profile
 if(b.id==='B'||b.id==='DB')profile=[[0,0],[.42,.026],[1,.17],[1.7,.49],[2.3,1],[2.85,1.8],[3.1,2.55],[3.85,3.6]]
 else if(b.id==='N'||b.id==='HN')profile=[[0,0],[.34,0],[.59,.13],[2.85,3.65+base],[4,4+base]]
 else if(b.id==='P'||b.id==='GP')profile=[[0,0],[.55,0],[.69,.4],[2.65,.4],[2.9,.65],[3.45,2.05],[4,3.9]]
 else if(b.id==='T'||b.id==='H')profile=[[0,0],[1.06,0],[1.45,.22],[3.85,3.3],[4.18,4.1]]
 else if(b.id==='PF'){
  // Contrasting replaceable running ring below the raised plastic carrier.
  radial(foot,[[0,.7],[.95,.7],[1.05,0],[b.tip,0],[b.tip+.12,.32],[2.18,1.25],[0,1.25]],coat(0x242239,.06),64)
  profile=[[0,1.18],[2.2,1.18],[2.35,1.45],[2.35,2.28],[3.87,3.9],[4.22,4.95]]
  ring(foot,coat(0xffcf61,.15),2.35,1.88,.12)
 }
 else profile=[[0,.9],[b.tip*.59,.9],[b.tip*.6,0],[b.tip,0],[b.tip+.3,.36],[3.8,3.55+base]]
 radial(foot,profile,plastic,b.id==='H'?6:48,b.id!=='H')
 const shoulder=gear-.72
 radial(bit,[[3.55,3+base],[shoulder,4+base],[shoulder,9+base],[gear+1,10+base],[gear+1,11+base],[3.4,11.8+base]],plastic,48)
 const lower=wide?.35:3.95+base
 for(let k=0;k<b.teeth;k++){
  const f=group(bit);f.rotation.y=-TAU*k/b.teeth
  const y=9.65+base
  poly(f,[[shoulder-.55,-.86],[gear+.33,-.56],[gear+.33,.56],[shoulder-.55,.86]],lower,y-lower,plastic,.11)
 }
 if(b.id==='DB'){
  radial(bit,[...disk,disk[0]].map(([r,h])=>[r*1000,h*1000]),plastic)
  for(let i=0;i<4;i++){
   const f=group(bit);f.rotation.y=i*PI/2
   box(f,plastic,9,10.9,0,3.4,1.45,2.2)
  }
 }
 ring(bit,cap,gear+.76,10+base,.38)
 cyl(bit,cap,3.45,3.3,15+base,7.4)
 cyl(bit,plastic,s.resistance<.8?3.62:4.16,3.62,14+base,3.2)
 cyl(bit,plastic,2.9,3.5,19.25+base,2.5)
 ring(bit,cap,2.9,20.5+base,.32)
 const hub=group(ratchet);hub.position.y=base
 const dh=rat.h-6
 // Revolved open hub, stepped locking collar, keyways and recessed fasteners.
 radial(hub,[[4.5,11.7],[6.4,11.7],[7.1,11.25],[12,11.25],[14.7,13],[16.75,14.8],[16.75,17.35+dh],[15.4,18.1+dh],[12,18.1+dh],[11,16.55+dh],[6,16.55+dh],[4.5,17.8+dh],[4.5,11.7]],mid,60,false)
 ring(hub,deep,15.82,14.3,.54);ring(hub,rim,13,12.1,.48)
 ring(hub,deep,7,11.25,.45);ring(hub,rim,5.2,11.6,.38)
 for(let k=0;k<rat.lobes;k++){
  const f=group(hub);f.rotation.y=-TAU*k/rat.lobes
  const w=rat.lobes===9?3.4:5.9,r=rat.lobes===9?17.25:18
  poly(f,[[13,-w],[16,-w*.79],[r,-2],[r,2.55],[15,w],[13,w]],14.3,3.25+dh,rim,.29)
  box(f,deep,r+.05,15.65+dh*.5,0,.2,1+dh,2.2)
  poly(f,[[10,-2],[14,-3.3],[15,.4],[13,2.8],[9,1]],11.8,1.8,mid,.22)
 }
 for(let k=0;k<6;k++){
  const f=group(hub);f.rotation.y=-TAU*k/6
  box(f,deep,9.6,11.25,0,4.4,.46,1.27)
  if(k%2===0){
   const lug=group(f);lug.position.x=10.9
   cyl(lug,deep,1.97,1.97,11.15,.42,22);cyl(lug,steel,1.2,1.2,10.84,.35,16)
   box(lug,dark,0,10.61,0,.36,.16,1.72)
   poly(f,[[6,-2],[11,-2],[11,.4],[9.8,2],[6,2]],16.7+dh,2.3,deep,.24)
  }
 }
}
// Bake static details in the part's local space. The sharp model is needed
// during spin-down, so keep its draw count close to the fast rotor's.
function batchPart(part){
 part.updateWorldMatrix(true,true)
 const groups=new Map(),inverse=part.matrixWorld.clone().invert()
 part.traverse(o=>{
  if(!o.isMesh||o.material.map||o.material.transparent||!o.material.isShaderMaterial)return
  if(!groups.has(o.material))groups.set(o.material,[])
  groups.get(o.material).push(o)
 })
 for(const [mat,items] of groups){
  if(items.length<2)continue
  const xyz=[],normal=[],indices=[]
  for(const o of items){
   const g=o.geometry,base=xyz.length/3
   g.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,o.matrixWorld))
   for(const a of g.attributes.position.array)xyz.push(a)
   for(const a of g.attributes.normal.array)normal.push(a)
   if(g.index)for(const j of g.index.array)indices.push(base+j)
   else for(let j=0;j<g.attributes.position.count;j++)indices.push(base+j)
   o.removeFromParent();g.dispose()
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
  g.setIndex(indices)
  mesh(part,g,mat)
 }
}
export function top(i,s=specs[i]){
 const g=group(),blade=group(g),ratchet=group(g),bit=group(g)
 const {color,light,id,sku}=s.blade
 const rich=coat(color,.17),deep=coat(new T.Color(color).multiplyScalar(.2),.32),bright=coat(light,.13),rim=coat(color,.09)
 const ux=sku.startsWith('UX')
 const alloy=id==='PW'?coat(0xec1724,.74):silver,flank=id==='PW'?coat(0xb4081e,.78):steel
 lowerAssembly(ratchet,bit,s)
 const body=group(blade);body.position.y=s.offset*1000
 const shell=body
 radial(shell,[[5.7,18],[12,17.9],[16.8,17.8],[19.75,19.8],[20.1,21.7],[17.4,23.3],[12,22.8],[5.7,22.5],[5.7,18]],deep,48,false)
 ring(shell,flank,17.8,19,.59)
 for(let j=0;j<6;j++){
  let f=group(shell);f.rotation.y=j*TAU/6
  poly(f,[[6,-2],[11,-5],[15,-3.5],[16,2],[11,4],[6,2]],17.3,1.55,rich,.28)
  box(f,flank,12,17.22,0,3.8,.36,1.22)
 }
 cyl(shell,deep,20.3,16.8,19.2,3.9,24)
 cyl(shell,rich,20.6,20.2,22.7,3.3,24);ring(shell,rim,20,21,.55)
 radial(shell,[[18.8,23.4],[17.2,25.8],[14.3,26.4],[13,25.1],[11,26.4]],rich,24,false)
 for(let k=0;k<12;k++){
  let f=group(shell);f.rotation.y=-TAU*k/12;
  poly(f,[[12,-2.6],[17,-4.6],[19,-3],[18.6,1.6],[13.2,2.7]],25,.72,k%2?deep:rim)
  poly(f,[[13,1.2],[16,-.7],[18,-.1],[16,1]],25.85,.35,k%3?rich:bright)
 }
 cyl(shell,deep,12.7,13,26.3,2.35);cyl(shell,bright,11.1,12,28,1.55);ring(shell,rim,11.43,28.3,.69)
 ring(shell,bright,10.13,28.9,.56);badge(shell,s)
 let p=s.vertices.concat([s.vertices[0]]);
 // Chamfered, faceted zinc ring shares the collision contour.
 let strips=[[.8,21],[.939,20.1],[1,21.45],[1,25.65],[.965,27.35],[.888,28.4],[.795,28.1],[.759,26.4],[.76,22.4],[.8,21]];
 for(let j=1;j<strips.length;j++)
  surface(shell,strips.slice(j-1,j+1).map(([r,h])=>p.map(([x,z])=>[x*1000*r,h,z*1000*r])),[null,flank,polish,flank,alloy,alloy,alloy,polish,flank,flank][j])
 for(let k=0;k<3;k++){
  let f=group(shell);f.rotation.y=-TAU*k/3+PI/2
  poly(f,[[8.3,0],[15,-3.6],[19,-4.1],[20.2,2.8],[15.3,3.6],[10,1.25]],26.1,2.9,ux?rich:alloy,.48)
  poly(f,[[8.3,0],[14.4,-2.1],[18,-2.1],[15,1.9]],29,.47,ux?bright:polish)
  poly(f,[[9.3,0],[14.6,-.64],[15.5,.26],[14.7,.57]],29.57,.12,steel,.08)
  poly(f,[[10,0],[14.7,-.38],[14.5,.33]],29.81,.12,dark,.02)
 }
 for(let k=0;k<s.n;k++){
  let f=group(shell);f.rotation.y=-TAU*k/s.n
  if(id==="DS"){
   poly(f,[[21,-3.8],[23.85,-.4],[22,6.3],[17.85,13.3],[14.4,14.8],[18.54,7.9],[16.7,9.3],[19,3.6]],26.6,1.6,alloy,.3)
   surface(f,[[[23.98,28,-.25],[21.75,28.5,6.6],[16.75,28,14.1]],[[21.5,29.2,1],[19.25,29,6.1],[16.75,28.3,14.1]]],polish)
   poly(f,[[20,2],[19.92,5.9],[16.7,11.4],[19.15,5.45]],28.84,.19,steel,.03)
   poly(f,[[16,-9.6],[20.8,-5],[20.4,-2.4],[18.1,-5.5],[16.6,-6]],28,.6,polish)
  }else if(id==="HS"){
   for(let j=0;j<2;j++){
    let b=group(f);b.rotation.y=-j*.69-.16
    poly(b,[[18,-2],[21.8,-3.8],[21,2],[18,4.8]],28.27,.52,polish)
    poly(b,[[18.45,-1.3],[21,-2.5],[20.47,1.34],[18.5,3.2]],28.94,.08,black,.065)
   }
   surface(f,[[[22.9,26.7,-2],[23.25,27.55,4.6],[20.5,27.1,11.5],[15.3,26.9,16.5]],[[21.9,28.3,-1.3],[21.3,28.5,5.3],[19.1,28.5,11.6],[15.55,28.4,14.8]]],silver)
  }else{
   const cuts=id==='DB'?1:id==='US'?2:Math.min(3,Math.floor(7/s.n))
   const span=Math.min(1,3/s.n)
   for(let j=0;j<cuts;j++){
    const q=group(f);q.rotation.y=-j*.44
    const R=s.r*1000-(j?2.5:1.3)
    poly(q,[[15,-2],[R-.2,-2.4*span],[R,.1],[R-1.9,6.7*span],[16,8.8*span],[17.55,4*span]],27.2,1.35,alloy,.21)
    poly(q,[[17,-.9],[R-.8,-1.35],[R-2,1],[18.2,5*span]],28.68,.25,flank,.12)
    poly(q,[[17.7,-.28],[R-1.75,-.75],[18.4,2.6*span]],29,.18,j?polish:bright,.05)
   }
  }
 }
 for(const part of [blade,ratchet,bit])batchPart(part)
 g.userData={blade,ratchet,bit};return g
}
const base=[[ -146,-215],[146,-215],[222,-139],[222,177],[184,215],[121,215],[101,197],[-101,197],[-121,215],[-184,215],[-222,177],[-222,-139]]
function rim(g,shape,sections,m){
 const path=shape.concat([shape[0]])
 return surface(g,sections.map(([k,h])=>path.map(([x,z])=>[x*k,h,z*k])),m)
}
function tube(g,path,r,m,closed=true){
 let points=path.map(p=>v(...p)),curve=new T.CurvePath()
 for(let j=1;j<points.length;j++)curve.add(new T.LineCurve3(points[j-1],points[j]))
 if(closed)curve.add(new T.LineCurve3(points.at(-1),points[0]))
 return mesh(g,new T.TubeGeometry(curve,Math.max(200,path.length),r,6,closed),m)
}
const dishHeight=r=>stockFloor(r/1000)*1000
// The colored bead on the floor moves with the shoulder. Reuse the mesh,
// including its stock shading, when resizing or changing the center radius.
function shapeDish(info){
 const geo=info.dish.geometry,{position:p,color:colors}=geo.attributes
 const move=transition()*1000-105,color=new T.Color(),grad={},depth=grooveDepth()
 for(let j=0;j<=190;j++){
  const y=floor(j/1000)*1000,tint=band(j-move,info.inf)
  for(let i=j*225;i<(j+1)*225;i++){
   const h=depth?groove(p.getX(i)*arena.size/1000,p.getZ(i)*arena.size*arena.aspect/1000,grad):0
   p.setY(i,arena.pattern?y*arena.depth+1000*h:y)
   const b=info.luma[i]+tint
   color.setRGB(b*.988,b,info.inf?b*1.15:b*1.012,T.SRGBColorSpace)
   if(h){
    // Soft directional shading follows the actual slope of each bank.
    const relief=Math.max(0,-h/depth),light=Math.max(-.18,Math.min(.18,.19*(grad.x+.62*grad.z)))
    if(info.inf){
     color.r=Math.max(.006,color.r+light*.22-.012*relief)
     color.g=Math.max(.012,color.g+light*.62+.078*relief)
     color.b=Math.max(.022,color.b+light+.166*relief)
    }else{
     color.r+=light-.33*relief
     color.g+=light-.17*relief
     color.b+=light-.06*relief
    }
   }
   const polished=1-tractionAt(j/1000)
   if(polished>0){color.g+=.054*polished;color.b+=.072*polished;color.r*=1-.16*polished}
   colors.setXYZ(i,color.r,color.g,color.b)
  }
 }
 p.needsUpdate=colors.needsUpdate=true;geo.computeBoundingSphere()
 for(const m of info.mounts)if(m.band){
  m.radius=m.band+move
  const scale=m.radius/m.band
  m.obj.scale.set(scale,scale,1)
  m.y=dishHeight(m.radius)
 }
}
const band=(r,inf)=>inf?-.058*Math.exp(-pow((r-107)/1.6,2))+.12*Math.exp(-pow((r-105)/1,2)):-.14*Math.exp(-pow((r-107.7)/2.2,2))+.05*Math.exp(-pow((r-105.8)/1.45,2))
// Deform only the playing surface. The walls and pockets follow the
// outer lip, while the gear rack follows the floor beneath each tooth.
export function reshape(g,depth){
 for(const [part,object] of Object.entries(g.userData.guards)){
  const {scale,offset}=coverTransform(g.scale.x,part)
  object.scale.y=scale
  object.position.y=offset*1000
 }
 const info=g.userData,delta=depth-1,offset=delta*dishHeight(190)
 // The catch tray follows the shell even if scale changes at fixed depth.
 if(info.tray){
  const extension=frontWall(g.scale.x)*1000/g.scale.x-197
  info.tray.scale.z=1+extension/14
  info.tray.position.z=183*(1-info.tray.scale.z)
 }
 const key=[arena.pattern,arena.relief,arena.size,arena.aspect,arena.lining,arena.width].join()
 if(info.depth===depth&&info.center===arena.center&&info.patternKey===key)return
 if(arena.pattern||arena.lining<100||info.hadPattern||info.center!==arena.center)shapeDish(info)
 info.patternKey=key;info.hadPattern=!!arena.pattern||arena.lining<100
 info.center=arena.center
 info.depth=depth
 g.position.y=offset
 const drop=max(0,offset+1000*grooveDepth())
 info.skirt.visible=drop>0
 info.skirt.scale.y=max(1,drop+1)
 info.skirt.position.y=-10
 for(let item of info.fixed)item.obj.position.y=item.y-drop
 info.dish.scale.y=arena.pattern?1:depth;info.dish.position.y=-offset
 for(let item of info.mounts)item.obj.position.y=item.y+1000*liftAt(item.radius/1000,depth)-offset
 const data=info.teeth.userData
 data.lift=data.radii.map(r=>1000*liftAt(r/1000,depth))
 for(let {obj,stock,indices} of info.sections){
  const points=obj.geometry.attributes.position
  for(let i=0;i<points.count;i++)points.setY(i,stock[i]+data.lift[indices[i]]-offset)
  points.needsUpdate=true
  obj.geometry.computeVertexNormals();obj.geometry.computeBoundingSphere()
 }
}
function mount(g,obj,radius,ring=false){
 g.userData.mounts.push({obj,y:obj.position.y,radius,band:ring?radius:0})
}
function dish(g,inf=false){
 g.userData.inf=inf
 g.userData.fixed=(inf?[0]:[0,2]).map(i=>({obj:g.children[i],y:g.children[i].position.y}))
 g.userData.mounts=[];g.userData.sections=[]
 g.userData.skirt=rim(g,inf?[[-177,-247],[177,-247],[212,-216],[212,216],[177,247],[-177,247],[-212,216],[-212,-216]]:base,[[1,-1],[1,0]],inf?black:coat(0x8793aa,.24))
 let rows=[],luma=[]
 const segments=224
 for(let j=0;j<=190;j++){
  let row=[],r=j,h=dishHeight(r);
  for(let i=0;i<=segments;i++){
   let a=i*TAU/segments,x=r*cos(a),z=r*sin(a)
   row.push([x,h,z])
   let b=.915+.053*cos(a+2)*r/180-.135*pow(r/180,5)-.17*Math.exp(-pow((r-181)/5.1,2))
   b+=.054*Math.exp(-pow((x+z*.34+74)/27,2))+.025*Math.exp(-pow((x+z*.34+43)/7,2))
   if(z<-90&&abs(x)<75){let d=abs(x)<17?abs(z-cz*1000):abs(Math.hypot(abs(x)-cx*1000,z-cz*1000)-49);b-=.15*Math.exp(-pow(d/7,2))}
   let sheen=Math.exp(-pow((x-z*.76-52)/13,2))*.042+.118*Math.exp(-pow((r-160)/34,2))*(.65+.35*cos(5*a))
   if(inf)b=.095+b*.084+sheen+.135*Math.exp(-pow((x+z*.18+85)/33,2)-pow((z+94)/49,2))
   else b+=.019*cos(a-1)*r/175+.018*Math.exp(-pow((r-153)/3,2))
   luma.push(b)
  }rows.push(row)
 }
 let m=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true})
 let o=surface(g,rows,m,true);g.userData.dish=o;o.geometry.setAttribute('color',new T.Float32BufferAttribute(luma.length*3,3))
 g.userData.luma=Float32Array.from(luma)
 mount(g,ring(g,plain(0xf3f9ff,inf?.18:.57),106.65,dishHeight(106.65),.42,240),106.65,true)
 mount(g,ring(g,plain(0x717c8c,.25),109.7,dishHeight(109.7),.34,240),109.7,true)
 radial(g,[[190,dishHeight(190)],[192,30],[195,32],[198,30],[201,8],[202,-12]],inf?black:white,200)
}
function track(g,inf=false){
 let path=[]
 function arc(x,z,r,a,b,n){
  for(let j=0;j<n;j++){
   let ang=a+(b-a)*j/n;path.push([x+r*cos(ang),z+r*sin(ang),ang])
  }
 }
 if(inf){
  const pathEnd=infinityReturn,b=1000*pathEnd.b,c=1000*pathEnd.c,h=1000*pathEnd.h
  const half=1000*pathEnd.half,lip=1000*pathEnd.lip,tip=1000*pathEnd.tip
  arc(c,-h,b,-PI+trimAngle,-sweep,40)
  arc(0,0,182,-sweep,sweep,134)
  arc(c,h,b,sweep,PI-trimAngle,40)
  path.push([half,lip,PI-trimAngle])
  path.push([0,tip,PI/2])
  arc(-c,h,b,trimAngle,PI-sweep,40)
  arc(0,0,182,PI-sweep,PI+sweep,134)
  arc(-c,-h,b,PI+sweep,TAU-trimAngle,40)
  path.push([-half,-lip,TAU-trimAngle])
  path.push([0,-tip,-PI/2])
 }else{
  arc(cx*1000,cz*1000,49,-PI,-sweep,42)
  arc(0,0,rail*1000,-sweep,PI+sweep,354)
  arc(-cx*1000,cz*1000,49,PI+sweep,TAU,42)
  path.push([-cx*1000+49,cz*1000,TAU])
  for(let j=1;j<13;j++)path.push([(-cx*1000+49)*(1-j/6.5),cz*1000,-PI/2])
 }
 path.push(path[0])
 const green=coat(inf?0xff146e:0x7ddf14,.035),deep=coat(inf?0x9e023e:0x387a02,.045),glow=coat(inf?0xff70a4:0x9bef28,.07)
 // Taper the backing and the final teeth together. Avoid intersecting
 // strips where the two sides meet at a narrow return.
 function width(x,z){
  if(!inf||abs(z)<100)return 1
  return min(1,abs(x)/16)
 }
 // The cap converges to one vertex in all three dimensions. No end
 // plate, raised tooth or bevel may extend beyond that vertex.
 let row=(off,h)=>path.map(([x,z,a])=>{
  const d=off*width(x,z)
  return [x+cos(a)*d,dishHeight(Math.hypot(x,z))+(inf&&x===0?0:h),z+sin(a)*d]
 })
 let sections=[[-.1,-1],[0,8],[1,10],[8.5,10],[9.8,8.8],[10.2,0]]
 const radii=path.map(([x,z])=>Math.hypot(x,z)),heights=radii.map(dishHeight)
 for(let j=1;j<sections.length;j++){
  let obj=surface(g,sections.slice(j-1,j+1).map(p=>row(...p)),[null,deep,glow,green,glow,deep][j])
  const points=obj.geometry.attributes.position
  const stock=Float32Array.from({length:points.count},(_,i)=>points.getY(i))
  // Each non-indexed strip uses two triangles per path interval.
  const indices=Uint16Array.from(stock,(_,i)=>Math.floor(i/6)+[0,0,1,0,1,1][i%6])
  g.userData.sections.push({obj,stock,indices})
 }
 const tooth=new T.InstancedMesh(new T.BoxGeometry(3.2,8.7,1.66),green,path.length-1)
 path.slice(0,-1).forEach(([x,z,a],i)=>{
  const w=inf&&abs(x)<2?0:width(x,z)
  let tr=new T.Matrix4().makeRotationY(-a)
  // The smooth apex has no box tooth extending past it.
  tr.scale(w?v(w,1,min(1,w*4)):v(0,0,0))
  tr.setPosition(x-cos(a)*1.13*w,dishHeight(Math.hypot(x,z))+4.85,z-sin(a)*1.13*w);tooth.setMatrixAt(i,tr)
  if(w===1&&i%18===4)mount(g,box(g,deep,x+cos(a)*5,heights[i]+10.2,z+sin(a)*5,5,.42,1.25,a),radii[i])
 })
 g.add(tooth);g.userData.teeth=tooth
 tooth.userData.radii=radii
 tooth.userData.stock=tooth.instanceMatrix.array.slice()
 if(inf)return
 // Molded insert behind the redirecting section.
 const insert=group(g);mount(g,insert,170)
 poly(insert,[[-63,-175],[63,-175],[47,-166],[31,-157],[18,-116],[-18,-116],[-31,-157],[-47,-166]],27.5,1.1,green,.15)
 poly(insert,[[-24,-182],[24,-182],[15,-142],[-15,-142]],28.7,.24,white,.12)
}
function chamber(g,points,y){
 let hole=group(g);hole.position.y=y;
 poly(hole,points,0,.65,plain(0x626f81),.55)
 let mx=points.reduce((s,p)=>s+p[0],0)/points.length,mz=points.reduce((s,p)=>s+p[1],0)/points.length
 let inset=k=>points.map(([x,z])=>[mx+(x-mx)*k,mz+(z-mz)*k])
 poly(hole,inset(.91),.8,.2,plain(0x303b4c),.4)
 poly(hole,inset(.79),1.2,.2,plain(0x151e2d),.4)
 tube(hole,points.map(([x,z])=>[x,1.2,z]),1.4,white)
}
function lip(g,inf){
 let r=inf?154:159,y=inf?113:107
 let plastic=coat(0xcad5eb,.44,.075),edge=plain(0xe3f3ff,.52)
 let opening=g.userData.guards.lip=group(g);if(inf)opening.scale.z=1/1.15
 radial(opening,[[r,y-7],[r,y],[r+4,y+1],[r+10,y-2],[r+23,y-5]],plastic,180)
 ring(opening,edge,r,y,.93,200);ring(opening,plain(0x8092a7,.37),r+5,y,.63,200)
}
function infinityBowl(){
 let g=group(),glass=coat(0x9ba6bd,.47,.13),edge=coat(0xe1e7f3,.6,.37)
 let body=[[-177,-247],[177,-247],[212,-216],[212,216],[177,247],[-177,247],[-212,216],[-212,-216]]
 poly(g,body,-19,15,black,3)
 rim(g,body,[[1,-13],[1.005,-3],[.998,0],[.97,1],[.965,23],[.941,27],[.89,27]],dark)
 for(let j=0;j<body.length;j++){
  let a=body[j],b=body[(j+1)%body.length]
  let points=Array.from({length:25},(_,i)=>[a[0]+(b[0]-a[0])*i/24,a[1]+(b[1]-a[1])*i/24])
  surface(g,[points.map(([x,z])=>[x,22,z]),points.map(([x,z])=>{let k=191/Math.hypot(x,z);return [x*k,22,z*k]})],black)
 }
 dish(g,true);track(g,true)
 const guards=g.userData.guards={infinity:group(g),ends:group(g)}
 for(let sign of [-1,1]){
  let end=group(g);end.rotation.y=sign>0?0:PI
  const shield=group(guards.ends);shield.rotation.y=end.rotation.y
  for(let k of [-1,1]){
   chamber(end,[...overLip(true),[188,118],[189,191],[174,211],[121,211],[100,194]].map(([x,z])=>[k*x,z]),26)
   let f=group(end);f.position.set(k*188,33,193)
   box(f,dark,0,0,0,27,8,32);box(f,black,0,5,0,18,5,21)
   for(let m=-1;m<=1;m++)box(f,steel,m*4,8,0,.7,.8,11)
   let wall=[[75,180],[98,201],[99,224],[89,237]]
   tube(shield,wall.map(([x,z])=>[k*x,42,z]),1.5,edge,false)
   surface(shield,[wall.map(([x,z])=>[k*x,28,z]),wall.map(([x,z])=>[k*x,79,z-10])],glass)
  }
  chamber(end,[[-64,174],[64,174],[81,197],[81,222],[71,232],[-71,232],[-81,222],[-81,197]],29)
  for(let k=-3;k<=3;k++)box(end,dark,k*18,31.4,209,2,1,29)
  surface(shield,[[[-173,28,240],[173,28,240]],[[-164,64,215],[164,64,215]],[[-134,98,167],[134,98,167]],[[-90,104,126],[90,104,126]]],glass)
 }
 rim(guards.infinity,body,[[1,26],[1,59],[.94,87],[.81,102],[.74,105]],glass)
 for(let [k,y] of [[1,27],[1,59],[.94,87],[.81,102]])tube(guards.infinity,body.map(([x,z])=>[x*k,y,z*k]),1.45,edge)
 lip(g,true);return g
}
export function stadium(inf=false){
 if(inf)return infinityBowl()
 let g=group(),glass=coat(0xa2b8db,.41,.14),clear=coat(0xabbaD0,.62,.078),edge=coat(0xb2c0d4,.46,.52)
 poly(g,base,-22,16,coat(0x737f91,.36),2.1)
 rim(g,base,[[1.008,-13],[1.01,-6],[.994,-2],[.975,1],[.968,25],[.958,28],[.88,28]],white)
 poly(g,base,-6,3,coat(0xb1bdcd,.15),1.6)
 for(let j=0;j<base.length;j++){
  let a=base[j],b=base[(j+1)%base.length];
  let points=Array.from({length:25},(_,i)=>[a[0]+(b[0]-a[0])*i/24,a[1]+(b[1]-a[1])*i/24])
  surface(g,[points.map(([x,z])=>[x,23,z]),points.map(([x,z])=>{let k=193/Math.hypot(x,z);return [x*k,24,z*k]})],coat(0xafbacc,.13))
 }
 radial(g,[[182,12],[192,25],[196,29],[204,24],[208,22]],white,192)
 dish(g);track(g)
 const guard=group(g);g.userData.guards={xtreme:guard};lip(g,false)
 for(let k of [-1,1]){
  chamber(g,[...overLip(false),[194,113],[207,134],[207,167],[175,202],[126,202]].map(([x,z])=>[k*x,z]),27.3)
  let mount=group(g);mount.position.set(k*128,0,-178);mount.rotation.y=-k*.54
  box(mount,steel,0,29,0,33,4,21);box(mount,black,0,32,0,27,5,16)
  for(let z of [-4,0,4])box(mount,dark,0,35,z,22,1,1.2)
 }
 // Expose the catch bed above the circular trim instead of intersecting it.
 const tray=group(g);g.userData.tray=tray
 const bed=[[-88,183],[88,183],[99,197],[-99,197]]
 poly(tray,bed,-10,43,white,.35)
 chamber(tray,bed,33.2)
 let shroud=[[-137,-203],[137,-203],[211,-129],[211,164],[172,204],[115,204],[94,185],[-94,185],[-115,204],[-172,204],[-211,164],[-211,-129]]
 // Clear polycarbonate guard with three low gaps on the near side.
 for(let [a,b] of [[0,3],[5,6],[7,8],[10,12]]){
  let p=shroud.concat([shroud[0]]).slice(a,b+1)
  let layer=(s,y)=>p.map(([x,z])=>[x*s,y,z*s])
  surface(guard,[layer(1.03,22),layer(1.018,49),layer(.957,88),layer(.903,103)],glass)
  surface(guard,[layer(.903,103),layer(.87,106),layer(.82,107)],clear)
  tube(guard,layer(.904,103),1.55,edge,false);tube(guard,layer(.82,107),.93,light,false)
  tube(guard,layer(1.018,49),.85,edge,false)
  for(let [x,z] of [p[0],p.at(-1)])tube(guard,[[x*1.03,22,z*1.03],[x*1.018,49,z*1.018],[x*.957,88,z*.957],[x*.903,103,z*.903],[x*.82,107,z*.82]],1.3,edge,false)
 }
 for(let [k,y] of [[1,24],[1.007,29],[.977,31],[.951,32]])tube(g,base.map(([x,z])=>[k*x,y,k*z]),1.36,y==29?light:edge)
 for(let sign of [-1,1]){
  for(let [x,z,a] of [[186,182,.79],[187,-165,-.8]]){
   let f=group(g);f.position.set(sign*x,30,z);f.rotation.y=-sign*a
   box(f,edge,0,1,0,22,7,30);box(f,black,0,5,0,15,5,21);box(f,dark,0,7,0,11,2,14)
   for(let m=-1;m<=1;m++)box(f,steel,m*3,8.5,0,.7,.7,11)
  }
  for(let j=0;j<4;j++)box(g,edge,sign*207,27,j*23-49,15,3,2)
 }
 return g
}
export function shadow(){
 let c=document.createElement('canvas');c.width=c.height=128;let ctx=c.getContext('2d'),gr=ctx.createRadialGradient(64,64,0,64,64,64);for(let [s,a] of [[0,.71],[.38,.45],[.6,.21],[1,0]])gr.addColorStop(s,'rgba(13,23,41,'+a+')')
 ctx.fillStyle=gr;ctx.fillRect(0,0,128,128)
 let o=new T.Mesh(new T.PlaneGeometry(83,83,20,20),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false,side:T.DoubleSide}))
 o.rotation.x=-PI/2;return o
}
// Axisymmetric exposure approximation for the spinning assembly.
// A fast rotor sweeps each metal protrusion through a large arc in a single exposure.
export function spinning(i,s=specs[i]){
 let g=group(),accent=coat(s.blade.color,.13),light=coat(s.blade.light,.07),deep=coat(new T.Color(s.blade.color).multiplyScalar(.22),.25)
 const coatMetal=s.blade.id==='PW'?coat(0xe71b2a,.67):steel
 const lower=coat(s.bit.color,.1),hub=coat(s.rat.color,.12)
 let r=s.r*1000-.46
 const offset=s.offset*1000
 radial(g,[[s.tip*1000,0],[s.gear*1000,4],[s.gear*1000,10+s.bit.lift]],lower,48)
 if(s.bit.id==='DB')ring(g,lower,11.2,10.9,.8)
 radial(g,[[6,10+s.bit.lift],[15,14+s.bit.lift],[17,18+offset]],hub,48)
 let rotor=group(g);rotor.position.y=offset
 let parts=[

 [deep,[[16,18],[20,20],[20,24]]],
 [coatMetal,[[19,20],[r,21],[r,25.2]]],
 [polish,[[r,25.2],[r-.9,27.4],[20.8,28.3]]],
 [silver,[[20.8,28.3],[18,28.8],[17.5,26.9]]],
 [deep,[[17.5,26.9],[16,27.3],[14,27.45]]],
 [accent,[[14,27.45],[12,28.5],[10,29]]],
 [light,[[10,29],[9.2,29.25]]],
 [deep,[[9.2,29.25],[6.5,29.32]]],
 [accent,[[6.5,29.32],[0,29.4]]]]
 for(let [m,profile] of parts)radial(rotor,profile,m,48)
 ring(rotor,light,5.2,29.36,.28,40);ring(rotor,steel,19.8,28.53,.25,48)
 for(let j=0;j<s.n;j++){
  let f=group(rotor);f.rotation.y=j*TAU/s.n
  surface(f,[[[r+1,25.2,-.8],[r+.3,26,4],[r-2,26,9]],[[r-.4,27.6,-1],[r-.8,27.8,4],[r-2.9,27.7,9]]],silver)
 }
 return g
}

// Dispose only per-build resources. The common metal finishes are shared.
export function releaseModel(group){
 const shared=new Set([silver,steel,polish,dark,black,white,light])
 const used=new Set()
 group.traverse(o=>{
  if(!o.isMesh)return
  o.geometry.dispose()
  if(!shared.has(o.material))used.add(o.material)
 })
 for(const m of used){m.map?.dispose();m.dispose()}
}
