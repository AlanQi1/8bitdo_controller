import {addRibs,lining} from './ribs.js'
import {screw} from './screw.js'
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
const insideFace=lining('face')
// Project the root of each boss onto the curved inner moulding. The entry
// and the bore remain at the mounting plane specified by the component.
function seatRoot(item,top,band=.24){
 const g=item.geometry,p=g.attributes.position,v=new T.Vector3()
 item.updateWorldMatrix(true,false)
 for(let i=0;i<p.count;i++){
   v.fromBufferAttribute(p,i).applyMatrix4(item.matrixWorld)
   if(v.z<top-band)continue
   const z=insideFace(v.x,v.y)
   if(!Number.isFinite(z))throw Error('Unsupported boss at '+[v.x,v.y])
   p.setZ(i,p.getZ(i)+z+.22-top)
 }
 g.computeVertexNormals()
 return item
}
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
 // Ease the pilot entry and the seating edge without shrinking the bore.
 const b=Math.min(.155,(r-ri)*.2,(z1-z0)*.23)
 const item=turn(g,m,x,y,0,[
  [ri,z0+b],[ri+.3*b,z0+.3*b],[ri+b,z0],[r-b,z0],[r-.3*b,z0+.3*b],
  [r,z0+b],[r,z1-b],[r-.3*b,z1-.3*b],[r-b,z1],[ri+b,z1],
  [ri+.3*b,z1-.3*b],[ri,z1-b],[ri,z0+b]
 ],r>10?72:r>4?44:28)
 return m===forest?seatRoot(item,z1):item
}
// Retain the full bearing at the top of a guide. Two lower sectors leave
// axial tracks for the locating ears. Angles follow the keys from +Y.
function keyedGuide(g,x,y,outer,inner,z,stop,top,start,pitch,ear){
 const gap=Math.asin((ear/2+.13)/inner)
 ring(g,forest,x,y,stop,top,outer,inner)
 for(const [a,b] of [[start,start+pitch],[start+pitch,start+TAU]]){
   const lo=Math.PI/2-b+gap,hi=Math.PI/2-a-gap
   const path=new T.Shape()
   path.absarc(0,0,outer-.065,lo,hi,false)
   path.absarc(0,0,inner+.065,hi,lo,true)
   path.closePath()
   const geo=new T.ExtrudeGeometry(path,{depth:stop-z-.08,curveSegments:Math.ceil((hi-lo)*3.6),
     bevelSegments:1,bevelThickness:.06,bevelSize:.06})
   put(g,geo,forest,x,y,z+.06)
 }
}
function shareGuide(g){
 const outline=(path,r,rev)=>{
   path.moveTo(1.61,-r)
   if(rev)path.lineTo(-1.61,-r)
   const s=rev?-1:1
   path.absarc(s*1.61,0,r,-Math.PI/2,Math.PI/2,rev)
   path.absarc(-s*1.61,0,r,Math.PI/2,-Math.PI/2,rev)
   path.closePath()
   return path
 }
 const shape=outline(new T.Shape(),2.86,false)
 shape.holes.push(outline(new T.Path(),2.33,true))
 const geo=new T.ExtrudeGeometry(shape,{depth:3.93,curveSegments:10,bevelSegments:2,bevelSize:.07,bevelThickness:.07})
 put(g,geo,forest,0,7,10.33)
}
// The two end walls clear the bearing collars and leave the shaft open.
// The transverse webs follow the outside of the motor sleeve.
function motorSeat(front,s){
 const bed=new T.Group()
 bed.position.set(s*56,-25,-3);bed.rotation.z=.18*s;front.add(bed)
 const wall=(profile,y,t)=>{
   profile.closePath()
   const geo=new T.ExtrudeGeometry(profile,{depth:t-.16,curveSegments:14,bevelSize:.08,bevelThickness:.08,bevelSegments:2})
   geo.rotateX(Math.PI/2)
   const item=put(bed,geo,forest,0,y+t/2-.08,0)
   geo.computeBoundingBox()
   seatRoot(item,geo.boundingBox.max.z-3,.22)
 }
 for(const j of [-1,1]){
   const end=new T.Shape()
   end.moveTo(-13.14,9.8);end.lineTo(-13.14,-1.65)
   end.quadraticCurveTo(-13.14,-2.16,-12.65,-2.16)
   end.lineTo(-3.84,-2.16);end.lineTo(-3.45,-1.72)
   end.absarc(0,0,3.45,Math.PI,0,true)
   end.lineTo(3.45,-1.72);end.lineTo(3.84,-2.16);end.lineTo(12.65,-2.16)
   end.quadraticCurveTo(13.14,-2.16,13.14,-1.65);end.lineTo(13.14,9.8)
   wall(end,j*7.33,.82)
   seatRoot(block(bed,forest,13.28*j,0,3.85,.86,15.46,11.98,.14),6.84)
   const arc=new T.Shape()
   arc.moveTo(-13.03,11.16);arc.lineTo(-13.03,5.7)
   arc.absarc(0,0,12.97,Math.PI-.47,.47,true)
   arc.lineTo(13.03,5.7);arc.lineTo(13.03,11.16)
   arc.lineTo(5.92,14.68);arc.lineTo(-5.92,14.68)
   wall(arc,j*3.72,.82)
   block(bed,forest,8*j,8.6,7.9,1.01,3,5.44,.12)
 }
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
   screw(caseBolts,steel,recess,x,y,z+1.47,base-z+3.5,2.04,s*(y>0?.24:.51),true)
   ring(front,forest,x,y,base,y>0?11.2:-6.8,2.31,1.07)
   block(front,forest,x-s*2.65,y,base+3,3,.78,6,.09,.4*s)
  }
  for(const [x,y,z,h] of [[35,-18.5,.78,12.0],[61.18,24,-4.8,9.20],[20.5,18,5.78,13.98],[10.5,30.7,5.78,13.97]]){
    ring(front,forest,s*x,y,z,h,1.97,x===61.18?1.22:1.07)
  }
  screw(mainBolts,steel,recess,s*35,-18.5,-.82,8.8,1.9,.26*s)
  screw(keyBolts,steel,recess,s*20.5,18,4.23,8.17,1.9,.38*s)
  for (let x of [16,26.9])block(front,forest,s*x,36.15,8.66,.82,5.4,5.74,.09)
  // Short radial ties between bosses and the guide sleeves in photo 11.
  for(const [x,y,w,z] of [[25,18,5.62,9.34],[7.93,30.7,1.52,11.32],[13.02,30.7,1.58,9.3]])
    seatRoot(block(front,forest,s*x,y,(z+13.8)/2,w,.63,13.8-z,.07),13.8)
  motorSeat(front,s)
  for(const [x,y,z,angle] of [[10,-26.388,data.bridgeZ,-.015],[72.03,6,-1.6,1.759],
      [74.463,-8.94,-1.6,1.701],[76.083,-28,-2.962,1.606],
      [75.692,-42.182,-7.16,1.456],[59.083,-63.394,-12.411,.165]])
    latch(front,back,s*x,y,z,s*angle)
  const line=new T.CatmullRomCurve3(data.grip.map(([x,y,z])=>new T.Vector3(s*x,y,z)))
  put(back,new T.TubeGeometry(line,64,.14,8,false),liner)
 }
 ring(front,forest,0,-1,5.78,14,1.93,1.07);screw(keyBolts,steel,recess,0,-1,4.24,8.1,1.9,.14)
 ring(front,forest,0,31,10.74,14.45,7.4,6.08)
 for(const x of [-11.5,0,11.5])keyedGuide(front,x,18,4.65,4.09,9.29,11,14.48,0,Math.PI,1.58)
 shareGuide(front)
 for(const [x,y,a] of [[44,28.5,0],[44,7.5,-.22],[33.5,18,.25],[54.5,18,.85]])
   keyedGuide(front,x,y,6.29,5.66,5.35,7.36,13.98,a,Math.PI/2,2.25)
 // The lower left D-pad membrane hole locates on the main screw boss.
 for(let [x,y] of [[44-10.5,28.5],[54.5,7.5],[-12.5,4]])ring(front,forest,x,y,1.35,13.15,1.15,.45)
 for(let [x,y] of [[-44,18],[22,-6]])ring(front,forest,x,y,5.1,11.85,16.36,15.67)
 ring(front,forest,-21,-9,5.7,9.4,15.6,15.13)
 for(const x of [-2.5,2.5])seatRoot(block(front,forest,x,-18,9.96,.75,8.1,8.48,.09),14.2)
 seatRoot(block(front,forest,.84,-14.19,11.78,14.69,.65,4.3,.07),13.93)
 seatRoot(block(front,forest,0,2.52,11.97,.63,3.5,4.21,.07),14.075)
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
