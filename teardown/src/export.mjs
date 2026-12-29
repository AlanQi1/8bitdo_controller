import * as T from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import fs from 'node:fs'
import {model} from './model.js'
import {parts} from './parts.js'
import {spread} from './motion.js'
globalThis.FileReader=class {
 async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend?.()}
}
const {root,groups}=model(),tracks=[]
root.scale.setScalar(.001)
// Keep the GLB on the viewer's curved paths, including the cap detour.
const duration=8.2, movement=7.6, frames=Math.ceil(movement*30)
const times=Array.from({length:frames+1},(_,i)=>i/frames*movement)
times.push(duration)
const point=new T.Vector3()
let nv=0,nf=0,nm=0
for(const [id,group] of Object.entries(groups)){
 group.traverse(m=>{
   if(!m.isMesh)return
   let g=m.geometry
   if(!g.index){m.geometry=g=mergeVertices(g)}
   if(!g.attributes.position.array.every(Number.isFinite))throw Error('Non-finite '+id)
   nm++; nv+=g.attributes.position.count;nf+=g.index.count/3
 })
 if(id==='main'||id==='sticks')continue
 const positions=new Float32Array(times.length*3)
 for(let i=0;i<times.length;i++)spread(id,Math.min(i/frames,1),point).toArray(positions,i*3)
 tracks.push(new T.VectorKeyframeTrack(id+'.position',times,positions).optimize())
}
const animation=new T.AnimationClip('82CF - Exploded view',duration,tracks)
const e=new GLTFExporter()
const data=await e.parseAsync(root,{binary:true,trs:true,animations:[animation]})
fs.writeFileSync('dist/8BitDo-82CF.glb',new Uint8Array(data));fs.writeFileSync('check/parts.json',JSON.stringify(parts,null,2))
console.log(nv,nf,nm,data.byteLength)
