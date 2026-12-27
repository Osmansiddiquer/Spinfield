// Read the same local-space triangles used by the detailed renderer.
// The badge texture has no bearing on support. Skip its canvas drawing.
import {top,releaseModel} from '../dist/geometry.mjs'
import {blades,rats,resolve} from '../dist/catalog.mjs'
globalThis.document={createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>{}})})}
globalThis.Path2D=class {}
export function vertices(build){
 const spec=resolve(build),m=top(0,spec)
 m.updateMatrixWorld()
 const out={}
 for(const name of ['blade','ratchet']){
  const points=new Map(),offset=name==='blade'?1000*spec.offset:spec.bit.lift
  m.userData[name].traverse(o=>{
   if(!o.isMesh)return
   const p=o.geometry.attributes.position.clone().applyMatrix4(o.matrixWorld)
   for(let i=0;i<p.count;i++){
    const v=[p.getX(i),p.getY(i)-offset,p.getZ(i)].map(x=>Math.round(1000*x))
    points.set(v.join(),v)
   }
  })
  out[name]=[...points.values()]
 }
 releaseModel(m)
 return out
}
if(process.argv.includes('--export')){
 const mesh={}
 for(const b of blades)mesh[b.id]=vertices(b.key).blade
 for(const r of rats)mesh[r.id]=vertices('DS/'+r.id+'/F').ratchet
 console.log(JSON.stringify(mesh))
}
