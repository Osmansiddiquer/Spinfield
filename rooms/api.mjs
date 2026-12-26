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
function advance(s,winner,disputed=false,overlap=false){
  if (winner !== -1) s.score[winner]++
  s.last = {round:s.round,winner,disputed,overlap}
  const [a,b] = s.score
  s.status = a === 6 || b === 6 || a+b === 10 ? 'done' : 'setup'
  if (s.status !== 'done') s.round++
  s.launches = [null,null]
  s.reports = [null,null]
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
    s.reports[seat] = p.winner
    const [a,b] = s.reports
    if (a !== null && b !== null) advance(s,a === b ? a : -1,a !== b)
    return true
  }
  if (action === 'pick' && (s.status === 'waiting' || s.status === 'setup')){
    if (s.builds[seat] === p.build) return false
    if (s.launches[seat]) throw new RoomError(409,'conflict','Unready to change your Bey.')
    s.builds[seat] = stock(p.build)
    return true
  }
  if (s.status !== 'setup' || !['ready','unready'].includes(action))
    throw new RoomError(409,'stale','Refresh the challenge state.')
  if (action === 'unready'){
    if (!s.launches[seat]) return false
    s.launches[seat] = null
    return true
  }
  const launch = sanitizedLaunch(p.launch,s.builds[seat],s.infinity)
  if (s.launches[seat]){
    if (JSON.stringify(launch) === JSON.stringify(s.launches[seat])) return false
    throw new RoomError(409,'conflict','Unready to change your launch.')
  }
  s.launches[seat] = launch
  const [a,b] = s.launches
  if (a && b){
    if (Math.hypot(a.x-b.x,a.z-b.z) < 58) advance(s,-1,false,true)
    else {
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
    ready:s.launches.map(Boolean),reported:s.reports.map(v => v !== null),
    launch:s.launches[seat],battle:s.battle && {...s.battle,config:s.launches}
  }
}
export async function cleanRooms(env){
  await env.DB.prepare('DELETE FROM rooms WHERE id IN (SELECT id FROM rooms WHERE expires <= ? LIMIT 100)').bind(Date.now()).run()
}
async function dispatch(env,action,p,ctx){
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
    if (create || !change(s,seat,action,p,credential)) return view(room,token,seat,row.revision,s)
    const result = await db.prepare('UPDATE rooms SET revision=revision+1,data=? WHERE id=? AND revision=? AND expires>?')
      .bind(JSON.stringify(s),room,row.revision,Date.now()).run()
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
    const action = /^\/api\/(create|join|state|pick|ready|unready|report|leave)$/.exec(url.pathname)?.[1]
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
