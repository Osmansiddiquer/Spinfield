import assert from 'node:assert/strict'
import {arena,configure,ground,stockFloor,make} from '../dist/physics.mjs'
import {rigidModel} from '../dist/rigid.mjs'
import {stadium,reshape} from '../dist/geometry.mjs'
import {coverContact} from '../dist/cover.mjs'
import {Vector3} from '../dist/three.module.min.js'
function heightRange(node){
 const attr=node.geometry.attributes.position,point=new Vector3()
 let lo=Infinity,hi=-Infinity
 for(let i=0;i<attr.count;i++){
  const y=point.fromBufferAttribute(attr,i).applyMatrix4(node.matrixWorld).y/1000
  lo=Math.min(lo,y);hi=Math.max(hi,y)
 }
 return [lo,hi]
}
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+' vs '+y)
function rising(x,y,z=0,vx=0,vz=0){
 const cfg={rpm:7200,tilt:0,tiltDir:90,height:0,down:0,x:1000*x,z:1000*z,bearing:0,speed:0}
 const s=make(0,cfg,()=>.5)
 rigidModel.init(s,cfg)
 s.y=y-ground(x,z);s.vy=2;s.vx=vx;s.vz=vz;s.touched=true
 const events=[]
 coverContact(s,.1,events)
 return {s,hit:events.some(e=>e[1]==='Cover')}
}
for(const inf of [false,true]){
 const bowl=stadium(inf)
 for(const [size,grade] of [[1,1],[6,1],[3.25,1],[6,0],[6,2.5],[1,1]]){
  configure(inf,size,0,grade)
  bowl.scale.set(size,1,size*arena.aspect)
  reshape(bowl,arena.depth)
  bowl.updateMatrixWorld(true)
  const guard=bowl.userData.guards,delta=(arena.depth-size)*stockFloor(.19)
  const [lip,top]=heightRange(guard.lip.children[0])
  near(lip,(inf?.106:.100)*size+delta)
  near(top,(inf?.114:.108)*size+delta)
  const wall=inf?guard.infinity:guard.xtreme
  const [base]=heightRange(wall.children[0])
  near(base,(inf?.026:.022)+(arena.depth-1)*stockFloor(.19))
  near(heightRange(wall.children[inf?0:1])[1],(inf?.105:.107)*size+delta)
  // Sweep an upright blade into a sloping wall halfway between two
  // rendered rows. A passive contact should reduce outward velocity.
  const middle=(node,y)=>node.localToWorld(new Vector3(0,y,0)).y/1000
  const wallX=(inf?.212*(1+.94):.211*(1.018+.957))*size/2
  const wallY=middle(wall,inf?73:68.5)-.024
  assert.ok(!rising(wallX-.04,wallY,0,2).hit)
  const side=rising(wallX-.02,wallY,0,2)
  assert.ok(side.hit&&side.s.vx<2)
  if(inf){
   const endY=middle(guard.ends,81)-.024
   const endZ=.191*size*arena.aspect
   for(const sign of [-1,1]){
    const end=rising(0,endY,sign*(endZ-.02),0,2*sign)
    assert.ok(end.hit&&end.s.vz*sign<2)
   }
  }
  const x=(inf?.154:.159)*size*Math.SQRT1_2
  const edge=rising(x,lip-.0299,x)
  assert.ok(edge.hit&&edge.s.vy<2)
  assert.ok(!rising(x,lip-.035,x).hit)
  const clear=rising(0,top+.04)
  assert.ok(!clear.hit&&clear.s.aboveCover&&!clear.s.out)
  if(size===6){
   const old=(inf?.106:.100)+(arena.depth-1)*stockFloor(.19)
   const free=rising(x,old-.0299,x)
   assert.ok(!free.s.aboveCover&&!free.hit&&free.s.vy===2)
  }
  console.log(inf?'Infinity':'Xtreme',size,grade,'lip underside / top mm',Math.round(lip*1000),Math.round(top*1000))
 }
}
