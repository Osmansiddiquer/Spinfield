import {gameHistory} from './history.mjs?live=17'
import {reproduce} from './records.mjs'
import {highlight,broadcast} from './highlight.mjs?live=17'
import {initFriend} from './friend.mjs?live=17'
import {rollPose,rimHeight} from './roll.mjs'
import {finishSeconds,frameTime} from './physics.mjs'
import {rigidBattle} from './rigid.mjs'
import {randomPair,planLaunch,readLaunch} from './opponent.mjs?live=14'
import {battleSound} from './sound.mjs'
import {editor,savedPair} from './editor.mjs'
import {defaults as stockKeys,resolve} from './catalog.mjs'
import {nominalHeight} from './trials.mjs'
import {catchPose,winnerPose,burstMotion,piecePose} from './finish.mjs'
import {setupBatch} from './batch.mjs'
import {releaseFor,hardHit} from './trials.mjs'
import * as T from './three.module.min.js'
import {patterns,groove,grooveDepth,simulate,startBattle,playerMaxRPM,playerMaxHeight,lean,fps,TAU,floor,stockFloor,stockCenter,transition,stride,configure,arena,ground,joint,racks,dashPreset,rail,slope,score} from './physics.mjs'
import {stadium,top,shadow,spinning,reshape,releaseModel} from './geometry.mjs'
const $=s=>document.querySelector(s), all=s=>Array.from(document.querySelectorAll(s))
const scene=new T.Scene(),cam=new T.PerspectiveCamera(30,1,2,60000), area=$('#viewport'), launch=$('#launch'), scrub=$('#position'),dialog=$('dialog'),viewer=$('#viewer'),msg=$('#feedback')
const colors=['#43adff','#ff575d'], nums=n=>Math.round(n).toLocaleString('en-US')
const {sin,cos,min,max,hypot,PI}=Math,clamp=(x,l=0,h=1)=>min(h,max(l,x)), mix=(a,b,t)=>a+(b-a)*t;
let renderer
try{renderer=new T.WebGLRenderer({canvas:$('#scene'),antialias:true,alpha:true})}
catch(e){$('#loading').textContent='Enable WebGL 2 to display the stadium.';throw e}
let friend
let bout=null,playing=false,now=0,rate=.5,mode=0,zoom=1,angle=0,pitch=.935,last=0,trails=true,draw=true,inspecting=-1
function slider(s){s.style.setProperty('--p',100*(+s.value-s.min)/(s.max-s.min)+'%')}
const audio=battleSound(area,cam,slider)
let placing=false, before=null
const defaults=[{x:-96,z:18,tiltDir:270,bearing:208,speed:.38,height:14,down:.25},{x:98,z:-43,tiltDir:90,bearing:20,speed:.22,height:14,down:.25}]
let simple=!location.hash||['#player','#simple'].includes(location.hash)
document.body.classList.toggle('player',simple)
const specs=(simple?randomPair():savedOrDemo()).map(resolve)
function savedOrDemo(){return ['#lab','#guide','#sweep','#narrow','#editor','#drop','#infinity-large','#xtreme-large'].includes(location.hash)?savedPair():stockKeys}
const pos=defaults.map(c=>({...c,autoHeight:true}))
const heightLabel=h=>h<305?h+' mm':(h/304.8).toFixed(2)+' ft'

const axes=[['x','X position',-151,151,1,' mm'],['z','Z position',-151,151,1,' mm'],['bearing','Launch direction',0,359,1,'°'],['tiltDir','Tilt direction',0,359,1,'°'],['speed','Horizontal speed',0,3,.01,' m/s'],['height','Release height',0,playerMaxHeight,.2,' mm'],['down','Downward speed',0,2,.05,' m/s']]
let maxLaunchRPM=simple?playerMaxRPM:16000
const panes=all('aside')
panes.forEach((p,i)=>{
 p.innerHTML=`<div class="idline"><strong>P${i+1}</strong><span>${specs[i].bit.type}</span><button class="editBuild" aria-label="Edit P${i+1} Bey">Edit Bey</button></div>
 <button class="portrait" title="Inspect ${specs[i].name}" aria-label="Inspect ${specs[i].name}"><canvas width="500" height="500"></canvas><svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="7.5"/><path d="m16 16 5 5M10 7v6M7 10h6"/></svg></button>
 <h1>${specs[i].name}</h1>
 <div class="spec"><b>${specs[i].code}</b><span></span><span class="mass">${(specs[i].mass*1000).toFixed(2)} g</span></div>
 <div class="settings setup">
 <div class="rpmField"><div><label for="rpm${i}">Launch RPM</label><input id="rpm${i}" class="typed" aria-label="P${i+1} exact launch RPM" inputmode="numeric" autocomplete="off" title="Launch speed up to 8,500 RPM"></div><input aria-label="${specs[i].name} launch RPM" type="range" min="1500" max="${maxLaunchRPM}" value="${i?8000:8500}" step="100"></div>
 <label><div>Launch tilt <output></output></div><input aria-label="${specs[i].name} launch tilt" type="range" min="0" max="30" value="${i?6:10}"></label>
 <label class="leanControl" title="Where the blade leans. 0° is the far side, 90° right, 180° near, 270° left."><div>Tilt direction <output></output></div><input aria-label="${specs[i].name} tilt direction" type="range" min="0" max="359" value="${pos[i].tiltDir}" step="1"></label>
 <label><div>Release speed <output></output></div><input aria-label="${specs[i].name} horizontal speed" type="range" min="0" max="3" step=".01" value="${pos[i].speed}"></label>
 <button class="place"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7.5"/><path d="M12 1v6m0 10v6M1 12h6m10 0h6"/><circle cx="12" cy="12" r="1"/></svg>Placement &amp; aim</button></div>
 <div class="settings live" hidden><div class="measurement">Spin RPM<b></b></div><div class="measurement veloc">Speed<b></b><div class="ticks"></div></div><div class="measurement" title="Largest opening angle so far. The lock releases at 25°.">Peak twist<b></b></div><div class="measurement" title="Forward catches out of rail encounters">Rail catches<b></b></div></div>`
 const entry=p.querySelector('.typed'),rpmBar=p.querySelector('input[type=range]')
 const read=()=>Number(entry.value.replace(/[, ]/g,''))
 const valid=()=>Number.isSafeInteger(read())&&read()>0
 const showRPM=(value)=>{
  if(simple)value=min(value,playerMaxRPM)
  entry.dataset.rpm=value;entry.value=nums(value)
  entry.classList.toggle('beyond',value<+rpmBar.min||value>maxLaunchRPM)
  entry.setAttribute('aria-invalid','false')
  rpmBar.value=value;slider(rpmBar);draw=true
 }
 p.setRPM=showRPM
 entry.onfocus=()=>{entry.value=entry.dataset.rpm;entry.select()}
 entry.oninput=()=>{
  if(simple&&valid()&&read()>playerMaxRPM)entry.value=String(playerMaxRPM)
  entry.setAttribute('aria-invalid',String(!valid()))
  if(valid()){rpmBar.value=read();slider(rpmBar)}
 }
 entry.onblur=()=>showRPM(valid()?read():+entry.dataset.rpm)
 entry.onkeydown=e=>{
  e.stopPropagation()
  if(e.key==='Escape'){entry.value=entry.dataset.rpm;entry.blur()}
  if(e.key==='Enter'){e.preventDefault();if(valid())entry.blur();else entry.select()}
 }
 p.querySelectorAll('input[type=range]').forEach((s,k)=>{s.oninput=()=>{if(k===0){showRPM(+s.value);return}slider(s);if(k===2)pos[i].tiltDir=+s.value;if(k===3)pos[i].speed=+s.value;s.parentNode.querySelector('output').textContent=k===3?(+s.value).toFixed(2)+' m/s':k?s.value+'°':nums(s.value);if(k===2)s.parentNode.style.setProperty('--dir',s.value+'deg');draw=true};s.oninput()})
 p.insertAdjacentHTML('beforeend','<div class="settings fine" hidden>'+axes.map(([key,name,l,h,step,unit])=>`<label><div>${name} <output></output></div><input aria-label="${specs[i].name} ${name}" data-k="${key}" min="${l}" max="${h}" step="${step}" type="range"></label>`).join('')+'</div>')
 p.querySelector('.fine').insertAdjacentHTML('beforeend','<button class="autoH" aria-pressed="true">Scale release height</button>')
 p.querySelector('.autoH').onclick=()=>{pos[i].autoHeight=!pos[i].autoHeight;if(pos[i].autoHeight)pos[i].height=nominalHeight(arena.size);sync()}
 p.querySelectorAll('.fine input').forEach(el=>el.oninput=()=>{
  let k=el.dataset.k
  if(k==='x'||k==='z')place(i,k==='x'?+el.value:pos[i].x,k==='z'?+el.value:pos[i].z)
  else pos[i][k]=+el.value
  if(k==="height")pos[i].autoHeight=false
  sync()
 })
 p.querySelector('.place').onclick=edit
 p.querySelector('.portrait').onclick=()=>open(i)
})
const getConfig=()=>panes.map((p,i)=>{let [,tilt]=p.querySelectorAll('.setup input[type=range]');return {...pos[i],build:specs[i].key,rpm:+p.querySelector('.typed').dataset.rpm,tilt:+tilt.value}})
const tops=specs.map((s,i)=>top(i,s)),icons=tops.map(cloneModel),shadows=[shadow(),shadow()]
function cloneModel(g){const u=g.userData;g.userData={};const clone=g.clone();g.userData=u;return clone}
const mini=new T.Scene(),miniCam=new T.PerspectiveCamera(27,1,1,700)
let miniPitch=.75,miniAngle=0
function paintIcon(i,w,h){
 const o=icons[i];mini.add(o);renderer.setSize(w,h,false)
 let d=110/max(.35,min(1,w/h))
 miniCam.aspect=w/h;miniCam.updateProjectionMatrix()
 miniCam.position.set(0,17+sin(miniPitch)*d,cos(miniPitch)*d);miniCam.lookAt(0,17,0)
 o.rotation.y=miniAngle;renderer.render(mini,miniCam);mini.remove(o)
}
for(let i=0;i<2;i++){
 miniAngle=i?-.28:.33;miniPitch=.83;
 paintIcon(i,500,500);panes[i].querySelector('canvas').getContext('2d').drawImage(renderer.domElement,0,0)
}
const spins=specs.map((s,i)=>spinning(i,s))
const bowls=[stadium(),null];let bowl=bowls[0]
const halos=colors.map(color=>new T.Mesh(new T.RingGeometry(1,1.096,64),new T.MeshBasicMaterial({color,side:T.DoubleSide,transparent:true,opacity:.93,depthTest:false})))
scene.add(bowl,...tops,...shadows,...spins,...halos)
function usePair(keys){
 keys.forEach((k,i)=>{
  if(k===specs[i].key)return
  const p=panes[i],s=specs[i]=resolve(k)
  scene.remove(tops[i],spins[i]);releaseModel(tops[i]);releaseModel(spins[i])
  tops[i]=top(i,s);icons[i]=cloneModel(tops[i]);spins[i]=spinning(i,s)
  scene.add(tops[i],spins[i])
  p.querySelector('h1').textContent=s.name
  p.querySelector('.idline span').textContent=s.bit.type
  p.querySelector('.spec b').textContent=s.code
  p.querySelector('.spec').lastChild.textContent=(s.mass*1000).toFixed(2)+' g'
  p.querySelector('.portrait').title='Inspect '+s.name
  p.querySelector('.portrait').setAttribute('aria-label','Inspect '+s.name)
  p.querySelectorAll('input[type=range]').forEach(input=>input.setAttribute('aria-label',s.name+' '+(input.closest('label')?.querySelector('div').firstChild.textContent.trim()||'launch RPM')))
  miniAngle=i?-.28:.33;miniPitch=.83;paintIcon(i,500,500)
  const c=p.querySelector('canvas').getContext('2d');c.clearRect(0,0,500,500);c.drawImage(renderer.domElement,0,0)
 })
 draw=true
}
const openEditor=editor(renderer,selectBeys,()=>{draw=true})
panes.forEach((p,i)=>p.querySelector('.editBuild').onclick=()=>{if(friend?.locked||friend?.hidden(i))return;if(playing)toggle();openEditor(i,specs,simple)})
let endRound=null
let demo=false,looping=false
const loop=$('#loop')
const scale=$('#scale'),grade=$('#grade'),center=$('#centerRadius'),bounce=$('#bounce'),friction=$('#friction')
let lining=100,insertWidth=100,pattern=0,depthPct=4
let anchors=null,preview=null
function rememberPositions(){
 anchors=pos.map(p=>[p.x/arena.size,p.z/(arena.size*arena.aspect)])
}
function resizedPositions(){
 const {size:S,aspect:A}=arena
 let target=anchors.map(([x,z])=>[Math.round(x*S),Math.round(z*S*A)])
 if(!cpu&&!friend?.active&&hypot(target[0][0]-target[1][0],target[0][1]-target[1][1])<58){
  // Give the top nearer the center room by shifting it toward the center
  // or continuing past it. Keep both launches within the bowl.
  let i=hypot(...target[0])>=hypot(...target[1])?0:1
  let [x,z]=target[i],r=hypot(x,z)||1
  target[1-i]=[Math.round(x-60*x/r),Math.round(z-60*z/r)]
 }
 target.forEach(([x,z],i)=>{
  pos[i].x=x;pos[i].z=z
  if(pos[i].autoHeight)pos[i].height=nominalHeight(S)
  for(const k of ['x','z']){
   const el=panes[i].querySelector('[data-k="'+k+'"]'),limit=Math.round(151*S*(k==='z'?A:1))
   el.min=-limit;el.max=limit
  }
 })
}
const factor=x=>x.toFixed(2)+'×'
const sectionY=(r,k,fn)=>37-78*(k*fn(r)+(fn===floor&&arena.pattern?groove(r*arena.size,0)/arena.size:0))/rail
const profile=(k,fn=floor)=>Array.from({length:365},(_,j)=>{
 const y=sectionY(rail*Math.abs((j-182)/182),k,fn)
 return (j?'L':'M')+(80+78*(j-182)/182).toFixed(2)+' '+y.toFixed(3)
}).join(' ')
function displayShape(){
 const {infinity:inf,size:S,grade:G,depth:D}=arena
 const key=inf?1:0
 if(!bowls[key])bowls[key]=stadium(true)
 if(bowl!==bowls[key]){scene.remove(bowl);bowl=bowls[key];scene.add(bowl)}
 const zoned=arena.lining<100&&arena.friction>0
 $('#floorOpen').textContent=arena.pattern?'Edit spiral':'Edit floor'
 $('#frictionLabel').textContent=zoned?'Outer friction':'Friction'
 $('#floorOpen').title=patterns[arena.pattern]+' · '+(zoned?(arena.friction*arena.lining/100).toFixed(1)+'% center friction':'Uniform friction')
 $('#floorOpen').classList.toggle('modified',zoned||!!arena.pattern)
 $('#sizeValue').textContent=factor(S);$('#gradeValue').textContent=factor(G)
 const radius=transition(),pct=arena.center+'%',mm=(radius*S*1000).toFixed(0)+' mm'
 $('#centerValue').textContent=pct
 $('#centerMM').textContent=mm
 center.setAttribute('aria-valuetext',pct+' of side radius, '+mm)
 slider(scale);slider(grade);slider(center)
 for(const el of [bounce,friction]){
  slider(el);$('#'+el.id+'Value').textContent=el.value+'%'
  el.setAttribute('aria-valuetext',el.value+'%')
 }
 bounce.title='A vertical drop on a flat floor recovers about '+((+bounce.value)**2/100).toFixed(1)+'% of its height'
 all('#sectionView circle').forEach((dot,i)=>{
  dot.setAttribute('cx',80+(i?1:-1)*78*radius/rail)
  dot.setAttribute('cy',sectionY(radius,G,floor))
 })
 $('#sectionView svg').setAttribute('viewBox','0 0 160 '+(40+78*grooveDepth()/(rail*S)))
 $('#reference').setAttribute('d',profile(arena.center===stockCenter?1:G,stockFloor));$('#profile').setAttribute('d',profile(G))
 $('#degrees').textContent=(Math.atan(slope(rail)*G)*180/PI).toFixed(1)+'°'
 $('#rise').textContent=((floor(rail)*D+grooveDepth())*1000).toFixed(1)+' mm rise'
 $('#caption').innerHTML='<span>'+(inf?'BX-46':'BX-10')+'</span>'+(simple?'':$('#stadia').selectedOptions[0].textContent+' · '+((inf?.424:.444)*S).toFixed(2)+' m wide')
 $('#scene').setAttribute('aria-label','3D '+$('#stadia').selectedOptions[0].textContent+', drag to orbit and scroll to zoom')
 bowl.scale.set(S,1,S*arena.aspect);reshape(bowl,D);setTeeth()
}
function changeStadium(){
 if(bout)reset()
 const inf=$('#stadia').value==='bx46'
 rememberPositions()
 configure(inf,+scale.value,arena.grip,+grade.value,+center.value,+bounce.value,+friction.value,pattern,depthPct,lining,insertWidth)
 resizedPositions()
 pos.forEach((p,i)=>place(i,p.x,p.z))
 rememberPositions();sync();zoom=1;displayShape();forgetRound()
}
function shapeInput(){
 endRound=null
 if(bout){
  preview={seed:bout.seed,demo,looping}
  playing=false;now=0;bout=null;looping=false;demo=false;msg.textContent='';msg.classList.remove('burst');field()
  $('#state').textContent='PREVIEW'
 }
 const resize=+scale.value!==arena.size
 configure(arena.infinity,+scale.value,arena.grip,+grade.value,+center.value,+bounce.value,+friction.value,pattern,depthPct,lining,insertWidth)
 if(resize){resizedPositions();sync()}
 displayShape()
}
function commitShape(){
 if(preview){
  const saved=preview;preview=null
  demo=saved.demo;looping=saved.looping;toggle(saved.seed)
 }
}
for(const el of [scale,grade,center,bounce,friction]){
 el.oninput=()=>{
  if(el===friction&&lining<100){
   const inner=arena.friction*lining/100
   lining=+friction.value?Math.min(100,inner*100/+friction.value):100
  }
  shapeInput()
 }
 el.onchange=commitShape
 el.onblur=commitShape
 el.onpointerup=()=>requestAnimationFrame(commitShape)
}
$('#stock').onclick=()=>{pattern=0;depthPct=4;lining=100;insertWidth=100;scale.value=grade.value=1;center.value=stockCenter;bounce.value=15;friction.value=100;shapeInput();commitShape()}
function restorePoints(){
 defaults.forEach((c,i)=>Object.assign(pos[i],c,{autoHeight:true,height:nominalHeight(arena.size),x:c.x*arena.size,z:Math.round(c.z*arena.size*arena.aspect)}))
}
$('#stadia').onchange=changeStadium
function setTeeth(){
 const tooth=bowl.userData.teeth
 let m=new T.Matrix4(),extra=arena.grip*.75
 for(let j=0;j<tooth.count;j++){
  m.fromArray(tooth.userData.stock,j*16)
  m.elements[13]+=extra+tooth.userData.lift[j]-bowl.position.y
  m.scale(new T.Vector3(1,1+2*extra/8.7,1+.135*arena.grip))
  tooth.setMatrixAt(j,m)
 }
 tooth.instanceMatrix.needsUpdate=true;tooth.computeBoundingSphere()
 cached='';draw=true
}
function setGrip(g){
 if(g===arena.grip)return
 endRound=null
 arena.grip=g;select('#grip',g);setTeeth()
 if(bout){
  let same=bout.seed;playing=false;bout=null;now=0;toggle(same)
 }
}
all('#grip button').forEach((b,g)=>b.onclick=()=>setGrip(g))
const solver=$('#solver')
const labRun=(cfg,seed)=>solver.value==='rigid'?rigidBattle(cfg,seed):simulate(cfg,seed)
solver.onchange=()=>{
 if(!bout||simple)return
 const seed=bout.seed
 reset();toggle(seed)
}
function example(choice){
 solver.value='classic'
 const dragon=choice==='dragonic',grip=choice==='grip',dual=choice==='clash'

 if(placing)edit()
 pattern=0;depthPct=4;lining=100;insertWidth=100;reset();usePair(stockKeys);scale.value=grade.value=1;center.value=stockCenter;bounce.value=15;friction.value=100;setGrip(grip||dual?2:0);$('#stadia').value=dual?'bx46':'bx10';changeStadium();restorePoints()
 if(dual)dashPreset.release.forEach(({rpm,tilt,...p},i)=>Object.assign(pos[i],p,{autoHeight:false}))
 if(dragon)Object.assign(pos[1],{x:85,z:50,speed:0})
 rememberPositions()
 sync()
 panes.forEach((p,i)=>p.querySelectorAll('.setup input[type=range]').forEach((el,j)=>{
  if(j>=2)return
  el.value=dual?dashPreset.release[i][j?'tilt':'rpm']:dragon?[[10500,10],[8000,12]][i][j]:el.defaultValue;el.oninput()
 }))
 all('#cameras button')[dragon?0:1].click();all('#speeds button')[grip?3:dragon?0:1].click()
 if(dragon||grip||dual)$('#trail').click()
 demo=true;looping=dual;toggle(dual?dashPreset.seed:grip?1788458060:dragon?18:7)
}
$('#examples').onchange=e=>{let choice=e.target.value;e.target.value='';if(choice==='history'){if(placing)edit();if(playing)toggle();showGames();return}if(choice==='rally'){if(placing)edit();loadOrbit(5)}else if(choice)example(choice)}
function setSpeedScale(){
 let fastest=0
 for(let k=7;k<bout.frames.length;k+=10)fastest=max(fastest,hypot(bout.frames[k],bout.frames[k+1]))
 bout.speedScale=max(12,4*Math.ceil(fastest/4))
 for(const el of all('.ticks'))el.innerHTML=[0,1,2,3,4].map(i=>'<span>'+i*bout.speedScale/4+'</span>').join('')
}
function indexLocks(){
 setSpeedScale()
 bout.clashes=bout.events.filter(e=>e[1]==='Hit'&&e[8])
 if(!bout.clashes.length)looping=false
 bout.traces=[[],[]];bout.actions=[];bout.walls=[[],[]]
 for(let e of bout.events){
  if(['Entry','Pocket','Post','Return'].includes(e[1]))continue
  if(e[1]==='Rail'){bout.walls[e[2]].push(e);continue}
  if(e[1]!=='Lock'){bout.actions.push(e);continue}
  let log=bout.traces[e[2]]
  log.push({t:e[0],q:e[3],peak:max(e[3],log.at(-1)?.peak||0)})
 }
}
function playLength(){
 if(!looping||!bout)return duration()
 return min(duration(),bout.clashes.at(-1)[0]+.13)
}
loop.onclick=()=>{
 looping=!looping
 if(looping&&now>=playLength()){now=0;playing=true;last=performance.now()}
 field()
}
function timeline(){
 loop.hidden=!!endRound||!bout?.clashes.length
 loop.setAttribute('aria-pressed',looping)
 let el=$('#hits');el.replaceChildren()
 if(!bout||simple)return
 for(const hit of bout.clashes){
  let mark=document.createElement('i')
  mark.style.left=(hit[0]*100/playLength())+'%'
  el.appendChild(mark)
 }
}
function lockAt(i,t){
 const log=bout.traces[i]
 let l=0,r=log.length
 while(l<r){let mid=(l+r)>>1;if(log[mid].t<=t)l=mid+1;else r=mid}
 return log[l-1]||{q:0,peak:0}
}
const degrees=a=>a*360/TAU
let backdrop=document.createElement('canvas'),cached=''
backdrop.style.cssText='position:absolute;inset:0;z-index:-1;pointer-events:none'
area.prepend(backdrop)
const marks=colors.map(c=>{
 let geo=new T.BufferGeometry(),indices=[],colors=[],tint=new T.Color(c)
 for(let j=0;j<44;j++){
  let k=j*2
  if(j)indices.push(k-2,k-1,k,k,k-1,k+1)
  for(let side=0;side<2;side++)colors.push(tint.r,tint.g,tint.b,Math.pow(j/43,1.15)*.94)
 }
 geo.setAttribute('position',new T.BufferAttribute(new Float32Array(44*6),3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,4));geo.setIndex(indices)
 let strip=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false}))
 strip.frustumCulled=false;scene.add(strip);return strip
})
const pulse=new T.Mesh(new T.RingGeometry(.95,1,80),new T.MeshBasicMaterial({color:0xfff3a3,side:T.DoubleSide,transparent:true,depthWrite:false}))
pulse.rotation.x=-PI/2;scene.add(pulse)
const launchIcon=launch.querySelector('svg').innerHTML
function playerField(){
 replayButton.hidden=playing||placing||friend?.active||!bout||bout.finish==='Restart'
 $('#scrub').hidden=true;$('#dropLabel').hidden=true
 launch.disabled=playing
 launch.querySelector('span').textContent=playing?'Battling':bout?.finish==='Restart'?'Retry':'Launch'
 launch.querySelector('svg').innerHTML=playing?'':launchIcon
 $('#state').textContent=playing?'LIVE':bout?.finish==='Restart'?'RELAUNCH':bout?'FINISH':'READY'
 for(const el of all('#stadia,#reset,.portrait,.editBuild,#playMode button'))el.disabled=playing
 showControls()
 $('#caption').hidden=!!bout
 all('.setup').forEach(e=>e.hidden=playing||placing)
 all('.live').forEach(e=>e.hidden=!playing)
 draw=true
}
// Keep the result visible until the player starts editing the next release.
for(const p of panes)p.querySelector('.setup').addEventListener('input',()=>{
 if(bout?.advanceTo&&!playing)reset()
})
function launchRound(){
 if(replay)return stopReplay()
 if(playing)return
 if(placing){edit();return}
 if(navigator.userActivation?.isActive)audio.unlock()
 if(friend?.active)return friend.lock()
 if(bout)reset()
 const config=getConfig()
 if(cpu){
  // Only check the current slot for overlap. Never copy the CPU plan into P2 controls.
  const {x,z}=config[0]
  config[1]=planLaunch({keys:keysNow(),infinity:arena.infinity,previous:lastRead,
   level:$('#difficulty').selectedIndex,left:{x,z},replies}).launch
 }
 beginBattle(config,crypto.getRandomValues(new Uint32Array(1))[0])
}
function beginBattle(config,seed){
 bout=startBattle(config,seed)
 bout.releaseHeight=max(...config.map(c=>c.height))
 if(cpu)recordOpening(config[0])
 bout.bits=specs.map(s=>s.bit.id)
 bout.rpmScale=playerMaxRPM
 indexLocks()
 now=0;playing=true;last=performance.now()
 field()
}
// The live result and its frames stay immutable during an instant replay.
let replay=null
const replayButton=document.createElement('button')
replayButton.id='instantReplay';replayButton.hidden=true
replayButton.textContent='↻ Replay'
$('#arena').append(replayButton)
replayButton.onclick=()=>startReplay(false)
function startReplay(online){
 if(!bout||!Number.isFinite(bout.t)||bout.finish==='Restart'||replay)return
 replay={...highlight(bout),online}
 now=replay.start;playing=true;last=performance.now()
 document.body.classList.add('replaying')
 field()
 $('#state').textContent='REPLAY'
 launch.disabled=false;launch.querySelector('span').textContent='Skip replay'
}
function stopReplay(){
 if(!replay)return
 const {online}=replay
 replay=null;document.body.classList.remove('replaying')
 now=duration();playing=false;field()
 if(online&&friend?.active)friend.finished(bout)
}
function stepBattle(ms){
 if(replay){
  now=Math.min(replay.end,now+Math.max(0,ms-last)*.001*replay.rate(now))
  draw=true
  if(now>=replay.end)stopReplay()
  return
 }
 const first=bout.events.length,frame=bout.frames.length
 const elapsed=max(0,(ms-last)/1000)
 bout.advanceTo(now+elapsed*rate)
 now=frameTime(now,elapsed,rate,bout.t)
 for(let j=first;j<bout.events.length;j++){
  const e=bout.events[j]
  if(e[1]==='Lock')bout.traces[e[2]].push({t:e[0],q:e[3]})
  if(e[1]==='Hit'&&e[8])bout.clashes.push(e)
 }
 for(let k=frame+7;k<bout.frames.length;k+=10){
  if(hypot(bout.frames[k],bout.frames[k+1])>bout.speedScale){setSpeedScale();break}
 }
 draw=true
 if(now>=bout.t&&bout.finish!=='Restart'){
  $('#state').textContent='FINISH'
  launch.querySelector('span').textContent='Finish'
 }
 if(now>=duration()){
  if(cpu&&bout.finish==='Restart')forgetRound()
  if(friend?.active&&bout.finish!=='Restart')return startReplay(true)
  now=duration();playing=false;field()
  if(friend?.active)friend.finished(bout)
 }
}
const field=()=>{
 if(simple)return playerField()
 if(endRound&&bout&&now>=bout.t&&!playing){
  const report=endRound;endRound=null
  const r=bout
  requestAnimationFrame(()=>{if(r===bout)report(r,r.clashes.length,r.actions.filter(e=>hardHit(e)&&!e[8]).length)})
 }
 timeline();let end=now>=playLength(),playingState=playing?'Pause':end?'Replay':bout?'Resume':'Launch';
 launch.querySelector('span').textContent=playingState;launch.querySelector('svg').innerHTML=playing?'<path fill="currentColor" stroke="none" d="M4 1h6v20H4zm12 0h6v20h-6z"/>':'<path fill="currentColor" stroke="none" d="M0 1H7L14 11 7 21H0L7 11ZM11 1H18L25 11 18 21H11L18 11Z"/>'
 $('#state').textContent=(endRound?'MATCH · ':looping?'LOOP · ':demo?'DEMO · ':'')+(bout?end?'FINISH':playing?'LIVE':'PAUSED':'READY')
 $('#stadia').disabled=playing;showControls()
 $('#dropLabel').hidden=!!bout;$('#caption').hidden=!!bout;$('#scrub').hidden=!bout
 all('.setup').forEach(e=>e.hidden=!!bout);all('.live').forEach(e=>e.hidden=!bout);draw=true
}
function duration(){
 if(!bout)return Infinity
 return bout.t+(bout.finish==='Restart'?.33:finishSeconds)
}
function reset(){
 if(playing&&bout?.advanceTo)return
 endRound=null;preview=null;if(placing){restorePoints();rememberPositions();sync();return}demo=false;looping=false;now=0;bout=null;playing=false;msg.textContent='';msg.classList.remove('burst');field()
}
function toggle(exampleSeed){
 if(simple)return launchRound()
 if(placing){edit();return}
 if(!playing&&navigator.userActivation?.isActive)audio.unlock()
 if(!bout){
  let launchSeed=typeof exampleSeed==="number"?exampleSeed:crypto.getRandomValues(new Uint32Array(1))[0]
  const config=getConfig();bout=labRun(config,launchSeed);bout.bits=specs.map(s=>s.bit.id);bout.rpmScale=max(maxLaunchRPM,...config.map(p=>p.rpm));bout.seed=launchSeed;indexLocks()
 }
 if(now>=playLength())now=0
 playing=!playing;last=performance.now();field()
}
$('#reset').onclick=reset;launch.onclick=toggle
scrub.oninput=()=>{playing=false;now=playLength()*scrub.value/1000;field()}
function select(sel,i){all(sel+' button').forEach((b,j)=>{b.classList.toggle('chosen',j===i);b.setAttribute('aria-pressed',i===j)})}
const speeds=[.1,.25,.5,1,2]
all('#speeds button').forEach((b,i)=>b.onclick=()=>{
 rate=speeds[i];select('#speeds',i);draw=true
})
select('#speeds',2)
all('#cameras button').forEach((b,i)=>b.onclick=()=>{mode=i;zoom=1;angle=0;pitch=[.935,1.5707,.9][i];select('#cameras',i);draw=true})
$('#trail').onclick=()=>{trails=!trails;$('#trail').setAttribute('aria-pressed',trails);draw=true}
$('#full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.()
if(!document.fullscreenEnabled)$('#full').hidden=true
window.addEventListener('keydown',e=>{
 if(dialog.open||$("#gameHistory[open]")||$("#workshop").open||e.repeat||$("#friendDialog[open]")||e.target.closest("#friendBar"))return
 if(replay&&['Escape','Space'].includes(e.code)){e.preventDefault();stopReplay();return}
 if(e.target.closest('#soundPanel,#soundButton')||e.code==='Space'&&e.target.closest('#playMode,#matchControls,select'))return
 if(e.code==='Escape'&&placing)edit();if(e.code==='Space'){e.preventDefault();toggle()}
 if(e.code==='KeyR'&&!friend?.locked)reset()
})
function quietPage(){
 if(playing&&!simple)toggle()
 audio.update({bout,now,playing:false,rate,placing})
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)quietPage()})
window.addEventListener('pagehide',quietPage)
function drag(el,cb){
 let p=null
 el.onpointerdown=e=>{p=[e.clientX,e.clientY];el.setPointerCapture(e.pointerId)}
 el.onpointermove=e=>{if(!p)return;cb(e.clientX-p[0],e.clientY-p[1]);p=[e.clientX,e.clientY];draw=true}
 el.onlostpointercapture=()=>p=null
}
drag(area,(x,y)=>{if(placing)return;angle-=x*.009;pitch=clamp(pitch+y*.006,.19,1.5707);mode=0;select('#cameras',0)})
area.onwheel=e=>{e.preventDefault();if(placing)return;zoom=clamp(zoom*Math.exp(-.001*e.deltaY),.71,3.6);draw=true}
area.ondblclick=()=>!placing&&$('#cameras button').click()
const own=$('#own')
own.onchange=()=>{draw=true}
function decision(r){
 const rule=score(r,own.checked)
 const label=r.selfExit?'Self-'+r.finish+' · No contact':rule.finish+' finish'
 return {rule,label}
}
let trialVersion=0
$('#compare').onclick=async()=>{
 const version=++trialVersion
 const seed=bout?.seed??crypto.getRandomValues(new Uint32Array(1))[0]
 const {infinity:inf,size,grade:current,grip,center:radius,bounce:B,friction:F}=arena
 const cfg=getConfig(),scores=$('#scores'),progress=$('#progress')
 const previousLoop=looping,wasDemo=demo
 cfg.quick=true
 open(-2)
 scores.replaceChildren();$('#duals').hidden=!inf
 $('#trialConfig').textContent=$('#stadia').selectedOptions[0].textContent+' · '+factor(size)+' · '+radius+'% center · '+B+'% bounce · '+F+'% friction · '+racks[grip].name+' grip · release '+seed
 const grades=[...new Set([0,.25,.5,.75,1,1.25,1.5,1.75,2,2.25,2.5,current])].sort((a,b)=>a-b)
 for(const k of grades){
  progress.textContent='Testing '+factor(k)+' steepness…'
  await new Promise(resolve=>setTimeout(resolve,15))
  if(version!==trialVersion||!dialog.open)return
  let result
  try{
   configure(inf,size,grip,k,radius,B,F,pattern,depthPct,lining,insertWidth)
   result=k===current&&bout?bout:labRun(cfg,seed)
  }finally{configure(inf,size,grip,current,radius,B,F,pattern,depthPct,lining,insertWidth)}
  const row=scores.insertRow(),btn=document.createElement('button')
  if(k===current)row.className='current'
  btn.textContent=factor(k);btn.title='Replay at '+factor(k)+' steepness'
  btn.onclick=()=>{
   ++trialVersion;dialog.close()
   reset();grade.value=k;shapeInput();demo=wasDemo;looping=previousLoop;toggle(seed)
  }
  row.insertCell().append(btn)
  const events=result.events
  let values=[result.t.toFixed(2)+' s',events.filter(e=>e[1]==='Dash').length,events.filter(e=>e[1]==='Hit').length]
  if(inf)values.push(events.filter(e=>e[1]==='Hit'&&e[8]).length)
  values.push((result.winner<0?'':'P'+(result.winner+1)+' · ')+(result.selfExit?'Self-':'')+result.finish)
  for(const text of values)row.insertCell().textContent=text
 }
 progress.textContent='One round per slope. Reset and launch again to test a different starting alignment.'
}
function open(i=-1){
 if(playing)toggle()
 $('#floors').hidden=i!==-5;$('#guide').hidden=i!==-4;$('#batch').hidden=i!==-3;dialog.classList.toggle('wide',i===-3||i===-4||i===-5)
 $('#comparison').hidden=i!==-2;$('#model').hidden=i!==-1;$('#inspection').hidden=i<0;inspecting=i
 const info=$('#runInfo')
 info.hidden=simple||!bout;info.textContent=''
 if(bout&&!simple){
  let actions=bout.actions.filter(e=>e[0]<=now)
  let report=[factor(arena.size)+' size · '+factor(arena.grade)+' steepness · '+arena.center+'% center · '+arena.bounce+'% bounce · '+arena.friction+'% friction',racks[arena.grip].name+' grip · release '+bout.seed+' · '+actions.filter(e=>e[1]==='Hit').length+' impacts · '+actions.filter(e=>e[1]==='Dash').length+' dashes']
  report.push(getConfig().map((c,i)=>'P'+(i+1)+' tilt '+c.tilt+'° toward '+c.tiltDir+'°').join(' · '))
  const hits=actions.filter(e=>e[1]==='Hit')
  report.push(hits.filter(e=>e[8]).length+' clashes · '+hits.filter(e=>hardHit(e)&&!e[8]).length+' other hard hits (≥0.10 N·s)')
  if(bout.firstContact!==null&&now>=bout.firstContact)report.push('First Bey contact at '+bout.firstContact.toFixed(5)+' s')
  if(now>=bout.t&&bout.selfExit)report.push('P'+(2-bout.winner)+' entered the '+bout.finish+' pocket before any Bey contact.')
  for(let e of actions){
   const [t,name,id]=e,time=t.toFixed(5)+' s   '
   if(hardHit(e)&&!e[8])report.push(time+'Hard impact · '+id.toFixed(3)+' N·s')
   if(name==='Hit'&&e[8])report.push(time+'Infinite Dash · '+e[8].speed.toFixed(2)+' m/s relative · '+id.toFixed(3)+' N·s')
   if(name==='Burst')report.push(time+'P'+(id+1)+' separated after a '+e[5].part.toLowerCase()+' contact at '+e[5].t.toFixed(5)+' s. The lock opened at '+e[6].unlocked.toFixed(5)+' s.')
   if(name==='Dragonic Break')report.push(time+'Dragonic Break · '+e[5].toFixed(2)+' m on the second pass · '+e[6].toFixed(2)+' m/s')
   if(name==='Hop'||name==='Recatch')report.push(time+'P'+(id+1)+(name==='Hop'?' rail hop · '+e[5].toFixed(1)+' N':' rail catch · '+e[5].toFixed(2)+' m/s'))
   if(name==='Hit'&&e[5]>=0)report.push(time+'P'+(e[5]+1)+' ratchet · '+(1e3*e[6+e[5]]).toFixed(3)+' mN·m·s')
  }
  if(bout.rigid){
   report.unshift('Rigid body · Lab')
   if(bout.archiveNote)report.unshift(bout.archiveNote)
   for(const [t,event,i,time,c] of bout.events){
    if(t>now)break
    if(event==='Rail'&&c&&time<=now)report.push(time.toFixed(5)+' s   P'+(i+1)+' rail · '+degrees(c.tilt).toFixed(1)+'° toward line · '+(1000*c.overlap).toFixed(2)+' mm overlap · '+c.slip.toFixed(2)+' m/s slip')
    if(event==='RimRail')report.push(t.toFixed(5)+' s   P'+(i+1)+' '+time+' on rail · '+(c*1000).toFixed(2)+' mN·s')
    if(event==='Post'||event==='Return')report.push(t.toFixed(5)+' s   P'+(i+1)+(event==='Post'?' hit the side post':' returned to the bowl'))
   }
  }
  info.textContent=report.join('\n')
 }
 dialog.showModal();dialog.scrollTop=0
 if(i>=0){$('#inspection h2').textContent=specs[i].name;miniPitch=.65;miniAngle=.12;viewer.append(renderer.domElement)}
 draw=true
}
drag(viewer,(x,y)=>{miniAngle+=x*.012;miniPitch=clamp(miniPitch+y*.01,-1.57,1.57)})
$('#notes').onclick=()=>open();$('#close').onclick=()=>dialog.close()
dialog.onclick=e=>{if(e.target===dialog){let r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}}
dialog.onclose=()=>{++trialVersion;inspecting=-1;area.append(renderer.domElement);draw=true}
function sample(i,t){
 if(!bout){let c=getConfig()[i];return [c.x/1000,c.z/1000,placing?0:c.height/1000,i?.23:-.5,c.rpm*TAU/60,...lean(i,c),0,0,0]}
 if(t>=bout.t&&bout.finishes?.[i]==='Spin')return rollPose(bout,i,specs[i],t-bout.t)
 if(t>bout.t&&i===bout.winner&&bout.survivor)return winnerPose(bout,t-bout.t)
 // At the live edge the next sample does not exist yet.
 if(!replay&&bout.currentPose&&t===now)return bout.currentPose(i)
 if(bout.advanceTo&&t*fps>=bout.frames.length/20-1){
  const start=bout.frames.length-20+i*stride
  return bout.frames.slice(start,start+stride)
 }
 let f=bout.frames,len=f.length/20-1,k=min(len-1,Math.floor(t*fps)),q=k===len-1?clamp((t-k/fps)/max(1e-8,Number.isFinite(bout.t)?bout.t-k/fps:1/fps)):t*fps-k,j=k*20+i*10
 return Array.from({length:stride},(_,n)=>mix(f[j+n],f[j+n+20],q))
}
const up=new T.Vector3(0,1,0)
function update(i){
 const conceal=!bout&&(cpu&&i===1||friend?.hidden(i))
 shadows[i].visible=!conceal
 if(conceal){
  tops[i].visible=spins[i].visible=marks[i].visible=halos[i].visible=false
  return
 }
 let [x,z,h,p,w,u,v,vx,vz]=sample(i,now),g=tops[i],sh=shadows[i],{blade,ratchet,bit}=g.userData
 let deck=null
 let end=bout?max(0,now-bout.t):0,fin=bout?.finishes?.[i],fall=end&&!!fin
 blade.position.setScalar(0);ratchet.position.setScalar(0);bit.position.setScalar(0);blade.rotation.set(0,0,0);ratchet.rotation.set(0,0,0);bit.rotation.set(0,0,0)
 const lock=bout?lockAt(i,now):null
 if(lock)ratchet.rotation.y=bit.rotation.y=lock.q
 const tail=end?duration()-bout.t:0
 const progress=end?clamp(end/tail):0
 const continuing=end&&bout.survivor&&bout.winner===i
 const stopped=fin==='Spin'&&now>=bout.t
 if(end&&!fall&&!continuing&&bout.reason!=='Outside stadium'){
  p+=w*end*(1-progress**3/4)
  const drift=.04*(1-Math.exp(-end/.04))
  x+=vx*drift;z+=vz*drift
  const R=hypot(x,z/arena.aspect),limit=.182*arena.size-specs[i].gear
  if(R>limit){x*=limit/R;z*=limit/R}
  h=max(0,h+sample(i,bout.t)[9]*end-4.905*end*end)
 }
 if(fall&&!stopped){
  const f=clamp(end/.28),side=i?1:-1
  if(fin==='Burst'){
   bout.debris??=[]
   if(!bout.debris[i]){
    const split=bout.events.find(e=>e[1]==='Burst'&&e[2]===i)[6]
    bout.debris[i]=burstMotion(sample(i,bout.t),specs[i],split,lock.q)
   }
   const {paths}=bout.debris[i]
   const start=ground(x,z)+h
   p=u=v=0
   for(const [j,part] of [blade,ratchet].entries()){
    const [X,Y,Z,phase,ax,az]=piecePose(paths[j],end)
    const lean=hypot(ax,az),scale=sin(lean)/(lean||1)
    const axis=new T.Vector3(ax*scale,cos(lean),az*scale)
    part.quaternion.setFromUnitVectors(up,axis)
    part.rotateY(-phase)
    part.position.set(X-x,Y-start,Z-z).addScaledVector(axis,-paths[j].offset).multiplyScalar(1000)
   }
   bit.position.copy(ratchet.position);bit.quaternion.copy(ratchet.quaternion)
  }else if(fin==='Over'||fin==='Xtreme'){
   p+=w*end*(1-progress**3/4)
   const pose=catchPose(i,fin,x,z,vx,specs[i].r),a=1-(1-f)**3
   const start=arena.depth*floor(min(.182,hypot(x,z/arena.aspect)/arena.size))
   deck=mix(start,pose.y,a)
   x=mix(x,pose.x,a);z=mix(z,pose.z,a)
   h=h*(1-a)+.014*sin(f*PI)
   // Tilt across the tray rather than through its outer wall.
   u=mix(u,-Math.sign(pose.x||side)*.8,f);v*=1-f;w*=1-.58*f

  }
 }
 let r=hypot(x,z/arena.aspect),y=deck??(bout?.rigid||r/arena.size<.182?ground(x,z):arena.depth*floor(.182)),len=hypot(u,v),a=len||1
 let nx=sin(len)*u/a,nz=sin(len)*v/a
 g.quaternion.setFromUnitVectors(up,new T.Vector3(nx,cos(len),nz))
 g.rotateY(-p)
 const inBowl=!!bout&&(!end||continuing||stopped)
 const clearance=inBowl?(bout.rigid?h:max(h,rimHeight(specs[i],x,z,u,v,p))):max(0,h)+max(0,.024*sin(len)-.020*cos(len))
 g.position.set(x*1000,(y+clearance)*1000,z*1000)
 const halo=halos[i];halo.visible=arena.size>1&&mode!==2&&!placing&&!fall
 halo.scale.setScalar(25+arena.size*5);halo.position.copy(g.position);halo.position.y+=23;halo.rotation.x=-PI/2
 const visualSpin=continuing||stopped?w:w*(1-progress**3)
 let spin=spins[i];spin.visible=playing&&visualSpin*(replay?replay.rate(now):end?1:rate)>190&&!fall
 g.visible=!spin.visible;spin.position.copy(g.position);spin.quaternion.copy(g.quaternion)
 sh.position.set(x*1000,.58,z*1000)
 let attr=sh.geometry.attributes.position
 for(let j=0;j<attr.count;j++)attr.setZ(j,(deck??ground(x+attr.getX(j)/1000,z-attr.getY(j)/1000))*1000)
 attr.needsUpdate=true
 sh.material.opacity=fall&&fin==="Burst"?0:clamp(1-h*29,.19,1)
 const line=marks[i];line.visible=trails&&!!bout
 if(line.visible){
  let attr=line.geometry.attributes.position
  for(let j=0;j<44;j++){
   let [x,z,h,,,,,vx,vz]=sample(i,max(0,now-(43-j)*(arena.infinity?.0036:.0025)))
   let span=(1.1+4.4*j/43)/max(.1,hypot(vx,vz)),y=ground(x,z)*1000+6+h*1000
   attr.setXYZ(j*2,x*1000-vz*span,y,z*1000+vx*span)
   attr.setXYZ(j*2+1,x*1000+vz*span,y,z*1000-vx*span)
  }attr.needsUpdate=true
 }
 if(bout){
  let rpm=fall&&fin==="Burst"?0:max(0,w*60/TAU),speed=hypot(vx,vz)*(fall&&!stopped?Math.exp(-end*27):1)
  panes[i].querySelectorAll('.measurement').forEach((el,j)=>{
   if(simple&&j>=2)return
   if(j===3){
    let n=0,c=0
    for(let e of bout.walls[i]){if(e[0]>now)break;n++;if(e[3]!==null&&e[3]<=now)c++}
    el.querySelector('b').textContent=c+' / '+n
    el.style.setProperty('--p',100*c/(n||1)+'%');return
   }
   if(j===2){
    el.querySelector('b').textContent=degrees(lock.peak).toFixed(1)+'° / '+Math.round(degrees(joint.travel))+'°'
    el.style.setProperty('--p',100*lock.peak/joint.travel+'%');return
   }
   el.querySelector('b').textContent=fall&&fin==='Burst'?'Separated':j?speed.toFixed(2)+' m/s':nums(rpm)
   el.style.setProperty('--p',100*clamp(j?speed/bout.speedScale:rpm/bout.rpmScale)+'%')
  })
 }
}
function render(){
 if($("#workshop").open)return
 const ratio=min(2,window.devicePixelRatio||1)
 if(inspecting>=0){paintIcon(inspecting,Math.round(viewer.clientWidth*ratio),Math.round(viewer.clientHeight*ratio));return}
 const W=area.clientWidth,H=area.clientHeight
 if(!H||!W)return
 if(renderer.domElement.width!==Math.floor(W*ratio)||renderer.domElement.height!==Math.floor(H*ratio)){renderer.setPixelRatio(1);renderer.setSize(Math.floor(W*ratio),Math.floor(H*ratio),false)}
 update(0);update(1)
 const recent=bout?.clashes.findLast(e=>e[0]<=now&&now-e[0]<.066)
 pulse.visible=!!recent&&trails
 if(pulse.visible){
  let f=(now-recent[0])/.066
  pulse.position.set(recent[3]*1000,ground(recent[3],recent[4])*1000+22,recent[4]*1000)
  pulse.scale.setScalar(9+68*Math.sqrt(f));pulse.material.opacity=.95*(1-f)
 }
 const target=new T.Vector3(0,29+17*(arena.depth-1),(arena.infinity?6:20)*arena.size)
 let d=max(535*H/W,arena.infinity?(mode===1?683:604):(mode===1?513:464))*1.867*arena.size
 // Widen and raise the frame for the drop, then ease back to the bowl.
 const release=friend?.active?(bout?.releaseHeight??pos[friend.seat].height):cpu?pos[0].height:Math.max(...pos.map(c=>c.height))
 if(!placing&&mode!==2&&release>100){
  const time=Math.sqrt(2*release/9810)
  const x=clamp((now-time+.1)/.52),blend=1-x*x*(3-2*x)
  const lift=(release-100)*blend
  target.y+=lift*.46
  d+=lift*(.93+Math.cos(pitch)*.65)
 }
 if(mode===2&&(bout||!cpu&&!friend?.active)){
  const a=tops[0].position,b=tops[1].position
  target.lerpVectors(a,b,.5);target.y+=13;d=max(300,(a.distanceTo(b)+121)*2.15*max(1,H/W))
 }
 if(mode===0&&Math.abs(sin(angle*2))>.001)d*=1+.21*Math.abs(sin(angle*2))
 cam.position.set(sin(angle)*cos(pitch),sin(pitch),cos(angle)*cos(pitch)).multiplyScalar(d/zoom).add(target)
 if(replay)broadcast(replay,bout,now,cam,target,tops,W/H)
 cam.aspect=W/H;cam.updateProjectionMatrix();cam.lookAt(target)
 let cache=!replay&&mode!==2&&pitch>.83
 backdrop.hidden=!cache
 if(cache){
  let key=[target.y,d,arena.infinity,arena.size,arena.grade,arena.center,W,H,ratio,angle,pitch,zoom,mode].join(',')
  if(cached!==key){
   const background=new T.Scene();background.add(bowl)
   renderer.render(background,cam)
   backdrop.width=renderer.domElement.width;backdrop.height=renderer.domElement.height
   backdrop.getContext('2d').drawImage(renderer.domElement,0,0)
   cached=key;scene.add(bowl)
  }
 }
 bowl.visible=!cache;renderer.render(scene,cam);bowl.visible=true;if(placing)guides()
 let t=min(now,bout?.t??0),digits=n=>String(Math.floor(n)).padStart(2,'0')
 $('time').textContent=digits(t/60)+':'+digits(t%60)+'.'+digits(t*100%100)
 if(!bout)return
 if(!simple){scrub.value=now*1000/playLength();slider(scrub)}
 if(simple){
  // Keep diagnostic overlays and the experimental scoring rule in Lab.
  const i=bout.winner
  let result=''
  if(now>=bout.t){
   const rule=score(bout)
   const who=j=>cpu&&j===1?'CPU':'P'+(j+1)
   const how=bout.selfExit?who(1-i)+' self-exit ('+rule.finish+')':rule.finish+' finish'
   result=bout.finish==='Restart'?bout.reason+' · No points':i<0?'Draw':who(i)+' wins · '+how+(friend?.active?'':'  +'+rule.points)
  }
  msg.classList.remove('dual')
  msg.classList.toggle('burst',!!result&&bout.finish==='Burst')
  if(msg.textContent!==result){msg.textContent=result;msg.style.setProperty('--tone',colors[i]||'var(--lime)')}
  return
 }
 let event=bout.actions.findLast(e=>e[0]<=now&&now-e[0]<.23),feedback='',tone='var(--lime)'
 let special=bout.actions.findLast(e=>e[1]==='Dragonic Break'&&e[0]<=now&&t-e[0]<.36)
 const count=bout.clashes.filter(e=>e[0]<=now).length,clash=bout.clashes[count-1]
 const dual=!!clash&&now-clash[0]<.134&&now<bout.t
 msg.classList.toggle('dual',dual)
 if(now>=bout.t){
  let i=bout.winner;tone=colors[i]||tone
  const {rule,label}=decision(bout)
  feedback=bout.finish==='Restart'?bout.reason+' · Restart':i<0?'Draw':specs[i].name+' · '+(bout.selfExit?(rule.finish==='Own'?'Own finish':'Wins'):label)+'  +'+rule.points
  if(bout.selfExit)feedback+='\nP'+(2-i)+' · '+label
  if(!bout.selfExit&&!special){
   const extra=bout.actions.filter(e=>e[0]<=now&&hardHit(e)&&!e[8]).length
   feedback+='\n'+(arena.infinity?count+(count===1?' clash · ':' clashes · '):'')+extra+(arena.infinity?' other':'')+(extra===1?' hard hit':' hard hits')
  }
  if(special)feedback='Dragonic Break\n'+feedback
 }else if(dual){
  feedback='Clash '+String(count).padStart(2,'0')+'  ·  '+clash[8].speed.toFixed(1)+' m/s'
 }else if(special){feedback='Dragonic Break · '+special[6].toFixed(2)+' m/s';tone=colors[0]}
 else if(event){
  if(event[1]==='Hit'&&event[8])feedback=''
  else if(arena.infinity&&event[1]==='Dash'&&bout.actions.some(e=>e[1]==='Dash'&&e[2]!==event[2]&&e[0]<=now&&now-e[0]<.055))feedback='Infinite Dash'
  else if(event[1]==='Hit')feedback=(event[5]>=0?'P'+(event[5]+1)+' ratchet':hardHit(event)?'Hard impact':'Impact')+' · '+event[2].toFixed(3)+' N·s'
  else {
   let title={Dash:'Xtreme dash',Hop:'Rail hop',Clear:'Redirect cleared',Recatch:'Rail catch · second pass'}[event[1]]
   if(title){feedback='P'+(event[2]+1)+' · '+title;tone=colors[event[2]]}
  }
 }
 if(msg.textContent!==feedback){msg.textContent=feedback;msg.style.setProperty('--tone',tone)}
}
$('#data').onclick=()=>{
 let lines=['stadium,scale,steepness,grip,release_seed,t_s,top,x_m,z_m,clearance_m,phase_rad,rpm,tilt_x_rad,tilt_z_rad,vx_m_s,vz_m_s,vy_m_s,lock_deg,peak_lock_deg,player,ratchet,bit,release_height_mm,center_radius_pct,center_radius_mm,tilt_direction_deg,floor_bounce_pct,floor_friction_pct,pattern,groove_depth_mm,inner_grip_pct,insert_radius_pct,solver']
 for(let j=0;j<bout.frames.length;j+=10){
  let a=bout.frames.slice(j,j+10);a[4]*=60/TAU;let t=min(Math.floor(j/20)/fps,bout.t)
  let {q,peak}=lockAt((j/10)%2,t)
  lines.push([arena.infinity?"Infinity":"Xtreme",arena.size,arena.grade,racks[arena.grip].name,bout.seed,t.toFixed(6),specs[(j/10)%2].name,...Array.from(a,x=>x.toFixed(6)),degrees(q).toFixed(4),degrees(peak).toFixed(4),1+(j/10)%2,specs[(j/10)%2].rat.id,specs[(j/10)%2].bit.id,pos[(j/10)%2].height,arena.center,(1000*transition()*arena.size).toFixed(2),pos[(j/10)%2].tiltDir,arena.bounce,arena.friction,patterns[arena.pattern],(1000*grooveDepth()).toFixed(3),arena.lining,arena.width,bout.rigid?'rigid':'classic'].join(','))
 }
 let url=URL.createObjectURL(new Blob([lines.join('\n')],{type:'text/csv'})),link=document.createElement('a');link.href=url;link.download='spinfield-'+racks[arena.grip].name+'-size'+arena.size+'-slope'+arena.grade+'-'+bout.seed+'.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),1500)
}
function tick(ms){
 if(playing&&simple)stepBattle(ms)
 else if(playing){now=min(duration(),frameTime(now,max(0,(ms-last)/1000),rate,bout.t));draw=true;if(now>=bout.t)$('#state').textContent='FINISH';if(now>=playLength()){if(looping)now=0;else{playing=false;field()}}}
 last=ms
 if(draw){render();audio.update({bout,now:replay?duration():now,playing:playing&&!replay,rate,placing});draw=false}
 requestAnimationFrame(tick)
}
new ResizeObserver(()=>draw=true).observe(area);window.onresize=()=>draw=true
const map=document.createElement('canvas')
map.id='map';map.hidden=true;area.append(map)
let handles=[],action=null
function place(i,x,z){
 const {size:S,aspect:A,infinity:inf}=arena
 x/=S;z/=S*A
 let r=hypot(x,z)
 if(r>151){x*=151/r;z*=151/r}
 let k=Math.max(0,Math.abs(x)-16)
 let limit=(inf?79:89)+min(55,k*.86)
 z=max(z,-limit);if(inf)z=min(z,limit)
 x*=S;z*=S*A
 let b=pos[1-i];x=Math.round(x);z=Math.round(z)
 if(cpu||friend?.active||hypot(x-b.x,z-b.z)>=58){pos[i].x=x;pos[i].z=z}
}
function showHeight(){
 const heights=pos.map(p=>heightLabel(p.height))
 $('#dropLabel').textContent='Drop · '+(heights[0]===heights[1]?heights[0]:heights.join(' / '))
}
function sync(){
 if(simple)for(const p of pos)p.height=clamp(p.height,0,playerMaxHeight)
 showHeight()
 panes.forEach((p,i)=>{
  p.querySelector('.autoH').setAttribute('aria-pressed',pos[i].autoHeight)
  p.querySelector('.autoH').textContent='Auto height · '+(pos[i].autoHeight?'On':'Off')
  p.querySelectorAll('.fine input').forEach((el,j)=>{
   let a=axes[j],v=pos[i][a[0]];el.value=v;slider(el)
   el.parentNode.querySelector('output').textContent=a[0]==='height'?heightLabel(v):v.toFixed(a[4]<1?2:0)+a[5]
  })
  const [,,direction,speed]=p.querySelectorAll('.setup input[type=range]')
  direction.value=pos[i].tiltDir;direction.oninput()
  speed.value=pos[i].speed;speed.oninput()
 })
 draw=true
}
function edit(){
 if(friend?.locked)return
 if(bout?.advanceTo&&!playing)reset()
 placing=!placing;$('#stadia').disabled=placing;for(let el of [scale,grade,center,bounce,friction,solver,$('#compare'),$('#stock'),$('#floorOpen'),$('#batchOpen'),$('#guideOpen')])el.disabled=placing;document.body.classList.toggle('placing',placing);showControls()
 if(placing){before=[mode,pitch,angle,zoom];mode=1;pitch=1.5707;angle=0;zoom=1;sync()}
 else { [mode,pitch,angle,zoom]=before;rememberPositions() }
 map.hidden=!placing
 all('.setup').forEach(e=>e.hidden=placing);all('.fine').forEach(e=>e.hidden=!placing)
 $('#state').textContent=placing?'PLACEMENT':'READY'
 $('#reset').title=placing?'Restore both release settings':'Reset battle (R)'
 $('#reset').setAttribute('aria-label',$('#reset').title)
 launch.querySelector('span').textContent=placing?'Done':'Launch'
 friend?.sync()
 draw=true
}
function guides(){
 const W=area.clientWidth,H=area.clientHeight
 map.width=W*2;map.height=H*2;const c=map.getContext('2d');c.scale(2,2)
 handles=pos.map((p,i)=>{
  if(cpu&&i===1||friend?.hidden(i))return null
  let center=tops[i].localToWorld(new T.Vector3(0,24,0)).project(cam)
  let x=(center.x+1)*W/2,z=(1-center.y)*H/2,r=max(18,H*.059/arena.size),a=p.bearing*PI/180
  let l=r+min(H,W)*(.072+.049*p.speed),ex=x+l*sin(a),ez=z-l*cos(a)
  ex=clamp(ex,12,W-12);ez=clamp(ez,12,H-12)
  function circle(u,v,R,fill){c.beginPath();c.arc(u,v,R,0,TAU);if(fill)c.fill();c.stroke()}
  c.strokeStyle='#0b1424';c.lineWidth=4;circle(x,z,r)
  c.strokeStyle=colors[i];c.lineWidth=2.4;circle(x,z,r)
  c.beginPath();c.moveTo(x+r*sin(a),z-r*cos(a));c.lineTo(ex,ez)
  c.strokeStyle='#0b1424';c.lineWidth=5;c.stroke();c.strokeStyle=colors[i];c.lineWidth=2.7;c.stroke()
  c.fillStyle=colors[i];c.strokeStyle='#0b1424';c.lineWidth=2;circle(ex,ez,9,true)
  c.save();c.translate(ex,ez);c.rotate(a);c.fillStyle='#10161f';c.beginPath();c.moveTo(0,-6);c.lineTo(5,4);c.lineTo(0,2);c.lineTo(-5,4);c.fill();c.restore()
  // Keep the tilt diamond inside the aim handle even at zero speed.
  const t=p.tiltDir*PI/180,arm=r+min(11,min(W,H)*.024)
  const tx=x+arm*sin(t),tz=z-arm*cos(t)
  c.save();c.translate(tx,tz);c.rotate(t)
  c.lineWidth=2;c.strokeStyle='#0b1424';c.fillStyle='#bdff3a'
  c.beginPath();c.moveTo(0,-9);c.lineTo(6,0);c.lineTo(0,7);c.lineTo(-6,0);c.closePath();c.fill();c.stroke()
  c.restore()
  return {x,z,ex,ez,tx,tz,r}
 })
}
function coords(e){let r=map.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]}
map.onpointerdown=e=>{
 let [x,z]=coords(e)
 for(let key of ['tilt','position','aim'])for(let [i,h] of handles.entries()){
  if(cpu&&i===1||friend?.hidden(i))continue
  const [hx,hz,hit]=key==='tilt'?[h.tx,h.tz,11]:key==='aim'?[h.ex,h.ez,17]:[h.x,h.z,h.r+2]
  if(hypot(x-hx,z-hz)<hit){
   action={i,key,dx:x-h.x,dz:z-h.z};map.setPointerCapture(e.pointerId);e.stopPropagation();return
  }
 }
}
map.onpointermove=e=>{
 if(!action)return
 const [x,z]=coords(e),{i,key,dx,dz}=action,h=handles[i],p=pos[i]
 if(key!=='position')p[key==='tilt'?'tiltDir':'bearing']=(360+Math.round(Math.atan2(x-h.x,h.z-z)*180/PI))%360
 else{
  let scale=2*(cam.position.y-tops[i].position.y-24)*Math.tan(PI/12)/area.clientHeight
  place(i,p.x+(x-dx-h.x)*scale,p.z+(z-dz-h.z)*scale)
 }
 sync()
}
map.onlostpointercapture=()=>{action=null}
const batchActions={
 show:()=>open(-3),
 current:()=>({name:'Current launch',inf:arena.infinity,grip:arena.grip,size:arena.size,cfg:getConfig()}),
 load:(setup,row,replay)=>{
  if(replay)solver.value='classic'
  dialog.close()
  reset()
  lining=setup.lining??100;insertWidth=setup.width??100;pattern=setup.pattern??0;depthPct=setup.relief??4;scale.value=row.size;grade.value=row.grade;center.value=setup.center??stockCenter;bounce.value=setup.bounce??15;friction.value=setup.friction??100
  $('#stadia').value=setup.inf?'bx46':'bx10'
  setGrip(setup.grip);changeStadium()
  const cfg=setup.recorded?setup.cfg:releaseFor({...setup,vary:replay&&setup.vary},row.size,row.seed)
  usePair(cfg.map((p,i)=>p.build||stockKeys[i]))
  cfg.forEach(({rpm,tilt,build,...location},i)=>{
   Object.assign(pos[i],location,{autoHeight:!!location.autoHeight})
   const sliders=panes[i].querySelectorAll('.setup input[type=range]')
   panes[i].setRPM(rpm);sliders[1].value=tilt
   sliders[1].oninput()
  })
  rememberPositions();sync()
  if(replay){
   all('#cameras button')[1].click();all('#speeds button')[1].click()
   if(!trails)$('#trail').click()
   demo=true;looping=setup.inf&&!setup.sample;toggle(row.seed)
  }
 }
}
// Each mode owns its stadium and release settings for the lifetime of the tab.
const modeSetups=new Map()
function modeView(){
 maxLaunchRPM=simple?playerMaxRPM:16000
 rate=speeds[2];select('#speeds',2)
 for(const pane of panes){
  pane.querySelector('.rpmField input[type=range]').min=simple?1500:3000
  pane.querySelector('.rpmField input[type=range]').max=maxLaunchRPM
  pane.querySelector('.typed').title=simple?'Launch speed up to 8,500 RPM':'Type a positive RPM, including values beyond the slider. Press Enter to set it.'
  const height=pane.querySelector('[data-k=height]')
  height.max=simple?playerMaxHeight:1830
  height.step=simple ? .2 : 1
 }
 document.body.classList.toggle('player',simple)
 select('#playMode',simple?0:1)
 panes.forEach((pane,i)=>{
  const b=pane.querySelector('.editBuild')
  b.textContent=simple?'Pick Bey':'Edit Bey'
  b.setAttribute('aria-label',(simple?'Pick':'Edit')+' P'+(i+1)+' Bey')
 })
}
function switchMode(next){
 if(next===simple||playing&&simple||friend?.active)return
 if(placing)edit()
 if(cpu)setCPU(false)
 modeSetups.set(simple,{...arena,inf:arena.infinity,cfg:getConfig()})
 const saved=modeSetups.get(next)
 simple=next;modeView()
 const keys=simple?randomPair():savedPair(false)
 const setup=saved||{
  inf:arena.infinity,size:1,grade:1,center:stockCenter,bounce:15,friction:100,grip:0,
  cfg:defaults.map((c,i)=>({...c,z:Math.round(c.z*arena.aspect),build:keys[i],
   rpm:i?8000:8500,tilt:i?6:10,autoHeight:true}))
 }
 batchActions.load(setup,setup,false)
 msg.classList.remove('dual')
 try{history.replaceState(null,'',simple?'#player':'#lab')}catch{}
}
all('#playMode button').forEach((b,i)=>b.onclick=()=>switchMode(i===0))
modeView()
const openWinner=setupBatch(batchActions)
// Player mode owns the opponent settings. The lab never changes its launches.
const cpuPanel=document.createElement('section')
cpuPanel.id='cpuPanel'
cpuPanel.className='settings'
cpuPanel.innerHTML=`<label for="difficulty">CPU level</label>
 <select id="difficulty"><option>Rookie</option><option selected>Skilled</option><option>Expert</option></select>
 <div class="ready">Ready</div>`
panes[1].append(cpuPanel)
let cpu=false,lastRead=null
const keysNow=()=>specs.map(s=>s.key)
let analysisWorker=null,replies=[],lastOpening=null
function forgetRound(){
 analysisWorker?.terminate()
 analysisWorker=null
 lastRead=null
 lastOpening=null
 replies=[]
}
function recordOpening(left){
 const earlier=lastOpening
 forgetRound()
 lastOpening={...left}
 lastRead=readLaunch(left,arena.infinity)
 if($('#difficulty').selectedIndex!==2||typeof Worker==='undefined')return
 // Search for replies for the following round only.
 let worker
 try{worker=new Worker(new URL('./counter.mjs?live=17',import.meta.url),{type:'module'})}
 catch{return} // Keep the trained policy if this browser blocks workers.
 analysisWorker=worker
 worker.onmessage=e=>{if(analysisWorker===worker)replies=e.data}
 worker.onerror=()=>{worker.terminate();if(analysisWorker===worker)analysisWorker=null}
 worker.postMessage({keys:keysNow(),infinity:arena.infinity,previous:lastRead,left,earlier})
}
function showControls(){
 const locked=placing||playing
 for(const button of all('#matchControls button'))button.disabled=locked
 cpuPanel.hidden=!cpu||playing
 friend?.sync()
}
function setCPU(on){
 if(cpu===on||placing||playing)return
 if(bout)reset()
 cpu=on;forgetRound()
 document.body.classList.toggle('cpu',cpu)
 select('#opponent',cpu?1:0)
 panes[1].querySelector('.idline strong').textContent=cpu?'CPU':'P2'
 if(!cpu&&hypot(pos[0].x-pos[1].x,pos[0].z-pos[1].z)<58){
  pos[1].x=pos[0].x>0?-96:96;pos[1].z=0
  rememberPositions();sync()
 }
 showControls();draw=true
}
function selectBeys(keys){
 if(friend?.active)return friend.pick(keys)
 forgetRound()
 usePair(keys)
 reset()
}
$('#shuffle').onclick=()=>selectBeys(randomPair(keysNow()))
$('#cpuPlay').onclick=()=>setCPU(true)
$('#localPlay').onclick=()=>setCPU(false)
showControls()

rememberPositions();displayShape();sync()
$('#loading').remove();launch.disabled=false;requestAnimationFrame(tick)
friend=initFriend({
 api:location.hostname.endsWith('.github.io')?'https://spinfield-x-lab-74.prosperouscello32.chatgpt.site':location.origin,
 getConfig,keys:keysNow,pair:usePair,reset,
 stadium:()=>$('#stadia').value,
 busy:()=>placing||playing,
 enter(stadium,saved){
  setCPU(false);forgetRound();reset()
  if($('#stadia').value!==stadium){$('#stadia').value=stadium;changeStadium()}
  // A tab reload can rejoin an already locked launch. Restore only our own controls.
  if(saved){
   const {rpm,tilt,build,...location}=saved,i=friend.seat
   Object.assign(pos[i],location)
   const slider=panes[i].querySelectorAll('.setup input[type=range]')[1]
   panes[i].setRPM(rpm);slider.value=tilt;slider.oninput()
   rememberPositions();sync()
  }
 },
 start(config,seed){
  reset()
  usePair(config.map(c=>c.build))
  beginBattle(config,seed)
 },
 exit(){
  if(replay)stopReplay()
  playing=false
  if(placing)edit()
  if(hypot(pos[0].x-pos[1].x,pos[0].z-pos[1].z)<58){restorePoints();rememberPositions();sync()}
  reset()
 }
})
if(['#burst','#dragonic','#grip','#clash'].includes(location.hash))example(location.hash.slice(1))
if(['#infinity-large','#xtreme-large'].includes(location.hash)){
 $('#stadia').value=location.hash==='#infinity-large'?'bx46':'bx10';scale.value=4;changeStadium()
}
if(location.hash==='#slopes')$('#compare').click()
if(location.hash==='#batch')$('#batchOpen').click()
if(location.hash==='#best')openWinner(true)
if(location.hash==='#optimal')openWinner(false)

if(location.hash==='#rail-check'){
 bounce.value=15
 scale.value=6;grade.value=.29;changeStadium()
 const cfg=[{x:-576,z:108,tilt:10,rpm:16000,height:14,down:.25,speed:.38,bearing:208},{x:510,z:300,tilt:12,rpm:16000,height:14,down:.25,speed:0,bearing:20}]
 cfg.forEach(({rpm,tilt,...p},i)=>{
  Object.assign(pos[i],p,{autoHeight:false})
  const sliders=panes[i].querySelectorAll('.setup input[type=range]')
  panes[i].setRPM(rpm);sliders[1].value=tilt
  sliders[1].oninput()
 })
 sync();rememberPositions();toggle(2582552960);now=1.5
 all('#speeds button')[0].click();$('#trail').click()
}

if(location.hash==='#editor')openEditor(0,specs)
if(location.hash==='#drop'){
 scale.value=6;shapeInput();pitch=.45
}

if(location.hash==='#rebound'){
 $('#stadia').value='bx46';scale.value=6;grade.value=.3;center.value=57.7
 bounce.value=70;friction.value=100;changeStadium();pitch=.24
 pos.forEach((p,i)=>Object.assign(p,{x:i?390:-390,z:0,height:1372,autoHeight:false,speed:0,down:0}))
 rememberPositions();sync()
}
if(location.hash==='#narrow'){
 $('#stadia').value='bx46';scale.value=6;grade.value=2.5;center.value=20
 changeStadium();pitch=.45
}

import {installGuide} from './guide.mjs'
installGuide({open,load:batchActions.load,playRound(setup,a,cb){
 solver.value='classic';batchActions.load(setup,a,false)
 all('#cameras button')[1].click();all('#speeds button')[4].click()
 if(!trails)$('#trail').click()
 looping=false;endRound=cb;toggle()
},setArena(a){
 dialog.close();reset()
 lining=a.lining??100;insertWidth=a.width??100;pattern=a.pattern??0;depthPct=a.relief??4;scale.value=a.size;grade.value=a.grade;center.value=a.center
 bounce.value=a.bounce;friction.value=a.friction
 $('#stadia').value='bx46';setGrip(a.grip);changeStadium()
}})

import {insertPreset} from './insert.mjs'
import {floorEditor} from './floor-editor.mjs'
function loadOrbit(i){
 solver.value='classic'
 const setup=insertPreset(i)
 batchActions.load(setup,setup,false)
 all('#cameras button')[1].click();all('#speeds button')[3].click()
 if(!trails)$('#trail').click()
}
floorEditor({
 open:()=>open(-5),close:()=>dialog.close(),slider,loadOrbit,
 replay:()=>!!bout,
 apply(s){
  pattern=s.pattern;depthPct=s.relief;lining=s.lining;insertWidth=s.width
  friction.value=s.friction
  shapeInput();commitShape()
 }
})
if(location.hash==='#infinity'){$('#stadia').value='bx46';changeStadium()}
if(location.hash==='#rally')loadOrbit(5)
if(location.hash==='#intercept')loadOrbit(4)
if(location.hash==='#orbit')loadOrbit(2)
if(['#orbit-fast','#spiral'].includes(location.hash))loadOrbit(3)
if(location.hash==='#deep-smooth')loadOrbit(1)
if(location.hash==='#orbit-stock')loadOrbit(0)
if(location.hash==='#floor')$('#floorOpen').click()

// Reproduce with the original Player release checks and exact stored inputs.
// Editable Lab controls are populated independently of the solver call.
const showGames=gameHistory((game,watch)=>{
 solver.value='rigid'
 const setup={inf:game.stadium==='bx46',grip:0,grade:1,size:1,recorded:true,cfg:game.config}
 batchActions.load(setup,setup,false)
 if(!watch)return
 const {round,verified}=reproduce(game)
 bout=round;bout.seed=game.seed;bout.bits=specs.map(s=>s.bit.id);bout.rpmScale=maxLaunchRPM
 bout.archiveNote='Attempt '+game.attempt+' · '+game.engine+' · '+(verified?'Winner, finish and duration match':'Result differs or was never confirmed')
 indexLocks();toggle()
 $('#state').textContent=verified?'REPLAY':'UNVERIFIED'
})
