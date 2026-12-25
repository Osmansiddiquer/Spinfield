import {study} from './playbook.mjs'
import {resolve} from './catalog.mjs'
import {racks} from './physics.mjs'
const $=id=>document.getElementById(id)
const types=['Attack','Stamina','Balance']
const n=x=>x.toLocaleString('en-US'),pct=x=>(100*x).toFixed(1)+'%'
const field=a=>({inf:true,size:a[0],grade:a[1],center:a[2],grip:a[3],bounce:a[4],friction:a[5]})
const label=a=>a[0].toFixed(2)+'× size · '+a[1].toFixed(2)+'× slope · '+a[2]+'% center · '+racks[a[3]].name+' grip · '+a[4]+'% bounce · '+a[5]+'% friction'
export function installGuide({open,load,setArena,playRound}){
 let mode=0,picks=[0,2],view=0
 const h=location.hash.match(/^#guide-([012])([012])(-win)?$/)
 if(h){picks=[+h[1],+h[2]];mode=h[3]?1:0}
 function show(){
  $('guide').innerHTML=`<h2>Battle guide</h2>
  <div class="gTabs"><button data-view="4">Play match</button><button data-view="0">Launch plans</button><button data-view="1">Stadium tests</button><button data-view="2">20 launches</button><button data-view="3">Read &amp; counter</button></div>
  <div id="gBody"></div>`
  $('guide').querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{if(view===4&&+b.dataset.view!==4)matchState=null;view=+b.dataset.view;page()})
  page();open(-4)
 }
 function page(){
  $('guide').querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.view===view))
  if(view===4)return challenge()
  if(view===3)return reading()
  if(view===2)return experiments()
  if(view===1)return stadium()
  $('gBody').innerHTML=`<div class="gLine">
   <div class="gSelect">${picks.map((p,i)=>`<label>P${i+1}<select aria-label="Player ${i+1} type">${types.map((v,j)=>`<option ${j===p?'selected':''}>${v}</option>`).join('')}</select></label>`).join('')}</div>
   <div class="gGoal"><button>More clashes</button><button>Play to win</button></div></div>
   <div id="gOutcome" aria-live="polite"></div>`
  $('guide').querySelectorAll('select').forEach((s,i)=>s.onchange=()=>{picks[i]=s.selectedIndex;paint()})
  $('guide').querySelectorAll('.gGoal button').forEach((b,i)=>b.onclick=()=>{mode=i;paint()})
  paint()
 }
 function paint(){
  $('guide').querySelectorAll('.gGoal button').forEach((b,i)=>b.setAttribute('aria-pressed',i===mode))
  const r=study.pairs[3*picks[0]+picks[1]][mode]
  const plans=r.cfg.map((c,i)=>{
   const s=resolve(c.build),t=study.tactics[r.ids[i]]
   return `<section><small>P${i+1} · ${s.name} ${s.code}</small><h3>${t.name}</h3>
    <p>${t.hint}</p><dl>
    <dt>Spin</dt><dd>${n(c.rpm)} RPM</dd>
    <dt>Start (X, Z)</dt><dd>${c.x}, ${c.z} mm</dd>
    <dt>Aim &amp; speed</dt><dd>${c.bearing}° · ${c.speed.toFixed(2)} m/s</dd>
    <dt>Lean</dt><dd>${c.tilt?c.tilt+'° toward '+c.tiltDir+'°':'Upright'}</dd>
    <dt>Drop &amp; down speed</dt><dd>${c.height} mm · ${c.down.toFixed(2)} m/s</dd>
    </dl>${mode?`<div class="gVs">${pct(r.mix[i])} wins vs. varied launches</div>`:''}</section>`
  }).join('')
  $('gOutcome').innerHTML=`<p class="gField">Infinity · ${label(study.a)}</p>
   <div class="gPlans">${plans}</div>
   <div class="gStats"><b>${r.mean.toFixed(2)}</b> clashes per round <span>${pct(r.repeat)} with 2+</span><span>${pct(r.self)} self-exits</span>
   ${!mode?`<span>${pct(r.four)} with 4+</span><span>${r.other.toFixed(2)} other hard hits</span>`:''}
   ${mode?`<span>P1 won ${pct(r.win)} head-to-head</span>`:''}</div>
   <div class="gLine"><div class="gActions"><button id="gApply">Load both launches</button><button id="gWatch">Watch sample</button></div><span>Loads the two stock builds shown</span></div>
   <p>${mode?'Each player’s plan was chosen for round wins against a mix of 15 opposing launches. Each side played 150 separate trials with varied builds and power. These picks can lose against a specific counter. When the chosen plans meet, the odds change.':'Start here. Pick both types, load the pair and press Launch. Watch in Top view at 0.25×. Both Beys need a fresh rail return before each head-on clash.'}</p>
   ${mode?'':`<p>Across all nine coordinated stock pairings, these launches averaged <b>${study.rally.mean.toFixed(2)} clashes</b>. A hard hit outside a clash requires at least 0.10 N·s of normal impulse. We count it separately.</p>`}
   <p class="gNote">These paired results predate the pointed rail tips and use ${r.n} fresh rounds with the two builds and power shown, varying blade angles. With ${mode?"varied builds and power":"other draws from the stock builds"} the same plans averaged ${r.general.mean.toFixed(2)} clashes in ${r.general.n} rounds. Watch sample replays one trial. For manual setup, use Placement &amp; aim. Up is 0°, right is 90°. The diamond controls lean. The arrow sets travel.</p>`
  const a=field(study.a)
  $('gApply').onclick=()=>load({...a,cfg:r.cfg},a,false)
  $('gWatch').onclick=()=>load({...a,cfg:r.cfg,vary:false,sample:true},{...a,seed:r.seed},true)
 }
 let chosen=0,opponent=0,side=0
 function reading(){
  const rows=study.read,trial=rows[chosen],a=field(trial.a)
  const k=side?3*picks[1]+picks[0]:3*picks[0]+picks[1]
  const line=trial.matrix[k],their=study.testedPlans[opponent],ours=line.counterIds[opponent],usual=line.baseId
  const play=study.tactics
  const value=x=>(x>0?'+':'')+(x*100).toFixed(1)+' pp'
  const opts=(list,select)=>list.map((x,i)=>`<option ${i===select?'selected':''}>${x}</option>`).join('')
  const title=j=>(j+1)+'. '+play[j].name
  const selected=study.pairs[3*picks[0]+picks[1]][0].cfg
  const trialStats=line.responses[opponent]
  $('gBody').innerHTML=`<div class="gLine"><div class="gSelect">
   <label>P1 <select id="read0">${opts(types,picks[0])}</select></label>
   <label>P2 <select id="read1">${opts(types,picks[1])}</select></label>
   <label>Playing as <select id="side">${opts(['P1','P2'],side)}</select></label>
   <label>Stadium <select id="fieldRead">${opts(rows.map((r,i)=>(i===0?'Skill pick':r.id===0?'Guide':r.id>=14?'Large':'Alternate')+' · '+r.a[0]+'×'),chosen)}</select></label></div></div>
   <p class="gField">Infinity · ${label(trial.a)}</p>
   <div class="gPlans">
   <section style="--accent:${side?'#64baff':'#ff757d'}"><small>Opponent · ${resolve(selected[1-side].build).name}</small>
    <div class="gSelect"><label>Read <select id="opp">${opts(study.testedPlans.map(title),opponent)}</select></label></div>
    <p>${play[their].hint}</p></section>
   <section style="--accent:${side?'#ff757d':'#64baff'}"><small>Your reply · ${resolve(selected[side].build).name}</small>
    <h3>${title(ours)}</h3><p>${play[ours].hint}</p></section></div>
   <div class="gLine"><div class="gActions"><button id="respond">Load counter</button><button id="usual">Load fixed plan</button><button id="unexpected">Fixed vs. random</button></div>
    <span>Fixed plan · ${title(usual)}</span></div>
   <div class="gStats"><b>${pct(trialStats.read)}</b> counter score <span>${pct(trialStats.base)} fixed</span><span>${trialStats.n} matched rounds</span></div>
   <p>${ours===usual?'The model recommends keeping your usual launch for this read.':trialStats.gain<0?'The recommendation lost ground on fresh trials. Try both launches.':'Try both plans and watch how their first rail returns differ.'} This small sample includes several stock builds. Look at the larger comparisons below before drawing conclusions.</p>
   <div class="gScroll"><table><thead><tr><th>Fresh trials</th><th>Pairs</th><th>Fixed</th><th>Read</th><th>Gain</th><th>Fixed vs. random</th></tr></thead><tbody>
   ${[[types[picks[side]]+' vs. '+types[picks[1-side]],line],...rows.map((r,i)=>[(i===0?'Skill pick':r.id===0?'Guide':r.id>=14?'Large':'Alternate')+' · '+r.a[0]+'× · all types',r])].map(([name,r])=>`<tr><td>${name}</td><td>${n(r.n)}</td><td>${pct(r.base)}</td><td>${pct(r.read)}</td><td>${value(r.gain)}</td><td>${pct(r.random.score)}</td></tr>`).join('')}
   </tbody></table></div>
   <p class="gNote">A win scores 1, a draw ½. Gain is in percentage points. Each pair compares two replies to the same opponent with identical builds, power and blade angles. For all types on this stadium the read won ${pct(trial.win)} outright. The fixed plan won ${pct(trial.random.won)} of ${n(trial.random.n)} separate trials against random placement, aim and tilt. Both sides get equal power.</p>
   <details><summary>Selection and limits</summary>
    <p>We trained a fixed reply for each type matchup and a response to each of six launch patterns, testing both sides of the bowl. Reading assumes you know the opponent’s pattern before release. It models anticipation. You cannot steer once launched.</p>
    <p>In the first 14 stadiums we aimed for at least four clashes on coordinated launches and at least 75% friction. We ranked eligible setups by the gain from a correct read plus half the fixed plan’s advantage over random. Four additional large bowls used the same ranking with a 12 percentage point cost per missing clash below four. This ranking only selects settings. We checked finalists with fresh stock builds and starting angles. The selected stadium averaged ${trial.rally.mean.toFixed(2)} coordinated clashes and ${trial.clashes.toFixed(2)} clashes with ${trial.extra.toFixed(2)} additional hard hits when playing counters. A good counter can end a round early.</p>
    <a href="./skill-results.csv" download>Download stadium and skill results</a></details>`
  for(const [id,update] of [['read0',v=>picks[0]=v],['read1',v=>picks[1]=v],['side',v=>side=v],['fieldRead',v=>chosen=v],['opp',v=>opponent=v]]){
   $(id).onchange=()=>{update($(id).selectedIndex);reading()}
  }
  function setup(plan,random=false){
   const [rpm,speed]=trial.power[1]
   const cfg=selected.map(({build},i)=>{
    let [x,z,bearing,tilt,tiltDir]=play[i===side?plan:their].setup
    if(random&&i!==side){
     const rand=(lo,hi)=>lo+Math.floor(Math.random()*(1+hi-lo))
     do{x=-rand(30,150);z=rand(-134,134)}while(x*x+z*z>22500||Math.abs(z)>79+Math.min(55,(-x-16)*.86))
     bearing=rand(0,359);tilt=rand(0,30);tiltDir=rand(0,359)
    }
    return {build,rpm,speed,x:i?-x:x,z:i?-z:z,bearing:(bearing+180*i)%360,tilt,tiltDir:(tiltDir+180*i)%360,height:0,down:.2,autoHeight:false}
   })
   load({...a,size:1,cfg},a,false)
  }
  $('respond').onclick=()=>setup(ours)
  $('usual').onclick=()=>setup(usual)
  $('unexpected').onclick=()=>setup(usual,true)
 }
 let matchState=null
 function challenge(){
  const rows=study.read
  if(!matchState){
   chosen=rows.findIndex(t=>t.a[0]>=4.5)
   if(chosen<0)chosen=0
   matchState={score:[0,0],round:1,log:[],tier:1,opp:Math.floor(Math.random()*6)}
  }
  const m=matchState,trial=rows[chosen],a=field(trial.a)
  const done=Math.max(...m.score)>=4
  const [rpm,speed]=trial.power[m.tier]
  const opts=(list,idx)=>list.map((x,i)=>`<option ${i===idx?'selected':''}>${x}</option>`).join('')
  const pair=study.pairs[3*picks[0]+picks[1]][0].cfg
  const opponentId=study.testedPlans[m.opp],other=study.tactics[opponentId]
  const [x,z,angle,tilt,lean]=other.setup
  const ray=(deg,length,color)=>`<g transform="rotate(${(deg+180)%360})"><path stroke="${color}" stroke-width="5" stroke-linecap="round" d="M0 0V-${length}"/><path fill="${color}" d="M0 -${length+10}l-9 15h18z"/></g>`
  const cue=`<svg viewBox="-225 -231 450 462" role="img" aria-label="Opponent start with red travel arrow and green lean arrow"><ellipse cx="0" cy="0" rx="182" ry="209" fill="#1b2430" stroke="#e35c96" stroke-width="5"/><ellipse rx="105" ry="121" fill="none" stroke="#485564" stroke-width="2"/><path stroke="#7b8794" stroke-width="2" d="M0 -15V15M-15 0h30"/><g transform="translate(${-x} ${-z})"><circle r="12" fill="#ff7379"/>${ray(angle,61,'#ff7379')}${tilt?ray(lean,20+tilt,'#bcff42'):''}<circle r="5" fill="white"/></g></svg>`
  const setup=m.round===1?`<div class="gSelect"><label>You <select id="human">${opts(types,picks[0])}</select></label><label>Rival <select id="rival">${opts(types,picks[1])}</select></label><label>Arena <select id="gameField">${opts(rows.map(r=>r.a[0]+'× · '+r.a[2]+'% center · '+r.a[5]+'% friction'),chosen)}</select></label></div>`:''
  $('gBody').innerHTML=`<div class="gLine"><h3>${done?(m.score[0]>m.score[1]?'You win the match':'Rival wins the match'):'Round '+m.round+' · First to 4'}</h3><div class="matchScore"><b>You  ${m.score[0]}</b><b>${m.score[1]}  Rival</b></div></div>
  ${setup}<p class="gField">Infinity · ${label(trial.a)}</p>
  ${!done?`<div class="cue"><div>${cue}</div><div><small>${resolve(pair[1].build).name} · RIVAL SETUP</small>
  <h3>${other.name}</h3><p>Red shows travel at ${(angle+180)%360}°. ${tilt?'Green shows '+tilt+'° lean toward '+(lean+180)%360+'°.':'The blade is upright.'}</p>
  <p>You have ${resolve(pair[0].build).name}. Both launch at ${n(rpm)} RPM and ${speed.toFixed(2)} m/s. Pick your reply below.</p></div></div>
  <div class="replyGrid">${study.testedPlans.map(id=>`<button data-reply="${id}"><b>${study.tactics[id].name}</b><span>${study.tactics[id].hint}</span></button>`).join('')}</div>`:''}
  ${m.log.length?`<div class="history">${m.log.slice().reverse().map(t=>`<p>${t}</p>`).join('')}</div>`:''}
  <div class="gLine"><span>Spin 1 · Over or Burst 2 · Xtreme 3 · Draw 0</span><div class="gActions"><button id="matchReset">${done?'New match':'Restart'}</button></div></div>
  <p class="gNote">The rival picks one of six launches before seeing your choice. Both tops spin right. Launches start at floor level with equal power. Resetting or changing the stadium during playback cancels that attempt.</p>`
  if(m.round===1){
   $('human').onchange=()=>{picks[0]=$('human').selectedIndex;challenge()}
   $('rival').onchange=()=>{picks[1]=$('rival').selectedIndex;challenge()}
   $('gameField').onchange=()=>{chosen=$('gameField').selectedIndex;challenge()}
  }
  $('matchReset').onclick=()=>{matchState=null;challenge()}
  $('gBody').querySelectorAll('[data-reply]').forEach(btn=>btn.onclick=()=>{
   const mine=+btn.dataset.reply
   const cfg=pair.map(({build},i)=>{
    const [x,z,angle,tilt,lean]=study.tactics[i?opponentId:mine].setup
    return {build,x:i?-x:x,z:i?-z:z,bearing:(angle+180*i)%360,tilt,tiltDir:(lean+180*i)%360,height:0,down:.2,autoHeight:false,rpm,speed}
   })
   playRound({...a,size:1,cfg},a,(r,clashes,hits)=>{
    if(m!==matchState)return
    if(r.winner>=0)m.score[r.winner]+=r.points
    m.log.push('Round '+m.round+' · '+study.tactics[mine].name+' vs. '+other.name+' · '+(r.winner<0?'Draw':(r.winner===0?'You':'Rival')+' +'+r.points+' ('+r.finish+')')+' · '+clashes+(clashes===1?' clash · ':' clashes · ')+hits+(hits===1?' other hard hit':' other hard hits'))
    m.round++;m.opp=Math.floor(Math.random()*6);m.tier=Math.floor(Math.random()*3)
    view=4;show()
   })
  })
 }
 function experiments(){
  const cfg=study.pairs[3*picks[0]+picks[1]][mode].cfg
  const choices=['Low','Medium','High']
  $('gBody').innerHTML=`<p class="gField">Infinity · ${label(study.a)}</p>
   <div class="gPlans">${cfg.map((c,i)=>`<section><small>P${i+1} · ${resolve(c.build).name}</small>
    <div class="gSelect"><label>Plan <select id="scheme${i}">${study.tactics.map((t,j)=>`<option ${j===i?'selected':''}>${j+1}. ${t.name}</option>`).join('')}</select></label></div>
    <p id="hint${i}"></p>
    <div class="gSelect"><label>Spin <select id="spin${i}">${choices.map((t,j)=>`<option ${j===1?'selected':''}>${n(study.power[j][0])} RPM</option>`).join('')}</select></label>
    <label>Push <select id="push${i}">${choices.map((t,j)=>`<option ${j===1?'selected':''}>${study.power[j][1].toFixed(2)} m/s</option>`).join('')}</select></label></div>
    </section>`).join('')}</div>
   <div class="gLine"><div class="gActions"><button id="loadPlans">Load both launches</button></div><span>Change stock types in Launch plans.</span></div>
   <h3>Do risky launches lose?</h3>
   <p>We expected plans 16–20 to struggle. The table shows how they actually scored against plans 1–15. A win earns 1 and a draw earns ½ in this analysis. Below 50% means more losses than wins. Three predicted mistakes scored above 50%. The five weakest training plans scored between 43% and 47% on fresh rounds.</p>
   <div class="gScroll"><table><thead><tr><th>Five predicted mistakes</th><th>Score</th><th>Five weakest in training</th><th>Score</th><th>3× frictionless</th></tr></thead><tbody>
   ${study.challenge.map((v,i)=>`<tr><td>${16+i}. ${study.tactics[15+i].name}</td><td>${pct(v)}</td><td>${1+study.weakIds[i]}. ${study.tactics[study.weakIds[i]].name}</td><td>${pct(study.weak[i])}</td><td>${pct(study.control[i])}</td></tr>`).join('')}
   </tbody></table></div>
   <p class="gNote">Each column uses 540 new rounds per plan with varied stock builds, sides and launch power. The two lists were chosen separately. The final column tests the second list at 3× and zero friction. Both size and friction change. No launch receives a penalty in the simulator.</p>`
  const configurations=cfg.map((c,i)=>{
   const sel=$('scheme'+i)
   const update=()=>$('hint'+i).textContent=study.tactics[sel.selectedIndex].hint
   sel.onchange=update;update()
   return ()=>({...study.tactics[sel.selectedIndex].cfg[i],build:c.build,rpm:study.power[$('spin'+i).selectedIndex][0],speed:study.power[$('push'+i).selectedIndex][1]})
  })
  const a=field(study.a)
  $('loadPlans').onclick=()=>load({...a,cfg:configurations.map(f=>f())},a,false)
 }
 function stadium(){
  const same=r=>r.a.join()===study.a.join()
  const pool=study.playfinal
  const best=study.indep.reduce((a,b)=>a.mean>b.mean?a:b)
  $('gBody').innerHTML=`<div class="gStats"><b>Guide setup</b> ${label(study.a)}</div>
   <h3>Large stadium launches</h3>
   <p>Start with the two selected stock types. Each preset uses a smooth bowl, 0.15× steepness, 57.7% center, Max grip, 10% bounce and 75% friction. Averages cover 360 fresh rounds per size across nine matchups.</p>
   <div class="gActions">${study.large.map((r,i)=>`<button data-large="${i}">Load ${r.size}× · ${r.mean.toFixed(2)} clashes</button>`).join('')}</div>
   <p>We tried 15 hand-picked launches in all 225 pairings on ${study.scaled.length} Infinity settings. The ${pool.length} finalists each played 2,025 rounds across all nine power pairings and all nine ordered type matchups per launch pair. Stock builds and blade angles varied. Every round counts, including misses.</p>
   <div class="gScroll"><table><thead><tr><th>Finalists by clashes</th><th>Clashes</th><th>2+ rate</th><th>Self-exits</th><th></th></tr></thead><tbody>
   ${pool.map(r=>`<tr><td>${same(r)?'<b>Guide setup</b> ':''}${label(r.a)}</td><td>${r.mean.toFixed(3)}</td><td>${pct(r.repeat)}</td><td>${pct(r.self)}</td><td><button>Use</button></td></tr>`).join('')}
   </tbody></table></div>
   <p>For steering, we kept at least 75% friction and at least 90% of the best clash average among those setups. Of these we picked the lowest score for the strongest of five predicted mistakes, using 135 rounds each. See 20 launches for fresh checks. A clash needs two opposing rail returns and a head-on hit. Self-exits are pocket finishes before contact.</p>
   <h3>Does size change the result?</h3>
   <p>We kept the guide’s other settings and varied spin and push separately in 675 more rounds per size. ${best.a[0]}× led this check with ${best.mean.toFixed(2)} clashes per round. Small differences can come from sampling. All releases started at floor level, moving down at 0.20 m/s. High drops can still cause self-exits.</p>
   <div class="gBars">${study.indep.map(r=>`<div><span>${r.a[0]}×</span><i style="width:${100*r.mean/best.mean}%"></i><b>${r.mean.toFixed(2)}</b></div>`).join('')}</div>
   <p>At 2.75×, the 1.31 clash average included every pairing. There were ${study.strength[0].other.toFixed(2)} other hard hits per round. At 3.5× we also tested the same nine original rally pairs at 11,200 and 16,000 RPM, holding push at 2.26 m/s. Clashes fell from ${study.strength[1].mean.toFixed(2)} to ${study.strength[4].mean.toFixed(2)}. The updated guide tunes timing by matchup.</p>
   <p>A follow-up used the same 2,025 fresh trials on both sizes with paired spin and push levels. The averages were ${study.follow[0].mean.toFixed(3)} at 2.75× and ${study.follow[1].mean.toFixed(3)} at 3.5×. The difference was ${study.difference.toFixed(3)} ± ${study.margin.toFixed(3)} clashes per round (approximate 95% paired interval).</p>
   <div class="gActions"><button id="trySize">Use 2.75× stadium</button></div>
   <p class="gNote">Medium power rises from 7,000 RPM and 1.05 m/s at 1× to 10,400 and 2.15 at 3×, then 15,500 and 2.81 at 6×. Low and high shift these by 1,400 RPM and 0.27 m/s within the sliders. This is a modeling choice. Try it in Batch test.</p>
   <div class="gLine"><a href="./launch-study.csv" download>Download size-adjusted results</a><span>Use changes the stadium and keeps your Beys.</span></div>
   <details><summary>Earlier sweep · ${n(study.unique)} settings with random launches</summary>
   <p>We varied all six parameters over ${n(study.count)} simulator rounds. This earlier test sampled full launch ranges independently of stadium size. Each row below uses ${n(study.trials)} fresh trials, including high drops. At zero friction tilt loses its steering traction.</p>
   <div class="gScroll"><table><thead><tr><th>Infinity setup</th><th>Clashes</th><th>2+ rate</th><th>Self-Over</th><th>Self-Xtreme</th><th></th></tr></thead><tbody>
   ${study.fields.map(r=>`<tr><td>${label(r.a)}</td><td>${r.mean.toFixed(3)}</td><td>${pct(r.repeat)}</td><td>${pct(r.over)}</td><td>${pct(r.xtreme)}</td><td><button>Use</button></td></tr>`).join('')}
   </tbody></table></div><a href="./stadium-sweep.csv" download>Download exploratory sweep</a></details>`
  $('gBody').querySelectorAll('[data-large]').forEach(b=>b.onclick=()=>{
   const r=study.large[+b.dataset.large],a=field([r.size,.15,57.7,2,10,75])
   const [x,z,angle,tilt,lean]=study.tactics[r.id].setup
   const cfg=study.pairs[3*picks[0]+picks[1]][0].cfg.map(({build},i)=>({build,x:i?-x:x,z:i?-z:z,bearing:(angle+180*i)%360,tilt,tiltDir:(lean+180*i)%360,height:0,down:.2,autoHeight:false,rpm:r.rpm,speed:r.speed}))
   load({...a,size:1,cfg},a,false)
  })
  $('trySize').onclick=()=>setArena(field(study.follow[0].a))
  $('gBody').querySelectorAll('tbody button').forEach((b,i)=>b.onclick=()=>setArena(field([...pool,...study.fields][i].a)))
 }
 $('guideOpen').onclick=()=>{view=matchState?4:0;show()}
 if(location.hash==='#match'){view=4;show()}
 if(location.hash==='#counter'){view=3;show()}
 if(location.hash==='#launches'){view=2;show()}
 if(h||location.hash==='#guide')show()
 if(location.hash==='#sweep'){view=1;show()}
}
