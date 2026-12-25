import {arena,rail,patterns,tractionAt,floor,groove,grooveDepth,grooveRadius,transition} from './physics.mjs'
import {floorReport} from './floor-report.mjs'

const $=id=>document.getElementById(id)
const percent=v=>+v.toFixed(2)+'%'
const mm=v=>+((v*1000).toFixed(2))+' mm'
const icons=['','M12 12Q5 12 6 5M12 12Q12 19 5 18M12 12Q19 12 18 19M12 12Q12 5 19 6']
const hints=[
 'An open bowl where Beys can orbit freely.',
 'Four rounded banks turn orbiting Beys toward a shared low point. Faster Beys can jump across.'
]
const blue='#6cbaff',mint='#69e6ce'
const field=document.createElement('canvas')
field.width=320;field.height=262
const pixels=field.getContext('2d'),map=pixels.createImageData(320,262)

// Use the same height and traction functions as a battle. The editor only
// changes the local surface. The base bowl profile stays fixed until Apply.
function draw(s,zoned){
 const ctx=$('floorMap').getContext('2d'),R=rail*s.size,A=s.aspect
 const rx=120/A,rz=120,depth=grooveDepth(s),grad={}
 const zone=zoned&&s.lining<100&&s.friction>0
 const edge=s.width/100
 for(let j=0,k=0;j<262;j++)for(let i=0;i<320;i++,k+=4){
  const x=(i+.5-160)/rx,z=(j+.5-131)/rz,r=Math.sqrt(x*x+z*z)
  if(r>1){map.data[k+3]=0;continue}
  const t=zone?(1-tractionAt(r*rail,s))/Math.max(1e-12,1-s.lining/100):0
  const base=24+32*r**4+9*r
  const h=depth?Math.max(0,-groove(R*x,R*z*A,grad,s)/depth):0
  const light=depth?Math.min(64,Math.max(-26,52*(grad.x+.62*grad.z))):0
  map.data[k]=base+6*t+20*h+light*.4
  map.data[k+1]=base+9+69*t+97*h+light
  map.data[k+2]=base+20+55*t+145*h+light
  map.data[k+3]=255
 }
 pixels.putImageData(map,0,0)
 ctx.setTransform(2,0,0,2,0,0);ctx.clearRect(0,0,320,262);ctx.drawImage(field,0,0)
 ctx.translate(160,131)
 function ring(f,c,w,dash=[]){
  ctx.beginPath();ctx.ellipse(0,0,rx*f,rz*f,0,0,Math.PI*2)
  ctx.strokeStyle=c;ctx.lineWidth=w;ctx.setLineDash(dash);ctx.stroke()
 }
 ring(1,'#505d6c',5);ring(1,'#aab8c7',1.4)
 if(zone)ring(edge,mint,1.7,[5,4])
 if(depth)ring(transition()/rail,'#ffffff90',1.3)
 ctx.setLineDash([4,4]);ctx.beginPath();ctx.moveTo(-rx,0);ctx.lineTo(rx,0)
 ctx.strokeStyle='#ffffff70';ctx.lineWidth=.8;ctx.stroke()
 ctx.beginPath();ctx.arc(0,0,2.4,0,2*Math.PI);ctx.fillStyle='#fff';ctx.fill()
 $('mapKey').innerHTML=[depth?'<span class="keyCut">Grooves</span>':'',zone?'<span class="keyZone">Smoother area</span>':'',!depth&&!zone?'Uniform friction':''].join('')
 $('floorMap').setAttribute('aria-label',(s.pattern?patterns[s.pattern]+'. ':'Smooth bowl. ')+(zone?'Smoother area extends '+s.width+'% of the way to the rail.':'Uniform friction.'))
 $('floorSize').textContent=depth?'Groove radius '+mm(grooveRadius(s)):Math.round(2*R*1000)+' mm across'
 const xMax=Math.max(.000001,s.depth*floor(rail),s.depth*floor(grooveRadius(s)/s.size)+1.6*depth)
 const y=h=>(6+55*(xMax-h)/(xMax+depth)).toFixed(2)
 let original='',cut=''
 for(let i=0;i<=328;i++){
  const x=(i/164-1)*R,b=s.depth*floor(Math.abs(x)/s.size)
  const prefix=(i?'L':'M')+(6+i)+' '
  original+=prefix+y(b)
  cut+=prefix+y(b+groove(x,0,null,s))
 }
 $('sideBase').setAttribute('d',original)
 $('sideCut').setAttribute('d',cut)
 $('sideFill').setAttribute('d',cut+'L334 70H6Z')
 $('floorSide').style.color=depth?blue:'#bdcbd8'
 $('floorSide').setAttribute('aria-label','Across the dashed center line. '+(depth?'Groove depth '+mm(depth):'Original bowl curve'))
}

export function floorEditor({open,close,slider,loadOrbit,replay,apply}){
 let s,stored
 const separate=$('separate'),inner=$('inner'),outer=$('floorOuter'),size=$('insertSize'),depth=$('cutDepth')
 const shapes=$('shapes')
 shapes.innerHTML=patterns.map((_,i)=>`<button><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" opacity=".45"/><path d="${icons[i]}"/></svg>${patterns[i]}</button>`).join('')
 const press=(button,on)=>button.setAttribute('aria-pressed',String(on))
 function showTests(on){
  $('floorTests').hidden=!on;$('floorEdit').hidden=on
  press($('editSurface'),!on);press($('seeTests'),on)
  $('floors').closest('dialog').scrollTop=0
 }
 function readout(input,value,id){
  $(id).textContent=value;input.setAttribute('aria-valuetext',value);slider(input)
 }
 function update(){
  const zone=separate.checked&&s.friction>0
  separate.disabled=!s.friction
  const center=s.lining*s.friction/100
  Array.from(shapes.children).forEach((b,i)=>press(b,i===s.pattern))
  $('shapeHint').textContent=s.pattern&&s.infinity?'Pointed rail tips and shallow banks keep dashes low. Try 6× Spiral Rally in Examples.':hints[s.pattern]
  $('cutControls').hidden=!s.pattern
  depth.value=s.relief
  readout(depth,mm(grooveDepth(s)),'depthMM')
  $('outerLabel').textContent=zone?'Outer friction':'Entire floor'
  outer.value=s.friction;readout(outer,percent(s.friction),'outerPct')
  $('zoneControls').hidden=!zone
  if(zone){
   inner.max=s.friction;inner.value=center;size.value=s.width
   readout(inner,percent(center),'innerPct')
   readout(size,Math.round(s.width*10*rail*s.size)+' mm · '+s.width+'% to rail','insertPct')
  }
  $('materialNote').textContent=!s.friction?'At zero friction the whole floor is frictionless. Raise it to use a smoother center.':
   zone&&s.lining===100?'Both areas have equal friction. Lower center friction to create a smoother area.':
   zone?'100% is stock friction. Grip blends into the outer floor over the last fifth of the marked radius.':
   '100% is stock friction. A smoother center lets tips slide farther with less steering from tilt.'
  draw(s,zone)
 }
 $('floorOpen').onclick=()=>{
  s={...arena};stored=null;separate.checked=s.lining<100&&s.friction>0
  $('floorContext').textContent=(s.infinity?'Infinity':'Xtreme')+' · '+s.size.toFixed(2)+'× size · '+s.grade.toFixed(2)+'× steepness · '+s.bounce+'% bounce'
  $('floorAction').textContent=replay()?'Replays the same launches.':'Keeps your launch settings.'
  showTests(false);update();open()
 }
 $('editSurface').onclick=()=>showTests(false)
 $('seeTests').onclick=()=>showTests(true)
 Array.from(shapes.children).forEach((b,i)=>b.onclick=()=>{if(i&&!s.pattern&&s.infinity&&s.relief===4)s.relief=1;s.pattern=i;update()})
 depth.oninput=()=>{s.relief=+depth.value;update()}
 separate.onchange=()=>{
  if(separate.checked){
   s.lining=stored?Math.min(100,stored.center*100/s.friction):20
   s.width=stored?.width??80
  }else{
   stored={center:s.friction*s.lining/100,width:s.width};s.lining=100
  }
  update()
 }
 outer.oninput=()=>{
  const center=s.lining*s.friction/100
  s.friction=+outer.value
  if(!s.friction)separate.checked=false
  s.lining=separate.checked?Math.min(100,100*center/s.friction):100
  update()
 }
 inner.oninput=()=>{s.lining=Math.min(100,Math.round(100*(+inner.value))/s.friction);update()}
 size.oninput=()=>{s.width=+size.value;update()}
 $('flatCut').onclick=()=>{
  Object.assign(s,{pattern:0,relief:4,lining:100,width:100,friction:100})
  separate.checked=false;stored=null;update()
 }
 $('cancelFloor').onclick=close
 $('applyCut').onclick=()=>{close();apply(s)}
 $('orbitResults').innerHTML=floorReport()
 document.querySelectorAll('[data-bout]').forEach(el=>el.onclick=()=>loadOrbit(+el.dataset.bout))
}
