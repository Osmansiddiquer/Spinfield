// Reuse the completed round's frames. This clock never steps the solver.
export function highlight(bout){
 const hit=bout.events.findLast(e=>e[1]==='Hit'&&e[0]<=bout.t&&e[0]>=bout.t-.96)
 const focus=hit?.[0]??bout.t
 const start=Math.max(0,Math.min(focus-.24,bout.t-.68))
 const end=bout.t+(bout.finish==='Burst'?.42:.32)
 return {start,end,focus,rate(t){
  const fromHit=Math.abs(t-focus),fromFinish=Math.abs(t-bout.t)
  const d=Math.min(fromHit,fromFinish)
  const u=Math.min(1,d/.28)
  return .18+.32*u*u*(3-2*u)
 }}
}
// Move from the last contest to the decisive Bey, using an independent camera.
export function broadcast(replay,bout,now,cam,target,tops,aspect){
 const p=(now-replay.start)/(replay.end-replay.start)
 const i=bout.winner===0?1:0,a=tops[i].position,b=tops[1-i].position
 const u=Math.min(1,Math.max(0,(now-replay.focus+.08)/.46))
 const weight=bout.winner<0?.5:.5-.44*u*u*(3-2*u)
 target.lerpVectors(a,b,weight)
 target.y+=17
 const d=Math.max(305,(a.distanceTo(b)*weight*2+128)*2.3)*Math.max(1,1/aspect)
 const yaw=.48+.52*p,pitch=.84+.18*p
 cam.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch))
 cam.position.multiplyScalar(d).add(target)
}
