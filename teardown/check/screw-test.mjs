// node check/screw-test.mjs [--packed]
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Raycaster, Triangle} from 'three'
import {decode} from '../src/decode.js'
import {model} from '../src/model.js'
import {V,contacts,mesh} from './mesh-contacts.mjs'

const packed=process.argv.includes('--packed')
const {root,groups}=packed
  ? await decode(await readFile(new URL('./packed.bin',import.meta.url),'base64'))
  : model()
root.updateMatrixWorld(true)

// The three dark frame screws stay with the crossmember on removal.
const frame=groups.beam.clone(), retained=groups.beam.clone()
const isScrew=m=>m.name.startsWith('横梁内部螺钉')
frame.remove(...frame.children.filter(isScrew))
retained.remove(...retained.children.filter(m=>!isScrew(m)))
const assembly={...groups,beam:frame,retained}
const trees=Object.fromEntries(Object.entries(assembly).map(([name,g])=>[name,mesh(g)]))
const axes={
  screws:[[-25.5,35.6],[25.5,35.6],[-65.3,-53],[65.3,-53]],
  mainBolts:[[-35,-18.5],[35,-18.5]],
  keyBolts:[[-20.5,18],[20.5,18],[0,-1]],
  beamScrews:[[-61.18,24],[61.18,24]],
  retained:[[-10.5,30.7],[10.5,30.7],[-10.5,8]]
}

// Measure the shape seen by a bit entering the socket. A printed cross,
// a raised mark or a hidden flat cap would all fail the depth test.
function inspectSocket(group,x,y,lobes) {
  const ray=new Raycaster(V(),V(0,0,1))
  function depth(r,a=0) {
    ray.ray.origin.set(x+r*Math.cos(a),y+r*Math.sin(a),-40)
    const [hit]=ray.intersectObjects(group.children,false)
    assert(hit,'open socket at '+[x,y,r,a])
    return hit.point.z
  }
  const top=depth(1.27), center=depth(.02)
  assert(center-top>.85 && center-top<1.1,'invalid depth at '+[x,y])
  const cuts=Array.from({length:144},(_,i)=>depth(.78,i*Math.PI/72)>top+.15)
  const count=cuts.filter((cut,i)=>cut&&!cuts[(i+cuts.length-1)%cuts.length]).length
  assert.equal(count,lobes,'socket lobes at '+[x,y])
}

function inspectMesh(group,name) {
  const edges=new Map()
  let volume=0
  for(const m of group.children) {
    const {position,normal}=m.geometry.attributes, idx=m.geometry.index?.array
    const points=Array.from({length:position.count},(_,i)=>V().fromBufferAttribute(position,i))
    const labels=points.map(p=>p.toArray().join(','))
    for(let i=0;i<(idx?.length||position.count);i+=3) {
      const ids=[i,i+1,i+2].map(j=>idx?idx[j]:j)
      const [a,b,c]=ids.map(j=>points[j])
      const face=Triangle.getNormal(a,b,c,V())
      volume+=V().crossVectors(a,b).dot(c)/6
      for(const [k,id] of ids.entries()) {
        assert(face.dot(V().fromBufferAttribute(normal,id))>0,name+' reversed or degenerate face')
        const u=labels[id], v=labels[ids[(k+1)%3]]
        const key=u<v?u+'|'+v:v+'|'+u
        const edge=edges.get(key)??{n:0,winding:0}
        edge.n++
        edge.winding+=u<v?1:-1
        edges.set(key,edge)
      }
    }
  }
  assert(volume>0,name+' non-positive volume')
  for(const e of edges.values())assert(e.n===2 && !e.winding,name+' open or non-manifold edge')
}

for(const [name,locations] of Object.entries(axes)) {
  const group=assembly[name]
  inspectMesh(group,name)
  for(const [x,y] of locations)inspectSocket(group,x,y,name==='screws'?6:4)
  for(const [other,target] of Object.entries(trees))if(other!==name) {
    contacts(trees[name],target,V(),(pair,p)=>{
      assert.fail(name+' vs '+other+' '+pair+' at '+p.toArray().join(', '))
    })
  }
}
console.log(packed?'Packed':'Source','4 T6 and 10 cross recesses passed depth, profile, winding and assembly checks.')
