import {parts} from './parts.js'

// Progress is absolute. Scrubbing backwards retraces the same extraction path.
function ramp(t, a, b) {
  const u = Math.max(0, Math.min(1, (t - a) / (b - a)))
  return u * u * (3 - 2 * u)
}

export function spread(id, t, out) {
  const [x, y, z] = parts[id].offset
  if (t <= 0) return out.set(0, 0, 0)
  if (t >= 1) return out.set(x * t, y * t, z * t)
  let slide = 0, lift = 0
  switch (id) {
    case 'screws': lift = ramp(t, 0, .86); break
    case 'back': lift = ramp(t, .09, .94); break
    case 'face': lift = ramp(t, 0, .94); break
    case 'abxy': case 'dpad': case 'home': case 'menu':
      lift = ramp(t, .065, 1)
      slide = ramp(t, .38, .98)
      break
    case 'rings': case 'caps': {
      // The cap head fits the ring, the skirt does not. Lift the ring over
      // the head, then take the cap around the rim before realigning them.
      const ring = parts.rings.offset[2] * ramp(t, .11, 1)
      const dx = x * ramp(t, .53, .93)
      if (id === 'rings') return out.set(dx, 0, ring)
      const side = ramp(t, .505, .665) - ramp(t, .875, 1)
      const up = Math.max(0, ring - 24) * ramp(t, .36, .54)
      return out.set(dx, -34 * side, up + (z - parts.rings.offset[2] + 24) * ramp(t, .675, .875))
    }
    case 'rubberM':
      lift = ramp(t, .115, .9)
      slide = ramp(t, .52, .89)
      break
    case 'rubberAB': case 'rubberD':
      lift = ramp(t, .335, 1)
      slide = ramp(t, .49, 1)
      break
    case 'key':
      lift = ramp(t, .2, .78)
      slide = ramp(t, .73, 1)
      break
    case 'keyBolts': case 'ffc':
      lift = ramp(t, .45, .88)
      // The right screw crosses the ribbon's exit line. Let it pass first.
      slide = ramp(t, id === 'ffc' ? .845 : .735, 1)
      break
    case 'beamScrews': case 'triggers': case 'beam': case 'bumper':
      lift = ramp(t, id === 'beamScrews' ? .17 : .225, .91)
      slide = ramp(t, .64, 1)
      break
    case 'big': case 'small':
      // Pull both motors clear of their pockets before spreading sideways.
      return out.set(x * ramp(t, .53, .86), y * ramp(t, .53, .86),
        -30 * ramp(t, .295, .53) + (30 + z) * ramp(t, .86, 1))
    case 'mainBolts':
      return out.set(x * ramp(t, .74, .92), y * ramp(t, .56, .78),
        -18 * ramp(t, .36, .56) + (18 + z) * ramp(t, .92, 1))
    // The main board and stick modules are the stationary reference plane.
  }
  return out.set(x * slide, y * slide, z * lift)
}

// Local views are disassembled from the back. Withdraw parts along -Z
// before moving across the shell, then settle into the inspection plane.
function withdraw(out, t, x, y, z, depth, start, clear, end, settle = end) {
  const side = ramp(t, clear, end)
  return out.set(x * side, y * side, -depth * ramp(t, start, clear) + (depth + z) * ramp(t, settle, 1))
}

const keys = {
  abxy: [64, 0, -32], rubberAB: [64, -48, -32],
  dpad: [-81, 28, -29], rubberD: [-81, -23, -29],
  menu: [-111, -14, -28], home: [-109, 0, -28], rubberM: [-109, -43, -28]
}

export function stepPath(id, step, t, out) {
  if (t <= 0) return out.set(0, 0, 0)
  const n = parts[id].step
  switch (step) {
    case 1:
      // Leave room for the rear shell to turn about its Y axis at .46–.84.
      if (id === 'screws') return withdraw(out, t, -145, 28, -100, 165, 0, .36, .84)
      if (id === 'back') return withdraw(out, t, -172, 9, -36, 65, .1, .31, .56, .84)
      break
    case 2:
      if (id === 'beamScrews') return withdraw(out, t, 0, 66, -46, 61, 0, .37, .85)
      if (n === 2) return withdraw(out, t, 0, 57, -22, 38, .145, .47, .85)
      break
    case 3:
      if (n === 3) return withdraw(out, t, id === 'big' ? -52 : 52, 14, -35, 35, 0, .43, .97)
      break
    case 4:
      if (id === 'ffc') return withdraw(out, t, -91, -15, -23, 28, 0, .4, .84)
      break
    case 5:
      if (id === 'mainBolts') return withdraw(out, t, -149, 0, -65, 82, 0, .46, .86)
      if (n === 5 || n === 6) return withdraw(out, t, -149, 0, -35, 56, .13, .46, .86)
      break
    case 6: {
      // Clear the shaft and the cap head axially. Keep the ring above the
      // cap until the skirt has moved past its rim, then return to display depth.
      if (id === 'main' || id === 'sticks') return out.set(0, -28 * ramp(t, .335, .95), 0)
      const slide = ramp(t, .34, 1), settle = ramp(t, .78, 1)
      if (id === 'caps') return out.set(6 * slide, 15 * slide + 35 * ramp(t, .37, .805),
        12 * ramp(t, .08, .39) + 15 * settle)
      if (id === 'rings') return out.set(12 * slide, 15 * slide, 39 * ramp(t, 0, .43) - 9 * settle)
      break
    }
    case 7: case 9:
      if (n === step) {
        const [x, y, z] = keys[id]
        if (id.startsWith('rubber')) return withdraw(out, t, x, y, z, 66, 0, .35, .83)
        return withdraw(out, t, x, y, z, 43, .14, .46, .83)
      }
      break
    case 8:
      if (id === 'keyBolts') return withdraw(out, t, -112, 0, -67, 67, 0, .46, .9)
      if (id === 'key') return withdraw(out, t, -112, 0, -30, 35, .14, .46, .84)
      break
  }
  return out.set(0, 0, 0)
}
