import { gradient, rise, terrainTop } from './surfaces'
import { dimensions, type Board, type Vec } from '@tableverse/game-schema'
export const uid = () =>
  crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
export const round = (n: number) => Math.round(n * 1000) / 1000
export { dimensions }
export function cell(b: Board, i: number, j: number): Vec {
  const hex = b.grid === 'hex'
  return [
    round((i - (b.cols - 1) / 2 + (hex ? ((j % 2) - 0.5) / 2 : 0)) * b.cellSize),
    b.terrain[i + ',' + j]?.height ?? 0,
    round((j - (b.rows - 1) / 2) * (hex ? Math.sqrt(3) / 2 : 1) * b.cellSize),
  ]
}
export function nearest(b: Board, x: number, z: number) {
  let best = Infinity,
    i = 0,
    j = 0
  for (let v = 0; v < b.rows; v++)
    for (let u = 0; u < b.cols; u++) {
      const [cx, , cz] = cell(b, u, v),
        d = (cx - x) ** 2 + (cz - z) ** 2
      if (d < best) {
        i = u
        j = v
        best = d
      }
    }
  return { i, j, p: cell(b, i, j) }
}
export function place(b: Board, x: number, z: number, snap: boolean): Vec {
  const [w, d] = dimensions(b),
    clamp = (x: number, size: number) =>
      round(Math.min(size / 2 - 0.15, Math.max(0.15 - size / 2, x)))
  const { p, i, j } = nearest(b, x, z)
  if (snap && b.grid !== 'none') return [p[0], round(terrainTop(b, p[0], p[2], p[1])), p[2]]
  const u = clamp(x, w),
    v = clamp(z, d),
    g = gradient(b, i, j)
  return [u, Math.max(0, round(terrainTop(b, u, v, p[1] + rise(g, u - p[0], v - p[2])))), v]
}

type Coord = { i: number; j: number }
export function gridDistance(b: Board, a: Coord, c: Coord) {
  const dy = a.j - c.j
  if (b.grid !== 'hex') return Math.abs(a.i - c.i) + Math.abs(dy)
  const dx = a.i - Math.floor(a.j / 2) - c.i + Math.floor(c.j / 2)
  return Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dx + dy))
}

export type Measure = {
  shape: 'line' | 'circle' | 'cone'
  snap: boolean
  from?: Vec
  to?: Vec
  fixed?: boolean
}
export function distances(board: Board, a: Vec, b: Vec) {
  const length = Math.hypot(b[0] - a[0], b[2] - a[2])
  const cells = length / board.cellSize
  const cm = cells * (board.cmPerCell ?? 2.54)
  const vertical = ((b[1] - a[1]) / board.cellSize) * (board.cmPerCell ?? 2.54)
  return {
    cells,
    cm,
    inches: cm / 2.54,
    vertical,
    space: Math.hypot(cm, vertical),
    steps:
      board.grid === 'none'
        ? undefined
        : gridDistance(board, nearest(board, a[0], a[2]), nearest(board, b[0], b[2])),
  }
}
// Area templates use the centre of each base projected onto the table.
export function inTemplate(shape: Measure['shape'], a: Vec, b: Vec, p: Vec) {
  const x = b[0] - a[0],
    z = b[2] - a[2],
    dx = p[0] - a[0],
    dz = p[2] - a[2]
  const r = Math.hypot(x, z),
    d = Math.hypot(dx, dz)
  if (shape === 'line' || !r || d > r + 1e-6) return false
  return shape === 'circle' || (d > 1e-6 && x * dx + z * dz + 1e-6 >= Math.cos(Math.PI / 6) * r * d)
}

// Clip the segment against the footprint of a blocking tile. Grazing its boundary is allowed.
export function obstructed(board: Board, a: Vec, b: Vec, obstacles: Vec[]) {
  const hex = board.grid === 'hex'
  const size = board.cellSize
  const sides = hex ? 6 : 4
  return obstacles.some((p) => {
    const [x, , z] = board.grid === 'none' ? p : nearest(board, p[0], p[2]).p
    let low = 0,
      high = 1
    for (let i = 0; i < sides; i++) {
      const v = (i * 2 * Math.PI) / sides,
        c = Math.cos(v),
        s = Math.sin(v)
      const room = size * 0.5 - 0.00001 - (a[0] - x) * c - (a[2] - z) * s
      const step = (b[0] - a[0]) * c + (b[2] - a[2]) * s
      if (Math.abs(step) < 1e-8) {
        if (room < 0) return false
      } else if (step > 0) high = Math.min(high, room / step)
      else low = Math.max(low, room / step)
      if (high <= low) return false
    }
    return true
  })
}

export * from './surfaces'
