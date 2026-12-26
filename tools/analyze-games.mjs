// Re-simulate exported Friend series. Only emit confirmed matches so
// interrupted games and cross-version results cannot bias comparisons.
import {readFileSync} from 'node:fs'
import {reproduce} from '../dist/records.mjs'

const inputs=process.argv.slice(2)
if(!inputs.length){
 console.error('Usage: node tools/analyze-games.mjs series.json [...] > games.jsonl')
 process.exitCode=1
}
const seen=new Set()
for(const file of inputs){
 const {format,games}=JSON.parse(readFileSync(file,'utf8'))
 if(format!=='spinfield-1'||!Array.isArray(games))throw Error('Expected a Spinfield series export')
 for(const game of games){
  try{
   if(game.state!=='complete')throw Error('Unconfirmed game')
   const {round,verified}=reproduce(game)
   if(!verified)throw Error('Replay and reports differ')
   const {started,engine,attempt,stadium,seed,config,finish,winner,ticks}=game
   const key=JSON.stringify([engine,stadium,started,seed,config])
   if(seen.has(key))continue
   seen.add(key)
   const bySeat=[0,1].map(i=>{
    const events=round.events.filter(e=>e[2]===i)
    return {
     gearEngagements:events.filter(e=>e[1]==='Rail'&&e[3]!=null).length,
     dashes:events.filter(e=>e[1]==='Dash').length,
     bodyContacts:events.filter(e=>e[1]==='RimRail').map(e=>({t:e[0],part:e[3],impulse:e[4]}))
    }
   })
   console.log(JSON.stringify({started,engine,attempt,stadium,seed,config,winner,finish,ticks,
    seconds:round.t,firstContact:round.firstContact,selfExit:round.selfExit,
    impacts:round.events.filter(e=>e[1]==='Hit').length,bySeat}))
  }catch(e){
   console.error(file,'attempt',game?.attempt,'skipped.',e.message)
  }
 }
}
