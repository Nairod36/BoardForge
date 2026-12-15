import type {
  AstraGear,
  AstraZone,
  Clause,
  Entity,
  GameState,
  KeywordRule,
  KeywordTraits,
  TraitId,
  wordEvents,
  KeywordMemory,
} from '@tableverse/game-schema'
import { live, matches, piece, profile, tagged } from './geometry'

export type Context = {
  s: GameState
  self: Entity
  source?: Entity
  target?: Entity
  item?: AstraGear
  distance?: number
  zone?: number
  areas?: AstraZone[]
  terrain?: KeywordTraits
}
type EventId = (typeof wordEvents)[number]
export const cap = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v))

export const traitsOf = (s: GameState, e: Entity): KeywordTraits => ({
  ...profile(s.astra!.books, e).traits,
  ...piece(e).traits,
})
function memory(s: GameState, e: Entity): KeywordMemory {
  return (s.astra!.stats[e.id].memory ??= {})
}
export function fact(ctx: Context, key: string, on: Clause['on'] = 'self'): number {
  const { s, self, item, source = self, target } = ctx,
    e = on === 'self' ? self : on === 'source' ? source : target
  if (!e) return 0
  const a = s.astra!,
    p = profile(a.books, e),
    v = a.stats[e.id],
    m = v?.memory
  const flag = m?.flags?.find((f) => f.key === key)
  if (flag) return flag.value
  if (key.startsWith('area@')) return +!!ctx.areas?.some((z) => z.tags.includes(key.slice(5)))
  if (key.startsWith('@')) return +tagged(p, e, key.slice(1))
  if (key.startsWith('done.')) return m?.turn?.filter((x) => x === key.slice(5)).length ?? 0
  if (key.startsWith('phase.')) return m?.phase?.filter((x) => x === key.slice(6)).length ?? 0
  const gear = e === source ? item : undefined
  switch (key) {
    case 'STR02':
      return Math.ceil(s.turn / s.players.length)
    case 'STR04':
      return s.phase + 1
    case 'STR03':
      return s.turn
    case 'ETA01':
      return +!!m?.phase?.length
    case 'ETA03':
      return +!!m?.turn?.includes('ACT02')
    case 'ETA02':
      return +!!m?.turn?.includes('ACT01')
    case 'ETA06':
      return +(
        !!v?.status.some((x) => x.kind === 'hide') && !v?.status.some((x) => x.kind === 'reveal')
      )
    case 'ETA07':
      return +!!v?.status.some((x) => x.kind === 'reveal')
    case 'MES01':
      return ctx.distance ?? 0
    case 'half':
      return +(!!item && ctx.distance !== undefined && ctx.distance <= item.range / 2)
    case 'MES05':
      return +!!ctx.areas?.length
    case 'STA01':
      return p.speed
    case 'STA04':
      return e.components.Unit?.health ?? 0
    case 'STA07':
      return gear?.dice ?? 0
    case 'STA08':
      return gear?.range ?? 0
    case 'STA09':
      return gear?.threshold ?? 0
    case 'STA11':
      return gear?.traits?.STA11 ?? 0
    case 'STA12':
      return gear?.damage ?? 0
  }
  const k = key as TraitId
  const n = gear?.traits?.[k] ?? piece(e).traits?.[k] ?? p.traits?.[k] ?? ctx.terrain?.[k]
  if (n !== undefined) return n
  if (k === 'STA02' || k === 'STA03' || (k === 'STA10' && gear)) return 4
  if (k === 'STA06') return 1
  if (k === 'STA05') return 7
  return Math.max(0, ...(ctx.areas ?? []).map((z) => z.traits?.[k] ?? 0))
}
function test(ctx: Context, c: Clause) {
  if (c.on === 'target' && !ctx.target) return false
  const n = fact(ctx, c.key, c.on),
    x = c.value
  switch (c.op) {
    case 'yes':
      return !!n
    case 'no':
      return !n
    case '=':
      return n === x
    case '!=':
      return n !== x
    case '<':
      return n < x
    case '<=':
      return n <= x
    case '>':
      return n > x
    case '>=':
      return n >= x
  }
}
export function accepts(ctx: Context, r: KeywordRule) {
  if (!r.enabled) return false
  if (
    r.by !== 'all' &&
    !matches({ who: r.who, selector: r.by }, profile(ctx.s.astra!.books, ctx.self), ctx.self)
  )
    return false
  const any = (groups: Clause[][]) => groups.some((g) => g.every((c) => test(ctx, c)))
  return (!r.conditions.length || any(r.conditions)) && !any(r.except)
}
const rank = (r: KeywordRule) =>
  (r.by === 'object' ? 3 : r.by === 'profile' || r.by === 'tag' ? 2 : 1) * 1000 + r.priority
const order = (x: KeywordRule, y: KeywordRule) => rank(y) - rank(x)
function applicable(ctx: Context, key: string) {
  return (ctx.s.astra!.books.rules.language?.rules ?? [])
    .filter((r) => r.key === key && accepts(ctx, r))
    .sort(order)
}
export function gate(ctx: Context, key: string, defaultDeny = '') {
  const rule = applicable(ctx, key)
    .filter((r) => r.verb === 'EFF05' || r.verb === 'EFF06')
    .sort((a, b) => order(a, b) || Number(b.verb === 'EFF06') - Number(a.verb === 'EFF06'))[0]
  return !rule ? defaultDeny : rule.verb === 'EFF05' ? '' : rule.name + ' · ' + key
}
export function modified(ctx: Context, key: string, base: number, notes?: string[]) {
  let total = base
  for (const r of applicable(ctx, key)) {
    if (r.verb === 'EFF04') {
      notes?.push(r.name)
      return r.value
    }
    if (r.verb === 'EFF03') {
      total += r.value
      notes?.push(r.name)
    }
  }
  return total
}
export function verb(ctx: Context, key: string, op: 'EFF07' | 'EFF08') {
  return applicable(ctx, key).some((r) => r.verb === op)
}
export function repeatReason(ctx: Context, key: string) {
  const limit = ctx.s.astra!.books.rules.language?.repeat
  return limit && fact(ctx, 'phase.' + key) >= limit ? 'ETA09 · ' + key + ' · STR06 ' + limit : ''
}
export function remember(s: GameState, e: Entity, key: string) {
  if (!s.astra!.books.rules.language) return
  const m = memory(s, e)
  ;(m.phase ??= []).push(key)
  ;(m.turn ??= []).push(key)
}
export function expire(s: GameState, e: Entity, turn: boolean) {
  const v = s.astra!.stats[e.id],
    m = v.memory
  v.status = v.status.filter(
    (x) => x.source !== 'keyword-phase' && (!turn || x.source !== 'keyword-turn'),
  )
  if (!m) return
  delete m.phase
  delete m.advance
  delete m.triggered
  if (turn) {
    delete m.turn
    delete m.free
  }
  if (m.flags)
    m.flags = m.flags.filter(
      (f) => f.until === 'game' || f.until === 'zone' || (!turn && f.until === 'turn'),
    )
}
// Event handlers produce data, never dispatch another handler recursively.
export function fire(ctx: Context, at: EventId, trace: string[]) {
  const { s, self } = ctx
  const list = s.astra!.books.rules.language?.rules
  if (!list) return
  const applied = new Set<string>()
  for (const r of list.filter((r) => 'at' in r && r.at === at).sort(order)) {
    if (!('at' in r) || !accepts(ctx, r)) continue
    const e = r.to === 'self' ? self : r.to === 'source' ? (ctx.source ?? self) : ctx.target
    if (!e || !live(e)) continue
    const m = memory(s, e),
      v = s.astra!.stats[e.id],
      u = e.components.Unit!
    trace.push(r.name + ' · ' + r.verb + ' · ' + r.key)
    if (r.verb === 'EFF09') {
      u.health = Math.max(0, u.health - r.value)
      continue
    }
    if (r.verb === 'EFF10') {
      // A free movement can itself fire an after-move rule. Bound each trigger per phase.
      const id = list.indexOf(r)
      if (m.triggered?.includes(id)) continue
      ;(m.triggered ??= []).push(id)
      m.free = Math.max(m.free ?? 0, r.value)
      continue
    }
    const marker = e.id + '#' + r.key
    if (applied.has(marker)) continue
    applied.add(marker)
    if (r.key === 'ETA06' || r.key === 'ETA07') {
      const kind = r.key === 'ETA06' ? 'hide' : 'reveal'
      v.status = v.status.filter((x) => x.kind !== kind)
      if (r.verb === 'EFF01') {
        v.status = v.status.filter((x) => x.kind !== (kind === 'hide' ? 'reveal' : 'hide'))
        v.status.push({
          kind,
          amount: 1,
          left: 0,
          source: r.lifetime === 'zone' ? 'zone-' + ctx.zone : 'keyword-' + r.lifetime,
          name: r.name,
        })
        if (kind === 'hide') trace.push(r.name + ' → hide')
      }
      continue
    }
    m.flags = (m.flags ?? []).filter((f) => f.key !== r.key)
    if (m.flags.length < 64)
      m.flags.push({
        key: r.key,
        name: r.name,
        until: r.lifetime,
        ...(r.lifetime === 'zone' ? { zone: ctx.zone } : {}),
        value: r.verb === 'EFF02' ? 0 : r.value,
      })
  }
}
export function boundary(s: GameState, at: EventId) {
  if (!s.astra!.books.rules.language) return
  for (const e of s.entities)
    if (live(e) && (at === 'DCL02' || e.components.Ownership === s.active)) {
      fire({ s, self: e }, at, [])
    }
}

// A scout step happens before turn one. Passing forfeits all remaining steps for that seat.
export function beginScouts(s: GameState) {
  if (s.astra!.books.rules.language) {
    for (const self of s.entities.filter(live)) {
      const n = fact({ s, self }, 'CAP01')
      if (n) memory(s, self).free = n
    }
  }
  nextScout(s)
}
export function nextScout(s: GameState, pass = false) {
  const a = s.astra!
  if (pass)
    for (const e of s.entities)
      if (live(e) && e.components.Ownership === s.active && a.stats[e.id].memory)
        delete a.stats[e.id].memory!.free
  const seat = s.players.findIndex((_, i) =>
    s.entities.some((e) => live(e) && e.components.Ownership === i && a.stats[e.id].memory?.free),
  )
  if (seat >= 0) {
    a.scouting = true
    s.active = seat
  } else {
    delete a.scouting
    s.active = 0
    boundary(s, 'DCL14')
    boundary(s, 'DCL03')
  }
}
