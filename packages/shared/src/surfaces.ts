import { terrainCap, type Board, type TerrainTrack, type Vec } from '@tableverse/game-schema'

const radians = Math.PI / 180
export function footprint(b: Board): Vec[] {
  const r = b.cellSize / 2
  if (b.grid !== 'hex')
    return [
      [-r, 0, -r],
      [r, 0, -r],
      [r, 0, r],
      [-r, 0, r],
    ]
  return Array.from({ length: 6 }, (_, i) => {
    const a = (i * Math.PI) / 3,
      radius = b.cellSize / Math.sqrt(3)
    return [Math.sin(a) * radius, 0, Math.cos(a) * radius] as Vec
  })
}

// The direction points downhill. Constrain the plane to the tile's solid base,
// including after changing cell size or switching between square and hex grids.
export function gradient(b: Board, i: number, j: number) {
  const tile = b.terrain[i + ',' + j]
  if (!tile?.slope) return { x: 0, z: 0, split: undefined, fold: 0 }
  const a = tile.slope.direction * radians,
    x = -Math.cos(a),
    z = -Math.sin(a)
  const extent = Math.max(...footprint(b).map(([u, , v]) => x * u + z * v))
  const scale = Math.min(
    Math.tan(tile.slope.angle * radians),
    tile.slope.split === 'foot' ? Infinity : tile.height / extent,
  )
  return {
    x: x * scale,
    z: z * scale,
    split: tile.slope.split,
    fold:
      tile.slope.split === 'foot'
        ? -Math.min(tile.height, tile.slope.inset ?? 0)
        : (tile.slope.inset ?? 0),
  }
}

type Grade = ReturnType<typeof gradient>
export function rise(g: Grade, x: number, z: number) {
  const h = g.x * x + g.z * z
  return g.split === 'foot' ? Math.max(g.fold, h) : g.split === 'crest' ? Math.min(g.fold, h) : h
}

// Clip both faces against the same fold line. Winding faces up on both grids.
export function surfaceParts(b: Board, g: Grade, scale = 1): Vec[][] {
  const corners = footprint(b)
  if (b.grid !== 'hex') corners.reverse()
  const outline = corners.map(([x, , z]): Vec => [
    x * scale,
    rise(g, x * scale, z * scale),
    z * scale,
  ])
  const length = Math.hypot(g.x, g.z)
  if (!g.split || !length) return [outline]
  if (Math.abs(g.fold) >= Math.max(...outline.map(([x, , z]) => x * g.x + z * g.z)) - 1e-9 * length)
    return [outline]
  return [-1, 1].map((sign) => {
    const distance = ([x, , z]: Vec) => (sign * (x * g.x + z * g.z - g.fold)) / length
    const face: Vec[] = []
    outline.forEach((a, i) => {
      const b = outline[(i + 1) % outline.length]
      const u = distance(a),
        v = distance(b)
      if (u >= -1e-9) face.push(a)
      if ((u > 1e-9 && v < -1e-9) || (v > 1e-9 && u < -1e-9)) {
        const t = u / (u - v)
        face.push([a[0] + t * (b[0] - a[0]), g.fold, a[2] + t * (b[2] - a[2])])
      }
    })
    return face
  })
}

export function terrainPoint(t: TerrainTrack, [x, y, z]: Vec): Vec {
  const a = t.direction * radians,
    c = Math.cos(a),
    s = Math.sin(a),
    r = t.radius
  x *= t.scaleX ?? 1
  z *= t.scaleZ ?? 1
  return [t.x + r * (x * c - z * s), t.base + y * r, t.z + r * (x * s + z * c)]
}
export function terrainLocal(t: TerrainTrack, [x, y, z]: Vec): Vec {
  const a = t.direction * radians,
    c = Math.cos(a),
    s = Math.sin(a),
    r = t.radius
  return [
    ((x - t.x) * c + (z - t.z) * s) / r / (t.scaleX ?? 1),
    (y - t.base) / r,
    ((z - t.z) * c - (x - t.x) * s) / r / (t.scaleZ ?? 1),
  ]
}
function terrainSolid(t: TerrainTrack) {
  const p = t.points!,
    n = p.length,
    h = t.thickness ?? 0.08
  const vertices: number[] = [],
    indices: number[] = []
  function quad(a: number, b: number, c: number, d: number) {
    indices.push(a, b, c, a, c, d)
  }
  if (t.kind === 'area') {
    const cap = terrainCap(p) ?? []
    for (const [x, y, z] of p.map((v) => terrainPoint(t, v))) vertices.push(x, y, z, x, y - h, z)
    for (let i = 0; i < cap.length; i += 3) {
      const a = cap[i] * 2,
        b = cap[i + 1] * 2,
        c = cap[i + 2] * 2
      indices.push(a, b, c, c + 1, b + 1, a + 1)
    }
    const clockwise =
      p.reduce((sum, [x, , z], i) => sum + x * p[(i + 1) % n][2] - z * p[(i + 1) % n][0], 0) < 0
    for (let i = 0; i < n; i++) {
      const a = i * 2,
        b = ((i + 1) % n) * 2
      if (clockwise) quad(b, a, a + 1, b + 1)
      else quad(a, b, b + 1, a + 1)
    }
  } else {
    const at = (i: number) => p[t.closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))]
    const path: Vec[] = []
    const steps = t.smooth ? 8 : 1
    for (let i = 0; i < (t.closed ? n : n - 1); i++) {
      const a = at(i - 1),
        b = at(i),
        c = at(i + 1),
        d = at(i + 2)
      for (let j = 0; j < steps; j++) {
        const u = j / steps
        const axis = (k: number) =>
          b[k] +
          0.5 *
            u *
            (c[k] -
              a[k] +
              u * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + u * (3 * (b[k] - c[k]) + d[k] - a[k])))
        path.push([axis(0), axis(1), axis(2)])
      }
    }
    if (!t.closed) path.push(p[n - 1])
    const normal = (a: Vec, b: Vec) => {
      const x = b[0] - a[0],
        z = b[2] - a[2],
        l = Math.hypot(x, z) || 1
      return [-z / l, x / l]
    }
    path.forEach((v, i) => {
      const prev = path[i - 1] ?? (t.closed ? path.at(-1)! : v),
        next = path[i + 1] ?? (t.closed ? path[0] : v)
      const a = normal(prev, v),
        b = normal(v, next)
      let x = a[0] + b[0],
        z = a[1] + b[1]
      const length = Math.hypot(x, z)
      if (length < 1e-6) {
        ;[x, z] = b
      } else {
        x /= length
        z /= length
      }
      // Limit the miter at tight corners.
      const w = (0.5 * t.width) / t.radius / Math.max(0.5, x * b[0] + z * b[1], x * a[0] + z * a[1])
      for (const dy of [0, -h])
        for (const k of [-w, w])
          vertices.push(...terrainPoint(t, [v[0] + k * x, v[1] + dy / t.radius, v[2] + k * z]))
      const l = i * 4,
        r = ((i + 1) % path.length) * 4
      if (r || t.closed) {
        quad(l, l + 1, r + 1, r)
        quad(l + 2, r + 2, r + 3, l + 3)
        quad(l, r, r + 2, l + 2)
        quad(l + 1, l + 3, r + 3, r + 1)
      } else {
        quad(0, 2, 3, 1)
        quad(l, l + 1, l + 3, l + 2)
      }
    })
  }
  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) }
}

// A single indexed solid for Three and Rapier. Four vertices per section:
// top left/right and underside left/right. Keep the loop's lateral axis
// continuous through the vertical tangents, where a world-up frame flips.
export function trackMesh(t: TerrainTrack) {
  if (t.kind === 'area' || t.kind === 'path') return terrainSolid(t)
  const vertices: number[] = [],
    indices: number[] = []
  const yaw = t.direction * radians,
    c = Math.cos(yaw),
    s = Math.sin(yaw)
  const r = t.radius,
    width = t.width
  function point(x: number, y: number, z: number) {
    x *= t.scaleX ?? 1
    z *= t.scaleZ ?? 1
    vertices.push(t.x + c * x - s * z, t.base + y, t.z + s * x + c * z)
  }
  function quad(a: number, b: number, c: number, d: number) {
    indices.push(a, b, c, a, c, d)
  }
  const steps = 128
  for (let n = 0; n <= steps; n++) {
    const u = n / steps,
      a = 2 * Math.PI * u
    let x: number,
      y: number,
      z: number,
      nx = 0,
      ny = 1,
      wx = 0,
      wz = 1
    if (t.kind === 'loop') {
      // Offset entry and exit sideways so the two lanes never coincide.
      const theta = Math.max(0, Math.min(1, (u - 0.125) / 0.75)) * 2 * Math.PI
      x = r * (Math.sin(theta) + (u < 0.125 ? (u - 0.125) * 8 : u > 0.875 ? (u - 0.875) * 8 : 0))
      y = r * (1 - Math.cos(theta))
      z = -0.65 * width * Math.cos(theta / 2)
      nx = -Math.sin(theta)
      ny = Math.cos(theta)
    } else if (t.kind === 'eight') {
      x = 1.6 * r * Math.sin(a)
      z = r * Math.sin(2 * a)
      y = 0.5 * r * (1 + Math.cos(a))
      const dx = 1.6 * Math.cos(a),
        dz = 2 * Math.cos(2 * a),
        len = Math.hypot(dx, dz)
      wx = -dz / len
      wz = dx / len
    } else {
      x = (u - 0.5) * 4 * r
      z = 0
      y = r * (1 - Math.cos(a)) * 0.5
    }
    for (const depth of [0, t.thickness ?? 0.08])
      for (const side of [-width / 2, width / 2])
        point(x + side * wx - depth * nx, y - depth * ny, z + side * wz)
    const k = n * 4
    if (n) {
      quad(k - 4, k - 3, k + 1, k)
      quad(k - 2, k + 2, k + 3, k - 1)
      quad(k - 4, k, k + 2, k - 2)
      quad(k - 3, k - 1, k + 3, k + 1)
    }
  }
  if (t.kind !== 'eight') {
    quad(0, 2, 3, 1)
    const k = steps * 4
    quad(k, k + 1, k + 3, k + 2)
  }
  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) }
}

// Placement uses the same triangle faces as the live preview and Rapier.
// Keep the plain grid height outside the custom mesh, including concave gaps.
const placementCache = new WeakMap<
  TerrainTrack,
  { key: string; mesh: ReturnType<typeof trackMesh> }
>()
export function terrainTop(board: Board, x: number, z: number, floor: number) {
  let y = floor
  for (const track of board.tracks ?? []) {
    if (track.kind !== 'path' && track.kind !== 'area') continue
    const key = JSON.stringify(track, (field, value) => (field === 'finish' ? undefined : value))
    let cached = placementCache.get(track)
    if (cached?.key !== key) {
      cached = { key, mesh: trackMesh(track) }
      placementCache.set(track, cached)
    }
    const { vertices: v, indices: idx } = cached.mesh
    for (let k = 0; k < idx.length; k += 3) {
      const a = idx[k] * 3,
        b = idx[k + 1] * 3,
        c = idx[k + 2] * 3
      const ux = v[b] - v[a],
        uz = v[b + 2] - v[a + 2],
        vx = v[c] - v[a],
        vz = v[c + 2] - v[a + 2]
      const det = ux * vz - uz * vx
      if (det >= -1e-10) continue
      const dx = x - v[a],
        dz = z - v[a + 2],
        u = (dx * vz - dz * vx) / det,
        w = (ux * dz - uz * dx) / det
      if (u >= -1e-6 && w >= -1e-6 && u + w <= 1 + 1e-6)
        y = Math.max(y, v[a + 1] + u * (v[b + 1] - v[a + 1]) + w * (v[c + 1] - v[a + 1]))
    }
  }
  return y
}
