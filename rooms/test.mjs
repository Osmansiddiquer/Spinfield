// Run with node --test rooms/test.mjs
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {blades} from '../dist/catalog.mjs'
import {handleRooms,cleanRooms} from './api.mjs'
import {localDB} from './dev.mjs'

const base = 'https://worker.example/api/'
const pages = 'https://osmansiddiquer.github.io'
const lab = 'https://spinfield-x-lab-74.prosperouscello32.chatgpt.site'
const keys = blades.map(b=>b.key)
const launches = keys.slice(0,2).map((build,i)=>({
  build,x:i ? 98 : -96,z:i ? -43 : 18,tiltDir:i ? 90 : 270,bearing:i ? 20 : 208,
  speed:i ? .22 : .38,height:14,down:.25,autoHeight:true,rpm:i ? 8000 : 8500,tilt:i ? 6 : 10
}))
function fixture(t){
  const env = localDB()
  t.after(()=>env.db.close())
  t.mock.timers.enable({apis:['Date'],now:1700000000000})
  const request = (action,p,origin=pages) => handleRooms(new Request(base+action,{
    method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(p)
  }),env)
  async function post(action,p,error){
    const res = await request(action,p)
    const result = await res.json()
    assert.equal(res.headers.get('Cache-Control'),'no-store')
    if (error){
      assert.ok(!res.ok)
      assert.equal(result.code,error,JSON.stringify(result))
    } else assert.ok(res.ok,JSON.stringify(result))
    return result
  }
  const create = (p={})=>post('create',{infinity:false,build:keys[0],...p})
  async function pair(p){
    const {room,token} = await create(p)
    const guest = await post('join',{room,build:keys[1]})
    return [{room,token},{room,token:guest.token}]
  }
  async function battle(seats,round){
    const states = await Promise.all(seats.map((auth,i)=>post('ready',{...auth,round,launch:launches[i]})))
    const started = states.find(s=>s.battle)
    assert.equal(started?.status,'battle')
    t.mock.timers.tick(2000)
    return started
  }
  async function play(seats,round,a,b=a){
    await battle(seats,round)
    await Promise.all(seats.map((auth,i)=>post('report',{...auth,round,winner:i ? b : a})))
    return post('state',seats[0])
  }
  return {env,post,request,create,pair,battle,play}
}

// Force both callers to observe the same revision before the first update.
// Real D1 requests can interleave in this way even when each statement is atomic.
function raceNextReads(env){
  const prepare = env.DB.prepare
  let release, remaining=2
  const both = new Promise(resolve=>{ release=resolve })
  env.DB.prepare = sql=>({bind(...args){
    const query = prepare(sql).bind(...args)
    if (!sql.startsWith('SELECT') || !remaining) return query
    const first = query.first
    query.first = async ()=>{
      const row = await first()
      if (!--remaining) release()
      await both
      return row
    }
    return query
  }})
}

test('CORS, preflight, content limits and invalid requests',async t=>{
  const {env,post,request} = fixture(t)
  for (const origin of [pages,lab,'http://127.0.0.1:8080','https://worker.example']){
    const pre = await handleRooms(new Request(base+'create',{method:'OPTIONS',headers:{origin}}),env)
    assert.equal(pre.status,204)
    assert.equal(pre.headers.get('Access-Control-Allow-Origin'),origin)
  }
  const blocked = await request('create',{},pages+'.example')
  assert.equal(blocked.status,403)
  assert.equal(blocked.headers.get('Access-Control-Allow-Origin'),null)
  await post('create',{infinity:false,build:keys[0],junk:'a'.repeat(4100)},'invalid')
  await post('create',{infinity:false,build:'custom'},'invalid')
  await post('create',{infinity:'false',build:keys[0]},'invalid')
  await post('unknown',{},'missing')
  await post('state',{room:'no',token:''},'invalid')
})

test('private, resumable seats and atomic competing joins',async t=>{
  const {env,post,request,create} = fixture(t)
  const host = await create()
  const {room,token} = host
  assert.match(room,/^[a-f0-9]{32}$/)
  assert.match(token,/^[a-f0-9]{64}$/)
  assert.deepEqual(await create({token}),host)
  await post('state',{room,token:'f'.repeat(64)},'forbidden')
  raceNextReads(env)
  const rivals = ['1','2'].map(c=>({room,token:c.repeat(64),build:keys[1]}))
  const claims = await Promise.all(rivals.map(async p=>(await request('join',p)).json()))
  assert.equal(claims.filter(c=>c.code === 'full').length,1)
  const guest = claims.find(c=>c.seat === 1)
  assert.equal(guest.status,'setup')
  assert.equal(JSON.stringify(guest).includes(token),false)
  assert.deepEqual(await post('join',{room,token:guest.token,build:keys[1]}),guest)
  const row = env.db.prepare('SELECT data FROM rooms').get()
  assert.ok(!row.data.includes(token) && !row.data.includes(guest.token))
  assert.equal((await post('state',{room,token})).builds[1],keys[1])
  await post('leave',{room,token})
  assert.equal((await post('state',{room,token:guest.token})).status,'closed')
  await post('join',rivals[0],'closed')
})

test('opponent sees only stock build and readiness until both commit',async t=>{
  const {post,pair} = fixture(t)
  const [a,b] = await pair()
  for (const build of keys) assert.equal((await post('pick',{...a,round:1,build})).builds[0],build)
  await post('pick',{...a,round:1,build:keys[0]})
  const selection=(await post('state',a)).selection
  const ready = {...a,selection,round:1,launch:{...launches[0],extra:'arbitrary'}}
  const first = await post('ready',ready)
  assert.deepEqual(first.launch,launches[0])
  assert.deepEqual(await post('ready',ready),first)
  const guest = await post('state',b)
  assert.equal(guest.launch,null)
  assert.equal(guest.battle,null)
  assert.deepEqual(guest.ready,[true,false])
  assert.deepEqual(guest.builds,keys.slice(0,2))
  assert.ok(!JSON.stringify(guest).includes('rpm'))
  await post('pick',{...a,round:1,build:keys[1]},'conflict')
  await post('unready',{...a,round:1})
  assert.deepEqual((await post('state',b)).ready,[false,false])
  await post('ready',ready)
  const next = await post('ready',{...b,selection,round:1,launch:launches[1]})
  assert.deepEqual(next.battle.config,launches)
  assert.equal(next.battle.startAt,next.serverTime+2000)
  assert.ok(Number.isInteger(next.battle.seed))
  assert.deepEqual((await post('state',a)).battle,next.battle)
  await post('unready',{...a,round:1},'stale')
  await post('report',{...b,round:1,winner:1},'stale')
})

test('launch bounds, stock builds only, overlap resets without disclosure',async t=>{
  const {pair,post} = fixture(t)
  const [a,b] = await pair({infinity:true})
  for (const invalid of [{x:152},{z:-105,x:0},{z:105,x:0},{x:{toString:null}},{rpm:8501},
    {rpm:0},{rpm:1.5},{tilt:31},{tiltDir:-1},{bearing:360},{down:2.1},{speed:3.1},
    {height:914.5},{build:keys[1]},{build:'custom'}])
    await post('ready',{...a,round:1,launch:{...launches[0],...invalid}},'invalid')
  await post('ready',{...a,round:1,launch:{...launches[0],height:914.4,rpm:8500}})
  const overlap = await post('ready',{...b,round:1,launch:{...launches[1],x:-96,z:18}})
  assert.equal(overlap.battle,null)
  assert.equal(overlap.launch,null)
  assert.equal(overlap.round,2)
  assert.equal(overlap.last.overlap,true)
  assert.deepEqual(overlap.score,[0,0])
  await post('pick',{...a,round:1,build:keys[1]},'stale')
})

test('simultaneous readiness and concurrent reports advance exactly once',async t=>{
  const {env,post,pair,battle} = fixture(t)
  const seats = await pair()
  raceNextReads(env)
  const started = await battle(seats,1)
  assert.deepEqual((await post('state',seats[0])).battle,started.battle)
  raceNextReads(env)
  await Promise.all(seats.map(auth=>post('report',{...auth,round:1,winner:0})))
  const state = await post('state',seats[0])
  assert.deepEqual(state.score,[1,0])
  assert.equal(state.round,2)
  await post('report',{...seats[1],round:1,winner:0},'stale')
})

test('draws, restarts, duplicates and disagreements cannot award wins',async t=>{
  const {post,pair,play,battle} = fixture(t)
  const seats = await pair({infinity:true})
  const after = await play(seats,1,-1)
  assert.deepEqual(after.score,[0,0])
  assert.equal(after.last.disputed,false)
  await battle(seats,2)
  const report = {...seats[1],round:2,winner:1}
  const first = await post('report',report)
  assert.deepEqual(await post('report',report),first)
  await post('report',{...report,winner:0},'conflict')
  const host = await post('state',seats[0])
  assert.deepEqual(host.reported,[false,true])
  assert.equal(host.last.round,1)
  assert.deepEqual(host.score,[0,0])
  const end = await post('report',{...seats[0],round:2,winner:0})
  assert.equal(end.round,3)
  assert.equal(end.last.disputed,true)
  assert.deepEqual(end.score,[0,0])
})

for (const winners of ['000000','1010101011','0101010101']){
  test('series '+winners+' ends at six wins or ten decisions',async t=>{
    const {pair,play,post} = fixture(t)
    const seats = await pair()
    const score = [0,0]
    for (let i=0; i<winners.length; i++){
      const winner = Number(winners[i])
      const result = await play(seats,i+1,winner)
      score[winner]++
      assert.deepEqual(result.score,score)
      assert.equal(result.status,i+1 === winners.length ? 'done' : 'setup')
    }
    await post('ready',{...seats[0],round:winners.length,launch:launches[0]},'stale')
    await post('leave',seats[0])
    const final = await post('state',seats[1])
    assert.equal(final.status,'done')
    assert.deepEqual(final.score,score)
  })
}

test('expired rooms are inaccessible even before cleanup',async t=>{
  const {env,post,pair} = fixture(t)
  const [a] = await pair()
  t.mock.timers.tick(6*3600*1000)
  await post('state',a,'missing')
  await cleanRooms(env)
  assert.equal(env.db.prepare('SELECT count(*) AS n FROM rooms').get().n,0)
})

test('changed matchup clears opposing commit and rejects delayed Ready',async t=>{
 const {post,pair}=fixture(t)
 const [a,b]=await pair()
 const ready={...a,round:1,launch:launches[0],selection:0}
 await post('ready',ready)
 const same=await post('pick',{...b,round:1,build:keys[1]})
 assert.deepEqual(same.ready,[true,false])
 const changed=await post('pick',{...b,round:1,build:keys[2]})
 assert.deepEqual(changed.ready,[false,false])
 assert.equal(changed.battle,null)
 const fresh=await post('state',a)
 assert.equal(fresh.unreadied,true)
 assert.equal(fresh.launch,null)
 await post('ready',ready,'changed')
 const next=await post('ready',{...ready,selection:fresh.selection})
 assert.equal(next.unreadied,false)
 assert.deepEqual(next.ready,[true,false])
})

test('persistent launches and seed reproduce live Player result after expiry',async t=>{
 const {env,post,pair}=fixture(t)
 const {configure,startBattle}=await import('../dist/physics.mjs')
 const {reproduce}=await import('../dist/records.mjs')
 for(const infinity of [true,false]){
  const seats=await pair({infinity})
  const [a,b]=seats
  const ready=i=>post('ready',{...seats[i],engine:'rigid-17',round:1,launch:launches[i]})
  await ready(0)
  const match=await ready(1)
  assert.ok(!match.archive)
  await post('history',{archive:a.room},'invalid')
  await post('history',{archive:'0'.repeat(48)},'missing')
  configure(infinity)
  const live=startBattle(match.battle.config,match.battle.seed)
  live.advanceTo(.25);live.advanceTo(150)
  t.mock.timers.tick(2000)
  const report={round:1,finish:live.finish,ticks:Math.round(live.t*4800),winner:live.winner}
  raceNextReads(env)
  await Promise.all(seats.map(auth=>post('report',{...auth,...report})))
  const closed=await post('leave',a)
  assert.equal((await post('state',b)).archive,closed.archive)
  t.mock.timers.tick(7*3600000)
  await cleanRooms(env)
  const history=await post('history',{archive:closed.archive})
  assert.equal(history.games.length,1)
  const [game]=history.games
  assert.equal(game.state,'complete')
  assert.deepEqual(game.config,launches)
  assert.equal(game.seed,match.battle.seed)
  assert.equal(game.stadium,infinity?'bx46':'bx10')
  assert.equal(game.engine,'rigid-17')
  assert.equal(game.winner,live.winner)
  assert.equal(game.finish,live.finish)
  assert.equal(game.ticks,report.ticks)
  configure(!infinity)
  const {round:replay,verified}=reproduce(JSON.parse(JSON.stringify(game)))
  assert.equal(verified,true)
  assert.throws(()=>reproduce({...game,engine:'legacy'}),/Different solver/)
  assert.throws(()=>reproduce({...game,seed:-1}),/Invalid Spinfield/)
  assert.deepEqual(replay.frames,new Float64Array(live.frames))
  assert.deepEqual(replay.events,live.events)
  for(const v of [a.room,a.token,b.token,closed.archive])assert.ok(!JSON.stringify(history).includes(v))
 }
})

test('overlap does not create a game, abandoned and disputed attempts remain distinct',async t=>{
 const {env,post,pair,battle,play}=fixture(t)
 const seats=await pair()
 await post('ready',{...seats[0],round:1,launch:launches[0]})
 await post('ready',{...seats[1],round:1,launch:{...launches[1],x:-96,z:18}})
 assert.equal(env.db.prepare('SELECT count(*) n FROM games').get().n,0)
 await play(seats,2,0,1)
 await battle(seats,3)
 const {archive}=await post('leave',seats[0])
 const {games}=await post('history',{archive})
 assert.deepEqual(games.map(g=>[g.attempt,g.state,g.winner]),[[2,'disputed',null],[3,'abandoned',null]])
})

test('different solver clients cannot launch, differing finish ticks are excluded from verified history',async t=>{
 const {post,pair}=fixture(t)
 const [a,b]=await pair()
 const ready={...b,round:1,launch:launches[1]}
 await post('ready',{...a,round:1,launch:launches[0],engine:'rigid-17'})
 await post('ready',ready,'version')
 await post('ready',{...ready,engine:'rigid-17'})
 t.mock.timers.tick(2000)
 await post('report',{...a,round:1,winner:1,finish:'Over',ticks:8000})
 await post('report',{...b,round:1,winner:1,finish:'Over',ticks:8001})
 const {archive}=await post('leave',b)
 const {games:[game]}=await post('history',{archive})
 assert.equal(game.state,'mismatch')
 assert.equal(game.ticks,null)
 assert.equal(game.finish,null)
})
