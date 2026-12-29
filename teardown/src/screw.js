import { BufferGeometry, Float32BufferAttribute, Mesh } from 'three'

const turn = 2*Math.PI
const rotate = (x,y,a) => [x*Math.cos(a)-y*Math.sin(a), x*Math.sin(a)+y*Math.cos(a)]

// Alternating convex and concave arcs meet tangentially. Dimensions are
// illustrative, with a six-lobe socket and no centre security post.
function hexalobe() {
  const outer=.74, radius=.155, valley=.645, pitch=turn/6
  const inner=(outer**2-(radius-valley)**2)/(2*(outer*Math.cos(pitch/2)+radius-valley))
  const [x,y]=rotate(inner,0,pitch/2), a=Math.atan2(y,x-outer)
  const loop=[]
  for(let i=0;i<6;i++) {
    for(let j=0;j<5;j++) {
      const t=a*(2*j/5-1)
      loop.push(rotate(outer+radius*Math.cos(t),radius*Math.sin(t),pitch*i))
    }
    for(let j=0;j<3;j++) {
      const t=a+(pitch-2*a)*j/3
      loop.push(rotate(x-(inner-valley)*Math.cos(t),y-(inner-valley)*Math.sin(t),pitch*i))
    }
  }
  return loop
}
function cruciform() {
  const wing=[[1.16,-.21],[1.16,0],[1.16,.21],[1.09,.28],[.66,.28],
              [.46,.28],[.336,.336],[.28,.46],[.28,.66],[.28,1.09]]
  return [0,1,2,3].flatMap(i=>wing.map(([x,y])=>rotate(x,y,turn*i/4)))
}
const torx=hexalobe(), cross=cruciform()

// Local -Z is the visible side. Start at the bottom of the socket, follow
// its walls up to the lip, then down the outside of the head to the tip.
export function screw(parent,metal,shade,x,y,z,length,radius,angle,isT6=false) {
  const socket=isT6?torx:cross, n=socket.length
  // Uniform steps on the lathed surfaces, independent of the angular
  // spacing around the drive recess. Keep a single seam on the helix.
  const start=Math.atan2(socket[0][1],socket[0][0])
  const angles=socket.map((_,i)=>start+turn*i/n)
  const loop=(scale,h)=>socket.map(([x,y])=>[scale*x,scale*y,h])
  const round=(r,h)=>angles.map(a=>[r*Math.cos(a),r*Math.sin(a),h])
  function surface(material,build) {
    const pos=[],index=[]
    function add(p){pos.push(...p);return pos.length/3-1}
    function strip(...rings) {
      let prev
      for(const ring of rings) {
        const row=ring.map(add)
        if(prev)for(let i=0;i<n;i++){
          const j=(i+1)%n
          index.push(prev[i],prev[j],row[i],row[i],prev[j],row[j])
        }
        prev=row
      }
    }
    function cap(ring,h,front) {
      const c=add([0,0,h]), row=ring.map(add)
      for(let i=0;i<n;i++){
        const j=(i+1)%n
        index.push(c,row[front?j:i],row[front?i:j])
      }
    }
    build(strip,cap,add,index)
    const geo=new BufferGeometry()
    geo.setAttribute('position',new Float32BufferAttribute(pos,3))
    geo.setIndex(index)
    geo.computeVertexNormals()
    const mesh=new Mesh(geo,material)
    mesh.position.set(x,y,z)
    mesh.rotation.z=angle
    parent.add(mesh)
  }
  const floor=loop(isT6?.88:.48,-.43), lip=loop(1,-1.25), mouth=loop(1.055,-1.33)
  surface(shade,(strip,cap)=>{
    cap(floor,isT6?-.41:-.28,true)
    strip(floor,loop(isT6?.933:.57,-.49),loop(isT6?.965:.74,-.61),lip)
  })
  surface(metal,(strip,cap,add,index)=>{
    const rim=round(radius-.57,-1.33), base=round(radius-.16,0)
    const shank=round(.79,0), tip=round(.33,length)
    strip(lip,mouth)
    strip(mouth,rim)
    strip(rim,round(radius-.406,-1.302),round(radius-.25,-1.233),
          round(radius-.126,-1.125),round(radius-.035,-.985),round(radius,-.82),
          round(radius,-.16),round(radius-.047,-.047),base)
    strip(base,shank)
    // A continuous thread cut directly into the shank. Join adjacent
    // angular samples in height order to close the seam after each turn.
    const columns=angles.map((a,i)=>{
      const line=[]
      function point(r,h){line.push({v:add([r*Math.cos(a),r*Math.sin(a),h]),h})}
      point(.79,0)
      const end=length-.65
      for(let k=-1;k<length/.8;k++)for(const [phase,r] of [[0,.79],[.37,1.01],[.49,1.01],[.66,.79]]) {
        const h=.8*(k+phase+a/turn)
        if(h>.16 && h<end-.12){
          const fade=Math.min(1,(h-.12)/.55,(end-h)/.57)
          point(.79+(r-.79)*fade,h)
        }
      }
      point(.79,end)
      point(.74,end+.135)
      point(.445,length-.08)
      point(.33,length)
      return line
    })
    for(let k=0;k<n;k++) {
      const a=columns[k], b=columns[(k+1)%n]
      let i=0,j=0
      while(i+1<a.length||j+1<b.length) {
        index.push(a[i].v,b[j].v)
        if((a[i+1]?.h??Infinity)<(b[j+1]?.h??Infinity))index.push(a[++i].v)
        else index.push(b[++j].v)
      }
    }
    cap(tip,length,false)
  })
}
