// The same transform is used for the web demo and the clearance tests.
// Seven and a half degrees is a display stroke, not a calibrated input.
const pivotY = 33.15, pivotZ = -8.06
export const stroke = 7.5

export function triggerMotion(group) {
  const left=channel(group,-1), right=channel(group,1)
  return (amount,side=0)=>{
    if(side<=0)left(amount)
    if(side>=0)right(amount)
  }
}

function channel(group,side) {
  const rigid = [], leads = []
  for (const mesh of group.children) {
    if (side * mesh.geometry.attributes.position.getX(0) < 0) continue
    if (mesh.name.startsWith('扳机插头')) continue
    const spring = mesh.material.name === '回位扭簧'
    if (spring || mesh.name.startsWith('扳机引线')) {
      const attr = mesh.geometry.attributes.position
      const data = attr.array.slice()
      // The wires can flex above their clips. Everything below stays put.
      const weights = new Float32Array(attr.count)
      for (let i = 0; i < weights.length; i++) {
        const y=data[3*i+1], z=data[3*i+2]
        if(spring){
          // Fixed tang stays in its channel. Wind up the helix progressively
          // between cheeks, including the full rotation on the moving tang.
          // Reconstruct the tube centreline so each section rotates together.
          const n=mesh.geometry.attributes.normal
          const x=Math.abs(data[3*i]-.174*n.getX(i))
          weights[i]=y-.174*n.getY(i)<31.6?0:Math.max(0,Math.min(1,(x-35.39)/1.60))
        }else{
          const t = Math.min(1, Math.max(0, (y - 22) / 7.35))
          weights[i] = t * t * (3 - 2*t)
        }
      }
      const normal=mesh.geometry.attributes.normal
      leads.push({attr, data, weights, normal, initial:spring?normal.array.slice():null})
    } else {
      mesh.matrixAutoUpdate = false
      rigid.push(mesh)
    }
  }
  let previous = 0
  return value => {
    const amount = Math.max(0, Math.min(1, value))
    if (previous === amount) return
    previous = amount
    const angle = -amount * stroke * Math.PI / 180
    const c = Math.cos(angle), s = Math.sin(angle)
    // T(pivot) R_x(angle) T(-pivot), in assembly coordinates.
    const dy = pivotY * (1-c) + pivotZ * s
    const dz = pivotZ * (1-c) - pivotY * s
    for (const mesh of rigid) {
      mesh.matrix.makeRotationX(angle).setPosition(0, dy, dz)
      mesh.matrixWorldNeedsUpdate = true
    }
    for (const {attr,data,weights,normal,initial} of leads) {
      const dst = attr.array
      for (let i = 0; i < weights.length; i++) {
        const j = i*3, w = weights[i]
        if (!w) continue
        const y = data[j+1], z = data[j+2]
        const cs=Math.cos(w*angle),sn=Math.sin(w*angle)
        dst[j+1] = y + (cs-1)*(y-pivotY) - sn*(z-pivotZ)
        dst[j+2] = z + sn*(y-pivotY) + (cs-1)*(z-pivotZ)
        if(initial){
          normal.array[j+1]=cs*initial[j+1]-sn*initial[j+2]
          normal.array[j+2]=sn*initial[j+1]+cs*initial[j+2]
        }
      }
      attr.needsUpdate = true
      if(initial)normal.needsUpdate=true
    }
  }
}
