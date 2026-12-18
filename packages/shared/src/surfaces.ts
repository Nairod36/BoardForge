import type { Board, TerrainTrack, Vec } from '@tableverse/game-schema'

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
  const outline = corners.map(
    ([x, , z]): Vec => [x * scale, rise(g, x * scale, z * scale), z * scale],
  )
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

// A single indexed solid for Three and Rapier. Four vertices per section:
// top left/right and underside left/right. Keep the loop's lateral axis
// continuous through the vertical tangents, where a world-up frame flips.
export function trackMesh(t: TerrainTrack) {
  const vertices: number[] = [],
    indices: number[] = []
  const yaw = t.direction * radians,
    c = Math.cos(yaw),
    s = Math.sin(yaw)
  const r = t.radius,
    width = t.width
  function point(x: number, y: number, z: number) {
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
    for (const depth of [0, 0.08])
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
