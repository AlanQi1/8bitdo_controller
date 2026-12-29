// Check the source and decoded models independently. Tight clearances in
// the key tracks can disappear when a vertex is quantized for the viewer.
import assert from 'node:assert/strict'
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
