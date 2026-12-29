// Node.js inspection of the actual assembly geometry, including cable paths.
// node check/trigger-fit.mjs --strict              Run all regression checks.
// node check/trigger-fit.mjs [--motion=40] [--gaps] [--axial] [--skins] [--views] [--details] [--pair=triggers,beam]
// Intersection counts are triangle-pair counts. They include fitted screws
// and contacts by design, not just unwanted collisions. A segment crossing a
// triangle is tested in both directions. Boundary touches and coplanar faces
// aren't counted. Motion checks sample paths, not swept-volume proofs.
// Units here refer to the model coordinate system, not caliper measurements.
import * as T from 'three'
import {model} from '../src/model.js'
import {parts} from '../src/parts.js'
import {spread,stepPath} from '../src/motion.js'
import {triggerMotion,stroke} from '../src/press.js'

import { V, tree, mesh, contacts, ray, hit, temp, eps, passes, touch } from './mesh-contacts.mjs'

const {root,groups}=model()
root.updateMatrixWorld(true)
const fmt=p=>p.toArray().map(n=>Number(n.toFixed(2))).join(' ')
const trees=Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,mesh(v)]))

// The shell of a trigger or shoulder cap is the largest connected component
// of its finish; ignore independent clips and webs batched in the same draw.
function checkSkin(node,side,finish) {
  const parent=new Map(),components=new Map(),faces=[]
  function find(v){
    const p=parent.get(v)
    if(!p||p===v)return v
    const r=find(p);parent.set(v,r);return r
  }
  function walk(n){
    if(!n.ts){walk(n.a);walk(n.b);return}
    for(const t of n.ts){
      if(t.mat!==finish || side*t.a.x<0)continue
      const a=find(t.a)
      parent.set(find(t.b),a);parent.set(find(t.c),a)
      faces.push(t)
    }
  }
  walk(node)
  for(const t of faces){
    const key=find(t.a)
    if(!components.has(key))components.set(key,[])
    components.get(key).push(t)
  }
  const island=[...components.values()].sort((a,b)=>b.length-a.length)[0]
  if(!island)throw new Error('Missing finish '+finish)
  const part=tree(island),natural=new Map(),edges=new Map()
  let volume=0,crossings=0
  const crossBounds=new T.Box3()
  function index(v){
    if(!natural.has(v))natural.set(v,natural.size)
    return natural.get(v)
  }
  for(const {a,b,c} of island){
    volume+=temp.crossVectors(a,b).dot(c)/6
    const vs=[a,b,c]
    for(let i=0;i<3;i++){
      const u=index(vs[i]),v=index(vs[(i+1)%3])
      const code=Math.min(u,v)+':'+Math.max(u,v)
      const edge=edges.get(code)??{count:0,winding:0}
      edge.count++;edge.winding+=u<v?1:-1;edges.set(code,edge)
    }
  }
  const bad=[...edges.values()].filter(({count,winding})=>count!==2||winding!==0)
  contacts(part,part,V(),(_,pos)=>{crossings++;crossBounds.expandByPoint(pos)})
  if(volume<=0||bad.length||crossings)failures.push(finish+' winding, topology or self-intersection')
  console.log(side<0?'L':'R',finish,island.length,'triangles, signed volume',volume.toFixed(2),
    'bad edges',bad.length,'crossing pairs',crossings/2,crossings?fmt(crossBounds.min)+'..'+fmt(crossBounds.max):'')
}
const args=process.argv.slice(2)
const value=what=>args.find(s=>s.startsWith('--'+what+'='))?.split('=')[1]
const details=args.includes('--details'),pick=value('pair')?.split(',')
const strict=args.includes('--strict'),failures=[]
if(pick&&(pick.length!==2||pick[0]===pick[1]||pick.some(k=>!Object.hasOwn(trees,k))))throw new Error('Expected two distinct group names')
if(strict&&pick)throw new Error('Use --strict for the whole assembly or --pair=group,group for a focused diagnostic')
if(strict||args.includes('--skins')){
  for(const side of [-1,1]){
    checkSkin(trees.triggers,side,'扳机 · 深绿')
    checkSkin(trees.bumper,side,'肩键 · 橄榄绿')
  }
}
const targets=['triggers','beam','bumper','beamScrews'],combinations=[]
for(const a of targets)for(const b of Object.keys(groups)) {
  if(targets.indexOf(b)>=targets.indexOf(a))continue
  if(pick&&!(pick.includes(a)&&pick.includes(b)))continue
  combinations.push([a,b])
}
function report(source,results){
  for(const [k,r] of results)console.log(source,k,r.n,fmt(r.box.min),'..',fmt(r.box.max))
}
function add(results,key,p){
  if(details)key+=' |x|'+Math.floor(Math.abs(p.x)/5)*5+'–'+(Math.floor(Math.abs(p.x)/5)+1)*5
  let entry=results.get(key)
  if(!entry)results.set(key,entry={box:new T.Box3(),n:0})
  const point=details?V(Math.abs(p.x),p.y,p.z):p
  entry.box.expandByPoint(point);entry.n++
}
console.log('Static assembly intersections. Contact positions in assembly XYZ'+(details?' (left folded into right)':''))
let staticHits=0
for(const [a,b] of combinations) {
  const results=new Map()
  contacts(trees[a],trees[b],V(),(key,p)=>add(results,key,p))
  report(a+' × '+b,results)
  staticHits+=results.size
}
if(!staticHits)console.log('  no crossings')
else failures.push('inter-group intersections at rest')

// An empty intersection list can mean either a proper slip fit or a floating
// lever. Measure the minimum surface distance on each side independently.
function closest(left,right,side) {
  const result={sq:Infinity,a:V(),b:V(),labels:''}
  const p=V(),q=V(),edge=V(),triT=new T.Triangle()
  function save(a,b,x,y) {
    const sq=x.distanceToSquared(y)
    if(sq>=result.sq)return
    result.sq=sq;result.a.copy(x);result.b.copy(y)
    result.labels=a.mat+' / '+b.mat
  }
  function faces(a,b) {
    if(passes(a,b)||passes(b,a)){save(a,b,hit,hit);return}
    const av=[a.a,a.b,a.c],bv=[b.a,b.b,b.c]
    triT.set(b.a,b.b,b.c)
    for(const x of av)save(a,b,x,triT.closestPointToPoint(x,p))
    triT.set(a.a,a.b,a.c)
    for(const y of bv)save(a,b,triT.closestPointToPoint(y,q),y)
    for(let i=0;i<3;i++) {
      const len=edge.subVectors(av[(i+1)%3],av[i]).length()
      if(len<1e-9)continue
      ray.set(av[i],edge.multiplyScalar(1/len))
      for(let j=0;j<3;j++) {
        if(bv[j].distanceToSquared(bv[(j+1)%3])<1e-18)continue
        ray.distanceSqToSegment(bv[j],bv[(j+1)%3],p,q)
        if(av[i].distanceToSquared(p)<=len*len)save(a,b,p,q)
      }
    }
  }
  function lower(a,b) {
    if(side>0?(a.max.x<=0||b.max.x<=0):(a.min.x>=0||b.min.x>=0))return Infinity
    const x=Math.max(a.min.x-b.max.x,b.min.x-a.max.x,0)
    const y=Math.max(a.min.y-b.max.y,b.min.y-a.max.y,0)
    const z=Math.max(a.min.z-b.max.z,b.min.z-a.max.z,0)
    return x*x+y*y+z*z
  }
  function visit(a,b) {
    if(lower(a.box,b.box)>=result.sq)return
    if(!a.ts){
      const near=lower(a.a.box,b.box)<=lower(a.b.box,b.box)
      visit(near?a.a:a.b,b);visit(near?a.b:a.a,b);return
    }
    if(!b.ts){
      const near=lower(a.box,b.a.box)<=lower(a.box,b.b.box)
      visit(a,near?b.a:b.b);visit(a,near?b.b:b.a);return
    }
    for(const t of a.ts)for(const u of b.ts)if(lower(t.box,u.box)<result.sq)faces(t,u)
  }
  visit(left,right)
  return result
}
if(strict||args.includes('--gaps')){
  console.log('Closest surfaces by side. A zero may indicate a penetration; see intersections above.')
  for(const [a,b] of pick?[pick]:[['triggers','beam'],['triggers','back'],['triggers','bumper'],['bumper','beam'],['bumper','key'],['bumper','face']]){
    const both=[]
    for(const side of [-1,1]){
      const gap=closest(trees[a],trees[b],side)
      both.push(Math.sqrt(gap.sq))
      console.log(side<0?'L':'R',a,b,Math.sqrt(gap.sq).toFixed(4),gap.labels,fmt(gap.a),'→',fmt(gap.b))
    }
    // Check symmetry and ensure the visible hinge and switch contacts have
    // not been lost. These are broad visual limits for this model only.
    const visualLimit={'triggers,beam':.5,'triggers,back':1.5,'bumper,beam':.5,'bumper,key':.5}
    if(both.some(d=>!Number.isFinite(d)||d>visualLimit[[a,b]])||Math.abs(both[0]-both[1])>.1)
      failures.push('fit or asymmetry of '+a+' / '+b)
  }
}

// Check continuous straight removal along -Z. Over the common XY footprint
// of two triangles, their height difference is linear. Only the polygon's
// vertices can give a strict minimum. A negative result marks an undercut,
// not necessarily a collision in the assembled state.
function axial(first,second) {
  const out={gap:Infinity,pos:V(),label:''}
  function bound(a,b){
    if(a.max.x<b.min.x||a.min.x>b.max.x||a.max.y<b.min.y||a.min.y>b.max.y)return Infinity
    return b.min.z-a.max.z
  }
  function pair(a,b){
    const u=[a.a,a.b,a.c],v=[b.a,b.b,b.c]
    function note(x,y,z,w){
      if(w-z>=out.gap)return
      out.gap=w-z;out.pos.set(x,y,z);out.label=a.mat+' / '+b.mat
    }
    function inside(p,t,reverse){
      const x=p.x-t.a.x,y=p.y-t.a.y,bx=t.b.x-t.a.x,by=t.b.y-t.a.y,cx=t.c.x-t.a.x,cy=t.c.y-t.a.y
      const det=bx*cy-by*cx
      if(Math.abs(det)<1e-10)return
      const s=(x*cy-y*cx)/det,r=(y*bx-x*by)/det
      if(s<0||r<0||s+r>1)return
      const z=t.a.z+(t.b.z-t.a.z)*s+(t.c.z-t.a.z)*r
      if(reverse)note(p.x,p.y,z,p.z)
      else note(p.x,p.y,p.z,z)
    }
    for(const p of u)inside(p,b,false)
    for(const p of v)inside(p,a,true)
    for(let i=0;i<3;i++)for(let j=0;j<3;j++){
      const p=u[i],q=u[(i+1)%3],r=v[j],s=v[(j+1)%3]
      const x=r.x-p.x,y=r.y-p.y,dx=q.x-p.x,dy=q.y-p.y,ex=s.x-r.x,ey=s.y-r.y
      const det=dx*ey-dy*ex
      if(Math.abs(det)<1e-10)continue
      const k=(x*ey-y*ex)/det,l=(x*dy-y*dx)/det
      if(k<0||k>1||l<0||l>1)continue
      note(p.x+k*dx,p.y+k*dy,p.z+k*(q.z-p.z),r.z+l*(s.z-r.z))
    }
  }
  function visit(a,b){
    if(bound(a.box,b.box)>=out.gap)return
    if(!a.ts){visit(a.a,b);visit(a.b,b);return}
    if(!b.ts){visit(a,b.a);visit(a,b.b);return}
    for(const t of a.ts)for(const u of b.ts)if(bound(t.box,u.box)<out.gap)pair(t,u)
  }
  visit(first,second)
  return out
}
if(strict||args.includes('--axial')){
  console.log('Axial clearance for first group withdrawing along −Z. Negative = undercut.')
  const checks=[['back','triggers'],['back','beam'],['back','bumper'],['triggers','beam'],['triggers','bumper'],['beam','bumper'],['bumper','face'],['bumper','main'],['bumper','key']]
  for(const [a,b] of pick?[pick]:checks){
    const r=axial(trees[a],trees[b])
    if(r.gap < -eps)failures.push('axial undercut '+a+' / '+b)
    console.log(a,b,Number.isFinite(r.gap)?r.gap.toFixed(4)+' '+r.label+' at '+fmt(r.pos):'separate XY footprints')
  }
}

const frames=Number(value('motion')??(strict?200:0))
// The nearest visible material at each one-unit sample, independent of WebGL.
// Draw both sides of the product in their respective projected positions.
if(args.includes('--views')){
  const map={bumper:'S',beam:'=',triggers:'T',beamScrews:'+',back:'#',face:'-',main:'m',screws:'o'}
  function section(origin,direction){
    ray.set(origin,direction)
    let best=Infinity,winner=' '
    function visit(n,g){
      if(!n || !ray.intersectBox(n.box,temp) || temp.distanceToSquared(origin)>best)return
      if(!n.ts){visit(n.a,g);visit(n.b,g);return}
      for(const t of n.ts){
        if(!ray.intersectTriangle(t.a,t.b,t.c,true,hit))continue
        const d=hit.distanceToSquared(origin)
        if(d<best){best=d;winner=map[g]??'.'}
      }
    }
    for(const g in trees)visit(trees[g],g)
    return winner
  }
  console.log('T trigger, S shoulder, = beam, # back, - face, o screw, + beam screw, . internal, m main. Blank = air.')
  for(const rear of [true,false]){
    console.log(rear?'Rear view (+Z), Y ↓ from top':'Top view (−Y), Z ↓ from face')
    for(let u=rear?45:12;u>=(rear?24:-28);u--){
      let row=String(u).padStart(3)+' '
      for(const side of [-1,1]){
        for(let i=-21;i<=21;i++){
          const x=side*42+i
          row+=rear?section(V(-x,u,-70),V(0,0,1)):section(V(x,70,u),V(0,-1,0))
        }
        row+='  '
      }
      console.log(row)
    }
  }
}
if(!Number.isInteger(frames)||(strict||frames)&&frames<2)throw new Error('Use --motion=40 or another count >= 2')
for(const stage of [1,2,10]) {
  if(!frames)break
  const results=new Map()
  const offsets=Object.fromEntries(Object.keys(groups).map(k=>[k,V()]))
  for(let frame=1;frame<=frames;frame++) {
    const t=frame/frames
    for(const k in offsets) {
      if(stage===10)spread(k,t,offsets[k])
      else stepPath(k,stage,t,offsets[k])
    }
    const angle=stage===1?Math.PI*T.MathUtils.smoothstep(t,.46,.84):0
    let rotated
    for(const [a,b] of combinations) {
      if(stage!==10&&Math.min(parts[a].step,parts[b].step)<stage)continue
      const d=V().subVectors(offsets[a],offsets[b])
      if(d.lengthSq()<1e-10 && !(angle&&b==='back'))continue
      let other=trees[b]
      if(angle&&b==='back') {
        const test=trees.back.box.clone().applyMatrix4(new T.Matrix4().makeRotationY(angle))
        if(!touch(trees[a].box,test,d))continue
        if(!rotated){
          const g=groups.back
          g.rotation.y=angle;g.updateMatrixWorld(true);rotated=mesh(g)
          g.rotation.y=0;g.updateMatrixWorld(true)
        }
        other=rotated
      }
      contacts(trees[a],other,d,(key,p)=>{
        const label=a+' × '+b+' '+key
        let info=results.get(label)
        if(!info)results.set(label,info={ticks:new Set(),box:new T.Box3()})
        info.box.expandByPoint(temp.subVectors(p,d))
        info.ticks.add(frame)
      })
    }
  }
  console.log('Stage',stage,frames,'samples. Relative motion only. Ranges in coordinates of first part.')
  if(!results.size)console.log('  no crossings')
  else failures.push('motion intersections at stage '+stage)
  for(const [label,{ticks,box}] of results){
    const seq=Array.from(ticks),ranges=[]
    for(let i=0;i<seq.length;i++){
      const start=seq[i]
      while(seq[i+1]===seq[i]+1)i++
      ranges.push(start===seq[i]?start:start+'..'+seq[i])
    }
    console.log('  '+label,'frames',ranges.join(','),'at',fmt(box.min),'..',fmt(box.max))
  }
}
if(strict||args.includes('--press')){
  const move=triggerMotion(groups.triggers)
  const contactGroups=['back','face','beam','bumper','beamScrews','main','screws','key','big','small']
  const results=new Map()
  const magnets=groups.triggers.children.filter(o=>o.material.name==='扳机磁体')
  const springs=groups.triggers.children.filter(o=>o.material.name==='回位扭簧')
  if(springs.length!==2)failures.push('expected two torsion springs')
  const carriers=groups.triggers.children.filter(o=>!springs.includes(o))
  if(magnets.length!==2)failures.push('expected paired magnets')
  const samples=32
  const z=[]
  for(let i=0;i<=samples;i++){
    move(i/samples)
    groups.triggers.updateMatrixWorld(true)
    const lever=mesh(groups.triggers)
    // Check the return springs against their own moving axle, cap and leads too.
    for(const spring of springs){
      const winding=mesh(spring)
      for(const carrier of carriers){
        if(carrier.geometry.attributes.position.getX(0)*spring.geometry.attributes.position.getX(0)<0)continue
        contacts(winding,mesh(carrier),V(),(key,pos)=>add(results,'spring '+key,pos))
      }
    }
    for(const k of contactGroups) {
      contacts(lever,trees[k],V(),(key,pos)=>add(results,k+' '+key,pos))
    }
    for(const [j,magnet] of magnets.entries()){
      const p=new T.Box3().setFromObject(magnet,true).getCenter(V())
      if(Math.abs(Math.abs(p.x)-53.4)>.05||Math.abs(p.y-8.45)>.5||i&&p.z<=z[j])
        failures.push('misaligned magnet '+j+' at sample '+i)
      z[j]=p.z
    }
  }
  move(0)
  groups.triggers.updateMatrixWorld(true)
  for(const magnet of magnets)if(!magnet.matrix.equals(new T.Matrix4()))failures.push('magnet did not return')
  report('press',results)
  if(results.size)failures.push('trigger stroke crosses an adjacent component')
  console.log('Press 0..'+stroke+' degrees, '+(samples+1)+' positions, overlaps:',results.size,'magnet centers at full press Z',z)
}
if(strict||args.includes('--press')){
  if(failures.length)throw new Error(failures.join(', '))
  console.log('Trigger, bumper and crossmember checks passed.')
}
