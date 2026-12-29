// Check the source and decoded models independently. Tight clearances in
// the key tracks can disappear when a vertex is quantized for the viewer.
import assert from 'node:assert/strict'
import {Raycaster} from 'three'
import {readFileSync} from 'node:fs'
import {decode} from '../src/decode.js'
import {model} from '../src/model.js'
import {V,mesh,contacts} from './mesh-contacts.mjs'

const packed=process.argv.includes('--packed')
const {root,groups}=packed
  ? await decode(readFileSync(new URL('./packed.bin',import.meta.url),'base64'))
  : model()
root.updateMatrixWorld(true)
const ids=Object.keys(groups)
assert.equal(ids.length,24)
// A quantized fillet or a tangential extrude can collapse to a line.
const a=V(),b=V(),c=V()
root.traverse(obj=>{
  if(!obj.isMesh)return
  const g=obj.geometry,{position,normal}=g.attributes
  for(let i=0;i<normal.count;i++){
    if(!(Math.abs(a.fromBufferAttribute(normal,i).length()-1)<.001))
      assert.fail('Invalid normal in '+obj.name)
  }
  const idx=g.index?.array
  for(let j=0;j<(idx?.length??position.count);j+=3){
    a.fromBufferAttribute(position,idx?idx[j]:j)
    b.fromBufferAttribute(position,idx?idx[j+1]:j+1)
    c.fromBufferAttribute(position,idx?idx[j+2]:j+2)
    if(!(b.sub(a).cross(c.sub(a)).lengthSq()>=1e-17))
      assert.fail('Collapsed face in '+obj.name)
  }
})
const trees=ids.map(id=>mesh(groups[id]))
let checked=0
for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){
  const pair=[ids[i],ids[j]].sort().join('/')
  // The mating lips share the parting line. The stick frames and the
  // solder terminals meet the PCB at a single plane.
  if(pair==='back/face')continue
  contacts(trees[i],trees[j],V(),(mat,p)=>{
    if(pair==='main/sticks' && Math.abs(p.z-.7)<.002)return false
    assert.fail(pair+' '+mat+' crossed at '+p.toArray().join(', '))
  })
  checked++
}

// Probe the actual mouldings independently. At each station, find the
// exterior wall then measure both mating faces just inside the rolled lip.
const edgeRay=new Raycaster(V(),V(),0,32)
const sample=(group,x,y,z,dy,dz)=>{
  edgeRay.ray.origin.set(x,y,z)
  edgeRay.ray.direction.set(0,dy,dz)
  const [hit]=edgeRay.intersectObject(group,true)
  assert.ok(hit,'missing lower wall or mating face at x='+x)
  return hit.point
}
const heights=[]
for(let x=-30;x<=30;x++){
  const y=sample(groups.back,x,-32,-.6,1,0).y+.45
  const front=sample(groups.face,x,y,-1,0,1).z
  const rear=sample(groups.back,x,y,14,0,-1).z
  assert(Math.abs(front-rear)<.008,'lower seam mismatch at x='+x)
  assert(rear>3.08+3.28,'jack breaks through lower seam')
  heights.push(rear)
}
const deviation=Math.max(...heights)-Math.min(...heights)
assert(deviation<.008,'raised section along headset seam')
console.log('Flat lower seam verified at',heights.length,'stations. Height range',deviation.toFixed(4))

// Sight along the headset axis from the lower edge. A closed case wall
// could pass a component intersection test while blocking the entire plug.
const probe=new Raycaster(V(),V(0,1,0),0,25)
for(let j=0;j<36;j++){
  const theta=2*Math.PI*j/36
  for(const r of [0,.88,1.75,1.93,3.6]){
    probe.ray.origin.set(r*Math.cos(theta),-32,3.08+r*Math.sin(theta))
    const [hit]=probe.intersectObject(root,true)
    assert.ok(hit,'missing wall behind headset jack')
    const y=hit.point.y
    assert.equal(hit.object.userData.part||hit.object.parent.name,r<=1.93?'main':'back','incorrect surface at headset bore')
    if(r<=1.75)assert(y>-11.3 && y<-10.4,'blocked jack bore at '+y)
    else if(r<2)assert(y>-23.2 && y<-23,'misaligned jack rim at '+y)
    else assert(y>-26.6 && y<-26,'missing lower shell at '+y)
  }
}
console.log('Verified 3.5 mm jack, rim and rear shell at 36 angles.')

// Each separate light-emitting die must be outside the metal frame, near
// its respective guide and in a different 30-degree sector (photos 13/21).
const emitters=groups.main.children.filter(m=>m.material.name==='LED phosphor')
assert.ok(emitters.length)
for(const [x,y] of [[-44,18],[22,-6]]){
  const bins=new Map()
  for(const m of emitters){
    const attr=m.geometry.getAttribute('position')
    for(let i=0;i<attr.count;i++){
      const p=V().fromBufferAttribute(attr,i).applyMatrix4(m.matrixWorld)
      const dx=p.x-x,dy=p.y-y,r=Math.hypot(dx,dy)
      if(r>20)continue
      assert.ok(r>14 && r<15.5 && p.z>.7 && p.z<1.84,'emitter outside guide')
      const sector=(Math.round(Math.atan2(dy,dx)*6/Math.PI)+12)%12
      const first=bins.get(sector)
      if(first)assert(first.distanceTo(p)<.7,'multiple emitters in one sector')
      else bins.set(sector,p)
    }
  }
  assert.equal(bins.size,12)
}
console.log(packed?'Packed':'Source',checked,'assembled pairs and 2 × 12 LED locations verified.')
