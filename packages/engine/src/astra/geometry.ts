import type {
  Board,
  Entity,
  Vec,
  Astra,
  AstraProfile,
  GameState,
  AstraZone,
  AstraRule,
  Formation,
  gates,
} from '@tableverse/game-schema'
import { cell, gridDistance } from '@tableverse/shared'
export const piece = (e: Entity) => e.components.Astra!
export const profile = (a: Astra, e: Entity) =>
  a.army.profiles.find((p) => p.id === piece(e).profile)!
export const live = (e: Entity) => !!e.components.Unit?.health
type Grid = Pick<Board, 'cols' | 'grid'>
export const coord = (b: Grid, n: number) => ({
  i: n % b.cols,
  j: Math.floor(n / b.cols),
})
export const count = (b: Grid, n: number, k: number) =>
  gridDistance(b as Board, coord(b, n), coord(b, k))
export const center = (b: Board, n: number) => cell(b, n % b.cols, Math.floor(n / b.cols))
export const loc = (b: Board, n: number) => n % (b.cols * b.rows)
export const node = (b: Board, e: Entity) => piece(e).at + piece(e).level * b.cols * b.rows
export const radius = (a: Astra, e: Entity) => (profile(a, e).base * profile(a, e).scale) / 2
export function neighbours(b: Board, n: number) {
  const result: number[] = [],
    { i, j } = coord(b, n)
  for (let y = Math.max(0, j - 1); y <= Math.min(j + 1, b.rows - 1); y++)
    for (let x = Math.max(0, i - 1); x <= Math.min(i + 1, b.cols - 1); x++) {
      const k = y * b.cols + x
      if (count(b, n, k) === 1) result.push(k)
    }
  return result
}
export function offset(b: Board, n: number, from: number, to: number) {
  const a = coord(b, n),
    u = coord(b, from),
    v = coord(b, to),
    y = a.j + v.j - u.j
  const f = (j: number) => (b.grid === 'hex' ? Math.floor(j / 2) : 0)
  const x = a.i + v.i - u.i + f(y) - f(a.j) - f(v.j) + f(u.j)
  return x < 0 || y < 0 || x >= b.cols || y >= b.rows ? -1 : y * b.cols + x
}
export function within(b: Board, k: number, r: number) {
  const { i, j } = coord(b, k)
  // Distance from the centre to the first missing neighbour, in cell units.
  const margin = Math.min(i, j, b.cols - 1 - i, b.rows - 1 - j)
  if (margin === 0) return r <= 0.5
  if (b.grid === 'square') return r <= margin + 0.5
  const [x, , z] = center(b, k)
  for (let y = -1; y <= b.rows; y++) {
    for (const col of y === -1 || y === b.rows
      ? Array.from({ length: b.cols }, (_, i) => i)
      : [-1, b.cols]) {
      const px = (col - (b.cols - 1) / 2 + ((Math.abs(y) % 2) - 0.5) / 2) * b.cellSize,
        pz = (((y - (b.rows - 1) / 2) * Math.sqrt(3)) / 2) * b.cellSize
      if (Math.hypot(px - x, pz - z) < (r + 0.499) * b.cellSize) return false
    }
  }
  return true
}
export function footprint(b: Board, n: number, r: number) {
  // Circumferential overlap at a shared edge, measured in cell diameters.
  const points = [n],
    seen = new Set(points)
  for (const c of points)
    for (const k of neighbours(b, c))
      if (!seen.has(k)) {
        seen.add(k)
        const [x, , z] = center(b, n),
          [u, , v] = center(b, k)
        if (Math.hypot(x - u, z - v) / b.cellSize < r + 0.499) points.push(k)
      }
  return points
}
export function tagged(p: AstraProfile, e: Entity, tag: string) {
  return (
    p.tags.includes(tag) ||
    p.gear.some((item) => item.keyword === tag) ||
    !!piece(e).formationTags?.includes(tag)
  )
}
export function matches(r: Pick<AstraRule, 'selector' | 'who'>, p: AstraProfile, e: Entity) {
  return (
    !r.who ||
    (r.selector === 'profile'
      ? p.id === r.who
      : r.selector === 'object'
        ? r.who === e.id
        : tagged(p, e, r.who))
  )
}
export function contains(b: Grid, z: AstraZone, n: number) {
  return z.radius ? z.cells.some((k) => count(b, n, k) <= z.radius) : z.cells.includes(n)
}
export function applies(z: AstraZone, p: AstraProfile, e: Entity, phase: number) {
  return (
    (z.seat < 0 || z.seat === e.components.Ownership) &&
    (z.phase < 0 || z.phase === phase) &&
    (!z.keyword || tagged(p, e, z.keyword)) &&
    (!z.profile || z.profile === p.id)
  )
}
export function zones(b: Grid, s: GameState, e: Entity, n: number) {
  const a = s.astra!.books,
    p = profile(a, e)
  return a.field.zones.filter((z) => applies(z, p, e, s.phase) && contains(b, z, n))
}
export function denied(zones: AstraZone[], gate: (typeof gates)[number]) {
  const z = zones.find((z) => z.deny.includes(gate))
  return z ? z.name + ' · ' + gate : undefined
}
export function team(s: GameState, i: number, j: number) {
  return i === j || (!!s.players[i]?.team && s.players[i].team === s.players[j]?.team)
}
export function formation(s: GameState, e: Entity, g: Formation) {
  const a = s.astra!.books
  if (g === 'individual') return [e]
  if (a.mode !== 'wargame' || !piece(e)[g]) return []
  return [
    e,
    ...s.entities.filter(
      (o) =>
        o !== e &&
        live(o) &&
        o.components.Ownership === e.components.Ownership &&
        piece(e)[g] === piece(o)[g],
    ),
  ]
}
export function actionCost(
  s: GameState,
  e: Entity,
  g: Formation,
  kind: 'attack' | 'move' | 'open' | 'ability',
) {
  const { books: a, stats } = s.astra!,
    ph = a.rules.phases[s.phase],
    v = stats[e.id]
  const price = ph[kind] ?? 1,
    left = Math.max(0, ph.individual - v.individual)
  let reason = ''
  if (!price) reason = 'Unavailable this phase'
  else if (!live(e) || v.status.some((x) => x.kind === 'stun')) reason = 'Inactive'
  else if (
    (g !== 'individual' && (!piece(e)[g] || a.mode !== 'wargame')) ||
    (a.mode === 'wargame' && a.army.activation !== 'choice' && a.army.activation !== g)
  )
    reason = 'Activation'
  else if ((g === 'individual' || ph.payEach) && left < price) reason = 'Individual limit'
  else
    for (const k of ['unit', 'squad'] as const)
      if (
        piece(e)[k] &&
        (g === k || (ph.capSingles && g === 'individual')) &&
        ph[k] - v[k] < price
      ) {
        reason = k === 'unit' ? 'Unit limit' : 'Squad limit'
        break
      }
  return {
    reason,
    price,
    left,
    unit: Math.max(0, ph.unit - v.unit),
    squad: Math.max(0, ph.squad - v.squad),
  }
}
export function geometry(b: Board, a: Astra, entities: Entity[]) {
  const supports = new Map<number, Entity>()
  for (const e of entities)
    if (['stairs', 'bridge'].includes(profile(a, e).role)) supports.set(piece(e).at, e)
  function surface(n: number) {
    const k = loc(b, n),
      e = supports.get(k),
      p = e && profile(a, e),
      point = center(b, k),
      deck = n !== k
    if (deck && (!p || p.role !== 'bridge')) return
    if (deck && p) point[1] += p.clear * p.scale * b.cellSize
    if (!deck && p?.role === 'bridge' && !p.under) return
    if (p?.role === 'stairs') point[1] += (p.clear * p.scale * b.cellSize) / 2
    return { point, p, deck, e }
  }
  return surface
}
// Clip the eye-to-eye segment to each raised tile's vertical prism. A hex is
// the intersection of three strips, a square of two. No camera ray is needed.
const hexAxes = [
  [1, 0],
  [0.5, Math.sqrt(3) / 2],
  [-0.5, Math.sqrt(3) / 2],
]
const squareAxes = [
  [1, 0],
  [0, 1],
]
export function terrainBlocks(b: Board, from: Vec, to: Vec) {
  const axes = b.grid === 'hex' ? hexAxes : squareAxes
  const half = b.cellSize / 2
  const dy = to[1] - from[1]
  return Object.entries(b.terrain).some(([key, { height }]) => {
    if (height <= Math.min(from[1], to[1])) return false
    const [i, j] = key.split(',').map(Number)
    const [x, , z] = cell(b, i, j)
    let lo = 0,
      hi = 1
    for (const [u, v] of axes) {
      const origin = (from[0] - x) * u + (from[2] - z) * v
      const delta = (to[0] - from[0]) * u + (to[2] - from[2]) * v
      if (Math.abs(delta) < 1e-8) {
        if (Math.abs(origin) > half) return false
        continue
      }
      const t1 = (-half - origin) / delta,
        t2 = (half - origin) / delta
      lo = Math.max(lo, Math.min(t1, t2))
      hi = Math.min(hi, Math.max(t1, t2))
      if (lo >= hi) return false
    }
    return from[1] + dy * (dy < 0 ? hi : lo) < height
  })
}
// Minimum distance from a swept disc to an oriented box or another base.
function dist(x: number, z: number, u: number, v: number) {
  const dx = u - x,
    dz = v - z,
    t = Math.min(1, Math.max(0, -(x * dx + z * dz) / (dx * dx + dz * dz || 1)))
  return Math.hypot(x + t * dx, z + t * dz)
}
function segmentBox(ax: number, az: number, bx: number, bz: number, w: number, d: number) {
  const clamp = (x: number, z: number) =>
    Math.hypot(Math.max(0, Math.abs(x) - w), Math.max(0, Math.abs(z) - d))
  let min = Math.min(clamp(ax, az), clamp(bx, bz))
  for (const x of [-w, w])
    for (const z of [-d, d]) {
      min = Math.min(min, dist(ax - x, az - z, bx - x, bz - z))
      const tx = (x - ax) / (bx - ax),
        tz = (z - az) / (bz - az)
      if (
        (tx >= 0 && tx <= 1 && Math.abs(az + tx * (bz - az)) <= d) ||
        (tz >= 0 && tz <= 1 && Math.abs(ax + tz * (bx - ax)) <= w)
      )
        return 0
    }
  return min
}
export function collision(
  b: Board,
  a: Astra,
  other: Entity,
  from: Vec,
  to: Vec,
  r: number,
  h: number,
) {
  const t = other.components.Transform,
    [x, y, z] = t.position,
    p = profile(a, other),
    s = p.scale * b.cellSize
  if (
    y + p.height * s <= Math.min(from[1], to[1]) + 0.001 ||
    Math.max(from[1], to[1]) + h * b.cellSize <= y + 0.001
  )
    return false
  const ax = from[0] - x,
    az = from[2] - z,
    bx = to[0] - x,
    bz = to[2] - z
  if (p.role === 'figure')
    return live(other) && dist(ax, az, bx, bz) < (r + radius(a, other)) * b.cellSize - 0.001
  if (
    (['prop', 'stairs', 'bridge'].includes(p.role) &&
      !(piece(other).traits?.TER01 ?? p.traits?.TER01)) ||
    (p.role === 'door' && piece(other).open)
  )
    return false
  const theta = (t.rotation[1] * Math.PI) / 180,
    c = Math.cos(theta),
    v = Math.sin(theta)
  return (
    segmentBox(
      ax * c - az * v,
      ax * v + az * c,
      bx * c - bz * v,
      bx * v + bz * c,
      (p.width * s * piece(other).span) / 2,
      (p.depth * s) / 2,
    ) < Math.max(0.001, r * b.cellSize - 0.001)
  )
}
