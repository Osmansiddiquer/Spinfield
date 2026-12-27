import {recentSeries,rememberSeries} from './friend.mjs?live=17'
import {validateGame} from './records.mjs'
import {resolve} from './catalog.mjs'

export function gameHistory(load){
 const dialog=document.createElement('dialog')
 dialog.id='gameHistory'
 dialog.innerHTML=`
  <header><h2>Match history</h2><button type="button" aria-label="Close history">×</button></header>
  <p>Review completed friend series from this browser or import a saved series.</p>
  <select aria-label="Recorded series"></select>
  <div class="fileRow"><button id="readSeries">Import JSON</button><input type="file" accept=".json,application/json" hidden>
  <button id="downloadSeries" disabled>Save JSON</button></div>
  <p role="status"></p><div class="games"></div>`
 document.body.append(dialog)
 const find=q=>dialog.querySelector(q)
 const list=find('.games'),msg=find('[role=status]'),save=find('#downloadSeries'),file=find('input'),choices=find('select')
 const hash=/^#series=([0-9a-f]{48})$/.exec(location.hash)?.[1]
 if(hash)history.replaceState(null,'','#lab')
 let games=[],serial=0
 const known=recentSeries()
 if(hash&&!known.some(s=>s.archive===hash))known.unshift({archive:hash})
 for(const r of known){
  const label=r.date?new Date(r.date).toLocaleString()+' · '+(r.infinity?'Infinity':'Xtreme')+' · '+r.score.join('–'):'Linked series'
  choices.add(new Option(label,r.archive))
 }
 choices.hidden=!known.length
 if(hash)choices.value=hash
 function display(rows){
  games=rows.map(validateGame)
  save.disabled=!games.length
  msg.textContent=games.length?games.length+' recorded attempt'+(games.length===1?'':'s')+' · Player rules':'No launches in this series.'
  list.replaceChildren()
  for(const g of games){
   const item=document.createElement('article')
   const title=document.createElement('strong'),detail=document.createElement('p')
   const outcome=g.finish?(g.winner>=0?'P'+(g.winner+1)+' · ':'')+g.finish:g.state
   title.textContent='#'+g.attempt+'   '+g.config.map(c=>resolve(c.build).name).join(' vs ')+'   ·   '+outcome
   detail.textContent=(g.stadium==='bx46'?'Infinity':'Xtreme')+' · Seed '+g.seed+' · '+g.engine+(g.ticks?' · '+(g.ticks/4800).toFixed(3)+' s':'')
   item.append(title,detail)
   for(const watch of [true,false]){
    const b=document.createElement('button')
    b.textContent=watch?'Replay':'Load settings'
    b.disabled=watch&&g.engine!=='rigid-17'
    b.onclick=()=>{
     dialog.close()
     load(g,watch)
    }
    item.append(b)
   }
   list.append(item)
  }
 }
 async function read(){
  const id=++serial
  list.replaceChildren();save.disabled=true
  if(!choices.value){msg.textContent='Open a series from Friend → Past series in Lab.';return}
  const archive=choices.value,rows=[]
  msg.textContent='Loading games…'
  try{
   let after=0
   do{
    const res=await fetch('/api/history',{method:'POST',credentials:'omit',cache:'no-store',
     headers:{'Content-Type':'application/json'},body:JSON.stringify({archive,after})})
    if(!res.ok)throw Error('Could not open this series.')
    const page=await res.json()
    if(id!==serial)return
    rows.push(...page.games);after=page.after
   }while(after!==null)
   display(rows)
   if(rows.length&&!known.some(r=>r.archive===archive&&r.date)){
    const score=[0,0]
    for(const g of rows)if(g.winner===0||g.winner===1)score[g.winner]++
    const entry={archive,date:rows[0].started,score,infinity:rows[0].stadium==='bx46'}
    rememberSeries(entry)
    choices.selectedOptions[0].textContent=new Date(entry.date).toLocaleString()+' · '+(entry.infinity?'Infinity':'Xtreme')+' · '+score.join('–')
   }
  }catch(e){if(id===serial)msg.textContent=e.message}
 }
 find('header button').onclick=()=>dialog.close()
 choices.onchange=read
 find('#readSeries').onclick=()=>file.click()
 file.onchange=async()=>{
  const selected=file.files[0]
  if(!selected)return
  const id=++serial
  file.value=''
  try{
   if(selected.size>4000000)throw Error()
   const data=JSON.parse(await selected.text())
   if(id!==serial)return
   const rows=data.games??data
   if(!Array.isArray(rows)||rows.length>2000)throw Error()
   display(rows);choices.selectedIndex=-1
  }catch{msg.textContent='Choose a valid Spinfield series JSON file under 4 MB.'}
 }
 save.onclick=()=>{
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify({format:'spinfield-1',games},null,2)],{type:'application/json'}))
  a.download='spinfield-series-'+games[0].started+'.json'
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)
 }
 function show(){
  dialog.showModal()
  if(!games.length)read()
 }
 if(hash)show()
 return show
}
