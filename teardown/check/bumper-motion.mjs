// node check/bumper-motion.mjs [--packed]  (after building the packed model)
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Matrix4} from 'three'
import {model} from '../src/model.js'
import {decode} from '../src/decode.js'
import {bumperFit, bumperMotion, bumperStroke} from '../src/bumper-motion.js'
import {triggerMotion} from '../src/press.js'
import {contacts, mesh, V} from './mesh-contacts.mjs'

const packed=process.argv.includes('--packed')
const {root,groups}=packed
  ? await decode(await readFile(new URL('./packed.bin',import.meta.url),'base64'))
  : model()
root.updateMatrixWorld(true)
const press=bumperMotion(groups)
const channels=[-1,1].map(side=>{
  const key=side<0?'LB':'RB'
  const arm=groups.bumper.children.filter(m=>m.name.includes(' '+key+' · '))
  const plunger=groups.key.children.find(m=>m.material.name===key+' plunger')
  assert(arm.length>=3 && plunger,key+' incomplete')
  return {side,key,arm,plunger}
})
assert.equal(channels.flatMap(c=>c.arm).length,groups.bumper.children.length)

// Cache all stationary triangles. The two actuators slide inside separate
// bores in the stationary KEY board, independently of arm rotation.
const fixedKey=groups.key.clone()
fixedKey.remove(...fixedKey.children.filter(m=>m.material.name.endsWith(' plunger')))
fixedKey.updateMatrixWorld(true)
const fixed=Object.entries({...groups,key:fixedKey})
  .filter(([name])=>name!=='bumper').map(([name,group])=>[name,mesh(group)])
const identity=new Matrix4()
let samples=0
function clearance(a,b,label) {
  contacts(a,b,V(),(pair,p)=>{
    assert.fail(label+' '+pair+' at '+p.toArray().join(', '))
  })
}
function sample(left,right) {
  groups.bumper.updateMatrixWorld(true)
  groups.key.updateMatrixWorld(true)
  const moving=mesh(groups.bumper), label='LB '+left+' RB '+right
  const travel=[]
  for(const [name,t] of fixed)clearance(moving,t,label+' vs '+name)
  for(const {side,key,arm,plunger} of channels) {
    const value=side<0?left:right
    const {pivotX,pivotY,tilt}=bumperFit
    const pivot=V(side*pivotX,pivotY,0)
    const expected=new Matrix4().makeTranslation(...pivot.toArray())
      .multiply(new Matrix4().makeRotationZ(-side*value*bumperStroke*Math.PI/180))
      .multiply(new Matrix4().makeTranslation(-pivot.x,-pivot.y,0))
    for(const m of arm) {
      assert(expected.elements.every((x,i)=>Math.abs(x-m.matrix.elements[i])<1e-10),label+' '+m.name)
      if(!value)assert(m.matrix.equals(identity),label+' idle '+m.name)
    }
    const delta=V().setFromMatrixPosition(plunger.matrix)
    const axis=V(-side*Math.sin(tilt),-Math.cos(tilt),0)
    const distance=axis.dot(delta)
    assert(delta.distanceTo(axis.multiplyScalar(distance))<1e-10,label+' off axis '+key)
    assert(distance>=0 && distance<.2,label+' overtravel '+key)
    if(value<=.25)assert(plunger.matrix.equals(identity),label+' missing free play '+key)
    if(value>=.5)assert(distance>.02,label+' missing contact '+key)
    if(value===1)assert(distance>.15 && distance<.17,label+' wrong stroke '+key)
    travel.push(distance)
    const pin=mesh(plunger)
    clearance(moving,pin,label+' pad / '+key)
    for(const [name,t] of fixed)clearance(pin,t,label+' '+key+' plunger vs '+name)
  }
  samples++
  return travel
}

sample(0,0)
for(const {side,key} of channels) {
  let previous=0
  for(let i=1;i<=20;i++) {
    const f=i/20
    press(side,f)
    press(side,f) // Holding the key should never accumulate rotation.
    const travel=sample(side<0?f:0,side>0?f:0)[side<0?0:1]
    assert(travel>=previous,key+' non-monotone stroke')
    previous=travel
  }
  press(side,0)
  sample(0,0)
  console.log(key,bumperStroke+'°',previous.toFixed(4),'plunger travel')
}
for(const [l,r] of [[1,1],[.75,.25],[.1,.8],[0,1],[1,0],[0,0]]) {
  press(-1,l)
  press(1,r)
  sample(l,r)
}
console.log(samples,packed?'packed':'source','samples passed, independent keys returned to rest.')

// Sweep each trigger against each bumper angle. Offset the right-side
// phases so that all 121 poses exercise different left and right values.
const pull=triggerMotion(groups.triggers)
const shoulders=[]
for(let i=0;i<=10;i++) {
  press(-1,i/10)
  press(1,((i+7)%11)/10)
  groups.bumper.updateMatrixWorld(true)
  shoulders.push(mesh(groups.bumper))
}
for(let i=0;i<=10;i++) {
  pull(i/10,-1)
  pull(((i+4)%11)/10,1)
  groups.triggers.updateMatrixWorld(true)
  const lever=mesh(groups.triggers)
  for(const [j,shoulder] of shoulders.entries())
    clearance(lever,shoulder,'trigger pose '+i+' vs bumper pose '+j)
}
pull(1)
press(-1,1)
press(1,1)
root.updateMatrixWorld(true)
clearance(mesh(groups.triggers),mesh(groups.bumper),'four buttons fully pressed')
pull(0)
press(-1,0)
press(1,0)
root.updateMatrixWorld(true)
console.log('121 asymmetric trigger / bumper combinations and full four-button press passed.')
