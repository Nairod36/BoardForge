import {
  Walk,
  advanceWalker,
  direction,
  tickSeconds,
  walkSpeed,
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
  private directions = new Map<number, { vector: Point; until: number; started: boolean }>()
  private dirty = false
  readonly tables: Desk[]
  drive(seat: number, raw: unknown, now = Date.now()) {
    if (!this.positions[seat]) return false
    const held = this.directions.get(seat)
    if (raw === null) {
      // Preserve a quick tap even if keydown and keyup fall in the same tick.
      if (held) held.until = 0
      return false
    }
    const parsed = direction.safeParse(raw)
    if (!parsed.success) return false
    const { x, z } = parsed.data,
      length = Math.hypot(x, z)
    const vector = { x: x / length, z: z / length }
    if (held && held.until && held.vector.x === vector.x && held.vector.z === vector.z) {
      held.until = now + 1000
      return false
    }
    this.paths.delete(seat)
    this.directions.set(seat, {
      vector,
      until: now + 1000,
      started: false,
    })
    return true
  }
  private cancel(seat: number) {
    this.directions.delete(seat)
    const p = this.positions[seat]
    if (p?.velocity) {
      this.positions[seat] = { x: p.x, z: p.z }
      this.dirty = true
    }
  }
  constructor(size: LayoutSize = 1, points?: Point[]) {
    this.tables = desks(size, points)
  }
  enter(seat: number) {
    const n = seat < 0 ? 16 - seat - 1 : seat,
      side = n % 2 ? 1 : -1
    const pair = Math.floor((n % 8) / 2)
    // Keep both entrances and the aisle between the lower and upper tables clear.
    if (this.tables.length === 1 && n < 8) {
      this.positions[seat] = { x: side * (8 + Math.floor(n / 4) * 3), z: n % 4 < 2 ? 2.25 : -2.25 }
    } else {
      const row = this.tables.length === 3 ? [6.65, 9.6, 12.55, 15.5] : [1.65, 5.4, 9.15, 12.9]
      this.positions[seat] = { x: side * row[pair], z: n < 8 ? 8.6 : n < 16 ? -9 : 10.85 }
    }
    if (this.tables.some((d) => insideDesk(this.positions[seat], d))) {
      this.positions[seat] = { x: side * (1 + pair * 4), z: n < 8 ? 11.8 : -11.8 }
    }
  }
  leave(seat: number) {
    this.cancel(seat)
    delete this.positions[seat]
    this.paths.delete(seat)
  }
  move(seat: number, raw: unknown) {
    const start = this.positions[seat],
      end = Walk.safeParse(raw)
    if (!start || !end.success) return false
    const path = route(start, end.data, this.tables)
    if (path.length) {
      this.cancel(seat)
      this.paths.set(seat, path)
    }
    return !!path.length
  }
  step(speed = tickSeconds * walkSpeed, now = Date.now()) {
    for (const [seat, held] of this.directions) {
      const from = this.positions[seat]
      if (held.until <= now && (held.started || held.until !== 0)) {
        this.cancel(seat)
        continue
      }
      held.started = true
      const next = advanceWalker(
        from,
        { x: speed * held.vector.x, z: speed * held.vector.z },
        this.tables,
      )
      const dx = next.x - from.x,
        dz = next.z - from.z
      if (dx || dz || from.velocity) {
        this.positions[seat] =
          dx || dz ? { ...next, velocity: { x: dx / tickSeconds, z: dz / tickSeconds } } : next
        this.dirty = true
      }
      if (held.until === 0) this.cancel(seat)
    }
    const changed = this.dirty
    this.dirty = false
    if (!this.paths.size) return changed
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
