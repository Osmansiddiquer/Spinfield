import {finishSeconds} from './physics.mjs'
import {createEffects} from './effects.mjs'
// Preserve the source MP3s. Match measured integrated loudness at playback.
const tracks=[
 {title:'Bey Battle',file:'bey-battle',lufs:-18.1},
 {title:'Extreme Dash V2',file:'extreme-dash-v2',lufs:-21.3},
 {title:'Overdrive',file:'overdrive',lufs:-17},
 {title:'Gravity',file:'gravity',lufs:-16.7},
 {title:'Afterburn',file:'afterburn',lufs:-16.6}
]
const playlists=new Map([['uploads',[0,1]],['originals',[2,3,4]],['all',tracks.map((_,i)=>i)]])
tracks.forEach(({file},i)=>playlists.set(file,[i]))
const $=id=>document.getElementById(id)
export function battleSound(area,cam,slider){
 const effects=createEffects({area,cam})
 const prefs='spinfield.audio.v1'
 const buffers=new Map()
 const picker=$('soundtrack')
 for(const {file,title} of tracks)$('singles').append(new Option(title,file))
 let fade,level=1
 let ctx,source,master,current,bout,active=false,offset=0,startedAt=0,lastTrack=-1,queued=false
 let mix={fx:70,music:24,muted:false,playlist:'uploads'}
 try{
  const m=JSON.parse(localStorage.getItem(prefs))
  if(m&&[m.fx,m.music].every(x=>Number.isFinite(x)&&x>=0&&x<=100))Object.assign(mix,{fx:m.fx,music:m.music,muted:!!m.muted})
  if(playlists.has(m?.playlist))mix.playlist=m.playlist
 }catch{}
 picker.value=mix.playlist
 function volume(){return mix.music/100*10**((-17-tracks[current].lufs)/20)}
 function choose(){
  const pool=playlists.get(mix.playlist)
  const bag=pool.length===1?pool:pool.filter(i=>i!==lastTrack)
  $('nextSong').hidden=pool.length===1
  current=bag[Math.floor(Math.random()*bag.length)]
  $('song').textContent=tracks[current].title
  offset=0
 }
 function stop(remember=false){
  $('musicStatus').textContent=mix.muted||!mix.music?'Music off':remember?'Paused':'Up next'
  if(!source)return
  const t=ctx.currentTime
  if(remember)offset=Math.max(0,t-startedAt)%source.buffer.duration
  source.stop(t+.09);source.onended=null
  master.gain.cancelScheduledValues(t)
  master.gain.setTargetAtTime(0,t,.02)
  source=null
 }
 function preload(){
  if(!ctx||buffers.has(current)||mix.muted||!mix.music)return
  const index=current
  const url=new URL('./music/'+tracks[index].file+'.mp3',import.meta.url)
  buffers.set(index,fetch(url).then(r=>{
   if(!r.ok)throw Error('Audio unavailable')
   return r.arrayBuffer()
  }).then(data=>ctx.decodeAudioData(data)).catch(()=>{buffers.delete(index);return null}))
 }
 async function play(){
  if(!ctx||!active||mix.muted||!mix.music||source)return
  const index=current
  preload()
  const buffer=await buffers.get(index)
  if(!active||mix.muted||!mix.music||source||index!==current)return
  if(!buffer){$('song').textContent='Music unavailable';return}
  $('musicStatus').textContent='Now playing'
  $('song').textContent=tracks[index].title
  source=ctx.createBufferSource()
  source.buffer=buffer
  master=ctx.createGain();master.gain.value=0
  // A separate gain keeps the finish envelope independent of the user's
  // volume, even when a track loads or changes partway through the finish.
  fade=ctx.createGain();fade.gain.value=level
  source.connect(master).connect(fade).connect(ctx.destination)
  master.gain.setTargetAtTime(volume(),ctx.currentTime,.09)
  startedAt=ctx.currentTime-offset
  source.onended=()=>{source=null;choose();play()}
  source.start(0,offset)
  lastTrack=current;queued=false
 }
 function unlock(){
  effects.unlock()
  try{
   const Audio=window.AudioContext||window.webkitAudioContext
   if(!Audio)return
   ctx??=new Audio()
   if(ctx.state==='suspended')ctx.resume().catch(()=>{})
   preload()
  }catch{}
 }
 function controls(){
  for(const id of ['fx','music']){
   const range=$(id+'Level')
   range.value=mix[id];slider(range)
   $(id+'Pct').textContent=mix[id]+'%'
  }
  $('muteAll').textContent=mix.muted?'Unmute':'Mute all'
  $('muteAll').setAttribute('aria-pressed',mix.muted)
  $('soundButton').classList.toggle('silent',mix.muted||!(mix.fx||mix.music))
  effects.setVolume(mix.muted?0:mix.fx/100)
  if(mix.muted||!mix.music){stop(true);$('musicStatus').textContent='Music off'}
  else if(source)master.gain.setTargetAtTime(volume(),ctx.currentTime,.025)
  else play()
 }
 function change(){
  unlock();controls()
  try{localStorage.setItem(prefs,JSON.stringify(mix))}catch{}
 }
 for(const id of ['fx','music'])$(id+'Level').oninput=e=>{
  mix[id]=+e.target.value;mix.muted=false;change()
 }
 $('muteAll').onclick=()=>{mix.muted=!mix.muted;change()}
 picker.onchange=()=>{
  stop();mix.playlist=picker.value;lastTrack=current;choose();queued=!active
  change()
 }
 $('nextSong').onclick=()=>{
  stop();lastTrack=current;choose();queued=!active
  unlock();controls()
 }
 choose();controls()
 // A gesture may precede the first animation frame by a full simulation.
 $('launch').addEventListener('pointerdown',unlock)
 document.addEventListener('keydown',e=>{if(e.code==='Space'||e.code==='Enter')unlock()})
 $('soundButton').addEventListener('click',unlock)
 function update(state){
  const run=!!(state.bout&&state.playing&&!document.hidden)
  if(state.bout!==bout){
   stop();offset=0
   if(!state.bout&&lastTrack!==-1&&!queued){choose();queued=true}
   if(state.bout&&lastTrack!==-1&&!queued)choose()
   if(state.bout)queued=false
   bout=state.bout
   active=false
  }
  const age=bout&&bout.finish!=='Restart'?state.now-bout.t:0
  const u=Math.min(1,Math.max(0,age/finishSeconds))
  const next=1-u*u*(3-2*u)
  if(level!==next){
   level=next
   if(source)fade.gain.setTargetAtTime(level,ctx.currentTime,.012)
  }
  if(active!==run){
   active=run
   if(run)play()
   else stop(true)
  }
  effects.update(state)
 }
 return {unlock,update}
}
