// The Player defaults, entry rules and integration order all affect a seed.
import {blades} from './catalog.mjs'
import {configure,simulate} from './physics.mjs'
const keys=new Set(blades.map(b=>b.key))
export function validateGame(g){
 const check=value=>{if(!value)throw Error('Invalid Spinfield game record.')}
 check(g&&['bx10','bx46'].includes(g.stadium)&&Number.isInteger(g.seed)&&g.seed>=0&&g.seed<=4294967295)
 check(Number.isSafeInteger(g.attempt)&&g.attempt>0&&Array.isArray(g.config)&&g.config.length===2)
 for(const c of g.config){
  check(c&&keys.has(c.build)&&[c.x,c.z,c.tilt,c.tiltDir,c.rpm,c.bearing].every(Number.isInteger))
  check(Math.abs(c.x)<=152&&Math.abs(c.z)<=175&&c.rpm>0&&c.rpm<=8500&&c.tilt>=0&&c.tilt<=30)
  check(c.tiltDir>=0&&c.tiltDir<360&&c.bearing>=0&&c.bearing<360)
  check([c.height,c.speed,c.down].every(Number.isFinite)&&c.height>=0&&c.height<=914.4&&c.speed>=0&&c.speed<=3&&c.down>=0&&c.down<=2)
 }
 return g
}
export function reproduce(game){
 validateGame(game)
 if(game.engine!=='rigid-17')throw Error('Different solver version. Use Load settings to experiment with the current model.')
 configure(game.stadium==='bx46')
 const round=simulate(game.config,game.seed,true)
 const verified=game.state==='complete'&&round.winner===game.winner&&round.finish===game.finish&&Math.round(round.t*4800)===game.ticks
 return {round,verified}
}
