import { Box3, BufferAttribute, BufferGeometry, Color, Group, Mesh, MeshStandardMaterial,
  Sphere, Vector3 } from 'three'
import { unzlibSync } from 'three/addons/libs/fflate.module.js'

function readBase64(value) {
  if (typeof Uint8Array.fromBase64 === 'function') return Uint8Array.fromBase64(value)
  const binary = atob(value)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < bytes.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

async function inflate(bytes) {
  if (typeof DecompressionStream === 'function' && typeof Blob.prototype.stream === 'function') {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))
    return new Uint8Array(await new Response(stream).arrayBuffer())
  }
  return unzlibSync(bytes)
}

function bounds(b) {
  return new Box3(new Vector3().fromArray(b), new Vector3().fromArray(b, 3))
}

async function download(source, onProgress) {
  const response = await fetch(source.url)
  if (!response.ok) throw new Error('82CF model request failed: ' + response.status)
  if (!response.body?.getReader) return new Uint8Array(await response.arrayBuffer())
  // A proxy may compress the response again or omit the Content-Length header.
  const headers = response.headers
  const size = (!headers?.get('content-encoding') && Number(headers?.get('content-length'))) || source.bytes
  const reader = response.body.getReader()
  let data = new Uint8Array(source.bytes || 0)
  let offset = 0, last = 0
  try {
    while (true) {
      const {value, done} = await reader.read()
      if (done) break
      const end = offset + value.byteLength
      if (end > data.length) {
        const buffer = new Uint8Array(Math.max(end, data.length * 2))
        buffer.set(data)
        data = buffer
      }
      data.set(value, offset)
      offset = end
      if (size > 0) {
        const f = Math.min(.799, .8 * offset / size)
        if (f - last >= .002) onProgress(last = f)
      }
    }
  } finally {
    reader.releaseLock()
  }
  return data.subarray(0, offset)
}

// Reconstitute Three.js geometry without running any modelling or tessellation code.
export async function decode(source, onProgress = () => {}) {
  onProgress(0)
  const compressed = typeof source === 'string' ? readBase64(source) : await download(source, onProgress)
  onProgress(.8)
  const bytes = await inflate(compressed)
  onProgress(.9)
  const length = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0, true)
  const meta = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + length)))
  if (meta.version !== 1 && meta.version !== 2) throw new Error('Unsupported 82CF mesh format')
  let cursor = length + 4
  const materials = meta.materials.map(m =>
    new MeshStandardMaterial({ ...m, color: new Color().fromArray(m.color), vertexColors: meta.version === 2 }))
  const root = new Group()
  const groups = {}
  root.name = meta.name

  function geometry(m) {
    const nv = m.vertices, ni = m.indices
    const positions = new Float32Array(nv * 3)
    const normals = new Int16Array(nv * 3)
    const indices = new Uint16Array(ni)
    const normalFactor = Math.floor(32767 / meta.normalScale)
    for (let lane = 0; lane < 6; lane++) {
      const scale = lane < 3 ? 1 / meta.scale[lane] : normalFactor
      const dst = lane < 3 ? positions : normals
      let q = 0
      for (let i = 0, j = lane % 3; i < nv; i++, j += 3) {
        // Reinterpret the modular delta sum as signed int16 before rescaling.
        q = ((q + bytes[cursor + i] + (bytes[cursor + nv + i] << 8)) << 16) >> 16
        dst[j] = q * scale
      }
      cursor += nv * 2
    }
    let q = 0
    for (let i = 0; i < ni; i++) {
      q = (q + bytes[cursor + i] + (bytes[cursor + ni + i] << 8)) & 65535
      indices[i] = q
    }
    cursor += ni * 2
    const geo = new BufferGeometry()
    geo.setAttribute('position', new BufferAttribute(positions, 3))
    geo.setAttribute('normal', new BufferAttribute(normals, 3, true))
    if (meta.version === 2) {
      const rgb = new Uint8Array(nv * 3)
      for (let i = 0; i < rgb.length; i += 3) rgb[i] = rgb[i + 1] = rgb[i + 2] = bytes[cursor++]
      geo.setAttribute('color', new BufferAttribute(rgb, 3, true))
    }
    geo.setIndex(new BufferAttribute(indices, 1))
    geo.boundingBox = bounds(m.bounds)
    geo.boundingSphere = new Sphere(geo.boundingBox.getCenter(new Vector3()), m.radius)
    return geo
  }

  for (const item of meta.groups) {
    const group = new Group()
    group.name = item.id
    group.userData = item.userData
    group.boundingBox = bounds(item.bounds)
    group.boundingSphere = group.boundingBox.getBoundingSphere(new Sphere())
    groups[item.id] = group
    root.add(group)
    for (const m of item.meshes) {
      const mesh = new Mesh(geometry(m), materials[m.material])
      mesh.name = m.name
      mesh.castShadow = mesh.receiveShadow = true
      mesh.userData.part = item.id
      group.add(mesh)
    }
  }
  if (cursor !== bytes.length) throw new Error('Incomplete 82CF mesh')
  onProgress(1)
  return { root, groups }
}
