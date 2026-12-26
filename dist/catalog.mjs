// Stock combinations: Takara Tomy BX/UX releases. Individual sample masses
// in g: BeyBase parts database. A single sample per interchangeable part.
// Angles, contact envelopes, inertia and slip/lock coefficients are estimates.
const rows=[
 ['DS','BX-01','Dran Sword','3-60','F',34.77,3,12.80,0x1251df,0x27dfff,[[0,24.25],[8,23.8],[37,22.6],[46,21.1],[49,22.4],[69,23.1],[93,22.8],[103,21.1],[116,21.4],[118,24.1]],'Three swept edges concentrate contact near the leading corners.'],
 ['HS','BX-02','Hells Scythe','4-60','T',33.12,4,12.50,0xdb142d,0xff574c,[[0,23.75],[12,24],[32,23.8],[42,22.45],[51,22.3],[54,23.45],[64,23.65],[76,22.4],[84,22.55]],'Four curved contact faces alternate between raised edges and recesses.'],
 ['WA','BX-03','Wizard Arrow','4-80','B',32.17,4,12.46,0xffb41b,0x50dfff,[[0,23.9],[17,24],[37,23.8],[54,23.6],[63,22.5],[68,22.6],[76,23.5]],'A near-circular perimeter reduces changes in contact radius.'],
 ['KS','BX-04','Knight Shield','3-80','N',32.5,3,11.77,0x069069,0xaaff29,[[0,23.5],[11,23.95],[30,23.6],[52,22.4],[64,23.3],[78,23],[97,21.9],[104,22.2]],'Three broad lobes give the rim a rounded triangular outline.'],
 ['KL','BX-13','Knight Lance','4-80','HN',32.59,3,11.91,0x127d86,0xffd757,[[0,24],[8,23.6],[20,22.8],[36,23.1],[67,22.3],[91,21.2],[103,22.5],[115,22.7]],'Three narrow points with long swept shoulders.'],
 ['SE','BX-14','Shark Edge','3-60','LF',34.57,2,12.47,0x673ed5,0xfd49cb,[[0,24.6],[8,24.4],[26,23.6],[43,22],[61,20.8],[85,21.4],[116,22.7],[147,22.3],[164,20.4],[177,20.8]],'Two opposing attack edges have a pronounced change in radius.'],
 ['LC','BX-15','Leon Claw','5-60','P',31.51,5,11.72,0xeac480,0x70e3e3,[[0,23.6],[14,23.9],[30,22.8],[42,21.4],[50,21.4],[63,22.3]],'Five short claws surround a relatively light core.'],
 ['PW','BX-23','Phoenix Wing','9-60','GF',37.89,3,14.54,0xd51121,0xffca28,[[0,24.6],[13,24.45],[31,23.5],[45,22],[47,23.7],[67,23.1],[83,21.6],[87,22.5],[106,21.8],[116,21.4]],'A heavy, coated three-wing blade carries high angular momentum.'],
 ['US','BX-26','Unicorn Sting','5-60','GP',33.40,1,12.58,0x10b1b5,0xff5794,[[0,24.2],[20,24],[45,23],[62,22],[80,22.6],[98,23.5],[125,23.8],[153,23.8],[180,23.7],[213,23.8],[250,23.5],[275,22.4],[300,22.9],[316,23.7],[337,21.2],[352,21.1]],'A smooth arc opposes a more aggressive projecting edge.'],
 ['DB','UX-01','Dran Buster','1-60','A',36.5,1,13.42,0x2347e9,0x36eaff,[[0,25],[13,24.8],[32,22.9],[55,21.3],[78,20.6],[105,21.1],[130,22.4],[150,22.5],[180,23],[215,22.1],[237,21.2],[267,20.2],[296,21],[330,21.4],[349,24.8]],'One large contact point produces strongly angle-dependent hits.'],
 ['HH','UX-02','Hells Hammer','3-70','H',33.29,3,12.09,0xba0e33,0xff8a35,[[0,24.3],[15,24.4],[31,24],[41,21.2],[64,20.9],[90,22.8],[101,21.8],[117,22.3]],'Three wide hammer faces have steep trailing steps.'],
 ['WR','UX-03','Wizard Rod','5-70','DB',35.4,5,14.96,0xffbf13,0x39eea4,[[0,25],[12,24.98],[24,24.91],[32,24.4],[38,24.83],[48,24.99],[62,24.95]],'A wide, rounded five-section ring places mass toward the perimeter.']
]
export const blades=rows.map(([id,sku,name,rat,bit,g,n,I,color,light,profile,note])=>({id,sku,name,rat,bit,g,n,I,color,light,profile,note,key:[id,rat,bit].join('/')}))
export const rats=Object.entries({'3-60':6.33,'4-60':6.35,'4-80':6.89,'3-80':6.93,'5-60':6.60,'9-60':6.14,'1-60':6.03,'3-70':6.44,'5-70':6.74}).map(([id,g])=>{
 const [lobes,h]=id.split('-').map(Number)
 return {id,g,lobes,h:h/10,color:blades.find(b=>b.rat===id).color}
})
export const bits=[
 ['F','Flat',2.22,'Attack',2.05,.235,4.3,0,12,'Wide, flat running surface for fast movement.'],
 ['T','Taper',2.22,'Balance',1.08,.165,3.6,0,12,'A tapered shoulder changes the contact patch on a lean.'],
 ['B','Ball',2.06,'Stamina',.52,.115,3.02,0,12,'Rounded contact reduces the rolling lever arm.'],
 ['N','Needle',2.03,'Defense',.32,.154,3.39,0,12,'A narrow point favors a central position.'],
 ['HN','High Needle',2.19,'Defense',.33,.152,3.39,1,12,'A raised point adds 1 mm to the stack.'],
 ['LF','Low Flat',2.12,'Attack',2.18,.248,4.52,-1,12,'A low, flat tip drops the blade by 1 mm.'],
 ['P','Point',2.23,'Balance',.79,.184,3.79,0,12,'A center pin gives way to a wider flat when tilted.'],
 ['GF','Gear Flat',2.26,'Attack',2.36,.26,4.74,0,12,'Long teeth run down to the flat end for deeper engagement.'],
 ['GP','Gear Point',2.23,'Balance',.86,.193,3.9,0,12,'Extended gearing with a center pin and a wide shoulder.'],
 ['A','Accel',2.61,'Attack',2.58,.271,4.95,0,16,'A wide, flat tip with a larger gear for rapid dashes.'],
 ['H','Hexa',2.56,'Balance',.98,.17,3.68,0,16,'Six tapered faces support the tip as it leans.'],
 ['DB','Disc Ball',3.19,'Stamina',.53,.13,3.15,0,16,'A broad disc surrounds the ball and can scrape at high tilt.']
].map(([id,name,g,type,tip,mu,drag,lift,teeth,note])=>({id,name,g,type,tip,mu,drag,lift,teeth,note,color:blades.find(b=>b.bit===id).color}))
// Lab prototype. Dimensions, mass and friction are design estimates.
// A standard 12-tooth gear above a raised, high-traction annular foot.
bits.push({id:'PF',name:'Petal Flat',g:2.33,type:'Attack',tip:2.10,mu:.46,drag:4.37,
 lift:1,teeth:12,color:0xff397d,lab:true,
 note:'Lab prototype · 4.2 mm high-grip flat ring, +1 mm. Built for repeated passes through center.'})
export const defaults=blades.slice(0,2).map(b=>b.key)
const cache=new Map()
export function resolve(key){
 if(cache.has(key))return cache.get(key)
 const [a,b,c]=key.split('/')
 const blade=blades.find(x=>x.id===a),rat=rats.find(x=>x.id===b),bit=bits.find(x=>x.id===c)
 if(!blade||!rat||!bit||key!==[a,b,c].join('/'))throw Error('Unknown part')
 const {name,n,profile}=blade,stock=key===blade.key
 const r=Math.max(...profile.map(x=>x[1]))/1000
 const mass=Math.round(100*(blade.g+rat.g+bit.g))/100000
 const ringI=b==='3-60'?8.7e-7:b==='4-60'?8.9e-7:rat.g*1.39e-7
 const I=key===defaults[0]?1.28e-5:key===defaults[1]?1.25e-5:(blade.I+(rat.g-rats.find(r=>r.id===blade.rat).g)*.14+(bit.g-bits.find(v=>v.id===blade.bit).g)*.033)*1e-6
 const offset=(rat.h-6+bit.lift)/1000
 const gear=bit.teeth===16?.0071:.0057
 const resistance=(['Stamina','Defense'].includes(bit.type)?.68:1)*(rat.lobes===9?1.08:1)
 const s={blade,rat,bit,key,stock,name,code:b+c,n,r,profile,mass,I,ringI,bladeI:I-ringI,offset,gear,resistance,tip:bit.tip*.001,mu:bit.mu,drag:bit.drag,vertices:[],ring:[]}
 if(c==='F')s.tip=.00205
 const tau=2*Math.PI
 for(let j=0;j<40;j++)s.ring.push([.0168*Math.cos(j*tau/40),.0168*Math.sin(j*tau/40)])
 for(let j=0;j<rat.lobes;j++)for(let z of [-.002,.003]){
  const ang=j*tau/rat.lobes,reach=rat.lobes===9?.01725:.018
  s.ring.push([reach*Math.cos(ang)-z*Math.sin(ang),reach*Math.sin(ang)+z*Math.cos(ang)])
 }
 for(let j=0;j<n;j++)for(let [deg,R] of profile){
  const angle=deg*Math.PI/180+j*tau/n
  s.vertices.push([.001*R*Math.cos(angle),.001*R*Math.sin(angle)])
 }
 s.relI=s.bladeI*s.ringI/I
 cache.set(key,s)
 return s
}
