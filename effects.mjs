import {Vector3} from './three.module.min.js'
import {fps,ground,arena,tractionAt} from './physics.mjs'

// The bit's contact patch has its own texture. The first layer is always
// rotation, the second is tip friction and the third is the edge under lean.
// [spin pitch, tip sample, pitch, gain, edge sample, pitch, gain, lean onset]
const voices={
 F: [1.02,'slide',1.09,.082,'whizz',.80,.039,.08],
 LF:[.84,'skirt',.86,.098,'slide',.74,.053,.05],
 T: [1.11,'whizz',.78,.045,'slide',1.25,.071,.13],
 B: [.92,'roll',1.24,.066,'whizz',.64,.014,.24],
 N: [1.22,'whizz',1.31,.036,'grain',1.46,.016,.21],
 HN:[1.36,'whizz',1.53,.027,'slide',1.52,.029,.16],
 P: [1.07,'whizz',1.08,.04,'skirt',1.34,.088,.085],
 GF:[.91,'slide',.81,.077,'teethRun',1.10,.052,.035],
 GP:[1.15,'grain',.92,.029,'slide',1.03,.078,.085],
 A: [.78,'skirt',1.16,.093,'teethRun',1.36,.049,.045],
 H: [1.00,'grain',.71,.042,'slide',.92,.05,.10],
 DB:[.80,'roll',.83,.079,'skirt',.69,.11,.33]
}
const textures=['spin','slide','grain','teethRun','roll','skirt','whizz']
function spinLayers(id,f,k,rate){
 const [tone,tip,tp,tg,edge,ep,eg,onset]=voices[id]||voices.F
 const w=Math.abs(f[k+4]),speed=Math.hypot(f[k+7],f[k+8])
 const lean=Math.hypot(f[k+5],f[k+6])
 const rpm=w*30/Math.PI
 const spin=clamp(rpm/1000)*Math.min(1.18,Math.sqrt(rpm/9500))
 const pitch=(.43+.78*Math.sqrt(Math.min(3,rpm/10000)))*rate**.06
 const contact=f[k+2]>.00015?0:Math.sqrt(tractionAt(Math.hypot(f[k],f[k+1]/arena.aspect)/arena.size)*arena.friction/100)
 const drift=clamp(speed/4),shoulder=clamp((lean-onset)/.18)
 const rubbing=contact*Math.min(1.2,.50*spin+.64*drift+.16*shoulder)
 const motion=.48+.35*pitch+.30*drift
 return [
  ['spin',tone*pitch,.079*spin],
  [tip,tp*motion,tg*rubbing*(1-.4*shoulder)],
  [edge,ep*motion,eg*rubbing*(shoulder+.12*drift)]
 ]
}
const variants=['pull','metal','strike','bowl']
const names=[...textures,...variants.flatMap(key=>[0,1,2].map(n=>key+n)),'rev','burst','pocket']
const clamp=x=>Math.max(0,Math.min(1,x))
// A read-only cue sheet. Group chatter from adjacent solver steps into one
// audible contact. Never change the action log, physics or release seed.
function cueSheet(b,from=0){
 const cues=[{t:0,name:'pull',gain:.43}],f=b.frames
 const frame=(t,i)=>Math.min(f.length-20,Math.round(t*fps)*20)+i*10
 // Rail[3] is the first positive gear impulse. A wall bounce leaves it null.
 // Sample the short run-up from the replay so a harder catch revs higher.
 const revs=[]
 for(const [,,i,mesh] of b.events.filter(e=>e[1]==='Rail'&&e[3]!=null)){
  const start=frame(mesh,i)
  const speed=k=>Math.hypot(f[k+7],f[k+8])
  const entry=speed(Math.max(i,start-20))
  let peak=speed(start)
  for(let k=start+20;k<f.length&&k<=start+20*Math.round(.09*fps);k+=20)peak=Math.max(peak,speed(k))
  const rise=clamp((peak-entry)/5)
  const power=clamp(.65*rise+.35*peak/8)
  const cue={t:mesh,name:'rev',x:f[start],z:f[start+1],height:.009,
   gain:.067+.175*power,pitch:.79+.32*clamp(peak/9),rise}
  revs.push(cue)
 }
 // A simultaneous catch or rapid re-engagement should make one engine swell.
 if(revs.some(q=>q.t<.3))cues[0].gain=.22
 let previous
 for(const q of revs.sort((a,b)=>a.t-b.t)){
  if(previous&&q.t-previous.t<.275){
   if(q.t-previous.t<.06){
    previous.x=(previous.x+q.x)/2
    previous.z=(previous.z+q.z)/2
    for(const k of ['gain','pitch','rise'])previous[k]=Math.max(previous[k],q[k])
   }
   continue
  }
  cues.push(q);previous=q
 }
 let previousHit=-1,previousDash=-1,previousWall=-1
 for(const e of b.events){
  const [t,type,index]=e
  if(type==='Hit'){
   if(index<.007||t-previousHit<.05)continue
   previousHit=t
   const power=clamp(index/.20),strong=index>=.10||e[8]
   const height=.022+(f[frame(t,0)+2]+f[frame(t,1)+2])*.5
   cues.push({t,name:strong?'strike':'metal',x:e[3],z:e[4],height,power,gain:.14+.69*Math.sqrt(power),
    sparks:strong?9:power>.17?4:0,life:strong?.125:.083})
  }else if(type==='Dash'||type==='Dragonic Break'){
   if(t-previousDash<.23&&type==='Dash')continue
   previousDash=t
   cues.push({t,x:e[3],z:e[4],height:.009,power:.34,sparks:4,life:.095,player:index})
  }else if(type==='Burst'){
   cues.push({t,name:'burst',x:e[3],z:e[4],height:.017+f[frame(t,index)+2],power:1,gain:.70,sparks:24,life:.34})
  }else if(type==='Pocket'){
   cues.push({t,name:'pocket',x:e[4],z:e[5],height:.01,gain:.41})
  }else if(type==='Rail'&&e[3]===null&&t-previousWall>.19){
   const j=frame(t,index)
   if(Math.hypot(f[j+7],f[j+8])<1.1)continue
   previousWall=t
   cues.push({t,name:'bowl',gain:.14,x:f[j],z:f[j+1],height:.01})
  }
 }
 // Detect the initial landing or a substantial rebound in the recorded
 // trajectory, including when the actual contact is between display frames.
 for(const i of [0,10]){
  let previous=-1
  for(let k=i+20*Math.max(1,Math.floor(from*fps));k<f.length;k+=20){
   const t=Math.floor(k/20)/fps
   if(t-previous<.12||f[k-11]>-.48||f[k+9]<0||f[k+2]>.016)continue
   previous=t
   cues.push({t,name:'bowl',gain:.09+.24*clamp(-f[k-11]/5),x:f[k],z:f[k+1],height:0})
  }
 }
 // Keep a small plastic contact from obscuring a simultaneous blade hit.
 const important=cues.filter(q=>q.name!=='bowl')
 return cues.filter(q=>q.name!=='bowl'||!important.some(p=>Math.abs(p.t-q.t)<.046))
  .sort((a,b)=>a.t-b.t||b.gain-a.gain)
}
function soundBank(){
 // Fetch the small local recordings in advance. No sound starts before a gesture.
 const raw=names.map(n=>fetch(new URL('./fx/'+n+'.wav',import.meta.url)).then(r=>r.ok?r.arrayBuffer():null).catch(()=>null))
 let ctx,master,volume=1
 const sounds={},active=new Set(),last={},next={}
 function decode(decoder){
  names.forEach(async (key,i)=>{
   try{const bytes=await raw[i];if(bytes)sounds[key]=await decoder.decodeAudioData(bytes.slice(0))}catch{}
  })
 }
 // Decode as soon as the files arrive, including before keyboard launches.
 let prepared=false
 try{decode(new OfflineAudioContext(1,1,32000));prepared=true}catch{}
 function unlock(){
  if(!ctx){
   const AC=window.AudioContext||window.webkitAudioContext
   if(!AC)return
   try{ctx=new AC()}catch{return}
   master=ctx.createGain();master.gain.value=volume;master.connect(ctx.destination)
   if(!prepared)decode(ctx)
  }
  if(ctx.state!=='running')ctx.resume().catch(()=>{})
 }
 function fade(node){
  const t=ctx.currentTime
  node.level.gain.cancelScheduledValues(t)
  node.level.gain.setTargetAtTime(0,t,.006)
  node.source.stop(t+.032)
  active.delete(node)
 }
 function stop(){
  loops.clear()
  for(const node of active)fade(node)
  for(const key in last)delete last[key]
 }
 // At most three persistent voices per top. Smooth the frame updates to
 // avoid clicks on slow-motion replays, takeoff and touchdown.
 const loops=new Map()
 function spin(i,id,f,k,pan,rate){
  if(!volume||!ctx||ctx.state!=='running'||document.hidden)return
  const t=ctx.currentTime
  const duck=t-(last.blade??-1)<.095?.35:t-(last.rev??-1)<.21?.62:1
  const layers=spinLayers(id,f,k,rate)
  for(let j=0;j<layers.length;j++){
   const [key,pitch,gain]=layers[j],slot=i*3+j
   if(!sounds[key])continue
   let n=loops.get(slot)
   if(n&&n.name!==key){fade(n);loops.delete(slot);n=null}
   if(!n){
    if(!gain)continue
    const level=ctx.createGain(),source=ctx.createBufferSource()
    source.buffer=sounds[key];source.loop=true;source.playbackRate.value=pitch
    level.gain.value=0;source.connect(level)
    const panner=ctx.createStereoPanner?.()
    if(panner){panner.pan.value=pan;level.connect(panner);panner.connect(master)}
    else level.connect(master)
    n={name:key,level,source,panner}
    loops.set(slot,n);active.add(n)
    source.onended=()=>active.delete(n)
    source.start(0,source.buffer.duration*((i*.47+j*.29)%1))
   }
   n.source.playbackRate.setTargetAtTime(pitch,t,.033)
   n.level.gain.setTargetAtTime(gain*duck,t,gain?.025:.006)
   n.panner?.pan.setTargetAtTime(pan,t,.035)
  }
 }
 function play(name,gain,pitch,pan=0,rise=0){
  if(!volume||!ctx||ctx.state!=='running'||document.hidden)return
  const t=ctx.currentTime
  const family=name==='metal'||name==='strike'?'blade':name
  if(t-(last[family]??-1)<(name==='rev'?.255:name==='bowl'?.105:.05))return
  let key=name
  if(variants.includes(name)){
   const n=next[name]??0
   next[name]=(n+1)%3
   key=name+n
  }
  if(!sounds[key])return
  last[family]=t
  // Let the metal transient cut through a rev without stacking engines.
  for(const n of active)if(n.name==='rev'){
   if(name==='rev')fade(n)
   else if(family==='blade'||name==='burst')n.level.gain.setTargetAtTime(n.gain*.24,t,.01)
  }
  const level=ctx.createGain(),source=ctx.createBufferSource(),node={source,level,name,gain}
  level.gain.value=gain;source.buffer=sounds[key];source.playbackRate.value=pitch
  if(name==='rev'){
   source.playbackRate.setValueAtTime(pitch,t)
   source.playbackRate.linearRampToValueAtTime(pitch*(1+.22*rise),t+.18)
  }
  source.connect(level)
  if(pan&&ctx.createStereoPanner){
   const p=ctx.createStereoPanner();p.pan.value=pan;level.connect(p);p.connect(master)
  }else level.connect(master)
  source.onended=()=>active.delete(node)
  active.add(node);source.start()
  return node
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
 function endSpin(){
  for(const n of loops.values())fade(n)
  loops.clear()
 }
 return {unlock,play,spin,stop,endSpin,setVolume(v){
  volume=clamp(v)
  if(master)master.gain.setTargetAtTime(volume,ctx.currentTime,.01)
  if(!volume)stop()
 }}
}

export function createEffects({area,cam}){
 const canvas=document.createElement('canvas')
 canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none'
 canvas.setAttribute('aria-hidden','true');area.append(canvas)
 const ctx=canvas.getContext('2d'),bank=soundBank(),v=new Vector3()
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)')
 let round,cues=[],time=-1,dirty=false,eventCursor=0,recent=[]
 function clear(){
  if(dirty)ctx.clearRect(0,0,canvas.width,canvas.height)
  dirty=false
 }
 function reset(){
  bank.stop();clear();round=null;time=-1;cues=[]
 }
 function project(q){
  return v.set(1000*q.x,1000*(ground(q.x,q.z)+q.height),1000*q.z).project(cam)
 }
 function draw(q,age){
  const w=area.clientWidth,h=area.clientHeight,dpr=Math.min(2,window.devicePixelRatio||1)
  if(!w||!h)return
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
   canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
  }
  const a=project(q)
  if(Math.abs(a.z)>1||Math.abs(a.x)>1||Math.abs(a.y)>1)return
  const x=(a.x+1)*w*.5,y=(1-a.y)*h*.5,p=age/q.life
  dirty=true
  ctx.save();ctx.scale(dpr,dpr);ctx.translate(x,y)
  const size=Math.min(1.25,Math.max(.62,h/600))
  ctx.scale(size,size);ctx.lineCap='round'
  const main=q.player===0?'#6ccfff':q.player===1?'#ff707d':'#ffbe47'
  if(q.name==='burst'){
   // A single expanding pressure ring, with short hot fragments trailing it.
   ctx.save()
   ctx.scale(1,.74)
   const ring=16+91*(1-(1-p)**3)
   ctx.globalAlpha=.88*(1-p)**2
   ctx.lineWidth=1+5*(1-p)**3
   ctx.strokeStyle='#ffbc49'
   ctx.beginPath();ctx.arc(0,0,ring,0,Math.PI*2);ctx.stroke()
   ctx.strokeStyle='#fff8cf';ctx.lineWidth=2
   ctx.beginPath();ctx.arc(0,0,ring*.89,0,Math.PI*2);ctx.stroke()
   ctx.restore()
  }
  const radius=(q.name==='burst'?55:12+17*q.power)*(1-p)
  const light=ctx.createRadialGradient(0,0,0,0,0,radius)
  light.addColorStop(0,'#fff');light.addColorStop(.3,main);light.addColorStop(1,main+'00')
  ctx.globalAlpha=.8*(1-p)**3;ctx.fillStyle=light
  ctx.fillRect(-radius,-radius,2*radius,2*radius)
  for(let i=0;i<q.sparks;i++){
   const angle=q.t*27.17+i*2.39996
   const travel=(.56+.44*Math.cos(i*3.71)**2)*(q.name==='burst'?102:20+31*q.power)
   const distance=travel*(1-(1-p)**2),tail=(1-p)*(5+q.power*10)
   const dx=Math.cos(angle),dy=Math.sin(angle)*.78
   ctx.globalAlpha=(1-p)**1.6
   ctx.strokeStyle=q.name==='burst'&&i%4===1?'#ff7134':i%3?main:'#fffbe6';ctx.lineWidth=(1.2+q.power)*(1-p)
   ctx.beginPath();ctx.moveTo(dx*distance,dy*distance+10*p*p)
   ctx.lineTo(dx*(distance+tail),dy*(distance+tail)+10*p*p);ctx.stroke()
  }
  ctx.restore()
 }
 function update({bout,now,playing,rate,placing}){
  clear()
  if(!bout||placing){if(round)reset();return}
  if(bout!==round){
   reset();round=bout;eventCursor=0;recent=[]
   if(!bout.advanceTo)cues=cueSheet(bout)
  }
  if(bout.advanceTo){
   // Live rounds have no future samples. Keep only the recent contacts
   // and landings needed to group sounds and draw the active sparks.
   const from=Math.max(0,Math.min(now,time)-.4)
   while(eventCursor<bout.events.length){
    const e=bout.events[eventCursor++]
    if(e[1]!=='Lock')recent.push(e)
   }
   recent=recent.filter(e=>e[0]>=from||(e[1]==='Rail'&&e[3]>=from))
   cues=cueSheet({frames:bout.frames,events:recent},from)
  }
  if(now<time){bank.stop();time=now===0?-1:now}
  const audible=playing&&(time<0?now<=.21:now-time<=.105*rate+.01)
  if(!playing)bank.stop()
  for(const q of cues){
   if(q.t>now)break
   const age=now-q.t
   if(audible&&q.name&&q.t>time){
    const pan=q.x===undefined?0:Math.max(-.55,Math.min(.55,project(q).x*.75))
    bank.play(q.name,q.gain,rate**.04*(q.pitch??(1+.025*Math.sin(q.t*231))),pan,q.rise)
   }
   if(!reduced.matches&&q.sparks&&age<q.life)draw(q,age)
  }
  if(audible&&bout.debris)for(const path of bout.debris){
   if(!path)continue
   for(const contact of path.landings){
    const t=bout.t+contact.t
    if(time<t&&t<=now)bank.play(contact.lower?'bowl':'metal',.16,.87)
   }
  }
  if(playing&&now<bout.t){
   const f=bout.frames,base=Math.min(f.length-20,Math.floor(now*fps)*20)
   for(let i=0;i<2;i++){
    const k=base+i*10
    const a=project({x:f[k],z:f[k+1],height:f[k+2]+.018})
    const pan=Math.max(-.76,Math.min(.76,a.x*.92))
    bank.spin(i,bout.bits?.[i],f,k,pan,rate)
   }
  }else if(playing)bank.endSpin()
  time=now
 }
 return {unlock:bank.unlock,setVolume:bank.setVolume,update,reset}
}
