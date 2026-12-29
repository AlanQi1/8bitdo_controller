import * as T from 'three'
import {addCaps} from './caps.js'
import {addBody} from './body.js'
import {addDrive} from './drive.js'
import {addPCB} from './pcb.js'
import {parts} from './parts.js'
export function model(){
 const root=new T.Group(),groups={}
 root.name='8BitDo_82CF'
 for(let [id,d] of Object.entries(parts)){
   let g=new T.Group();groups[id]=g;g.name=id;g.userData={label:d.name,step:d.step,index:d.n}; root.add(g)
 }
 for(let b of [addBody,addCaps,addDrive,addPCB])b(id=>groups[id])
 for(let [id,g] of Object.entries(groups)){
   if(!g.children.length) throw Error('Empty group '+id)
   g.traverse(m=>{if(m.isMesh){m.userData.part=id;m.castShadow=m.receiveShadow=true}})
 }
 return {root,groups}
}
