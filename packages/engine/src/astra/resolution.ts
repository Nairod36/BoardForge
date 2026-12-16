import type {
  Allocation,
  AstraGear,
  Board,
  Entity,
  GameEvent,
  GameState,
} from '@tableverse/game-schema'
import { formation, live, piece, profile } from './geometry'
import { fact, fire, gate, modified, verb, cap, repeatReason, type Context } from './language'
import { sight } from './land'

export function woundThreshold(strength: number, toughness: number) {
  return strength >= 2 * toughness
    ? 2
    : strength > toughness
      ? 3
      : strength === toughness
        ? 4
        : strength * 2 <= toughness
          ? 6
          : 5
}
const get = (s: GameState, id: string) => s.entities.find((o) => o.id === id)!
const limit = (s: GameState, n: number) =>
  s.astra!.books.rules.language?.hitCap === 'all' ? cap(n, -1, 1) : n
function unit(s: GameState, t: Entity) {
  const members = piece(t).unit ? formation(s, t, 'unit') : [t]
  return members.filter((e) => live(e) && (e === t || !fact({ s, self: e }, 'ETA06')))
}
export function dominant(s: GameState, t: Entity) {
  const counts = new Map<number, number>()
  let command = 12
  for (const e of unit(s, t)) {
    const ctx = { s, self: e }
    const n = Math.max(1, modified(ctx, 'STA02', fact(ctx, 'STA02') || 4))
    counts.set(n, (counts.get(n) ?? 0) + 1)
    command = Math.min(command, fact(ctx, 'STA05') || 7)
  }
  return { toughness: [...counts].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]?.[0] ?? 4, command }
}
export function savePlan(
  s: GameState,
  t: Entity,
  pen: number,
  cover: number,
  extra: number,
  source?: Entity,
) {
  const ctx = { s, self: t, target: t, source }
  const armor = modified(ctx, 'STA03', fact(ctx, 'STA03') || 4)
  const inv = fact(ctx, 'CAP06')
  const normal = armor - limit(s, cover - pen + extra)
  const threshold = Math.max(
    s.astra!.books.rules.language?.saveFloor === 'auto' ? 1 : 2,
    inv ? Math.min(inv, normal) : normal,
  )
  return { threshold, armor }
}
export function shotDenied(ctx: Context) {
  return (
    repeatReason(ctx, 'ACT05') || (fact(ctx, 'ETA03') && !fact(ctx, 'ARM02') ? 'ACT05 · ETA03' : '')
  )
}
export function shotPlan(
  b: Board,
  s: GameState,
  e: Entity,
  t: Entity,
  item: AstraGear,
  distance: number,
  bonus: number,
) {
  const view = sight(b, s, e, t)
  const ctx = { s, self: e, target: t, item, distance, areas: view.areas }
  const defend = { ...ctx, self: t, source: e }
  const why = gate(ctx, 'ACT05', shotDenied(ctx)) || gate(ctx, 'MES03', view.reason)
  const notes: string[] = []
  const range = cap(modified(ctx, 'STA08', item.range, notes), 0, 1000)
  const rapid = distance <= range / 2 ? fact(ctx, 'ARM01') : 0
  const heavy = !!fact(ctx, 'ARM03') && !!fact(ctx, 'ETA02')
  const stealth = !!fact(defend, 'CAP02')
  if (rapid) notes.push('ARM01')
  if (heavy) notes.push('ARM03 · ETA02')
  if (stealth) notes.push('CAP02')
  const dice = cap(modified(ctx, 'STA07', (item.dice + rapid) * (item.copies ?? 1), notes), 1, 72)
  const damage = cap(modified(ctx, 'STA12', item.damage, notes), 0, 24)
  const strength = cap(modified(ctx, 'STA10', fact(ctx, 'STA10') || 4, notes), 1, 48)
  const { toughness } = dominant(s, t)
  const cover = fact(ctx, 'ARM08') || verb(ctx, 'TER11', 'EFF08') ? 0 : view.cover
  const pen = verb(ctx, 'STA11', 'EFF08') ? 0 : fact(ctx, 'STA11')
  const saveBonus = modified(defend, 'JET03', 0, notes)
  const hit = cap(modified(ctx, 'JET01', bonus - Number(heavy) - Number(stealth), notes), -1, 1)
  const woundBonus = limit(s, modified(ctx, 'JET02', 0, notes))
  const save = savePlan(s, t, pen, cover, saveBonus, e)
  return {
    reason: why,
    notes,
    damage,
    range,
    dice,
    bonus: hit,
    pen,
    cover,
    saveBonus,
    save: save.threshold,
    wound: woundThreshold(strength, toughness),
    woundBonus,
    strength,
    toughness,
    autoHit: !!fact(ctx, 'ARM05') || verb(ctx, 'JET01', 'EFF07'),
    autoWound: verb(ctx, 'JET02', 'EFF07'),
    fatal: !!fact(ctx, 'ARM07'),
    retry: !!fact(ctx, 'JET06'),
    autoSave: verb(defend, 'JET03', 'EFF07'),
    ignore: verb(defend, 'STA12', 'EFF08'),
  }
}
function d6(s: GameState) {
  s.seed = (Math.imul(1664525, s.seed) + 1013904223) >>> 0
  return 1 + Math.floor((s.seed / 4294967296) * 6)
}
function roll(
  s: GameState,
  ev: GameEvent,
  e: Entity,
  id: string,
  total: number,
  threshold: number,
  bonus: number,
  auto = false,
  retry = false,
) {
  const ok = (x: number) =>
    id === 'JET01' ? x === 6 || (x !== 1 && x + bonus >= threshold) : x + bonus >= threshold
  if (!total) return { hits: 0, sixes: 0 }
  if (auto) {
    ev.trace.push(id + ' · EFF07 ×' + total)
    return { hits: total, sixes: 0 }
  }
  const values = Array.from({ length: total }, () => d6(s))
  if (retry)
    for (const [i, n] of values.entries())
      if (!ok(n)) {
        values[i] = d6(s)
        ev.trace.push('JET06 · ' + n + ' → ' + values[i])
      }
  const hits = values.filter(ok).length
  const sixes = values.filter((v) => v === 6 && ok(v)).length
  const color = id === 'JET01' ? '#bfa1ff' : id === 'JET02' ? '#ffbd71' : '#7adac3'
  const rolls = (ev.rolls ??= [])
  const prev = rolls.at(-1)
  if (
    prev &&
    prev.seat === e.components.Ownership &&
    prev.name === e.name &&
    prev.item === id &&
    prev.threshold === threshold &&
    prev.bonus === bonus
  ) {
    prev.values.push(...values)
    prev.hits += hits
  } else
    rolls.push({
      seat: e.components.Ownership,
      name: e.name,
      item: id,
      sides: 6,
      color,
      values,
      hits,
      threshold,
      bonus,
    })
  if (sixes && (id === 'JET01' || id === 'JET02')) ev.trace.push('JET04 · ' + id + ' ×' + sixes)
  return { hits, sixes }
}
export function resolveShot(
  s: GameState,
  ev: GameEvent,
  e: Entity,
  t: Entity,
  item: AstraGear,
  plan: ReturnType<typeof shotPlan>,
) {
  ev.trace.push(e.name + ' · ' + item.name, ...plan.notes)
  const first = roll(
    s,
    ev,
    e,
    'JET01',
    plan.dice,
    item.threshold,
    plan.bonus,
    plan.autoHit,
    plan.retry,
  )
  const direct = plan.fatal ? first.sixes : 0
  if (direct) ev.trace.push('ARM07 ×' + direct)
  const wounds =
    direct +
    roll(s, ev, e, 'JET02', first.hits - direct, plan.wound, plan.woundBonus, plan.autoWound).hits
  if (wounds) {
    const pending = (s.astra!.allocation ??= {
      attacker: s.active,
      target: t.id,
      source: e.id,
      pool: [],
    })
    pending.pool.push({
      source: e.id,
      damage: plan.damage,
      pen: plan.pen,
      cover: plan.cover,
      count: wounds,
      bonus: plan.saveBonus,
      ignore: plan.ignore,
      auto: plan.autoSave,
    })
  }
  return first.hits
}
export function candidates(s: GameState) {
  const pending = s.astra?.allocation
  if (!pending) return []
  const t = get(s, pending.target)
  if (!t) return []
  let members = unit(s, t)
  const ordinary = members.filter((e) => !fact({ s, self: e }, 'ENT11'))
  if (ordinary.length) members = ordinary
  const hurt = members.filter((e) => e.components.Unit!.health < profile(s.astra!.books, e).health)
  return hurt.length ? hurt : members
}
export function allocate(
  s: GameState,
  ev: GameEvent,
  involved: (e: Entity) => void,
  chosen?: string,
) {
  const a = s.astra!,
    pending = a.allocation
  if (!pending) return
  const target = get(s, pending.target)
  while (pending.pool.length) {
    const choices = candidates(s)
    if (!choices.length) break
    if (!chosen && choices.length > 1) {
      s.active = target.components.Ownership!
      ev.trace.push('REG01')
      return
    }
    const e = chosen ? choices.find((m) => m.id === chosen) : choices[0]
    if (!e) throw Error('REG01')
    chosen = undefined
    const batch = pending.pool[0],
      source = get(s, batch.source)
    involved(e)
    involved(source)
    const { threshold } = savePlan(s, e, batch.pen, batch.cover, batch.bonus, source)
    const saved = roll(s, ev, e, 'JET03', 1, threshold, 0, batch.auto || threshold <= 1).hits
    if (!saved) {
      const u = e.components.Unit!,
        initial = u.health
      const ctx = { s, self: e, target: e, source }
      fire(ctx, 'DCL09', ev.trace)
      const resist = fact(ctx, 'CAP05')
      const amount = batch.ignore ? 0 : batch.damage
      const blocked = resist ? roll(s, ev, e, 'CAP05', amount, resist, 0).hits : 0
      u.health = Math.max(0, u.health - amount + blocked)
      ev.trace.push(e.name + ' · STA12 · −' + (initial - u.health) + ' ♥')
      if (initial && !u.health)
        s.players[pending.attacker].points += a.books.rules.eliminationPoints ?? 1
    }
    if (!--batch.count) pending.pool.shift()
  }
  s.active = pending.attacker
  delete a.allocation
}
