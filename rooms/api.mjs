// Spinfield two-seat challenges. DB is a Cloudflare D1 binding.
// No launch or report is sent to the other seat before both have committed.
const origins = new Set([
  'https://osmansiddiquer.github.io',
  'https://spinfield-x-lab-74.prosperouscello32.chatgpt.site'
])
const builds = new Set([
  'DS/3-60/F','HS/4-60/T','WA/4-80/B','KS/3-80/N','KL/4-80/HN','SE/3-60/LF',
  'LC/5-60/P','PW/9-60/GF','US/5-60/GP','DB/1-60/A','HH/3-70/H','WR/5-70/DB'
])
const lifetime = 6 * 3600 * 1000
const hex = bytes => Array.from(bytes, n => n.toString(16).padStart(2,'0')).join('')
const hash = async text => hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))))
class RoomError extends Error {
  constructor(status,code,message){ super(message); Object.assign(this,{status,code}) }
}
function check(condition,message = 'Invalid request.'){
  if (!condition) throw new RoomError(400,'invalid',message)
}
function stock(build){
  check(builds.has(build),'Choose a stock Bey.')
  return build
}
function sanitizedLaunch(value,build,infinity){
  check(value && value.build === build,'Confirm your selected Bey.')
  const {x,z,tilt,tiltDir,bearing,rpm,height,speed,down,autoHeight} = value
  check([x,z,tilt,tiltDir,bearing,rpm].every(Number.isInteger),'Invalid launch settings.')
  const v = z / (infinity ? 1.15 : 1)
  const limit = (infinity ? 79 : 89) + Math.min(55,Math.max(0,Math.abs(x)-16)*.86)
  // The placement editor rounds each coordinate to the nearest mm.
  check(Math.hypot(x,v) <= 151.71 && v >= -limit-1 && (!infinity || v <= limit+1) &&
    rpm > 0 && rpm <= 8500 && tilt >= 0 && tilt <= 30 &&
    bearing >= 0 && bearing < 360 && tiltDir >= 0 && tiltDir < 360 &&
    [height,speed,down].every(Number.isFinite) && height >= 0 && height <= 914.4 &&
    speed >= 0 && speed <= 3 && down >= 0 && down <= 2,'Invalid launch settings.')
  return {build,x,z,tilt,tiltDir,bearing,rpm,height,speed,down,autoHeight:autoHeight === true}
}
// Keep only bounded simulation fields, never a free-form client payload.
function resultReport(p){
  const {winner,finish,ticks}=p
  if(finish===undefined&&ticks===undefined)return {winner}
  check(['Spin','Burst','Xtreme','Over','Restart','Draw'].includes(finish))
  check((winner===-1)===(finish==='Restart'||finish==='Draw'))
  check(Number.isInteger(ticks)&&ticks>0&&ticks<=720000)
  return {winner,finish,ticks}
}
function advance(s,winner,disputed=false,overlap=false){
  if (winner !== -1) s.score[winner]++
  s.last = {round:s.round,winner,disputed,overlap}
  const [a,b] = s.score
  s.status = a === 6 || b === 6 || a+b === 10 ? 'done' : 'setup'
  if (s.status !== 'done') s.round++
  s.launches = [null,null]
  s.reports = [null,null]
  s.details = [null,null]
  s.engines = [null,null]
  s.battle = null
}
function change(s,seat,action,p,credential){
  if (action === 'state') return false
  if (action === 'leave'){
    // The first player to leave the results screen must not hide the other player's score.
    if (s.status === 'closed' || s.status === 'done') return false
    s.status = 'closed'
    s.launches = [null,null]
    s.reports = [null,null]
    s.details = [null,null]
    s.engines = [null,null]
    s.battle = null
    return true
  }
  if (s.status === 'closed') throw new RoomError(410,'closed','This challenge has ended.')
  if (action === 'join'){
    if (seat !== -1) return false // Same token on a lost-response retry.
    if (s.seats[1]) throw new RoomError(409,'full','Both seats are taken.')
    s.seats[1] = credential
    s.builds[1] = stock(p.build)
    s.status = 'setup'
    return true
  }
  if (p.round !== s.round) throw new RoomError(409,'stale','The round has changed.')
  if (action === 'report' && s.status === 'battle'){
    check([-1,0,1].includes(p.winner))
    if (Date.now() < s.battle.startAt) throw new RoomError(409,'stale','The battle has not started.')
    if (s.reports[seat] === p.winner) return false
    if (s.reports[seat] !== null) throw new RoomError(409,'conflict','Result already submitted.')
    s.details ??= [null,null]
    s.details[seat] = resultReport(p)
    s.reports[seat] = p.winner
    const [a,b] = s.reports
    if (a !== null && b !== null) advance(s,a === b ? a : -1,a !== b)
    return true
  }
  if (action === 'pick' && (s.status === 'waiting' || s.status === 'setup')){
    if (s.builds[seat] === p.build) return false
    if (s.launches[seat]) throw new RoomError(409,'conflict','Unready to change your Bey.')
    s.builds[seat] = stock(p.build)
    s.selection=(s.selection??0)+1
    // A release commits against one particular pair of Beys. A delayed
    // ready request must not silently confirm a different matchup.
    if(s.launches[1-seat]){
      s.launches[1-seat]=null
      s.resetSeat=1-seat
    }
    return true
  }
  if (s.status !== 'setup' || !['ready','unready'].includes(action))
    throw new RoomError(409,'stale','Refresh the challenge state.')
  if (action === 'unready'){
    if (!s.launches[seat]) return false
    s.launches[seat] = null
    return true
  }
  if((p.selection??0)!==(s.selection??0))
    throw new RoomError(409,'changed','Bey changed. Check the matchup and ready again.')
  const launch = sanitizedLaunch(p.launch,s.builds[seat],s.infinity)
  if (s.launches[seat]){
    if (JSON.stringify(launch) === JSON.stringify(s.launches[seat])) return false
    throw new RoomError(409,'conflict','Unready to change your launch.')
  }
  s.engines ??= [null,null]
  check(p.engine===undefined||p.engine==='rigid-17','Refresh Spinfield before playing.')
  s.engines[seat]=p.engine??'legacy'
  if(s.launches[1-seat] && s.engines[seat] !== (s.engines[1-seat]??'legacy'))
    throw new RoomError(409,'version','Both players must refresh Spinfield.')
  s.launches[seat] = launch
  if(s.resetSeat===seat)s.resetSeat=null
  const [a,b] = s.launches
  if (a && b){
    if (Math.hypot(a.x-b.x,a.z-b.z) < 58) advance(s,-1,false,true)
    else {
      s.archive ??= hex(crypto.getRandomValues(new Uint8Array(24)))
      s.status = 'battle'
      s.battle = {seed:crypto.getRandomValues(new Uint32Array(1))[0],startAt:Date.now()+2000}
    }
  }
  return true
}
function view(room,token,seat,revision,s){
  const {infinity,round,status,builds,score,last} = s
  return {
    room,token,seat,revision,infinity,round,status,builds,score,last,serverTime:Date.now(),
    selection:s.selection??0,unreadied:s.resetSeat===seat,
    archive:status==='done'||status==='closed'?s.archive:undefined,
    ready:s.launches.map(Boolean),reported:s.reports.map(v => v !== null),
    launch:s.launches[seat],battle:s.battle && {...s.battle,config:s.launches}
  }
}
export async function cleanRooms(env){
  await env.DB.prepare('DELETE FROM rooms WHERE id IN (SELECT id FROM rooms WHERE expires <= ? LIMIT 100)').bind(Date.now()).run()
}
// The series read code is independent of the invitation and seat tokens.
// Only the hash is retained when the live room expires.
async function historyPage(db,p){
  const {archive,after=0}=p
  check(typeof archive==='string'&&/^[0-9a-f]{48}$/.test(archive))
  check(Number.isSafeInteger(after)&&after>=0)
  const {results}=await db.prepare(
    'SELECT attempt,started,stadium,engine,seed,p1,p2,state,winner,finish,ticks FROM games WHERE series=? AND attempt>? ORDER BY attempt LIMIT 51'
  ).bind(await hash(archive),after).all()
  if(!results.length)throw new RoomError(404,'missing','No recorded games found.')
  const games=results.slice(0,50).map(({p1,p2,...game})=>({...game,config:[JSON.parse(p1),JSON.parse(p2)]}))
  return {games,after:results.length>50?games.at(-1).attempt:null}
}
// Both statements use the same revision and expiry guard inside one D1
// transaction. A lost race cannot leave an orphan seed or overwrite a result.
async function commitChange(db,room,revision,s,battle,details,attempt){
  const guard=[room,revision,Date.now()]
  const update=db.prepare('UPDATE rooms SET revision=revision+1,data=? WHERE id=? AND revision=? AND expires>?')
    .bind(JSON.stringify(s),...guard)
  let write
  if(!battle&&s.battle){
    write=db.prepare(`INSERT INTO games(series,attempt,started,stadium,engine,seed,p1,p2,state)
      SELECT ?,?,?,?,?,?,?,?,'started' FROM rooms WHERE id=? AND revision=? AND expires>?`)
      .bind(await hash(s.archive),s.round,s.battle.startAt,s.infinity?'bx46':'bx10',
        s.engines[0]??'legacy',s.battle.seed,...s.launches.map(c=>JSON.stringify(c)),...guard)
  }else if(battle&&!s.battle&&s.archive){
    const [a,b]=details
    const closed=s.status==='closed',disputed=!closed&&s.last.disputed
    const agree=!closed&&!disputed&&a?.finish===b?.finish&&a?.ticks===b?.ticks
    write=db.prepare(`UPDATE games SET state=?,winner=?,finish=?,ticks=?,reports=?
      WHERE series=? AND attempt=? AND EXISTS (SELECT 1 FROM rooms WHERE id=? AND revision=? AND expires>?)`)
      .bind(closed?'abandoned':disputed?'disputed':agree?'complete':'mismatch',
        closed||disputed?null:s.last.winner,agree?a?.finish??null:null,agree?a?.ticks??null:null,
        JSON.stringify(details),await hash(s.archive),attempt,...guard)
  }
  if(!write)return update.run()
  const [,result]=await db.batch([write,update])
  return result
}
async function dispatch(env,action,p,ctx){
  if(action==='history')return historyPage(env.DB,p)
  const create = action === 'create'
  const token = p.token === undefined && (create || action === 'join')
    ? hex(crypto.getRandomValues(new Uint8Array(32))) : p.token
  check(typeof token === 'string' && /^[a-f0-9]{64}$/.test(token))
  // Derive a repeatable invite for a client retry without storing the seat secret.
  const room = create ? (await hash('invite:'+token)).slice(0,32) : p.room
  check(typeof room === 'string' && /^[a-f0-9]{32}$/.test(room))
  const credential = await hash(room+':'+token)
  const db = env.DB
  if (create){
    check(typeof p.infinity === 'boolean')
    const initial = {infinity:p.infinity,seats:[credential,null],builds:[stock(p.build),null],
      launches:[null,null],reports:[null,null],score:[0,0],last:null,round:1,status:'waiting',battle:null}
    const result = await db.prepare('INSERT OR IGNORE INTO rooms (id,revision,expires,data) VALUES (?,1,?,?)')
      .bind(room,Date.now()+lifetime,JSON.stringify(initial)).run()
    if (ctx?.waitUntil) ctx.waitUntil(cleanRooms(env))
    else await cleanRooms(env)
    if (result.meta.changes === 1) return view(room,token,0,1,initial)
  }
  // Compare-and-swap the whole state. Each contender re-evaluates its own
  // action against the winning write, including the attempt number.
  for (let attempt=0; attempt<6; attempt++){
    const row = await db.prepare('SELECT revision,data FROM rooms WHERE id=? AND expires>?')
      .bind(room,Date.now()).first()
    if (!row) throw new RoomError(404,'missing','This challenge expired or does not exist.')
    const s = JSON.parse(row.data)
    const seat = s.seats.indexOf(credential)
    if (seat < 0 && action !== 'join') throw new RoomError(403,'forbidden','Invalid seat token.')
    const {battle,round}=s
    const details=s.details??=[null,null]
    if (create || !change(s,seat,action,p,credential)) return view(room,token,seat,row.revision,s)
    const result = await commitChange(db,room,row.revision,s,battle,details,round)
    if (result.meta.changes === 1) return view(room,token,seat < 0 ? 1 : seat,row.revision+1,s)
  }
  throw new RoomError(409,'busy','Try again.')
}
export async function handleRooms(request,env,ctx){
  const url = new URL(request.url), origin = request.headers.get('Origin')
  const headers = new Headers({'Cache-Control':'no-store','Vary':'Origin'})
  if (origin){
    if (origin !== url.origin && !origins.has(origin) && !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin))
      return Response.json({code:'forbidden',error:'Origin blocked.'},{status:403,headers})
    headers.set('Access-Control-Allow-Origin',origin)
    headers.set('Access-Control-Allow-Headers','Content-Type')
    headers.set('Access-Control-Allow-Methods','POST, OPTIONS')
    headers.set('Access-Control-Max-Age','3600')
  }
  if (request.method === 'OPTIONS') return new Response(null,{status:204,headers})
  try {
    const action = /^\/api\/(create|join|state|pick|ready|unready|report|leave|history)$/.exec(url.pathname)?.[1]
    if (!action) throw new RoomError(404,'missing','Unknown endpoint.')
    if (request.method !== 'POST') throw new RoomError(405,'invalid','POST required.')
    check(request.headers.get('Content-Type')?.split(';')[0].trim() === 'application/json')
    check(Number(request.headers.get('Content-Length')) <= 4096 && request.body)
    let size = 0
    const chunks = []
    for await (const chunk of request.body){
      size += chunk.byteLength
      check(size <= 4096)
      chunks.push(chunk)
    }
    let p
    try { p = JSON.parse(await new Blob(chunks).text()) } catch { check(false) }
    check(p && typeof p === 'object' && !Array.isArray(p))
    return Response.json(await dispatch(env,action,p,ctx),{headers})
  } catch (error){
    const {status,code,message} = error instanceof RoomError ? error : new RoomError(503,'busy','Challenge service unavailable.')
    return Response.json({code,error:message},{status,headers})
  }
}
