import type { Board, Vec } from '@tableverse/game-schema'
export const uid = () =>
  crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
export const round = (n: number) => Math.round(n * 1000) / 1000
export function dimensions(b: Board) {
  const hex = b.grid === 'hex'
  return [
    (b.cols + (hex ? 0.5 : 0)) * b.cellSize,
    (hex ? ((b.rows - 1) * Math.sqrt(3)) / 2 + 2 / Math.sqrt(3) : b.rows) * b.cellSize,
  ]
}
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
  const p = nearest(b, x, z).p
  return snap && b.grid !== 'none' ? p : [clamp(x, w), p[1], clamp(z, d)]
}
