import * as T from 'three'
import {addCaps} from './caps.js'
import {addBody} from './body.js'
import {addDrive} from './drive.js'
import {addPCB} from './pcb.js'
import {parts} from './parts.js'
// Tangent arcs and coincident path endpoints can yield zero-area triangles
// in extrusions. Remove only collapsed faces. Preserve seams, sharp normals
// and all parallel attributes, including glyph UVs used by the GLB export.
export function trimCollapsed(geometry,scale){
 const {position}=geometry.attributes,idx=geometry.index?.array
 const a=new T.Vector3(),b=a.clone(),c=a.clone()
 const read=(p,i)=>{
   p.fromBufferAttribute(position,idx?idx[i]:i)
   if(scale)p.multiply(scale).round()
 }
 const count=idx?.length??position.count
 let keep=null
 for(let i=0;i<count;i+=3){
   read(a,i);read(b,i+1);read(c,i+2)
   if(b.sub(a).cross(c.sub(a)).lengthSq()<1e-17){
     if(!keep)keep=Array.from({length:i},(_,j)=>j)
   }else if(keep)keep.push(i,i+1,i+2)
 }
 if(!keep)return
 if(idx){geometry.setIndex(keep.map(i=>idx[i]));return}
 for(const [key,attr] of Object.entries(geometry.attributes)){
   const {array,itemSize:n,normalized}=attr
   const out=new array.constructor(n*keep.length)
   for(let i=0;i<keep.length;i++)for(let j=0;j<n;j++)out[n*i+j]=array[n*keep[i]+j]
   geometry.setAttribute(key,new T.BufferAttribute(out,n,normalized))
 }
}
export function model(){
 const root=new T.Group(),groups={}
 root.name='8BitDo_82CF'
 for(let [id,d] of Object.entries(parts)){
   let g=new T.Group();groups[id]=g;g.name=id;g.userData={label:d.name,step:d.step,index:d.n}; root.add(g)
 }
 for(let b of [addBody,addCaps,addDrive,addPCB])b(id=>groups[id])
 for(let [id,g] of Object.entries(groups)){
   if(!g.children.length) throw Error('Empty group '+id)
   g.traverse(m=>{if(m.isMesh){trimCollapsed(m.geometry);m.userData.part=id;m.castShadow=m.receiveShadow=true}})
 }
 return {root,groups}
}
