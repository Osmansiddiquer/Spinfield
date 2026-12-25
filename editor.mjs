import * as T from './three.module.min.js'
import {blades,bits,rats,resolve,defaults} from './catalog.mjs'
import {top,releaseModel} from './geometry.mjs'
const $=id=>document.getElementById(id)
const storageKey='spinfield.parts.1'
const rosterKey='spinfield.roster.1'
export function savedPair(simple=false){
 try{
  let keys=JSON.parse(localStorage.getItem(simple?rosterKey:storageKey))
  if(Array.isArray(keys)&&keys.length===2&&keys.every(k=>simple?resolve(k).stock:resolve(k)))return keys
 }catch{}
 return defaults.slice()
}

export function editor(renderer,apply,redraw){
 const modal=$('workshop'),viewer=$('bench'),scene=new T.Scene(),cam=new T.PerspectiveCamera(28,1,1,800)
 const slots=[$('bladePick'),$('ratPick'),$('bitPick')],stock=$('stockPick')
 let simple=false,player=0,keys,model,view=0,rotation=.52,pitch=.32,zoom=1,pointer
 const names=['blade','ratchet','bit']
 const angles=[.32,.75,.94,-.65,-.42]
 const modes=[...$('partsView').children]
 const players=[...$('whichPlayer').children]
 const fixed=n=>n.toFixed(2)+' g'
 const text=(id,val)=>$(id).textContent=val
 for(const b of blades)stock.add(new Option(b.sku+'  ·  '+b.name+' '+resolve(b.key).code,b.key))
 for(const [j,items] of [blades,rats,bits].entries()){
  for(const part of items)slots[j].add(new Option([part.name||part.id,part.id,part.name+' ('+part.id+')'][j],part.id))
  slots[j].onchange=()=>{keys[player]=slots.map(el=>el.value).join('/');if(view>1)setMode(2+j);refresh()}
 }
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
  const {blade,ratchet,bit}=model.userData
  for(const [j,obj] of [blade,ratchet,bit].entries()){
   obj.visible=view<2||j===view-2
   obj.position.y=view===0?[18,0,-26][j]:0
  }
  const mid=[12,17,24,15,10][view],dist=[183,126,121,93,65][view]*Math.max(1,h/w*.96)/zoom
  cam.aspect=w/h;cam.updateProjectionMatrix()
  cam.position.set(0,mid+dist*Math.sin(pitch),dist*Math.cos(pitch));cam.lookAt(0,mid,0)
  renderer.render(scene,cam)
  viewer.getContext('2d').drawImage(renderer.domElement,0,0)
 }
 function setMode(i){
  view=i;rotation=.52;pitch=angles[i];zoom=1
  modes.forEach((el,j)=>el.setAttribute('aria-pressed',i===j))
 }
 function refresh(){
  const s=resolve(keys[player]),{blade,bit,rat}=s
  if(model){scene.remove(model);releaseModel(model)}
  model=top(player,s);scene.add(model)
  if(simple)roster.forEach((b,i)=>b.setAttribute('aria-pressed',s.key===blades[i].key))
  stock.value=s.stock?s.key:''
  const ids=s.key.split('/')
  slots.forEach((el,i)=>{
   el.value=ids[i]
   const part=[blade,rat,bit][i],row=el.closest('label')
   row.querySelector('b').textContent=fixed(part.g)
   row.style.setProperty('--part','#'+part.color.toString(16).padStart(6,'0'))
  })
  players.forEach((el,j)=>{
   el.setAttribute('aria-pressed',player===j)
   el.querySelector('span').textContent=resolve(keys[j]).name
  })
  text('benchTitle',s.name)
  text('benchCode',s.code)
  text('benchMeta',(s.stock?blade.sku:'Custom')+'   /   '+bit.type+'   /   Right spin')
  text('totalMass',fixed(s.mass*1000))
  text('bladeWidth',(s.r*2000).toFixed(1)+' mm')
  text('stackHeight',(s.offset>0?'+':'')+Math.round(s.offset*1000)+' mm')
  text('inertia',(s.I*1e7).toFixed(1)+' g·cm²')
  text('bladeInfo',blade.note)
  text('ratInfo',rat.lobes+' '+(rat.lobes===1?'lobe':'lobes')+' · '+rat.h+' mm height · '+(rat.h===6?'Low':rat.h===7?'Mid':'High')+' profile')
  text('bitInfo',bit.note)
  $('benchWrap').style.setProperty('--tint','#'+blade.color.toString(16).padStart(6,'0'))
  draw()
 }
 stock.onchange=()=>{if(stock.value){keys[player]=stock.value;refresh()}}
 players.forEach((el,i)=>el.onclick=()=>{player=i;refresh()})
 modes.forEach((el,j)=>el.onclick=()=>{setMode(j);draw()})
 $('swapParts').onclick=()=>{keys.reverse();refresh()}
 $('restorePart').onclick=()=>{keys[player]=resolve(keys[player]).blade.key;refresh()}
 $('applyParts').onclick=()=>{
  try{localStorage.setItem(simple?rosterKey:storageKey,JSON.stringify(keys))}catch{}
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
 viewer.ondblclick=()=>{setMode(view);draw()}
 new ResizeObserver(draw).observe(viewer)
 return (i,pair,playerMode=false)=>{
  simple=playerMode
  text('editTitle',simple?'Choose Bey':'Bey editor')
  text('applyParts',simple?'Use Beys':'Apply both')
  player=i;keys=pair.map(s=>s.key)
  setMode(simple?1:0);modal.showModal();modal.scrollTop=0;refresh()
 }
}
