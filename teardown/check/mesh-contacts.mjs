// Triangle-level clearance checks for the Node.js assembly tests.
import * as T from 'three'

const V=(...args)=>new T.Vector3(...args)
function tree(ts) {
  if (!ts.length) return null
  const box=new T.Box3()
  for(const t of ts) box.union(t.box)
  if(ts.length<=7)return {box,ts}
  const size=box.getSize(V())
  const axis=size.x>=size.y && size.x>=size.z?'x':size.y>=size.z?'y':'z'
  const cut=box.max[axis]+box.min[axis]
  let a=[],b=[]
  for(const t of ts)(t.box.max[axis]+t.box.min[axis]<cut?a:b).push(t)
  if(!a.length||!b.length){a=ts.slice(0,ts.length>>1);b=ts.slice(ts.length>>1)}
  return {box,a:tree(a),b:tree(b)}
}
function mesh(group) {
  const ts=[]
  group.traverse(obj=>{
    if(!obj.isMesh)return
    const pos=obj.geometry.attributes.position,idx=obj.geometry.index?.array
    const vs=Array.from({length:pos.count},(_,i)=>V().fromBufferAttribute(pos,i).applyMatrix4(obj.matrixWorld))
    const mat=obj.material.name
    for(let j=0;j<(idx?.length||pos.count);j+=3) {
      const a=vs[idx?idx[j]:j],b=vs[idx?idx[j+1]:j+1],c=vs[idx?idx[j+2]:j+2]
      ts.push({a,b,c,box:new T.Box3().expandByPoint(a).expandByPoint(b).expandByPoint(c),mat})
    }
  })
  return tree(ts)
}
const ray=new T.Ray(),hit=V(),dir=V(),norm=V(),temp=V(),tri={a:V(),b:V(),c:V()}
const eps=.0001
function pierce(a,b,t) {
  T.Triangle.getNormal(t.a,t.b,t.c,norm)
  const d=temp.subVectors(a,t.a).dot(norm), e=temp.subVectors(b,t.a).dot(norm)
  if((d<=eps||e>=-eps)&&(d>=-eps||e<=eps))return false
  ray.set(a,dir.subVectors(b,a))
  return !!ray.intersectTriangle(t.a,t.b,t.c,false,hit)
}
function passes(a,b) {return pierce(a.a,a.b,b)||pierce(a.b,a.c,b)||pierce(a.c,a.a,b)}
function touch(a,b,d) {
  return a.max.x+d.x>=b.min.x && a.min.x+d.x<=b.max.x &&
         a.max.y+d.y>=b.min.y && a.min.y+d.y<=b.max.y &&
         a.max.z+d.z>=b.min.z && a.min.z+d.z<=b.max.z
}
function contacts(a,b,d,collect) {
  if(!a || !b || !touch(a.box,b.box,d))return false
  if(!a.ts)return contacts(a.a,b,d,collect)||contacts(a.b,b,d,collect)
  if(!b.ts)return contacts(a,b.a,d,collect)||contacts(a,b.b,d,collect)
  for(const t of a.ts)for(const u of b.ts) {
    if(!touch(t.box,u.box,d))continue
    tri.a.addVectors(t.a,d);tri.b.addVectors(t.b,d);tri.c.addVectors(t.c,d)
    if(!passes(tri,u)&&!passes(u,tri))continue
    if(collect(t.mat+' / '+u.mat,hit))return true
  }
  return false
}

export { V, tree, mesh, contacts, ray, hit, temp, eps, passes, touch }
