// Deliberately small subset of static glTF. Only read offsets in the supplied buffer.
// Never follow URIs, extensions, images, shaders, scripts, or external references.
const invalid = (): never => {
  throw Error(
    'Modèle invalide. Utilisez un seul maillage statique de 1 500 triangles maximum avec données intégrées.',
  )
}
function integer(value: unknown, max = 2_000_000): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > max) invalid()
  return value as number
}
export function triangles(bytes: ArrayBuffer) {
  if (!bytes.byteLength || bytes.byteLength > 2_000_000) invalid()
  const file = new DataView(bytes)
  const decode = (start: number, length: number) =>
    JSON.parse(
      new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(bytes, start, length)),
    ) as Record<string, unknown>
  let root: Record<string, unknown>, data: DataView
  if (file.getUint32(0, true) === 0x46546c67) {
    const size = file.getUint32(12, true),
      next = 20 + size
    if (
      file.getUint32(4, true) !== 2 ||
      file.getUint32(8, true) !== bytes.byteLength ||
      file.getUint32(16, true) !== 0x4e4f534a ||
      next + 8 > bytes.byteLength ||
      file.getUint32(next + 4, true) !== 0x004e4942 ||
      file.getUint32(next, true) !== bytes.byteLength - next - 8
    )
      invalid()
    root = decode(20, size)
    data = new DataView(bytes, next + 8)
  } else {
    root = decode(0, bytes.byteLength)
    const uri = (root.buffers as { uri: string }[])?.[0]?.uri
    if (
      typeof uri !== 'string' ||
      !/^data:application\/(octet-stream|gltf-buffer);base64,[a-z0-9+/]+=*$/i.test(uri)
    )
      invalid()
    const raw = atob(uri.slice(uri.indexOf(',') + 1))
    data = new DataView(Uint8Array.from(raw, (c) => c.charCodeAt(0)).buffer)
  }
  type Part = Record<string, unknown>
  const buffers = root.buffers as Part[],
    views = root.bufferViews as Part[],
    accessors = root.accessors as Part[],
    meshes = root.meshes as Part[]
  if (
    (root.asset as Part)?.version !== '2.0' ||
    buffers?.length !== 1 ||
    meshes?.length !== 1 ||
    root.skins ||
    root.extensionsRequired ||
    root.animations ||
    root.images ||
    root.textures ||
    !Array.isArray(views) ||
    !Array.isArray(accessors)
  )
    invalid()
  const length = integer(buffers[0].byteLength)
  if (
    length > data.byteLength ||
    data.byteLength - length > 3 ||
    (file.getUint32(0, true) === 0x46546c67 && buffers[0].uri)
  )
    invalid()
  function read(index: unknown, position: boolean) {
    const a = accessors[integer(index)],
      v = views[integer(a.bufferView)]
    const type = integer(a.componentType),
      step = position ? 12 : type === 5125 ? 4 : type === 5123 ? 2 : type === 5121 ? 1 : 0
    if (
      !step ||
      a.sparse ||
      v.buffer !== 0 ||
      a.type !== (position ? 'VEC3' : 'SCALAR') ||
      (position && type !== 5126)
    )
      invalid()
    const count = integer(a.count, 4500),
      stride = integer(v.byteStride ?? step, 252),
      base = integer(v.byteOffset ?? 0),
      offset = base + integer(a.byteOffset ?? 0),
      end = base + integer(v.byteLength)
    if (!count || stride < step || end > length || offset + (count - 1) * stride + step > end)
      invalid()
    return {
      count,
      get: (i: number, axis = 0) => {
        if (i >= count) invalid()
        const p = offset + i * stride
        if (position) return data.getFloat32(p + axis * 4, true)
        return step === 4
          ? data.getUint32(p, true)
          : step === 2
            ? data.getUint16(p, true)
            : data.getUint8(p)
      },
    }
  }
  const parts = meshes[0].primitives as Part[]
  if (!Array.isArray(parts) || parts.length !== 1) invalid()
  const primitive = parts[0]
  if ((primitive.mode ?? 4) !== 4 || primitive.targets) invalid()
  const positions = read((primitive.attributes as Part).POSITION, true)
  const indices = primitive.indices === undefined ? undefined : read(primitive.indices, false)
  const count = indices?.count ?? positions.count
  if (count % 3) invalid()
  const values: number[] = []
  for (let i = 0; i < count; i++)
    for (let j = 0; j < 3; j++) values.push(positions.get(indices?.get(i) ?? i, j))
  return normalize(values)
}

function normalize(values: number[]) {
  if (!values.length || values.length % 9 || values.length > 13500) invalid()
  const min = [Infinity, Infinity, Infinity],
    max = [-Infinity, -Infinity, -Infinity]
  values.forEach((v, i) => {
    if (!Number.isFinite(v) || Math.abs(v) > 1e30) invalid()
    const j = i % 3
    min[j] = Math.min(min[j], v)
    max[j] = Math.max(max[j], v)
  })
  const span = Math.max(...max.map((v, i) => v - min[i]))
  if (!span) invalid()
  return values.map((v, i) => {
    const j = i % 3,
      center = j === 1 ? min[j] : (min[j] + max[j]) / 2
    return Math.round(((v - center) / span) * 10000) / 10000
  })
}

function* lines(bytes: ArrayBuffer) {
  const file = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  if (file.includes('\0')) invalid()
  for (const line of file.matchAll(/[^\r\n]+/g)) {
    if (line[0].length > 32768) invalid()
    const data = line[0].split('#', 1)[0].trim()
    if (data) yield data.split(/\s+/)
  }
}

// Position indices only. Ignore references to materials, textures and external files.
function wavefront(bytes: ArrayBuffer) {
  const vertices: number[][] = [],
    values: number[] = []
  for (const [tag, ...args] of lines(bytes)) {
    if (tag === 'v') {
      const point = args.slice(0, 3).map(Number)
      if (point.length !== 3 || !point.every(Number.isFinite) || vertices.length >= 4500) invalid()
      vertices.push(point)
    }
    if (tag === 'f') {
      if (args.length < 3 || values.length + 9 * (args.length - 2) > 13500) invalid()
      const face = args.map((ref) => {
        if (!/^-?\d+(?:\/-?\d*){0,2}$/.test(ref)) invalid()
        const index = Number(ref.split('/')[0])
        return vertices[index < 0 ? vertices.length + index : index - 1] ?? invalid()
      })
      for (let i = 1; i + 1 < face.length; i++) values.push(...face[0], ...face[i], ...face[i + 1])
    }
  }
  return normalize(values)
}

// STL files from 3D printing catalogs generally use Z-up.
function stereolithography(bytes: ArrayBuffer) {
  const d = new DataView(bytes),
    values: number[] = []
  const n = bytes.byteLength >= 84 ? d.getUint32(80, true) : 0
  if (n && 84 + n * 50 === bytes.byteLength) {
    if (n > 1500) invalid()
    for (let i = 0; i < n; i++)
      for (let j = 0; j < 3; j++) {
        const p = 96 + 50 * i + 12 * j
        values.push(d.getFloat32(p, true), d.getFloat32(p + 8, true), -d.getFloat32(p + 4, true))
      }
  } else {
    let phase = 0
    const sequence = [
      'solid',
      'facet',
      'outer',
      'vertex',
      'vertex',
      'vertex',
      'endloop',
      'endfacet',
    ]
    for (const parts of lines(bytes)) {
      const tag = parts[0].toLowerCase()
      if (phase === 1 && tag === 'endsolid') {
        phase = -1
        continue
      }
      if (sequence[phase] !== tag) invalid()
      if (tag === 'vertex') {
        if (parts.length !== 4 || values.length >= 13500) invalid()
        values.push(Number(parts[1]), Number(parts[3]), -Number(parts[2]))
      }
      phase = phase === 7 ? 1 : phase + 1
    }
    if (phase !== -1) invalid()
  }
  return normalize(values)
}

export function modelTriangles(name: string, bytes: ArrayBuffer) {
  if (bytes.byteLength < 4 || bytes.byteLength > 2_000_000) invalid()
  try {
    switch (name.toLowerCase().split('.').pop()) {
      case 'obj':
        return wavefront(bytes)
      case 'stl':
        return stereolithography(bytes)
      case 'glb':
      case 'gltf':
        return triangles(bytes)
      default:
        return invalid()
    }
  } catch {
    return invalid()
  }
}

export function imageSize(bytes: ArrayBuffer) {
  if (bytes.byteLength > 4_000_000 || bytes.byteLength < 24)
    throw Error('Image invalide ou supérieure à 4 Mo')
  const v = new DataView(bytes)
  let width = 0,
    height = 0,
    mime = ''
  if (
    v.getUint32(0) === 0x89504e47 &&
    v.getUint32(4) === 0x0d0a1a0a &&
    v.getUint32(12) === 0x49484452
  ) {
    mime = 'image/png'
    width = v.getUint32(16)
    height = v.getUint32(20)
  } else if (v.getUint16(0) === 0xffd8) {
    mime = 'image/jpeg'
    for (let i = 2; i + 9 < bytes.byteLength; ) {
      if (v.getUint8(i) !== 255) break
      const marker = v.getUint8(i + 1)
      if (marker >= 192 && marker <= 195) {
        height = v.getUint16(i + 5)
        width = v.getUint16(i + 7)
        break
      }
      const n = v.getUint16(i + 2)
      if (n < 2 || marker === 218) break
      i += 2 + n
    }
  } else if (v.getUint32(0) === 0x52494646 && v.getUint32(8) === 0x57454250) {
    mime = 'image/webp'
    switch (v.getUint32(12)) {
      case 0x56503858:
        width = (v.getUint32(24, true) & 0xffffff) + 1
        height = (v.getUint32(26, true) >>> 8) + 1
        break
      case 0x5650384c:
        width = (v.getUint16(21, true) & 0x3fff) + 1
        height = ((v.getUint32(21, true) >>> 14) & 0x3fff) + 1
        break
      case 0x56503820:
        width = v.getUint16(26, true) & 0x3fff
        height = v.getUint16(28, true) & 0x3fff
    }
  }
  if (!width || !height || width > 4096 || height > 4096 || width * height > 8_000_000)
    throw Error('Format ou dimensions refusés. Utilisez PNG, JPEG ou WebP, 8 Mpx maximum.')
  return { width, height, mime }
}
export async function readTexture(file: File) {
  if (file.size > 4_000_000) throw Error('Image supérieure à 4 Mo')
  const bytes = await file.arrayBuffer()
  const { width, height, mime } = imageSize(bytes)
  const img = await createImageBitmap(new Blob([bytes], { type: mime }), {
    imageOrientation: 'none',
  })
  try {
    if (img.width !== width || img.height !== height) throw Error('Dimensions incohérentes')
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 128
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(img, 0, 0, 128, 128)
    const pixels = ctx.getImageData(0, 0, 128, 128).data
    let raw = ''
    for (let i = 0; i < pixels.length; i += 8192)
      raw += String.fromCharCode(...pixels.subarray(i, i + 8192))
    return btoa(raw)
  } finally {
    img.close()
  }
}
