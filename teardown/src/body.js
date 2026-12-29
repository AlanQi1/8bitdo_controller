import {addRibs} from './ribs.js'
import {features} from './joint.js'
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import type from 'three/examples/fonts/helvetiker_regular.typeface.json' with {type:'json'};
import data from './surfaces.json' with {type:'json'};
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const mat=(name,color,roughness=.54,metalness=0)=>new T.MeshStandardMaterial({name,color,roughness,metalness});
const olive=mat('橄榄绿 · 细砂纹',0x77765d,.54), milk=mat('暖白 · 后盖',0xd6d1bf,.49),forest=mat('内筋 · 深橄榄',0x4e573f),char=mat('标牌底色',0x212225),ink=mat('丝印',0xefece2),steel=mat('镀镍钢',0xc2c0bb,.29,.76),recess=mat('孔内阴影',0x262820),shadow=mat('暗纹',0x53543f),liner=mat('米白内衬',0xbcb79e)
const TAU=Math.PI*2
function put(g,geo,m,x=0,y=0,z=0){
 const mesh=new T.Mesh(geo,m);mesh.name=m.name;mesh.position.set(x,y,z);g.add(mesh);return mesh
}
const block=(g,m,x,y,z,w,h,d,r=0,angle=0)=>{
 const b=put(g,r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),m,x,y,z); b.rotation.z=angle;return b
}
function turn(g,m,x,y,z,points,n=36){
 const geo=new T.LatheGeometry(points.map(([r,h])=>new T.Vector2(r,h)),n);geo.rotateX(Math.PI/2);return put(g,geo,m,x,y,z)
}
function ring(g,m,x,y,z0,z1,r,ri){
 let b=Math.min(.13,(r-ri)*.22);
 return turn(g,m,x,y,0,[[ri,z0],[r-b,z0],[r,z0+b],[r,z1-b],[r-b,z1],[ri,z1],[ri,z0]]);
}
function screw(g,x,y,z,len,d=1.9){
 turn(g,steel,x,y,z,[[0,-1.35],[d-.32,-1.35],[d,-1.01],[d,-.25],[d-.18,0],[.84,0],[.84,len-.68],[.35,len],[0,len]],24);
 for(let i=0;i<2;i++)block(g,recess,x,y,z-1.39,2.54,.51,.105,.042,i*Math.PI/2+.26)
 for(let k=.8;k<len-.4;k+=.8)turn(g,steel,x,y,z,[[.82,k-.32],[1.069,k],[.82,k+.09]],12);
}
function shell(g,id,material){
 const geo=new T.BufferGeometry(),[raw,ind,shading]=data[id].map(s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer)
 geo.setAttribute('position',new T.BufferAttribute(Float32Array.from(new Int16Array(raw),v=>v/256),3))
 geo.setIndex(new T.BufferAttribute(new Uint16Array(ind),1));geo.computeVertexNormals()
 // Analytic normals on the curved outer face, separate hard-edged holes.
 const normals=geo.getAttribute('normal').array,baked=new Int8Array(shading)
 for(let i=0;i<baked.length;i++)normals[i]=baked[i]/127
 geo.normalizeNormals()
 const mesh=put(g,geo,material);mesh.name=id==='face'?'前壳曲面与按键开孔':'后壳曲面与扳机让位槽'
}
// Local X follows the seam, Y points into the grip. The hooked tongue is
// moulded into the front case and seats behind a rail on the rear case.
function latch(front,back,x,y,z,angle){
 const mount=g=>{
   const anchor=new T.Group()
   anchor.rotation.z=angle;anchor.position.set(x,y,z);g.add(anchor)
   return anchor
 }
 const a=mount(front),b=mount(back)
 features(a,b,put,block,olive,milk)
}
const font=new FontLoader().parse(type)
function text(g,m,s,x,y,z,size,reverse=false){
 const geo=new T.ShapeGeometry(font.generateShapes(s,size),3);geo.computeBoundingBox()
 const w=geo.boundingBox.max.x-geo.boundingBox.min.x;geo.translate(-w/2,0,0)
 if(reverse)geo.rotateY(Math.PI)
 put(g,geo,m,x,y,z)
}
function combine(g,dest){
 const batches=new Map();g.updateMatrixWorld(true)
 g.traverse(k=>{if(!k.isMesh)return;const m=k.material; let geo=k.geometry.index?k.geometry.toNonIndexed():k.geometry.clone()
 geo.deleteAttribute('uv');geo.applyMatrix4(k.matrixWorld)
 if(!batches.has(m))batches.set(m,[]);batches.get(m).push(geo)})
 for(let [m,geos] of batches)put(dest,mergeGeometries(geos),m)
}
export function addBody(part){
 shell(part('face'),'face',olive);shell(part('back'),'back',milk)
 let front=new T.Group(),back=new T.Group(),caseBolts=new T.Group(),mainBolts=new T.Group(),keyBolts=new T.Group()
 for (let s of [-1,1]){
  for (let [xx,y,z] of [[25.5,35.6,-14.65],[65.3,-53,-28.14]]){
   let x=s*xx,base=y>0?-4:-16
   ring(back,milk,x,y,z-.16,base,2.76,2.35)
   ring(back,liner,x,y,z+1.48,z+2.36,2.41,1.15)
   screw(caseBolts,x,y,z+1.48,base-z+3.5,2.04)
   ring(front,forest,x,y,base,y>0?11.2:-6.8,2.31,.94)
   block(front,forest,x-s*2.65,y,base+3,3,.78,6,0,.4*s)
  }
  for(const [x,y,z,h] of [[35,-18.5,.7,12.0],[61.18,24,-4.8,9.20],[20.5,18,5.66,13.98],[10.5,30.7,5.65,13.97]]){
    ring(front,forest,s*x,y,z,h,1.97,x===61.18?1.22:.86)
  }
  screw(mainBolts,s*35,-18.5,-.82,8.8)
  screw(keyBolts,s*20.5,18,4.23,8.17)
  for (let x of [16,26.9])block(front,forest,s*x,36.15,8.2,.82,5.4,6)
  // Motor beds in the two grips. Clear space is left for the eccentric weights.
  let bed=new T.Group();bed.position.set(s*56,-25,-.3);bed.rotation.z=.18*s;front.add(bed)
  for(let j of [-1,1]){
   block(bed,forest,0,7.1*j,1.3,25.1,.85,11.4,.25)
   block(bed,forest,12.5*j,0,.73,1,14.7,11,.3)
   block(bed,forest,0,4*j,8.47,19.6,.88,1.35,.1)
   block(bed,forest,8*j,8.6,5,1.01,3,5,.1)
  }
  for(const [x,y,z,angle] of [[10,-26.388,2.382,-.015],[72.03,6,-1.6,1.759],
      [74.463,-8.94,-1.6,1.701],[76.083,-28,-2.962,1.606],
      [75.692,-42.182,-7.16,1.456],[59.083,-63.394,-12.411,.165]])
    latch(front,back,s*x,y,z,s*angle)
  const line=new T.CatmullRomCurve3(data.grip.map(([x,y,z])=>new T.Vector3(s*x,y,z)))
  put(back,new T.TubeGeometry(line,44,.14,6,false),liner)
 }
 ring(front,forest,0,-1,5.65,14,1.93,.87);screw(keyBolts,0,-1,4.24,8.1)
 ring(front,forest,0,31,7.2,13.25,7.4,6.08)
 for(let x of [-11.5,0,11.5])ring(front,forest,x,18,10,14.15,4.65,4.09)
 for(let [x,y] of [[44,28.5],[44,7.5],[33.5,18],[54.5,18]])ring(front,forest,x,y,8,13.95,6.29,5.66)
 for(let [x,y] of [[44-10.5,28.5],[54.5,7.5],[-12.5,4],[-34,-17.25]])ring(front,forest,x,y,1.35,13.15,1.15,.45)
 for(let [x,y] of [[-44,18],[22,-6]])ring(front,forest,x,y,5.1,11.85,16.36,15.67)
 ring(front,forest,-21,-9,5.7,9.4,15.6,15.13)
 for(let x of [-2.5,2.5])block(front,forest,x,-18,6.4,.75,8.1,5.4,.09)
 addRibs(back,{block,ring,put,milk,liner})
 for(let [i,j] of [[-1,-1],[1,-1],[-2,0],[0,0],[2,0],[-1,1],[1,1],[0,-2]]){
   block(front,shadow,i*1.18,-18.6+j*1.18,15.46,1.03,1.03,.55,.05)
 }
 // The rear casing includes the open Type-C channel. The receptacle belongs to the PCB.
 block(back,char,0,10,-17.71,36,14,.28,.13)
 block(back,ink,0,14.84,-17.9,35.82,4.15,.14,.06)
 text(back,char,'8BitDo',10.3,13.65,-18.021,2.27,true)
 text(back,ink,'Ultimate C Wired Controller for Xbox',3.05,10.43,-17.953,.936,true)
 text(back,ink,'MODEL  82CF     /     INPUT  DC 5V  1A',3.25,7.64,-17.953,.895,true)
 text(back,ink,'8BITDO TECH CO., LTD.      /      MADE IN CHINA',2.83,4.69,-17.953,.8,true)
 text(back,ink,'CE',-13.43,6.42,-17.953,3.05,true)
 for(let [group,id] of [[front,'face'],[back,'back'],[caseBolts,'screws'],[mainBolts,'mainBolts'],[keyBolts,'keyBolts']])combine(group,part(id))
}
