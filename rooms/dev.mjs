// Local D1-compatible adapter for tests or two browser tabs. Nothing persists.
// Run node rooms/dev.mjs with Node 22.13+.
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {createServer} from 'node:http'
import {pathToFileURL} from 'node:url'
import {handleRooms} from './api.mjs'

export function localDB(){
  const db = new DatabaseSync(':memory:')
  for(const migration of ['0000_rooms.sql','0001_games.sql'])
    db.exec(readFileSync(new URL('./'+migration,import.meta.url),'utf8'))
  return {db,DB:{
    async batch(queries){
      db.exec('BEGIN')
      try{
        const results=queries.map(q=>q.execute())
        db.exec('COMMIT')
        return results
      }catch(e){db.exec('ROLLBACK');throw e}
    },
    prepare(sql){
    const stmt = db.prepare(sql)
    return {bind(...args){
      return {
        execute(){ return {meta:stmt.run(...args)} },
        async run(){ return this.execute() },
        async all(){ return {results:stmt.all(...args)} },
        async first(){ return stmt.get(...args) }
      }
    }}
  }}}
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url){
  const env = localDB()
  const port = Number(process.env.PORT || 9797)
  const origin = 'http://127.0.0.1:'+port
  createServer(async (req,res)=>{
    const options = {method:req.method,headers:req.headers}
    if (req.method === 'POST') Object.assign(options,{body:req,duplex:'half'})
    const reply = await handleRooms(new Request(origin+req.url,options),env)
    res.writeHead(reply.status,Object.fromEntries(reply.headers))
    res.end(await reply.text())
  }).listen(port,'127.0.0.1',()=>console.log('Challenge API ready',origin))
}
