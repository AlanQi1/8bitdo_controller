// Compile the procedural model once. Only the compact result is embedded in the viewer.
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { deflateSync } from 'node:zlib'
import { Box3, Vector3 } from 'three'
import { model, trimCollapsed } from './model.js'
import { makeBake } from './bake.mjs'

const start = performance.now()
const { root, groups } = model()
const materialIds = new Map()
const header = { version: 2, name: root.name, materials: [], groups: [] }
const streams = []
const counts = { meshes: 0, originalVertices: 0, vertices: 0, triangles: 0 }

// Match vertices at a common precision across material boundaries. The Z axis has
// finer spacing to preserve the lettering and contacts printed on the circuit boards.
const scale = header.scale = [384, 480, 960]
const normalScale = header.normalScale = 4095

function materialIndex(m) {
  if (materialIds.has(m)) return materialIds.get(m)
  if (!m.isMeshStandardMaterial || m.map) throw new Error('Unsupported finish: ' + m.name)
  const index = header.materials.length
  const { name, opacity, transparent, roughness, metalness, side, depthWrite } = m
  header.materials.push({ name, color: m.color.toArray(), opacity, transparent,
    roughness, metalness, side, depthWrite })
  materialIds.set(m, index)
  return index
}

// Store low and high bytes separately. Consecutive indices and coordinate planes
// have many repeated deltas. The 16-bit subtraction is intentionally modular.
function packPlane(values) {
  const n = values.length
  const bytes = Buffer.allocUnsafe(2 * n)
  let prev = 0
  for (let i = 0; i < n; ++i) {
    const d = values[i] - prev
    bytes[i] = d
    bytes[i + n] = d >> 8
    prev = values[i]
  }
  streams.push(bytes)
}

function packMesh(mesh, groupBox, bake) {
  const geo = mesh.geometry
  // Only the web copy is quantized. Small letter bevels can collapse here.
  trimCollapsed(geo,new Vector3(...scale))
  const p = geo.attributes.position.array
  const n = geo.attributes.normal.array
  const source = geo.index?.array
  const index = new Uint16Array(source ? source.length : p.length / 3)
  const columns = [[], [], [], [], [], []]
  const vertexIds = new Map()
  const seen = new Int32Array(p.length / 3).fill(-1)
  const box = new Box3()
  const point = new Vector3()
  for (let i = 0; i < index.length; ++i) {
    const v = source ? source[i] : i
    if (seen[v] >= 0) {
      index[i] = seen[v]
      continue
    }
    const a = 3 * v
    const x = Math.round(p[a] * scale[0])
    const y = Math.round(p[a + 1] * scale[1])
    const z = Math.round(p[a + 2] * scale[2])
    const length = Math.hypot(n[a], n[a + 1], n[a + 2])
    if (!(Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) <= 32767) || !Number.isFinite(length)) {
      throw new Error('Invalid or out-of-range vertex in ' + mesh.name)
    }
    const k = normalScale / (length || 1)
    const nx = Math.round(n[a] * k), ny = Math.round(n[a + 1] * k), nz = Math.round(n[a + 2] * k)
    // Positions alone cannot identify a vertex. Hard edges require distinct normals.
    const key = [x, y, z, nx, ny, nz].join(',')
    let id = vertexIds.get(key)
    if (id === undefined) {
      id = vertexIds.size
      if (id >= 65535) throw new Error('Split large mesh: ' + mesh.name)
      vertexIds.set(key, id)
      columns[0].push(x); columns[1].push(y); columns[2].push(z)
      columns[3].push(nx); columns[4].push(ny); columns[5].push(nz)
      box.expandByPoint(point.set(x / scale[0], y / scale[1], z / scale[2]))
    }
    index[i] = seen[v] = id
  }
  if (vertexIds.size === 0 || index.length % 3 !== 0) throw new Error('Bad mesh: ' + mesh.name)
  columns.forEach(packPlane)
  packPlane(index)
  streams.push(bake(columns, index, scale, normalScale))
  box.expandByScalar(0.00001)
  groupBox.union(box)
  const centre = box.getCenter(new Vector3())
  let maxR2 = 0
  for (let i = 0; i < vertexIds.size; i++) {
    point.set(columns[0][i] / scale[0], columns[1][i] / scale[1], columns[2][i] / scale[2])
    maxR2 = Math.max(maxR2, point.distanceToSquared(centre))
  }
  counts.meshes++
  counts.originalVertices += p.length / 3
  counts.vertices += vertexIds.size
  counts.triangles += index.length / 3
  return { name: mesh.name, material: materialIndex(mesh.material), vertices: vertexIds.size,
    indices: index.length, bounds: [...box.min.toArray(), ...box.max.toArray()],
    radius: Math.sqrt(maxR2) + 0.00001 }
}

for (const [id, group] of Object.entries(groups)) {
  const box = new Box3()
  const contacts = id === 'face' ? ['abxy', 'home', 'menu', 'dpad', 'rings', 'caps'].map(key => groups[key]) : []
  const bake = makeBake(group, contacts)
  const meshes = group.children.map(mesh => {
    mesh.updateMatrix()
    if (!mesh.isMesh || mesh.children.length || !mesh.matrix.equals(root.matrix)) {
      throw new Error('Expected a baked group-local mesh: ' + mesh.name)
    }
    return packMesh(mesh, box, bake)
  })
  header.groups.push({ id, userData: group.userData, meshes,
    bounds: [...box.min.toArray(), ...box.max.toArray()] })
}
const metadata = Buffer.from(JSON.stringify(header))
const prefix = Buffer.alloc(4)
prefix.writeUInt32LE(metadata.length)
const raw = Buffer.concat([prefix, metadata, ...streams])
const packed = deflateSync(raw, { level: 9 })
const directory = fileURLToPath(new URL('../check/', import.meta.url))
mkdirSync(directory, { recursive: true })
writeFileSync(new URL('../check/packed.bin', import.meta.url), packed)
console.log('82CF web mesh', { ...counts, groups: header.groups.length, materials: materialIds.size,
  rawBytes: raw.length, packedBytes: packed.length, ms: Math.round(performance.now() - start) })
