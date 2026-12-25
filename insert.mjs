export const orbitLaunch=[
 {x:-122,z:158,bearing:150,tilt:30,tiltDir:273,height:1372,autoHeight:true,build:'DS/3-60/F'},
 {x:8,z:-50,bearing:337,tilt:30,tiltDir:98,height:1698,autoHeight:false,build:'HS/4-60/T'}
].map(c=>({...c,down:.25,rpm:30000,speed:3}))
// Estimated release geometry for the 6× Xtreme orbit example.
const interceptLaunch=[
 {x:-512,z:-443,bearing:195,tilt:10,tiltDir:270,speed:1.47,down:.38},
 {x:687,z:377,bearing:23,tilt:6,tiltDir:90,speed:1.75,down:.91}
].map(c=>({...c,build:'DS/3-60/F',height:1372,rpm:16000,autoHeight:true}))
const rallyLaunch=[-1,1].map(sign=>({
 build:'HS/4-60/T',x:858*sign,z:-96*sign,tilt:2,tiltDir:sign<0?270:90,
 bearing:sign<0?280:100,speed:2.75,rpm:16000,height:0,autoHeight:false,down:.2
}))
export function insertPreset(i){
 if(i===5)return {inf:true,size:6,grade:0,center:57.7,grip:2,bounce:10,friction:50,
  pattern:1,relief:1,lining:100,width:100,cfg:rallyLaunch}
 if(i===4)return {inf:false,size:6,grade:2.5,center:36.5,grip:0,bounce:49,friction:250,
  pattern:1,relief:4,lining:20,width:36,cfg:interceptLaunch}
 return {inf:true,size:6,grade:i%2?2.5:2.27,center:57.8,grip:0,bounce:60,friction:250,
  pattern:i>=2?1:0,relief:2,lining:100,width:100,cfg:orbitLaunch}
}
