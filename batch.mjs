import {defaults,resolve} from './catalog.mjs'
import {preset,runCell} from './trials.mjs'
import {patterns,grooveDepth,arena,configure,racks,stockCenter} from './physics.mjs'
import {studies} from './results.mjs'
const $=id=>document.getElementById(id)
const fmt=x=>x.toFixed(2)+'×',pct=x=>Number((100*x).toFixed(1))+'%'
function compare(mode){
 return (a,b)=>{
  const safety=mode==='safe'?a.over/a.n-b.over/b.n:mode==='all'?(a.over+a.xtreme)/a.n-(b.over+b.xtreme)/b.n:0
  const extra=r=>r.otherHard==null?-1:r.otherHard/r.n
  const action=r=>r.otherHard==null?-1:((r.duels??0)+r.otherHard)/r.n
  const four=r=>r.fourPlus==null?-1:r.fourPlus/r.n
  return (mode==='action'?action(b)-action(a):mode==='other'?extra(b)-extra(a):mode==='four'?four(b)-four(a):0)||safety||(mode==='repeat'?b.repeat/b.n-a.repeat/a.n:0)||b.clashes/b.n-a.clashes/a.n||
   (a.over+a.xtreme)/a.n-(b.over+b.xtreme)/b.n||b.repeat/b.n-a.repeat/a.n||a.size-b.size||a.grade-b.grade
 }
}
function axis(key){
 const a=+$(key+'0').value,b=+$(key+'1').value,d=+$('d'+key).value
 if(!(d>=.01))throw Error('Step must be at least 0.01.')
 if(b<a)throw Error('The end must be at least the start.')
 const out=[]
 for(let i=Math.round(a*100);i<=Math.round(b*100);i+=Math.round(d*100))out.push(i/100)
 if(out.at(-1)!==b)out.push(b)
 return out
}
function summary(setup){
 const pair=setup.random?'Random stock builds':setup.cfg.map((p,i)=>resolve(p.build||defaults[i])).map(s=>s.name+' '+s.code).join(' vs ')
 return pair+' · '+(setup.inf?'Infinity':'Xtreme')+' · '+racks[setup.grip].name+' grip · '+(setup.center??stockCenter)+'% center · '+(setup.bounce??15)+'% bounce · '+(setup.friction??100)+'% friction · '+patterns[setup.pattern??0]+(setup.lining<100?' · '+setup.lining+'% retained to '+setup.width+'% radius':'')+' · '+(setup.practice?'15 plans · power by size':setup.random?'Full release ranges':setup.cfg.map(c=>c.rpm.toLocaleString('en-US')).join(' / ')+' RPM · '+(setup.vary?'Varied launches':'Blade angles only'))
}
export function setupBatch({show,current,load}){
 let running=null,version=0,workers=[],serial=0
 const saved={}
 for(const [id,rows] of Object.entries(studies))saved[id]={rows,setup:{...preset,vary:id!=='screen'}}
 const dataset=()=>saved[$('study').value]
 const form=document.querySelector('.batchForm')
 function plan(){
  if(running)return
  try{
   for(const input of form.querySelectorAll('input'))if(input.value===''||!Number.isFinite(input.valueAsNumber)||!input.checkValidity())throw Error('Enter valid ranges, steps and rounds.')
   const sizes=axis('s'),grades=axis('g'),n=+$('samples').value,count=sizes.length*grades.length
   if(count>2500)throw Error('Choose a wider step or narrower range for up to 2,500 pairs per run.')
   const setup=$('source').value==='dash'?{...preset}:current()
   setup.lining=arena.lining;setup.width=arena.width;setup.pattern=arena.pattern;setup.relief=arena.relief;setup.center=arena.center;setup.bounce=arena.bounce;setup.friction=arena.friction
   setup.practice=$('source').value==='practice'
   setup.random=setup.practice||$('source').value==='random'
   $('variation').disabled=setup.random
   $('variation').closest('label').hidden=setup.random
   setup.vary=!setup.random&&$('variation').value==='jitter'
   $('estimate').textContent=count.toLocaleString()+' pairs · '+(n*count).toLocaleString()+' battles · '+setup.center+'% center · '+setup.bounce+'% bounce · '+setup.friction+'% friction · '+(setup.inf?'Infinity clashes':'Xtreme hits')
   $('runBatch').disabled=false
   return {sizes,grades,n,setup}
  }catch(err){$('estimate').textContent=err.message;$('runBatch').disabled=true}
 }
 function render(){
  const {rows,setup}=dataset(),list=rows.slice().sort(compare($('rank').value))
  const title=setup.inf?'clashes':'hits'
  $('metric').textContent=setup.inf?'Avg clashes':'Avg hits'
  $('context').textContent=summary(setup)+' · '+rows.length+' pairs'+(rows.length?' × '+rows[0].n+' trials':'')
  $('interpretation').textContent=(setup.inf?'Clashes require a fresh pair of opposing rail dashes and a head-on hit.':'Xtreme has one redirect, so this ranking uses recorded impacts.')+' Other hard counts non-clash impacts of at least 0.10 N·s per round. A dash means unavailable. Self-exits are counts.'
  const top=list[0],maxScore=Math.max(.01,...list.map(r=>r.clashes/r.n))
  $('leader').textContent=top?(running&&running===dataset()?'Leading so far':'Top setting')+'   ·   '+fmt(top.size)+' size   /   '+fmt(top.grade)+' slope    ·    '+(top.clashes/top.n).toFixed(2)+' '+title+' per round    ·    '+top.over+'/'+top.n+' self-Overs':'Running the first trials…'
  $('exportBatch').disabled=!rows.length
  const frag=document.createDocumentFragment()
  list.forEach((r,i)=>{
   let tr=document.createElement('tr')
   for(const val of [i+1,fmt(r.size),fmt(r.grade),(r.clashes/r.n).toFixed(2),pct(r.repeat/r.n),r.fourPlus==null||!setup.inf?"—":pct(r.fourPlus/r.n),r.otherHard==null?"—":(r.otherHard/r.n).toFixed(2),r.over,r.xtreme]){
    const td=tr.insertCell();td.textContent=val
   }
   tr.cells[3].style.setProperty('--score',100*r.clashes/(r.n*maxScore)+'%')
   const action=(name,replay)=>{
    const btn=document.createElement('button');btn.textContent=name
    btn.title=(replay?'Play highest-count launch':'Load the nominal launch')+' at '+fmt(r.size)+' size and '+fmt(r.grade)+' slope'
    btn.onclick=()=>load(setup,r,replay);tr.insertCell().appendChild(btn)
   }
   action('▶ '+r.peak,true);action('Apply',false);frag.appendChild(tr)
  })
  document.querySelector('#ranking tbody').replaceChildren(frag)
 }
 function end(message){
  ++version
  workers.forEach(w=>w.terminate());workers=[];running=null
  for(const el of form.querySelectorAll('input,select'))el.disabled=false
  $('halt').hidden=true;$('runBatch').hidden=false;$('jobbar').hidden=true
  $('batchOpen').textContent='Batch test';plan();$('estimate').textContent=message;render()
 }
 function start(){
  const p=plan()
  if(!p)return
  const {sizes,grades,n,setup}=p,queue=[]
  const stride=setup.practice?225:9
  const offset=Math.floor((crypto.getRandomValues(new Uint32Array(1))[0]>>>1)/stride)*stride
  for(let size of sizes)for(let grade of grades)queue.push({setup,size,grade,n,offset})
  const id='batch'+(++serial),token=++version
  running=saved[id]={setup,rows:[]}
  const option=new Option('My test '+serial+' · '+n+' each',id)
  $('study').append(option);$('study').value=id
  for(const el of form.querySelectorAll('input,select'))el.disabled=true
  $('runBatch').hidden=true;$('halt').hidden=false;$('jobbar').hidden=false
  $('jobbar').max=queue.length;$('jobbar').value=0
  $('estimate').textContent='Starting '+(queue.length*n).toLocaleString()+' battles…'
  let next=0,lastPaint=0
  render()
  function record(row){
   if(token!==version)return
   running.rows.push(row)
   const done=running.rows.length,total=queue.length
   $('jobbar').value=done;$('estimate').textContent=done+' / '+total+' pairs · '+(done*n).toLocaleString()+' battles complete'
   $('batchOpen').textContent='Test '+Math.floor(100*done/total)+'%'
   if(done===total){end('Finished · '+(done*n).toLocaleString()+' battles across '+total+' pairs');return}
   if(performance.now()-lastPaint>450&&dataset()===running){render();lastPaint=performance.now()}
  }
  // Fall back to short main-thread jobs when a browser blocks module workers.
  let serialMode=false
  function fallback(){
   if(token!==version||serialMode)return
   serialMode=true;workers.forEach(w=>w.terminate());workers=[]
   let done=new Set(running.rows.map(r=>r.size+'_'+r.grade)),todo=queue.filter(j=>!done.has(j.size+'_'+j.grade))
   function step(){
    if(token!==version||!todo.length)return
    let {size,grade}=todo.shift(),a={...arena}
    try{record(runCell(setup,size,grade,n,offset))}
    catch{end('Calculation interrupted. Try a smaller batch.')}
    finally{configure(a.infinity,a.size,a.grip,a.grade,a.center,a.bounce,a.friction,a.pattern,a.relief,a.lining,a.width)}
    setTimeout(step,15)
   }
   step()
  }
  try{
   const number=Math.min(queue.length,4,Math.max(1,(navigator.hardwareConcurrency||3)-1))
   for(let i=0;i<number;i++){
    const w=new Worker(new URL('./batch-worker.mjs',import.meta.url),{type:'module'})
    workers.push(w)
    w.onerror=fallback
    w.onmessage=({data})=>{
     if(serialMode||token!==version)return
     record(data)
     if(token===version&&next<queue.length)w.postMessage(queue[next++])
    }
    w.postMessage(queue[next++])
   }
  }catch{fallback()}
 }
 $('halt').onclick=()=>end('Stopped · kept '+running.rows.length+' completed pairs')
 $('runBatch').onclick=start
 $('study').onchange=$('rank').onchange=render
 form.oninput=plan;form.onchange=plan
 $('batchOpen').onclick=()=>{show();plan();render()}
 $('exportBatch').onclick=()=>{
  const {rows,setup}=dataset()
  if(!rows.length)return
  const keys=Object.keys(rows[0])
  const inputs=setup.random?[]:setup.cfg.flatMap((p,i)=>Object.keys(p).map(k=>['p'+(i+1)+'_'+k,p[k]]))
  const lines=[['stadium','grip','variation','base_size','metric','mean','self_over_rate','self_xtreme_rate','center_radius_pct','bounce_pct','friction_pct','pattern','groove_depth_mm','inner_grip_pct','insert_radius_pct',...keys,...inputs.map(a=>a[0])]]
  for(const r of rows.slice().sort(compare($('rank').value)))lines.push([setup.inf?'Infinity':'Xtreme',racks[setup.grip].name,setup.practice?'scaled_plans':setup.random?'random':setup.vary?'jitter':'phase',setup.size,setup.inf?'dual':'hits',r.clashes/r.n,r.over/r.n,r.xtreme/r.n,setup.center??stockCenter,setup.bounce??15,setup.friction??100,patterns[setup.pattern??0],(1000*grooveDepth({pattern:setup.pattern,relief:setup.relief??1.5,center:setup.center??stockCenter,size:r.size,infinity:setup.inf})).toFixed(3),setup.lining??100,setup.width??100,...keys.map(k=>r[k]),...inputs.map(a=>a[1])])
  const a=document.createElement('a'),url=URL.createObjectURL(new Blob([lines.map(x=>x.join(',')).join('\n')],{type:'text/csv'}))
  a.href=url;a.download='spinfield-'+$('study').value+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)
 }
 return replay=>load(saved.confirm.setup,saved.confirm.rows.slice().sort(compare('safe'))[0],replay)
}
