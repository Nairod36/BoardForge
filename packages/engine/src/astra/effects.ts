import type {
  Astra,
  Board,
  Entity,
  GameState,
  AstraRule,
  AstraZone,
  GameDefinition,
} from '@tableverse/game-schema'
import {
  geometry,
  node,
  applies,
  contains,
  count,
  live,
  matches,
  piece,
  profile,
  team,
} from './geometry'
import { boundary, fire, fact, beginScouts } from './language'
import { land, inside, occupied, proximity } from './land'
export const gridOf = (s: GameState) => ({
  cols: s.astra!.cols,
  grid: s.astra!.hex ? ('hex' as const) : ('square' as const),
})
export function astraVisible(s: GameState, e: Entity, seat: number) {
  const { books: a, stats } = s.astra!,
    owner = e.components.Ownership
  // Start zones can conceal units. Reveal the two layouts together, after entry effects.
  if (s.astra!.deployment && owner !== undefined) return seat === owner
  if (
    owner === undefined ||
    seat === owner ||
    (a.rules.allies && team(s, seat, owner)) ||
    (seat < 0 && a.rules.spectators === 'all')
  )
    return true
  const status = stats[e.id]?.status ?? []
  if (!status.some((x) => x.kind === 'hide') || status.some((x) => x.kind === 'reveal')) return true
  if (status.some((v) => v.source.startsWith('conceal-') && v.kind === 'hide')) return false
  return (
    seat >= 0 &&
    a.rules.reveal > 0 &&
    s.entities.some(
      (o) =>
        o.components.Ownership === seat &&
        live(o) &&
        count(gridOf(s), piece(e).at, piece(o).at) <= a.rules.reveal,
    )
  )
}
export function ordered(a: Astra) {
  return a.rules.rules.slice().sort((x, y) => y.priority - x.priority)
}
export function resolve(
  s: GameState,
  e: Entity,
  when: AstraRule['when'],
  trace: string[],
  tags: string[] = [],
  source = '',
  only?: AstraRule,
) {
  const { books: a, stats } = s.astra!,
    p = profile(a, e),
    v = stats[e.id]
  if (!v || !e.components.Unit) return
  for (const r of ordered(a)) {
    if (only && r !== only) continue
    if (r.when !== when || (r.where && !tags.includes(r.where)) || !matches(r, p, e)) continue
    trace.push(when + ' · ' + r.name + ' → ' + r.effect)
    const unit = e.components.Unit
    if (r.effect === 'heal') unit.health = Math.min(p.health, unit.health + r.amount)
    else if (r.effect === 'harm') unit.health = Math.max(0, unit.health - r.amount)
    else if (r.effect === 'remove') v.status = []
    else {
      const status = v.status.find(
        (x) => x.kind === r.effect && x.name === r.name && x.source === source,
      )
      if (status) {
        status.left = r.duration
        status.amount = r.stack ? Math.min(100, status.amount + r.amount) : r.amount
      } else if (v.status.length < 64)
        v.status.push({
          kind: r.effect,
          amount: r.amount,
          name: r.name,
          source,
          left: r.duration,
        })
    }
  }
}
function change(
  s: GameState,
  e: Entity,
  z: AstraZone,
  i: number,
  when: 'enter' | 'pass' | 'leave',
  trace: string[],
) {
  const source = 'zone-' + i,
    v = s.astra!.stats[e.id]
  if (z.traits?.TER12 !== undefined) {
    const id = 'conceal-' + i
    if (when === 'enter') {
      v.status = v.status.filter((x) => x.source !== id && x.source !== 'conceal-public')
      v.status.push({
        kind: 'hide',
        left: 0,
        name: z.name + ' · TER12',
        amount: z.traits.TER12,
        source: id,
      })
      trace.push(z.name + ' → hide')
    } else if (when === 'leave') v.status = v.status.filter((x) => x.source !== id)
  }
  if (when === 'leave' && v.memory?.flags)
    v.memory.flags = v.memory.flags.filter((f) => f.zone !== i)
  if (when === 'leave') v.status = v.status.filter((x) => x.source !== source || x.left !== 0)
  if (when === 'enter') fire({ s, self: e, areas: [z], zone: i }, 'DCL05', trace)
  trace.push(when + ' · ' + z.name)
  resolve(s, e, when, trace, z.tags, when === 'leave' ? '' : source)
}
export function traverse(s: GameState, e: Entity, cells: number[], trace: string[], b?: Board) {
  if (b) {
    const list = land(s, e),
      steps = cells.map((n) => occupied(b, s, e, n)),
      visited = new Set<number>()
    for (let k = 1; k < steps.length; k++) {
      list.forEach((z) => {
        const i = s.astra!.books.field.zones.indexOf(z)
        const index = i < 0 ? 48 + list.indexOf(z) : i
        const now = inside(b, steps[k], z),
          prev = inside(b, steps[k - 1], z),
          ctx = { s, self: e, areas: [z], zone: index }
        if (!prev && now) change(s, e, z, index, 'enter', trace)
        const crossing =
          now &&
          k < steps.length - 1 &&
          (s.astra!.books.rules.language
            ? steps.slice(k + 1).some((step) => !inside(b, step, z))
            : true)
        if (crossing && !visited.has(index)) {
          visited.add(index)
          change(s, e, z, index, 'pass', trace)
          fire(ctx, 'DCL06', trace)
          if (z.traits?.TER08 && !fact(ctx, 'PRO04')) {
            s.seed = (Math.imul(1664525, s.seed) + 1013904223) >>> 0
            const die = 1 + Math.floor((s.seed / 4294967296) * 6)
            trace.push(z.name + ' · TER08 · d6 ' + die)
            if (die === 1) e.components.Unit!.health = Math.max(0, e.components.Unit!.health - 1)
          }
        }
        if (prev && !now) change(s, e, z, index, 'leave', trace)
      })
    }
    fire({ s, self: e, areas: list.filter((z) => inside(b, steps.at(-1)!, z)) }, 'DCL07', trace)
    return
  }
  const a = s.astra!.books,
    p = profile(a, e),
    grid = gridOf(s)
  const visit = new Set<number>()
  for (let k = 1; k < cells.length; k++) {
    a.field.zones.forEach((z, i) => {
      if (!applies(z, p, e, s.phase)) return
      const prev = contains(grid, z, cells[k - 1]),
        now = contains(grid, z, cells[k])
      if (!prev && now) change(s, e, z, i, 'enter', trace)
      if (now && k < cells.length - 1 && !visit.has(i)) {
        visit.add(i)
        change(s, e, z, i, 'pass', trace)
      }
      if (prev && !now) {
        change(s, e, z, i, 'leave', trace)
        visit.delete(i)
      }
    })
  }
}
export function refreshPhase(s: GameState, prev: number, b?: Board) {
  const a = s.astra!.books,
    grid = gridOf(s)
  for (const e of s.entities.filter(live)) {
    const p = profile(a, e)
    const cells = b ? occupied(b, s, e) : [piece(e).at]
    a.field.zones.forEach((z, i) => {
      if (!cells.some((n) => contains(grid, z, n))) return
      const was = prev !== -1 && applies(z, p, e, prev),
        now = applies(z, p, e, s.phase)
      if (was !== now) change(s, e, z, i, now ? 'enter' : 'leave', [])
    })
    if (prev === -1 && b)
      land(s, e).forEach((z, i) => {
        if (!a.field.zones.includes(z) && inside(b, cells, z)) change(s, e, z, 48 + i, 'enter', [])
      })
  }
}
export function setup(s: GameState, d: GameDefinition) {
  const books = d.settings.astra!
  s.astra = {
    books,
    cols: d.board.cols,
    hex: d.board.grid === 'hex',
    stats: {},
  }
  const surface = geometry(d.board, books, s.entities)
  s.phases = books.rules.phases.map((p) => p.name)
  for (const e of s.entities) {
    const c = e.components,
      p = profile(books, e)
    if (p.role === 'figure') {
      const top = surface(node(d.board, e))
      if (top) c.Transform.position = top.point
      c.Unit = {
        health: p.health,
        maxHealth: p.health,
        power: 1,
        range: 1,
        steps: Math.min(8, p.speed),
        threshold: 4,
      }
      s.astra.stats[e.id] = { individual: 0, unit: 0, squad: 0, status: [] }
    } else delete c.Unit
  }
  if (!books.field.starts) beginBattle(s, d.board)
}

export function beginBattle(s: GameState, b: Board) {
  refreshPhase(s, -1, b)
  boundary(s, 'DCL02')
  beginScouts(s)
  proximity(s)
}
