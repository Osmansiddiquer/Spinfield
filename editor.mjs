import * as T from './three.module.min.js'
import {blades,resolve,defaults} from './catalog.mjs'
import {top,releaseModel} from './geometry.mjs'
const $=id=>document.getElementById(id)
const rosterKey='spinfield.roster.1'
export function savedPair(){
 try{
  let keys=JSON.parse(localStorage.getItem(rosterKey))
  if(Array.isArray(keys)&&keys.length===2&&keys.every(k=>resolve(k).stock))return keys
 }catch{}
 return defaults.slice()
}

export function editor(renderer,apply,redraw){
 const modal=$('workshop'),viewer=$('bench'),scene=new T.Scene(),cam=new T.PerspectiveCamera(28,1,1,800)
 let player=0,keys,model,rotation=.52,pitch=.32,zoom=1,pointer
 const players=[...$('whichPlayer').children]
 const text=(id,val)=>$(id).textContent=val
 const roster=blades.map(b=>{
  const s=resolve(b.key),btn=document.createElement('button')
  btn.style.setProperty('--blade','#'+b.color.toString(16).padStart(6,'0'))
  btn.innerHTML='<strong>'+b.name+'</strong><span>'+s.code+' · '+s.bit.type+'</span>'
  btn.onclick=()=>{keys[player]=b.key;refresh()}
  $('playerRoster').append(btn)
  return btn
 })
 function draw(){
  if(!modal.open||!model)return
  const w=viewer.clientWidth,h=viewer.clientHeight
  if(!w||!h)return
  const scale=Math.min(2,window.devicePixelRatio||1)
  viewer.width=Math.round(w*scale);viewer.height=Math.round(h*scale)
  renderer.setSize(viewer.width,viewer.height,false)
  model.rotation.y=rotation
  const mid=17,dist=126*Math.max(1,h/w*.96)/zoom
  cam.aspect=w/h;cam.updateProjectionMatrix()
  cam.position.set(0,mid+dist*Math.sin(pitch),dist*Math.cos(pitch));cam.lookAt(0,mid,0)
  renderer.render(scene,cam)
  viewer.getContext('2d').drawImage(renderer.domElement,0,0)
 }
 function resetView(){
  rotation=.52;pitch=.75;zoom=1
 }
 function refresh(){
  const s=resolve(keys[player]),{blade,bit}=s
  if(model){scene.remove(model);releaseModel(model)}
  model=top(player,s);scene.add(model)
  roster.forEach((b,i)=>b.setAttribute('aria-pressed',s.key===blades[i].key))
  players.forEach((el,j)=>{
   el.setAttribute('aria-pressed',player===j)
   el.querySelector('span').textContent=resolve(keys[j]).name
  })
  text('benchTitle',s.name)
  text('benchCode',s.code)
  text('benchMeta',(s.stock?blade.sku:'Custom')+'   /   '+bit.type+'   /   Right spin')
  $('benchWrap').style.setProperty('--tint','#'+blade.color.toString(16).padStart(6,'0'))
  draw()
 }
 players.forEach((el,i)=>el.onclick=()=>{player=i;refresh()})
 $('swapParts').onclick=()=>{keys.reverse();refresh()}
 $('applyParts').onclick=()=>{
  try{localStorage.setItem(rosterKey,JSON.stringify(keys))}catch{}
  modal.close();apply(keys)
 }
 $('cancelParts').onclick=$('closeParts').onclick=()=>modal.close()
 modal.onclose=()=>{if(model){scene.remove(model);releaseModel(model);model=null}redraw()}
 viewer.onpointerdown=e=>{pointer=e;viewer.setPointerCapture(e.pointerId)}
 viewer.onpointermove=e=>{
  if(!pointer)return
  rotation+=(e.clientX-pointer.clientX)*.012
  pitch=Math.max(-1.57,Math.min(1.57,pitch+(e.clientY-pointer.clientY)*.011))
  pointer=e;draw()
 }
 viewer.onlostpointercapture=()=>pointer=null
 viewer.onwheel=e=>{e.preventDefault();zoom=Math.max(.72,Math.min(2.5,zoom*Math.exp(-e.deltaY*.001)));draw()}
 viewer.ondblclick=()=>{resetView();draw()}
 new ResizeObserver(draw).observe(viewer)
 return (i,pair)=>{
  player=i;keys=pair.map(s=>s.key)
  resetView();modal.showModal();modal.scrollTop=0;refresh()
 }
}
