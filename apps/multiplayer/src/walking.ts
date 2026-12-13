import {
  Walk,
  distance,
  tableEdge as edge,
  type Positions,
  type Point,
} from '@tableverse/game-schema'

const corners = [
  { x: -edge.x, z: -edge.z },
  { x: edge.x, z: -edge.z },
  { x: edge.x, z: edge.z },
  { x: -edge.x, z: edge.z },
]

// A segment can touch the table boundary but must not cross its interior.
function clear(a: Point, b: Point) {
  let lo = 0,
    hi = 1
  for (const k of ['x', 'z'] as const) {
    const d = b[k] - a[k]
    if (!d) {
      if (Math.abs(a[k]) >= edge[k]) return true
      continue
    }
    const first = (-edge[k] - a[k]) / d,
      last = (edge[k] - a[k]) / d
    lo = Math.max(lo, Math.min(first, last))
    hi = Math.min(hi, Math.max(first, last))
  }
  return hi - lo <= 1e-7
}

export function route(start: Point, end: Point) {
  if (Math.abs(end.x) < edge.x && Math.abs(end.z) < edge.z) return []
  if (clear(start, end)) return [end]
  // A shortest detour around a rectangle needs at most two adjacent corners.
  let best: Point[] = [],
    score = Infinity
  for (const [i, a] of corners.entries()) {
    if (!clear(start, a)) continue
    for (const b of [a, corners[(i + 1) % 4], corners[(i + 3) % 4]]) {
      if (!clear(b, end)) continue
      const length = distance(start, a) + distance(a, b) + distance(b, end)
      if (length < score) {
        best = a === b ? [a, end] : [a, b, end]
        score = length
      }
    }
  }
  return best
}

export class Walking {
  positions: Positions = {}
  private paths = new Map<number, Point[]>()
  enter(seat: number) {
    const n = seat < 0 ? 16 - seat - 1 : seat
    const side = n % 2 ? 1 : -1
    const preferred =
      n < 8
        ? { x: side * (5.95 + Math.floor(n / 4) * 2.65), z: n % 4 < 2 ? 2.5 : -2.5 }
        : { x: side * (1.45 + Math.floor(((n - 8) % 8) / 2) * 2.82), z: n < 16 ? 5.85 : -5.85 }
    this.positions[seat] = preferred
  }
  leave(seat: number) {
    delete this.positions[seat]
    this.paths.delete(seat)
  }
  move(seat: number, raw: unknown) {
    const start = this.positions[seat],
      end = Walk.safeParse(raw)
    if (!start || !end.success) return
    const path = route(start, end.data)
    if (path.length) this.paths.set(seat, path)
  }
  step() {
    if (!this.paths.size) return false
    for (const [seat, path] of this.paths) {
      const from = this.positions[seat],
        to = path[0],
        length = distance(from, to)
      if (length <= 0.48) {
        this.positions[seat] = path.shift()!
        if (!path.length) this.paths.delete(seat)
      } else {
        this.positions[seat] = {
          x: from.x + ((to.x - from.x) * 0.48) / length,
          z: from.z + ((to.z - from.z) * 0.48) / length,
        }
      }
    }
    return true
  }
}
