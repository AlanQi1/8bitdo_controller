// node check/stick-test.mjs [--packed]
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Matrix4} from 'three'
import {decode} from '../src/decode.js'
import {model} from '../src/model.js'
import {stickMotion} from '../src/stick-motion.js'
import {contacts, mesh, V} from './mesh-contacts.mjs'

const packed=process.argv.includes('--packed')
const {root,groups}=packed
  ? await decode(await readFile(new URL('./packed.bin',import.meta.url),'base64'))
  : model()
const shader=()=>{}
const lamps=[...groups.rings.children,...groups.main.children].filter(m=>
  ['灯环扩散体','磨砂光圈','LED ceramic','LED phosphor'].includes(m.material.name))
assert.equal(lamps.length,6)
for(const m of lamps)m.material.onBeforeCompile=shader
const move=stickMotion(groups)
const initial=new Map(lamps.map(m=>[m,m.geometry.attributes.color.array.slice()]))
for(const m of lamps)assert.equal(m.material.onBeforeCompile,shader)
const geometry=groups.sticks.children.map(m=>{
  const {position,normal}=m.geometry.attributes
  return {position,normal,p:position.array.slice(),n:normal.array.slice()}
})
root.updateMatrixWorld(true)
const fixed=['face','rings','dpad','abxy','main','key'].map(id=>mesh(groups[id]))
const identity=new Matrix4()
const channels=[-1,1].map(side=>{
  const own=m=>side*m.geometry.attributes.position.getX(0)>0
  const caps=groups.caps.children.filter(own)
  const shaft=groups.sticks.children.find(m=>own(m)&&m.material.name==='Carbon contact')
  assert(shaft && caps.length===2)
  return {side,caps,shaft,origin:side<0?V(-44,18,7.5):V(22,-6,7.5)}
})

let samples=0
function sample(left,right) {
  for(const {side,caps,shaft,origin} of channels) {
    const [x,y]=side<0?left:right
    move(side,x,y)
    const length=Math.hypot(x,y)
    const angle=Math.min(1,length)*16*Math.PI/180
    const expected=V(x,y,0).normalize().multiplyScalar(Math.sin(angle))
    expected.z=Math.cos(angle)
    const matrix=shaft.matrix
    assert(origin.clone().applyMatrix4(matrix).distanceTo(origin)<1e-8,'Off pivot')
    assert(V(0,0,1).transformDirection(matrix).distanceTo(expected)<1e-8,'Wrong direction')
    for(const cap of caps)assert(cap.matrix.equals(matrix),'Shaft slipped out of cap')
    if(!length)assert(matrix.equals(identity),'Residual tilt')
    for(const lamp of lamps) {
      const {position,color}=lamp.geometry.attributes
      const base=initial.get(lamp)
      for(let i=0;i<position.count;i++) {
        if(position.getX(i)*side<0) continue
        assert.equal(color.getY(i)>base[i*3+1],!!length,'Wrong LED or diffuser')
      }
    }
  }
  root.updateMatrixWorld(true)
  const caps=mesh(groups.caps)
  for(const obstacle of [...fixed,mesh(groups.sticks)]) {
    contacts(caps,obstacle,V(),(pair,p)=>assert.fail(
      pair+' at '+p.toArray()+' for '+left+' / '+right))
  }
  samples++
}

const rest=[0,0]
sample(rest,rest)
sample([1,0],rest)
const left=channels[0].shaft.matrix.clone()
const rings=lamps.filter(m=>m.userData.part==='rings')
assert(rings.length>0)
move(1,0,.5)
assert(channels[0].shaft.matrix.equals(left),'Coupled sticks')
move(1,0,0)
for(const r of rings){
  const pos=r.geometry.attributes.position
  let hasLeft=false
  for(let i=0;i<pos.count;i++)if(pos.getX(i)<0){hasLeft=true;break}
  assert.equal(r.material.emissiveIntensity,hasLeft?.64:0,'Releasing right stick dimmed active left ring')
}
move(1,0,1)
assert(channels[0].shaft.matrix.equals(left),'Coupled sticks')
sample(rest,[0,1])
sample([1,1],[-1,-1])
for(const radius of [.5,1])for(let i=0;i<16;i++) {
  const a=i*Math.PI/8, x=radius*Math.cos(a), y=radius*Math.sin(a)
  sample([x,y],[y,-x])
}
sample(rest,rest)
for(const [m,base] of initial) {
  assert.deepEqual(m.geometry.attributes.color.array,base,'Residual light')
  assert.equal(m.material.emissiveIntensity,0)
}
for(const {position,normal,p,n} of geometry) {
  assert.deepEqual(position.array,p,'Residual shaft offset')
  assert.deepEqual(normal.array,n,'Residual shaft normals')
}
console.log(samples,packed?'packed':'source','stick poses clear. Both sticks and LED rings returned to rest.')
