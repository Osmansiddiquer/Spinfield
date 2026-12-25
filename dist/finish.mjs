import {arena, floor, pocket, specs} from './physics.mjs'

// The BX-10 front wall is recessed between the two side pockets.
// Keep a full blade diameter plus clearance past the scoring plane even
// on the smallest model. Coordinates are in metres, measured from center.
export function frontWall(size){
 return Math.max(.197*size,.183*size+.035)
}

// Only the short settling animation uses this pose. Never modify a sampled
// position, outcome or clock in the solver.
export function catchPose(i,gate,x,z,vx,r=specs[i].r){
 const {infinity:inf,size:S,aspect:A,depth:D}=arena
 const center=gate==='Xtreme',dir=inf?Math.sign(z):1
 const far=center?(inf?.232*S*A:frontWall(S)):(inf?.211:.202)*S*A
 const margin=r+.002
 const limit=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
 const width=Math.min(.05*S,pocket(gate).hi-margin)
 const X=center?limit(x+vx*.019,-width,width):Math.sign(x)*(inf?.134:.15)*S
 const Z=limit((center?(inf?.208:.190):.170)*S*A,pocket(gate).z+margin,far-margin)
 const deck=center?(inf?.0319:.035):(inf?.0278:.0291)
 return {x:X,z:dir*Z,y:deck+(D-1)*floor(.190)}
}
