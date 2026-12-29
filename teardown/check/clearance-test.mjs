// Offline checks of the actual assembled model. Run from gamepad/ with node check/clearance-test.mjs.
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { model } from '../src/model.js'
import { existsSync } from 'node:fs'

const {root,groups}=model()
root.updateMatrixWorld(true)
const V=(x,y,z)=>new T.Vector3(x,y,z),B=()=>new T.Box3(), min=Math.min,max=Math.max, abs=Math.abs
const fmt=v=>v.toArray().map(n=>+n.toFixed(3)).join(',')
const txt=b=>'['+fmt(b.min)+'] .. ['+fmt(b.max)+']'
function fixture(){
  const milk=new T.MeshStandardMaterial({name:'fixture'}),liner=new T.MeshStandardMaterial({name:'liner'})
  function put(g,geo,m,x=0,y=0,z=0){
    const mesh=new T.Mesh(geo,m);mesh.position.set(x,y,z);g.add(mesh);return mesh
  }
  const block=(g,m,x,y,z,w,h,d,r=0,angle=0)=>{
    const o=put(g,r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),m,x,y,z); o.rotation.z=angle;return o
  }
  function ring(g,m,x,y,z0,z1,r,ri){
    const b=min(.13,(r-ri)*.22)
    const p=[[ri,z0],[r-b,z0],[r,z0+b],[r,z1-b],[r-b,z1],[ri,z1],[ri,z0]].map(([x,y])=>new T.Vector2(x,y))
    return put(g,new T.LatheGeometry(p,36).rotateX(Math.PI/2),m,x,y)
  }
  return {put,block,ring,milk,liner}
}
const ribGroup=new T.Group(), helpers=fixture()
const newRibs=existsSync(new URL('../src/ribs.js',import.meta.url))
if(newRibs){
 const {addRibs}=await import('../src/ribs.js')
 addRibs(ribGroup,helpers)
}else{
 const {ring,block,milk}=helpers
 for(const s of [-1,1]){
  ring(ribGroup,milk,s*21.8,29,-16.6,-11.6,2.45,.95)
  for(const x of [9.5,20.5])block(ribGroup,milk,s*x,23,-14.43,.79,24.6,3.7,.24)
 }
 for(const [x,y] of [[-21,-.3],[-21,-17.5],[-29.6,-9],[-12.4,-9],[22,-6]])ring(ribGroup,milk,x,y,-16.65,-2.67,2.49,1.54)
 block(ribGroup,milk,-21,-9,-10.45,17.2,.74,10.92)
 block(ribGroup,milk,-21,-9,-10.45,.74,17.2,10.92)
}
ribGroup.updateMatrixWorld(true)
function triangles(group,owner,filter=()=>true){
  const out=[]
  group.traverse(o=>{
   if(!o.isMesh||!filter(o))return
   const g=o.geometry,pos=g.getAttribute('position'),idx=g.index?.array,key=owner+'/'+(owner==='ribs'?o.name:o.material.name)
   const v=Array.from({length:pos.count},(_,i)=>V().fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld))
   for(let i=0,end=idx?.length??pos.count;i<end;i+=3){
    const a=v[idx?idx[i]:i],b=v[idx?idx[i+1]:i+1],c=v[idx?idx[i+2]:i+2]
    const box=B().expandByPoint(a).expandByPoint(b).expandByPoint(c)
    out.push({a,b,c,box,key,owner,side:o.material.side})
   }
  })
  return out
}
function tree(list){
 if(!list.length)return null
 const box=B()
 for(const t of list)box.union(t.box)
 if(list.length<=10)return {list,box}
 const size=box.getSize(V()),axis=size.x>size.y?(size.x>size.z?'x':'z'):(size.y>size.z?'y':'z')
 const middle=(box.max[axis]+box.min[axis])/2
 let l=[],r=[]
 for(const t of list)((t.box.max[axis]+t.box.min[axis])/2<middle?l:r).push(t)
 if(!l.length||!r.length){l=list.slice(0,list.length>>1);r=list.slice(list.length>>1)}
 return {box,l:tree(l),r:tree(r)}
}
const p=V(),q=V(),ray=new T.Ray(),dir=V()
function firstHit(node,origin,direction,cull=false){
 if(!node)return null
 let best=Infinity,hit=null
 ray.set(origin,direction)
 function walk(n){
  if(!ray.intersectsBox(n.box))return
  if(!n.list){walk(n.l);walk(n.r);return}
  for(const t of n.list){
   if(!(cull&&t.side===T.BackSide?ray.intersectTriangle(t.c,t.b,t.a,true,p):ray.intersectTriangle(t.a,t.b,t.c,cull&&t.side===T.FrontSide,p)))continue
   const d=p.distanceToSquared(origin)
   if(d<best){best=d;hit=t}
  }
 }
 walk(node)
 return hit&&{...hit,d:Math.sqrt(best)}
}
function grouped(map,key,point){
 const r=map.get(key)??{hits:0,box:B()}
 r.hits++;r.box.expandByPoint(point);map.set(key,r)
}
function report(label,map){
 console.log(label,map.size===0?'none':'')
 for(const [key,{hits,box}] of [...map].sort((a,b)=>b[1].hits-a[1].hits))console.log(' ',key,hits,txt(box))
}
const rearSkin=triangles(groups.back,'back',o=>/曲面/.test(o.name))
if(rearSkin.length<1000)throw Error('Cannot identify rear exterior')
const ribs=triangles(ribGroup,'ribs')
// The four short webs beside the top guide are disconnected closed islands
// within the rear-shell mesh. Isolate by component, not face order.
const parent=new Map()
function find(v){
 let p=parent.get(v)
 if(!p){parent.set(v,v);return v}
 if(p===v)return v
 p=find(p);parent.set(v,p);return p
}
for(const t of rearSkin){
 const a=find(t.a),b=find(t.b),c=find(t.c);parent.set(b,a);parent.set(c,a)
}
const islands=new Map()
for(const t of rearSkin){
 const k=find(t.a)
 if(!islands.has(k))islands.set(k,[])
 islands.get(k).push(t)
}
const webs=[],surface=[]
for(const island of islands.values()){
 const b=B()
 for(const t of island)b.union(t.box)
 if(island.length>20&&b.min.y>36&&b.max.x<7&&b.min.x>-7&&b.max.x-b.min.x<1){
   webs.push(...island.map(t=>({...t,key:'gusset/'+(b.min.z>-.4?'upper':'lower')})))
 }else surface.push(...island)
}
console.log('Guide gussets',webs.length,'triangles')
const backTree=tree(surface)
const signatures=tri=>[tri.a,tri.b,tri.c].map(fmt).join('/')
const assembled=new Set(triangles(groups.back,'back',o=>!/曲面/.test(o.name)).map(signatures))
console.log('Ribs',newRibs?'new':'original',ribs.length,'triangles. Match assembled rear fixtures',ribs.filter(t=>assembled.has(signatures(t))).length)
ribs.push(...webs)
const exterior=new Map(),up=V(0,0,1),coords=new Set()
let clearance=Infinity,absent=0,least=V()
function sample(point,flag){
 const key=fmt(point)
 if(coords.has(key))return
 coords.add(key)
 const result=firstHit(backTree,V(point.x,point.y,-70),up)
 if(!result){absent++;grouped(exterior,'No shell in XY projection ('+flag+')',point);return}
 const d=point.z+70-result.d
 if(d<clearance){clearance=d;least.copy(point)}
 if(d<-.01)grouped(exterior,'Exposed rear rib ('+flag+')',point)
}
for(const t of ribs){
 for(const a of [t.a,t.b,t.c])sample(a,'vertex')
 sample(V().add(t.a).add(t.b).add(t.c).multiplyScalar(1/3),'centroid')
 for(const [s,e] of [[t.a,t.b],[t.b,t.c],[t.c,t.a]])if(s.distanceToSquared(e)>1.5){
   const n=Math.ceil(s.distanceTo(e)/.65)
   for(let j=1;j<n;j++)sample(V().lerpVectors(s,e,j/n),'edge')
 }
}
console.log('Rear projection',coords.size,'samples, minimum outer skin depth',clearance.toFixed(4),'at',fmt(least))
report('Rear exterior exceptions',exterior)
const crossing=new Map()
function segment(a,b,t){
 ray.set(a,dir.subVectors(b,a))
 if(!ray.intersectTriangle(t.a,t.b,t.c,false,p))return false
 const frac=q.subVectors(p,a).dot(dir)/dir.lengthSq()
 return frac>1e-6&&frac<1-1e-6
}
function crosses(a,b){
 return segment(a.a,a.b,b)||segment(a.b,a.c,b)||segment(a.c,a.a,b)||segment(b.a,b.b,a)||segment(b.b,b.c,a)||segment(b.c,b.a,a)
}
function pairs(node,t,matched){
 if(!node||!node.box.intersectsBox(t.box))return
 if(!node.list){pairs(node.l,t,matched);pairs(node.r,t,matched);return}
 for(const other of node.list){
  if(!other.box.intersectsBox(t.box)||!crosses(t,other))continue
  if(matched)matched(t,other,p)
  else grouped(crossing,(t.owner==='ribs'?t.key:t.owner)+' × '+other.key,p)
 }
}
let seated=0
const puncture=new Map()
for(const rib of ribs)pairs(backTree,rib,(a,b,intersection)=>{
 const pos=intersection.clone(),near=firstHit(backTree,V(pos.x,pos.y,-70),up)
 if(near&&abs(near.d-70-pos.z)<.0005)grouped(puncture,a.key,pos)
 else seated++
})
console.log('Ribs seated in inner wall, triangle contacts',seated)
report('Ribs crossing outside skin, triangle contacts',puncture)
const testBare=process.argv.includes('--bare')
if(testBare)console.log('Diagnostic mode: hide secondary back fixtures, retain actual through-shell and all other assemblies.')
const ribBounds=B()
for(const t of ribs)ribBounds.union(t.box)
// For the first axial withdrawal, the closest Z gap over an overlap polygon
// is at a vertex. Test contained vertices and projected edge intersections.
let limit=Infinity,contact=null
function axialGap(node,t){
 if(!node)return
 const a=node.box,b=t.box
 if(a.max.x<b.min.x||a.min.x>b.max.x||a.max.y<b.min.y||a.min.y>b.max.y||a.min.z-b.max.z>limit)return
 if(!node.list){axialGap(node.l,t);axialGap(node.r,t);return}
 for(const u of node.list){
  if(u.box.min.z-b.max.z>limit||u.box.max.x<b.min.x||u.box.min.x>b.max.x||u.box.max.y<b.min.y||u.box.min.y>b.max.y)continue
  function note(x,y,z,gap){
    if(gap<limit){limit=gap;contact=[t.key,u.key,fmt(V(x,y,z))]}
  }
  const r=[t.a,t.b,t.c],o=[u.a,u.b,u.c]
  function inside(p,h,base){
    const x=p.x-h[0].x,y=p.y-h[0].y,ax=h[1].x-h[0].x,ay=h[1].y-h[0].y,bx=h[2].x-h[0].x,by=h[2].y-h[0].y
    const den=ax*by-ay*bx
    if(abs(den)<1e-10)return
    const s=(x*by-y*bx)/den,t=(ax*y-ay*x)/den
    if(s<0||t<0||s+t>1)return
    const z=h[0].z+(h[1].z-h[0].z)*s+(h[2].z-h[0].z)*t
    note(p.x,p.y,base?p.z:z,base?z-p.z:p.z-z)
  }
  for(const p of r)inside(p,o,true)
  for(const p of o)inside(p,r,false)
  for(let i=0;i<3;i++)for(let j=0;j<3;j++){
    const a=r[i],b=r[(i+1)%3],c=o[j],d=o[(j+1)%3]
    const x=c.x-a.x,y=c.y-a.y,ax=b.x-a.x,ay=b.y-a.y,bx=d.x-c.x,by=d.y-c.y
    const den=ax*by-ay*bx
    if(abs(den)<1e-10)continue
    const s=(x*by-y*bx)/den,t=(x*ay-y*ax)/den
    if(s<0||s>1||t<0||t>1)continue
    const z=a.z+(b.z-a.z)*s
    note(a.x+s*ax,a.y+s*ay,z,c.z+(d.z-c.z)*t-z)
  }
 }
}
const A=new T.Box3(V(-7.5,26,-6.5),V(7.5,50,.2)),onTop=[]
let port=[]
for(const [g,group] of Object.entries(groups)){
 const mesh=g==='back'&&testBare?rearSkin:triangles(group,g)
 const near=mesh.filter(t=>t.box.intersectsBox(A))
 onTop.push(...near)
 if(g==='main')port=near.filter(t=>t.box.min.y>26&&t.box.max.z<-.6&&t.box.min.x>-6&&t.box.max.x<6)
 if(g==='back')continue
 const xyBounds=ribBounds.clone();xyBounds.max.z=Infinity;xyBounds.min.z=-Infinity
 const rest=tree(mesh.filter(t=>t.box.intersectsBox(xyBounds)))
 if(['main','mainBolts','sticks','key','ffc','beam','beamScrews','big','small','triggers','bumper'].includes(g)){
   limit=Infinity;contact=null
   for(const t of ribs)axialGap(rest,t)
   if(contact)console.log('Z separation',limit.toFixed(4),contact.join(' '))
 }
 for(const t of ribs)pairs(rest,t)
}
report('Rib triangle contacts, noncoplanar only',crossing)
const asmTop=tree(onTop),barePort=tree(onTop.filter(t=>t.owner==='main')),R=V(0,-1,0)
const zOverride=process.argv.slice(2).find(arg=>!arg.startsWith('--'))
let z0=Number(zOverride||-2.34)
const lip=B()
for(const t of port)if(/steel|金属|钢/i.test(t.key)&&t.box.max.y>35.2)lip.union(t.box)
if(!lip.isEmpty()){
 if(zOverride===undefined)z0=lip.getCenter(V()).z
 console.log('Port lip',txt(lip))
}
const visible=new Map(),obstacles=new Map()
let valid=0,backfacing=0
for(let i=-45;i<=45;i++)for(let j=-17;j<=17;j++){
 const x=i/10,z=z0+j/10
 if(Math.hypot(max(abs(x)-2.8,0),z-z0)>1.65)continue
 const origin=V(x,70,z),a=firstHit(asmTop,origin,R),b=firstHit(barePort,origin,R)
 if(!b||70-b.d<26)continue
 valid++
 const gpu=firstHit(asmTop,origin,R,true)
 if(!gpu||gpu.owner!==a?.owner||abs(gpu.d-a.d)>.0005)backfacing++
 if(a?.owner==='main')grouped(visible,a.key,V(x,70-a.d,z))
 else grouped(obstacles,a?.key??'missing',V(x,70-(a?.d??0),z))
}
for(const [x,z] of [[0,0],[3,0],[-2.16,-.32],[1,.68],[0,1.49],[4.32,0]]){
 const origin=V(x,70,z0+z),a=firstHit(asmTop,origin,R),b=firstHit(barePort,origin,R)
 console.log('Ray',x,(z0+z).toFixed(3),a?.key,'Y',(70-a?.d).toFixed(3),'main',b?.key,(70-b?.d).toFixed(3))
}
console.log('Top sightline –Y, z center',z0,'visible',Array.from(visible.values()).reduce((s,x)=>s+x.hits,0),'of',valid)
console.log('Front-side culling depth mismatches',backfacing)
report('Visible main materials',visible)
report('Occluded by',obstacles)
crossing.clear()
const rest=tree(onTop.filter(t=>t.owner!=='main'))
for(const t of port)pairs(rest,t)
report('USB board components × shell or neighbors',crossing)
