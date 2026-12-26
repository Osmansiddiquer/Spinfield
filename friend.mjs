// One private invitation, two seats. Only committed launches enter the live solver.
const $=selector=>document.querySelector(selector)
const roomPattern=/^[a-f0-9]{32}$/
function randomToken(){
 return Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('')
}
async function post(api,action,data){
 const controller=new AbortController()
 const timeout=setTimeout(()=>controller.abort(),12000)
 try{
  const response=await fetch(api+'/api/'+action,{
   method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),
   credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal:controller.signal
  })
  const body=await response.json()
  if(!response.ok)throw Object.assign(new Error(body.error),{code:body.code})
  if(!roomPattern.test(body.room)||![0,1].includes(body.seat))throw new Error('Unexpected room response')
  return body
 }finally{clearTimeout(timeout)}
}
const recentKey='spinfield-series-v1'
export function recentSeries(){
 try{
  return JSON.parse(localStorage.getItem(recentKey)||'[]').filter(r=>/^[a-f0-9]{48}$/.test(r.archive))
 }catch{return []}
}
export function rememberSeries(state){
 const {archive,infinity,score}=state
 if(!archive)return
 try{
  const rows=recentSeries().filter(r=>r.archive!==archive)
  rows.unshift({archive,infinity,score,date:state.date??Date.now()})
  localStorage.setItem(recentKey,JSON.stringify(rows.slice(0,50)))
 }catch{}
}
const errors={
 changed:'Bey changed · Check your launch and ready again.',
 version:'Your versions differ. Both players should refresh Spinfield.',
 missing:'This challenge has expired. Start a new one.',
 forbidden:'This seat is no longer available.',
 full:'Both seats are taken. Ask your friend for a new link.',
 closed:'Your friend left the challenge.',
 invalid:'Check your Bey and release settings, then try again.'
}
function remember(room,token){
 try{
  const key='spinfield-seat-'+room
  if(token)sessionStorage.setItem(key,token)
  else sessionStorage.removeItem(key)
 }catch{}
}
function address(room){
 const url=new URL(location.href)
 if(room)url.searchParams.set('challenge',room)
 else url.searchParams.delete('challenge')
 history.replaceState(history.state,'',url)
}
function invite(room){
 const url=new URL(location.pathname,location.origin)
 url.searchParams.set('challenge',room)
 return url.href
}
export function initFriend(hooks){
 $('#opponent').insertAdjacentHTML('beforeend','<button id="friendPlay" aria-pressed="false" title="Challenge a friend online">Friend</button>')
 $('.matchBar').insertAdjacentHTML('beforeend',`
  <div id="friendBar" hidden>
   <span id="friendGame"></span>
   <strong id="friendScore" aria-live="polite"><span></span> – <span></span></strong>
   <button id="friendReview" hidden>Lab</button><button id="friendInvite">Invite</button><button id="friendLeave">Leave</button>
  </div>`)
 $('#arena').insertAdjacentHTML('beforeend','<div id="friendStatus" role="status" hidden></div>')
 document.body.insertAdjacentHTML('beforeend',`
  <dialog id="friendDialog" aria-labelledby="friendTitle">
   <small>ONLINE &nbsp; / &nbsp; BEST OF 10</small>
   <h2 id="friendTitle"></h2>
   <section id="friendSetup">
    <p>Win six games to take the series. A 5–5 split ends in a tie. Draws and restarts don’t count.</p>
    <p>You’ll see each other’s Bey. Choose your launch independently before each game.</p>
    <p class="recordInfo">Spinfield keeps both launches, the seed and the result after the room expires for Lab analysis and CPU development. Both players can review settings after the series ends.</p>
    <details id="recentSeries"><summary>Past series in Lab</summary><div></div></details>
    <label for="friendArena">Stadium</label>
    <select id="friendArena"><option value="bx10">Xtreme Stadium</option><option value="bx46">Infinity Stadium</option></select>
   </section>
   <section id="friendShare" hidden>
    <p>Send this link to one friend. Keep this tab open while they join.</p>
    <input id="friendLink" aria-label="Invitation link" readonly>
   </section>
   <p id="friendNotice" role="status"></p>
   <div class="friendActions"><button id="friendCancel">Cancel</button><button id="friendConfirm"></button></div>
  </dialog>`)
 const modal=$('#friendDialog'),confirm=$('#friendConfirm'),cancel=$('#friendCancel'),bar=$('#friendBar')
 const status=$('#friendStatus'),notice=$('#friendNotice'),launch=$('#launch'),arena=$('#friendArena')
 const panes=[$('#left'),$('#right')]
 let session=null,screen='',connecting=false
 function labUrl(key){
  const url=new URL(location.hostname.endsWith('.github.io')?hooks.api+'/lab/':location.pathname,location.origin)
  url.hash='series='+key
  return url.href
 }
 $('#friendReview').onclick=()=>window.open(labUrl(session.state.archive),'_blank','noopener,noreferrer')
 function show(type,title,button,action){
  screen=type
  if(type==='create'||type==='join'){
   const recent=$('#recentSeries'),list=recent.querySelector('div')
   list.replaceChildren()
   for(const r of recentSeries()){
    const link=document.createElement('a')
    link.href=labUrl(r.archive);link.target='_blank';link.rel='noopener noreferrer'
    link.textContent=new Date(r.date).toLocaleString()+' · '+(r.infinity?'Infinity':'Xtreme')+' · '+r.score.join('–')
    list.append(link)
   }
   recent.open=false;recent.hidden=type==='join'||!list.childElementCount
  }
  $('#friendTitle').textContent=title
  $('#friendSetup').hidden=type!=='create'&&type!=='join'
  arena.hidden=$('label[for=friendArena]').hidden=type!=='create'
  $('#friendShare').hidden=type!=='share'
  notice.textContent=''
  cancel.textContent=type==='share'?'Done':'Cancel'
  cancel.hidden=type==='error'
  confirm.hidden=false
  confirm.textContent=button
  confirm.disabled=false
  confirm.onclick=action
  if(!modal.open)modal.showModal()
 }
 cancel.onclick=()=>modal.close()
 modal.oncancel=e=>{if(connecting)e.preventDefault()}
 modal.onclose=()=>{if(!session&&!connecting&&new URL(location.href).searchParams.has('challenge'))address(null)}
 $('#friendPlay').onclick=()=>{
  if(session||hooks.busy())return
  arena.value=hooks.stadium()
  const token=randomToken()
  show('create','Challenge a friend','Create link',()=>connect('create',{token,build:hooks.keys()[0],infinity:arena.value==='bx46'}))
 }
 function share(){
  const link=$('#friendLink')
  link.value=invite(session.room)
  link.onclick=()=>link.select()
  show('share','Invite your friend','Copy link',async()=>{
   try{await navigator.clipboard.writeText(link.value);confirm.textContent='Copied'}
   catch{link.focus();link.select();notice.textContent='Copy the selected link to share it.'}
  })
 }
 $('#friendInvite').onclick=share
 $('#friendLeave').onclick=()=>{
  if(session.state.status==='done')return leave()
  show('leave','Leave the series?','Leave series',leave)
  notice.textContent='This will close the room for both players.'
 }
 function leave(reason){
  const s=session
  if(!s)return
  if(typeof reason!=='string'&&s.state.status!=='done')post(hooks.api,'leave',{room:s.room,token:s.token}).then(rememberSeries).catch(()=>{})
  clearTimeout(s.timer)
  session=null
  remember(s.room,null)
  address(null)
  modal.close()
  bar.hidden=status.hidden=true
  document.body.classList.remove('friend')
  for(const p of panes){
   p.classList.remove('friendOther','friendWaiting')
   for(const el of p.querySelectorAll('.settings,.editBuild'))el.inert=false
  }
  $('#workshop').close()
  hooks.exit()
  if(typeof reason==='string')show('error',reason,'Close',()=>modal.close())
 }
 async function connect(action,args){
  if(connecting||session)return
  connecting=confirm.disabled=cancel.disabled=true
  notice.textContent='Connecting…'
  let state
  try{state=await post(hooks.api,action,args)}
  catch(e){
   notice.textContent=errors[e.code]||'Unable to connect. Check your connection and try again.'
   if(errors[e.code]&&e.code!=='invalid')confirm.hidden=true
   return
  }finally{connecting=confirm.disabled=cancel.disabled=false}
  modal.close()
  const {seat,room}=state
  const s=session={seat,room,token:args.token,state,timer:null,pending:null,started:0,message:''}
  remember(room,s.token)
  address(room)
  document.body.classList.add('friend')
  panes[1-seat].classList.add('friendOther')
  bar.hidden=status.hidden=false
  hooks.enter(state.infinity?'bx46':'bx10',state.launch)
  update(s,state)
  if(session&&state.status==='waiting')share()
 }
 function locked(){
  if(!session)return false
  const {seat,state,pending}=session
  return !!pending||state.ready[seat]||!['setup','waiting'].includes(state.status)
 }
 function sync(){
  if(!session)return
  const {seat,state,pending,message}=session
  const {ready,score,status:phase,last}=state
  const game=score[0]+score[1],done=phase==='done',waiting=phase==='waiting',battle=phase==='battle'
  const busy=hooks.busy(),frozen=locked()
  $('#stadia').disabled=true
  for(const b of document.querySelectorAll('#playMode button,#matchControls button'))b.disabled=true
  for(const el of panes[seat].querySelectorAll('.setup,.fine,.editBuild'))el.inert=frozen
  panes[seat].querySelector('.editBuild').disabled=frozen||busy
  panes[1-seat].classList.toggle('friendWaiting',waiting)
  $('#friendInvite').hidden=!waiting
  $('#friendReview').hidden=!(done&&state.archive)
  $('#friendGame').textContent=done?'Final':'Game '+(game+1)+' / 10'
  $('#friendScore').querySelectorAll('span').forEach((el,i)=>{el.textContent=(i===seat?'You':'P'+(i+1))+' '+score[i]})
  const notice=message||(
   done?(score[0]===score[1]?'Series tied':score[seat]>score[1-seat]?'You won the series':'Your friend won the series'):
   waiting?'Waiting for your friend':
   battle?(busy?'':state.reported[seat]||pending?'Waiting for both results':'Both ready · Launching…'):
   ready[seat]?'Waiting for your friend':
   state.unreadied?'Opponent changed Bey · Ready cleared':
   last?.overlap?'Releases overlap · Adjust placement and try again':
   last?.disputed?'Results differed · Replay this game':
   last?.winner===-1?'No win · Retry this game':
   'You’re P'+(seat+1)+' · '+(game?'Adjust your next launch':'Choose your launch'))
  if(status.textContent!==notice)status.textContent=notice
  status.hidden=!notice
  if(!busy){
   launch.disabled=!!pending||battle||done||waiting
   launch.querySelector('span').textContent=pending?'Saving…':battle?'Waiting':done?'Series over':waiting?'Waiting':ready[seat]?'Unlock':'Ready'
  }else if(document.body.classList.contains('placing'))launch.disabled=false
 }
 function schedule(s,delay){
  clearTimeout(s.timer)
  s.timer=setTimeout(()=>request(s),delay)
 }
 function update(s,state){
  if(s!==session)return
  if(state.archive)rememberSeries(state)
  if(state.status==='closed')return leave(errors.closed)
  s.state=state
  if(screen==='share'&&modal.open&&state.status!=='waiting')modal.close()
  const keys=hooks.keys()
  if(state.builds.some((b,i)=>b&&b!==keys[i])){
   if(!hooks.busy())hooks.reset()
   hooks.pair(state.builds.map((b,i)=>b||keys[i]))
  }
  sync()
  if(state.status==='done')return
  if(state.status==='battle'&&!state.reported[s.seat]){
   if(s.started!==state.round){
    s.started=state.round
    s.timer=setTimeout(()=>{
     if(session===s)hooks.start(state.battle.config,state.battle.seed)
    },Math.max(0,state.battle.startAt-state.serverTime))
   }
   return
  }
  schedule(s,state.status==='battle'?1500:state.ready[s.seat]?500:1000)
 }
 // Serialize mutations. Ignore a late poll once a new action has superseded it.
 async function request(s){
  if(s!==session)return
  const pending=s.pending,{action='state',...payload}=pending||{}
  const current=()=>s===session&&pending===s.pending&&id===s.id
  const id=s.id=Symbol()
  let state
  try{state=await post(hooks.api,action,{room:s.room,token:s.token,...payload})}
  catch(e){
   if(!current())return
   if(['missing','closed','forbidden','full'].includes(e.code))return leave(errors[e.code])
   if(['invalid','stale','conflict','version','changed'].includes(e.code)){
    s.pending=null
    s.message=errors[e.code]||'Room changed · Refreshing…'
    if(e.code==='invalid'||e.code==='version'){sync();schedule(s,2000);return}
   }else s.message='Reconnecting…'
   sync()
   schedule(s,s.pending?1600:1100)
   return
  }
  if(!current())return
  s.pending=null
  s.message=''
  update(s,state)
 }
 function send(action,details={}){
  const s=session
  if(!s||s.pending)return
  clearTimeout(s.timer)
  s.pending={action,round:s.state.round,...details}
  sync()
  request(s)
 }
 const room=new URL(location.href).searchParams.get('challenge')
 if(roomPattern.test(room)&&document.body.classList.contains('player')){
  let token
  try{token=sessionStorage.getItem('spinfield-seat-'+room)}catch{}
  if(token){
   show('resume','Resume series','Reconnect',()=>connect('state',{room,token}))
   connect('state',{room,token})
  }else{
   token=randomToken()
   show('join','Join your friend','Join series',()=>connect('join',{room,token,build:hooks.keys()[1]}))
  }
 }
 return {
  get active(){return !!session},
  get seat(){return session?.seat},
  get locked(){return locked()},
  hidden:i=>!!session&&session.seat!==i,
  sync,
  pick(keys){
   if(session&&!locked()&&!hooks.busy())send('pick',{build:keys[session.seat]})
  },
  lock(){
   if(!session||session.pending||session.state.status!=='setup'||hooks.busy())return
   if(session.state.ready[session.seat])send('unready')
   else{hooks.reset();send('ready',{engine:'rigid-17',selection:session.state.selection??0,launch:hooks.getConfig()[session.seat]})}
  },
  finished(bout){
   if(session&&session.state.status==='battle')send('report',{winner:bout.winner,finish:bout.finish,ticks:Math.round(bout.t*4800)})
  }
 }
}
