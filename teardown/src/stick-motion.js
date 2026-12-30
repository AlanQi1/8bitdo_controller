import {BufferAttribute, Matrix3, Matrix4, Vector3} from 'three'

// Illustrative throw around the top of the gimbal. The cap, skirt and shaft
// use one rigid transform, including the small inserts baked into the cage.
const throwAngle = 16 * Math.PI/180
const centre = side => side < 0 ? new Vector3(-44,18,7.5) : new Vector3(22,-6,7.5)
const sideOf = mesh => Math.sign(mesh.geometry.attributes.position.getX(0))

function endPlug(mesh) {
  const {position,normal} = mesh.geometry.attributes
  const points = [], p = new Vector3(), n = new Vector3()
  // Only the keyway and black insert at the shaft tip use these finishes
  // above the cage. Reuse their original vertices and packed normals.
  for (let i=0; i<position.count; i++) {
    if (position.getZ(i) <= 14) continue
    points.push({i, pos:new Vector3().fromBufferAttribute(position,i),
                    norm:new Vector3().fromBufferAttribute(normal,i)})
  }
  return (transform,rotation) => {
    for (const {i,pos,norm} of points) {
      p.copy(pos).applyMatrix4(transform)
      n.copy(norm).applyMatrix3(rotation).clampScalar(-1,1)
      position.setXYZ(i,p.x,p.y,p.z)
      normal.setXYZ(i,n.x,n.y,n.z)
    }
    position.needsUpdate = normal.needsUpdate = true
  }
}

// PCB LEDs share a pair of draw calls across the entire board. Keep those
// batches and their baked occlusion, applying light only to the active side.
function lights(groups) {
  const left = centre(-1), right = centre(1)
  const lamps = [...groups.rings.children,...groups.main.children].filter(m =>
    ['灯环扩散体','磨砂光圈','LED ceramic','LED phosphor'].includes(m.material.name))
  return lamps.map(mesh => {
    const {geometry,material} = mesh
    const {position,color} = geometry.attributes
    const count = position.count
    const base = new Float32Array(count)
    const rgb = new Float32Array(3*count)
    const directions = new Float32Array(2*count)
    const sides = [[],[]]
    for (let i=0; i<count; i++) {
      const side = position.getX(i) < 0 ? 0 : 1
      sides[side].push(i)
      const origin = side ? right : left
      const dx = position.getX(i)-origin.x, dy = position.getY(i)-origin.y
      const d = Math.hypot(dx,dy)
      directions[i*2] = dx/d
      directions[i*2+1] = dy/d
      base[i] = color ? color.getX(i) : 1
      rgb.fill(base[i],3*i,3*i+3)
    }
    const attr = new BufferAttribute(rgb,3)
    geometry.setAttribute('color',attr)
    mesh.material = material.clone()
    mesh.material.onBeforeCompile = material.onBeforeCompile
    mesh.material.vertexColors = true
    const ring = mesh.userData.part === 'rings'
    if (ring) mesh.material.emissive.setHex(0x00be85)
    mesh.material.emissiveIntensity = 0
    const levels = [0, 0]
    return (side,x,y,magnitude) => {
      const idx = side<0 ? 0 : 1
      const indices = sides[idx]
      if (!indices.length) return
      levels[idx] = magnitude
      if (ring) mesh.material.emissiveIntensity = .64*Math.max(levels[0],levels[1])
      for (const i of indices) {
        // A brighter arc tracks the stick direction along the real lens.
        const dot = directions[2*i]*x + directions[2*i+1]*y
        const boost = .34*magnitude + .66*Math.max(0,dot)**3
        rgb[3*i] = base[i]*(1-.88*magnitude)
        rgb[3*i+1] = base[i]+boost*(ring ? 2.2 : 3.2)
        rgb[3*i+2] = base[i]+boost*(ring ? 1.05 : 2)
      }
      attr.needsUpdate = true
    }
  })
}

export function stickMotion(groups) {
  const lamps = lights(groups)
  function channel(side) {
    const pivot = centre(side)
    const caps = groups.caps.children.filter(m=>sideOf(m)===side)
    const unit = groups.sticks.children.filter(m=>sideOf(m)===side)
    const shaft = unit.find(m=>m.material.name==='Carbon contact')
    const inserts = unit.filter(m=>['IC epoxy','Gimbal cage'].includes(m.material.name)).map(endPlug)
    const moving = [...caps,shaft]
    for (const mesh of moving) mesh.matrixAutoUpdate = false
    const transform = new Matrix4(), rotation = new Matrix3()
    const axis = new Vector3(), offset = new Vector3()
    let lastX=0, lastY=0
    return (x,y) => {
      const length = Math.hypot(x,y)
      if (!Number.isFinite(length)) return
      if (length>1) {x/=length; y/=length}
      if (x===lastX && y===lastY) return
      lastX=x
      lastY=y
      const magnitude = Math.min(1,length)
      axis.set(-y,x,0).normalize()
      transform.makeRotationAxis(axis,throwAngle*magnitude)
      rotation.setFromMatrix4(transform)
      offset.copy(pivot).applyMatrix4(transform)
      transform.setPosition(offset.subVectors(pivot,offset))
      for (const mesh of moving) {
        mesh.matrix.copy(transform)
        mesh.matrixWorldNeedsUpdate = true
      }
      for (const update of inserts) update(transform,rotation)
      for (const light of lamps) light(side,x,y,magnitude)
    }
  }
  const left=channel(-1), right=channel(1)
  return (side,x,y) => (side<0 ? left : right)(x,y)
}
