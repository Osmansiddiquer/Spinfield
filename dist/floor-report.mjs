import {patterns} from './physics.mjs'
import {insertPreset} from './insert.mjs'

// 120 held-out blade phase pairs per cell, seedFor(921001+i).
// Second set uses the existing releaseFor variation and the next 120 seeds.
const rows=[[0, 2.1083, 0, 28.2114, 28.2114], [2, 2.9583, 0.7167, 6.8374, 19.8601], [1, 2.1917, 0, 28.3432, 28.3432], [3, 1.9167, 0, 30.3459, 30.3459]]
const varied=[[0, 2.3333, 0.1167, 24.8572, 26.3373], [2, 1.7167, 0.175, 23.7626, 28.1832], [1, 2.2333, 0.3583, 19.2567, 23.4001], [3, 1.5333, 0.125, 26.8717, 29.1893]]
function table(data,load){
 return `<div class="gScroll"><table><thead><tr><th>Steepness</th><th>Floor</th><th>Hits</th><th>Hard hits</th><th>First hit</th><th>Longest gap</th>${load?'<th></th>':''}</tr></thead><tbody>${data.map(([i,h,hard,first,gap])=>{
  const p=insertPreset(i),value=x=>(Math.round(x*100)/100).toFixed(2)
  return `<tr><td>${value(p.grade)}×</td><td>${patterns[p.pattern]}</td><td>${value(h)}</td><td>${value(hard)}</td><td>${first.toFixed(1)} s</td><td>${gap.toFixed(1)} s</td>${load?'<td><button data-bout="'+i+'">Load 6× test</button></td>':''}</tr>`
 }).join('')}</tbody></table></div>`
}
export function floorReport(){
 return `<h3>6× Spiral Rally · Infinity</h3>
 <p>Two Hells Scythes launch from opposite rails at 16,000 RPM and 2.75 m/s. The base is flat with 2.26 mm grooves, 50% friction, 10% bounce and maximum rail grip. Both tips start on the floor.</p>
 <button data-bout="5">Load 6× Spiral Rally</button>
 <p>In 240 matched simulations the pointed rail tips and shallow spiral averaged 4.91 opposing-dash clashes, versus 4.87 on Smooth with the same pointed tips. 191 of 240 rallies reached four clashes. Half used small launch variations. Each clash requires fresh dashes from opposite ends and a head-on impact.</p>
 <h3>Break the orbit · 6× Xtreme</h3>
 <p>Two Dran Swords at 16,000 RPM. The four curved channels meet in a common basin. Try the same launch on Smooth to see how the paths change.</p>
 <button data-bout="4">Load 6× Xtreme</button>
 <p>Across 60 matched pairs of launches with different blade angles, the first hit averaged 3.9 s with grooves and 38.2 s on smooth plastic. With grooves, all 60 had contact within 120 mm of center in the first six seconds. In 60 more trials with small launch variations, 29 did.</p>
 <p>2.50× steepness · 36.5% center · 49% bounce · 250% outer friction · 50% center friction. Launch placement, aim, downward speed and center friction are estimates. Loading a test replaces both launches and the stadium.</p>
 <h3>Spiral grooves · 6× Infinity</h3>
 <p>These steep, high-drop launches rarely produced opposing dashes. With varied launches, the spiral reduced the wait for the first hit at 2.27× steepness and increased it at 2.50×. Use Spiral Rally above for repeated clashes.</p>
 <p>Dran Sword vs Hells Scythe · 30,000 RPM · 3 m/s · 30° tilt · 57.8% center · stock rail · 60% bounce · 250% uniform friction. Grooves reach 564 mm into the 631 mm center and are 9.02 mm deep at the axis.</p>
 ${table(rows,true)}
 <h3>With small launch variations</h3>
 ${table(varied,false)}
 <p>Each row in these two tables covers 120 battles. Each comparison used matching blade angles. The second set also varied RPM by up to 300, aim by 2°, tilt by 1° and speed by 0.05 m/s within the control limits.</p>
 <p>Hard hits are contacts with a normal impulse of at least 0.10 N·s. Longest gap includes the wait before the first hit and after the last. These results describe this pairing and launch setup. The model is uncalibrated at this scale and speed.</p>`
}
