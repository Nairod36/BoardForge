import {
  Walk,
  distance,
  desks,
  insideDesk,
  type LayoutSize,
  type Desk,
  type Point,
  type Positions,
} from '@tableverse/game-schema'

// Intersect a segment with the open interior of a tabletop. Travelling along an edge is legal.
function clear(a: Point, b: Point, d: Desk) {
  let lo = 0,
    hi = 1
  for (const k of ['x', 'z'] as const) {
    const v = b[k] - a[k],
      edge = k === 'x' ? d.xEdge : d.zEdge
    if (!v) {
      if (Math.abs(a[k] - d[k]) >= edge - 1e-6) return true
      continue
    }
    const first = (d[k] - edge - a[k]) / v,
      last = (d[k] + edge - a[k]) / v
    lo = Math.max(lo, Math.min(first, last))
    hi = Math.min(hi, Math.max(first, last))
  }
  return hi - lo < 1e-6
}

// Dijkstra on a small visibility graph, at most 14 vertices including the two endpoints.
export function route(start: Point, end: Point, tables = desks()) {
  if (tables.some((d) => insideDesk(end, d))) return []
  const visible = (a: Point, b: Point) => tables.every((d) => clear(a, b, d))
  if (visible(start, end)) return [end]
  const nodes = [
    start,
    end,
    ...tables.flatMap((d) =>
      [-1, 1].flatMap((i) => [-1, 1].map((j) => ({ x: d.x + i * d.xEdge, z: d.z + j * d.zEdge }))),
    ),
  ]
  const cost = nodes.map(() => Infinity),
    prev = nodes.map(() => -1),
    seen = new Set<number>()
  cost[0] = 0
  while (seen.size < nodes.length) {
    let i = -1
    for (let n = 0; n < nodes.length; n++) if (!seen.has(n) && (i < 0 || cost[n] < cost[i])) i = n
    if (i < 0 || !isFinite(cost[i])) return []
    if (i === 1) {
      const path: Point[] = []
      for (let j = 1; j > 0; j = prev[j]) path.unshift(nodes[j])
      return path
    }
    seen.add(i)
    for (let j = 0; j < nodes.length; j++) {
      if (seen.has(j)) continue
      const next = cost[i] + distance(nodes[i], nodes[j])
      if (next < cost[j] && visible(nodes[i], nodes[j])) {
        cost[j] = next
        prev[j] = i
      }
    }
  }
  return []
}

export class Walking {
  positions: Positions = {}
  private paths = new Map<number, Point[]>()
  readonly tables: Desk[]
  constructor(size: LayoutSize = 1) {
    this.tables = desks(size)
  }
  enter(seat: number) {
    const n = seat < 0 ? 16 - seat - 1 : seat,
      side = n % 2 ? 1 : -1
    this.positions[seat] =
      this.tables.length > 1
        ? {
            x:
              side *
              (this.tables.length === 3 && n < 8
                ? [5.15, 8.2, 10.9, 1.65][Math.floor(n / 2)]
                : 1.35 + Math.floor((n % 8) / 2) * 2.92),
            z: n < 8 ? (this.tables.length === 3 && n < 6 ? 6.76 : 7.56) : n < 16 ? -6.87 : 0.55,
          }
        : n < 8
          ? { x: side * (5.95 + Math.floor(n / 4) * 2.65), z: n % 4 < 2 ? 2.5 : -2.5 }
          : { x: side * (1.45 + Math.floor(((n - 8) % 8) / 2) * 2.82), z: n < 16 ? 5.85 : -5.85 }
    const p = this.positions[seat]
    if (this.tables.some((d) => insideDesk(p, d))) p.z = this.tables.length === 2 ? 4.6 : 1.16
  }
  leave(seat: number) {
    delete this.positions[seat]
    this.paths.delete(seat)
  }
  move(seat: number, raw: unknown) {
    const start = this.positions[seat],
      end = Walk.safeParse(raw)
    if (!start || !end.success) return false
    const path = route(start, end.data, this.tables)
    if (path.length) this.paths.set(seat, path)
    return !!path.length
  }
  step(speed = 0.48) {
    if (!this.paths.size) return false
    for (const [seat, path] of this.paths) {
      const from = this.positions[seat],
        to = path[0],
        length = distance(from, to)
      if (length <= speed) {
        this.positions[seat] = path.shift()!
        if (!path.length) this.paths.delete(seat)
      } else
        this.positions[seat] = {
          x: from.x + ((to.x - from.x) * speed) / length,
          z: from.z + ((to.z - from.z) * speed) / length,
        }
    }
    return true
  }
}
