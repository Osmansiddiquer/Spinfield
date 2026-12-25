import {runCell} from './trials.mjs'
self.onmessage=({data})=>{
 const {setup,size,grade,n,offset}=data
 postMessage(runCell(setup,size,grade,n,offset))
}
