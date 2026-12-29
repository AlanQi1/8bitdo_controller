// Build-time ambient occlusion. Bake only short-range contact into each removable
// assembly, so lighting stays plausible independently of its exploded position.
import { Box3, Vector3 } from 'three'

const resolution = 5 // voxels per nominal mm
const steps = 16
const samples = 96 // Fibonacci sphere, ~48 directions per hemisphere
const pad = steps + 4

export function makeBake(group, contacts = []) {
  const bounds = new Box3().setFromObject(group)
  for (const other of contacts) bounds.expandByObject(other)
  const size = bounds.getSize(new Vector3()).multiplyScalar(resolution).ceil().addScalar(2 * pad)
  const yStride = size.x, zStride = size.x * size.y
  const grid = new Uint8Array(zStride * size.z)
  const origin = bounds.min.multiplyScalar(resolution).subScalar(pad + 0.5)

  // Fill parallel rows from vertex A to edge BC. Sub-voxel row spacing avoids
  // holes on steep faces, and samples the edges of tiny electronic components.
  function rasterize(g, strength) {
    const a = new Vector3(), b = new Vector3(), c = new Vector3()
    for (const { geometry } of g.children) {
      const points = geometry.attributes.position
      const idx = geometry.index?.array
      const count = idx ? idx.length : points.count
      for (let i = 0; i < count; i += 3) {
        a.fromBufferAttribute(points, idx ? idx[i] : i).multiplyScalar(resolution).sub(origin)
        b.fromBufferAttribute(points, idx ? idx[i + 1] : i + 1).multiplyScalar(resolution).sub(origin)
        c.fromBufferAttribute(points, idx ? idx[i + 2] : i + 2).multiplyScalar(resolution).sub(origin)
        b.sub(a)
        c.sub(a)
        const rows = Math.max(1, Math.ceil(1.5 * Math.sqrt(Math.max(b.lengthSq(), c.lengthSq()))))
        c.sub(b)
        const width = 1.5 * c.length()
        for (let j = 0; j <= rows; j++) {
          const t = j / rows
          let x = a.x + b.x * t, y = a.y + b.y * t, z = a.z + b.z * t
          const n = Math.max(1, Math.ceil(width * t))
          const dx = c.x * t / n, dy = c.y * t / n, dz = c.z * t / n
          for (let k = 0; k <= n; k++, x += dx, y += dy, z += dz) {
            grid[(x | 0) + (y | 0) * yStride + (z | 0) * zStride] = strength
          }
        }
      }
    }
  }
  // Loose buttons only leave a faint impression on the rim of each aperture.
  for (const other of contacts) rasterize(other, 72)
  // Keep at least half the diffuse contribution even in deep recesses. These
  // surfaces can become directly visible when a user takes the controller apart.
  rasterize(group, 127)

  const dirs = new Float64Array(3 * samples)
  const offsets = new Int32Array(samples * steps)
  for (let i = 0; i < samples; i++) {
    const z = 1 - 2 * (i + 0.5) / samples
    const r = Math.sqrt(1 - z * z), angle = i * Math.PI * (3 - Math.sqrt(5))
    const x = r * Math.cos(angle), y = r * Math.sin(angle)
    dirs.set([x, y, z], 3 * i)
    for (let j = 1; j <= steps; j++) {
      offsets[i * steps + j - 1] = Math.round(x * j) + Math.round(y * j) * yStride +
        Math.round(z * j) * zStride
    }
  }

  function shade(x, y, z, nx, ny, nz) {
    // Bias the origin along the normal to clear the surface's own voxel layer.
    const p = ((x * resolution + 1.65 * nx - origin.x) | 0) +
      ((y * resolution + 1.65 * ny - origin.y) | 0) * yStride +
      ((z * resolution + 1.65 * nz - origin.z) | 0) * zStride
    let dark = 0, sum = 0
    for (let ray = 0, d = 0; ray < samples; ray++, d += 3) {
      const cosine = nx * dirs[d] + ny * dirs[d + 1] + nz * dirs[d + 2]
      if (cosine < 0.12) continue
      sum += cosine
      for (let j = 0; j < steps; j++) {
        const hit = grid[p + offsets[ray * steps + j]]
        if (hit) {
          dark += cosine * hit * (1 - j / steps)
          break
        }
      }
    }
    return sum ? dark / sum : 0
  }

  return function bake([x, y, z, nx, ny, nz], index, scale, normalScale) {
    const n = x.length
    const occlusion = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      occlusion[i] = shade(x[i] / scale[0], y[i] / scale[1], z[i] / scale[2],
        nx[i] / normalScale, ny[i] / normalScale, nz[i] / normalScale)
    }
    // Smooth voxel noise along local triangle edges without bleeding across
    // disconnected surfaces, sharp creases or large triangles on the PCB.
    const total = new Float32Array(n), weight = new Float32Array(n)
    for (let k = 0; k < index.length; k++) {
      const a = index[k], b = index[k % 3 === 2 ? k - 2 : k + 1]
      const dx = (x[a] - x[b]) / scale[0], dy = (y[a] - y[b]) / scale[1]
      const dz = (z[a] - z[b]) / scale[2]
      const d2 = dx * dx + dy * dy + dz * dz
      if (d2 > 2.56 || nx[a] * nx[b] + ny[a] * ny[b] + nz[a] * nz[b] < 0.8 * normalScale ** 2) continue
      const w = 1 / (1 + 4 * d2)
      total[a] += w * occlusion[b]
      total[b] += w * occlusion[a]
      weight[a] += w
      weight[b] += w
    }
    const colors = Buffer.allocUnsafe(n)
    for (let i = 0; i < n; i++) {
      colors[i] = 255 - Math.round((total[i] + 5 * occlusion[i]) / (weight[i] + 5))
    }
    return colors
  }
}
