import type { Board, Entity, GameState, KeywordTraits, AstraZone } from '@tableverse/game-schema'
import {
  applies,
  contains,
  footprint,
  piece,
  profile,
  radius,
  count,
  center,
  team,
} from './geometry'
import { traitsOf, fact, gate, modified } from './language'

export function land(s: GameState, e: Entity) {
  const a = s.astra!.books,
    p = profile(a, e)
  const list = a.field.zones.filter((z) => applies(z, p, e, s.phase))
  for (const o of s.entities) {
    if (o.components.Unit || piece(o).open) continue
    const model = profile(a, o)
    if (!piece(o).traits && !model.traits) continue
    const traits = traitsOf(s, o)
    if (!Object.keys(traits).length) continue
    list.push({
      name: o.name,
      traits,
      tags: model.tags,
      cells: [piece(o).at],
      radius: 0,
      cost: 1,
      cover: 0,
      seat: -1,
      phase: -1,
      profile: '',
      keyword: '',
      deny: [],
      color: '#000000',
    })
  }
  return list
}
export function occupied(b: Board, s: GameState, e: Entity, k = piece(e).at) {
  const a = s.astra!.books
  return footprint(b, k, Math.max(0, radius(a, e) - a.rules.tolerance))
}
export function inside(b: Board, cells: number[], z: AstraZone) {
  return cells.some((k) => contains(b, z, k))
}
export function ground(
  s: GameState,
  e: Entity,
  areas: AstraZone[],
  cells: number[],
  deploy: boolean,
  home: boolean,
) {
  const ctx = { s, self: e, areas }
  const flying = !!fact(ctx, 'PRO04'),
    size = fact(ctx, 'PRO06') || cells.length
  let reason = '',
    stop = '',
    price = 1
  for (const z of areas) {
    const t = z.traits ?? {}
    const why = (k: string) => z.name + ' · ' + k
    if (t.TER01) {
      if (flying && !deploy) stop = why('TER01')
      else return { reason: why('TER01'), stop, cost: 1 }
    }
    if (t.TER06) stop = why('TER06')
    if (t.TER07 && size > t.TER07) {
      if (flying && !deploy) stop = why('TER07')
      else reason = why('TER07') + ' · PRO06 ' + size
    }
    if (t.TER03 && !flying && !fact(ctx, 'PRO01')) reason = why('TER03')
    if (t.TER04 && !flying && fact(ctx, 'PRO02')) reason = why('TER04')
    const low = t.TER04 && fact(ctx, 'PRO01') && !flying ? 1 : 0
    price = Math.max(price, (t.TER05 ?? z.cost) + low)
  }
  if (!home || deploy) reason = gate(ctx, deploy ? 'ACT09' : 'DCL05', reason)
  if (!stop.includes('TER01') && !stop.includes('TER07')) stop = gate(ctx, 'DCL07', stop)
  const cost = flying ? 1 : Math.min(48, Math.max(1, modified(ctx, 'TER05', price)))
  return { reason, stop, cost }
}
export function sight(b: Board, s: GameState, e: Entity, t: Entity) {
  const list = land(s, t),
    src = occupied(b, s, e),
    dst = occupied(b, s, t)
  const [x, , z] = center(b, piece(e).at),
    [u, , v] = center(b, piece(t).at)
  const line = [...new Set(list.flatMap((a) => a.cells))]
  // Include cells covered by a radius, even if its centre is off the ray.
  const check = (k: number) => {
    const [px, , pz] = center(b, k)
    const l = ((px - x) * (u - x) + (pz - z) * (v - z)) / ((u - x) ** 2 + (v - z) ** 2 || 1)
    return l > 0 && l < 1 && Math.hypot(x + (u - x) * l - px, z + (v - z) * l) <= b.cellSize * 0.501
  }
  const through = line.filter(check),
    cover: number[] = [],
    areas: AstraZone[] = []
  let reason = ''
  for (const area of list) {
    const tags = area.traits
    const inTarget = inside(b, dst, area),
      inSource = inside(b, src, area)
    if (inTarget) areas.push(area)
    if (!tags && !area.cover) continue
    const across = area.radius
      ? Array.from({ length: b.cols * b.rows }, (_, i) => i).some(
          (k) => contains(b, area, k) && check(k),
        )
      : area.cells.some((k) => through.includes(k))
    if (across && tags?.TER09) reason = area.name + ' · TER09'
    if (across && tags?.TER10 && !inTarget && !inSource) reason = area.name + ' · TER10'
    if (inTarget || (across && !inSource)) cover.push(tags?.TER11 ?? area.cover)
  }
  return {
    areas,
    reason,
    cover:
      s.astra!.books.rules.language?.cover === 'sum'
        ? cover.reduce((p, q) => p + q, 0)
        : Math.max(0, ...cover),
  }
}
export function reveal(s: GameState, e: Entity) {
  const v = s.astra!.stats[e.id]
  if (!v.status.some((x) => x.source.startsWith('conceal-') && x.kind === 'hide')) return
  v.status = v.status.filter((x) => !x.source.startsWith('conceal-'))
  v.status.push({ kind: 'reveal', left: 0, amount: 1, name: 'ETA07', source: 'conceal-public' })
}
export function proximity(s: GameState) {
  const grid = { cols: s.astra!.cols, grid: s.astra!.hex ? ('hex' as const) : ('square' as const) }
  for (const e of s.entities) {
    if (!e.components.Unit || !e.components.Unit.health) continue
    const h = s.astra!.stats[e.id].status.filter(
      (x) => x.source.startsWith('conceal-') && x.kind === 'hide',
    )
    if (!h.length) continue
    if (
      s.entities.some(
        (o) =>
          o.components.Unit?.health &&
          !team(s, e.components.Ownership!, o.components.Ownership!) &&
          count(grid, piece(o).at, piece(e).at) <= Math.max(...h.map((x) => x.amount)),
      )
    )
      reveal(s, e)
  }
}
