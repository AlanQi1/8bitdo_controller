// LB/RB move in the plane of the KEY board. LT/RT have a separate axis.
// The short stroke is an illustrative value, measured in degrees here.
export const bumperStroke = 1.6

export const bumperFit = {
  pivotX:14.8, pivotY:33.25,
  switchX:19.5, switchY:26.5, tilt:.73, plungerTop:3.685
}
const { pivotX:px, pivotY:py, tilt } = bumperFit
const nx = Math.sin(tilt), ny = Math.cos(tilt)

export function bumperMotion(groups) {
  const channels = new Map()
  for (const side of [-1,1]) {
    const key = side < 0 ? 'LB' : 'RB'
    const arm = groups.bumper.children.filter(m => m.name.includes(' '+key+' · '))
    const pad = arm.find(m => m.material.name === '肩键 · 缓冲胶垫')
    const plunger = groups.key.children.find(m => m.material.name === key+' plunger')
    if (!pad || !plunger) throw new Error('Missing shoulder mechanism '+key)
    for (const mesh of [...arm,plunger]) mesh.matrixAutoUpdate = false
    // Use the actual contact plane, including any web mesh quantization.
    const tip = plunger.geometry.attributes.position
    let limit = -Infinity
    for (let i = 0; i < tip.count; i++)
      limit = Math.max(limit, side*nx*tip.getX(i) + ny*tip.getY(i))
    channels.set(side, {arm, pad, plunger, limit, value:0})
  }
  return (side, amount) => {
    const channel = channels.get(side)
    const value = Math.max(0,Math.min(1,amount))
    if (channel.value === value) return
    channel.value = value
    const {arm,pad,plunger,limit} = channel
    const angle = -side * value * bumperStroke * Math.PI / 180
    const c = Math.cos(angle), s = Math.sin(angle)
    const dx = side*px*(1-c) + py*s
    const dy = py*(1-c) - side*px*s
    for (const mesh of arm) {
      mesh.matrix.makeRotationZ(angle).setPosition(dx,dy,0)
      mesh.matrixWorldNeedsUpdate = true
    }
    // Account for the free play and slight tilt of the pad. Its nearest
    // point is the limit of the actuator along the switch's normal.
    const pos = pad.geometry.attributes.position
    let travel = 0
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i)
      const u = side * (c*x - s*y + dx)
      const v = s*x + c*y + dy
      travel = Math.max(travel, limit - nx*u - ny*v)
    }
    plunger.matrix.makeTranslation(-side*nx*travel,-ny*travel,0)
    plunger.matrixWorldNeedsUpdate = true
  }
}
