import type {
  AstraAction,
  Board,
  Entity,
  Formation,
  GameAction,
  GameEvent,
  GameState,
  Vec,
} from '@tableverse/game-schema'
import {
  actionCost,
  matches,
  footprint,
  radius,
  collision,
  count,
  denied,
  formation,
  live,
  loc,
  offset,
  piece,
  profile,
  team,
  terrainBlocks,
  zones,
} from './geometry'
import { routes } from './routes'
import { awardObjectives, finish } from './objectives'
import { astraVisible, refreshPhase, resolve, traverse } from './effects'

function spend(s: GameState, who: Entity[], group: Formation, price: number) {
  const { stats, books } = s.astra!,
    ph = books.rules.phases[s.phase]
  if (group === 'individual' || ph.payEach) for (const e of who) stats[e.id].individual += price
  for (const k of ['unit', 'squad'] as const)
    if (group === k || (group === 'individual' && ph.capSingles)) {
      const lead = who[0],
        name = piece(lead)[k]
      if (name)
        for (const e of s.entities)
          if (
            stats[e.id] &&
            e.components.Ownership === lead.components.Ownership &&
            piece(e)[k] === name
          )
            stats[e.id][k] += price
    }
}
export function interaction(b: Board, s: GameState, e: Entity, t: Entity, g: Formation) {
  const a = s.astra!.books,
    ph = actionCost(s, e, g, 'open')
  return (
    ph.reason ||
    (profile(a, t).role !== 'door' || piece(t).open
      ? 'Unavailable'
      : count(b, piece(e).at, piece(t).at) !== 1
        ? 'Adjacent only'
        : (denied([...zones(b, s, e, piece(e).at), ...zones(b, s, e, piece(t).at)], 'interact') ??
          ''))
  )
}
// An activated rule applies to the participating figures themselves.
export function abilityPlan(b: Board, s: GameState, lead: Entity, g: Formation, index: number) {
  const a = s.astra!.books,
    rule = a.rules.rules[index]
  if (!rule || rule.when !== 'ability') return []
  const members = formation(s, lead, g)
  if (members.length > a.army.maxMembers) return []
  return members.map((e) => {
    const p = profile(a, e),
      local = zones(b, s, e, piece(e).at)
    const tags = local.flatMap((z) => z.tags)
    const cost = actionCost(s, e, g, 'ability')
    const reason = !matches(rule, p, e)
      ? 'Profile'
      : cost.reason ||
        (s.astra!.stats[e.id].abilities?.includes(index)
          ? 'Already used'
          : count(b, piece(e).at, piece(lead).at) > a.army.cohesion
            ? 'Cohesion'
            : rule.where && !tags.includes(rule.where)
              ? 'Outside zone'
              : rule.effect === 'heal' && e.components.Unit!.health >= p.health
                ? 'Full health'
                : (denied(local, 'interact') ?? ''))
    return { e, tags, reason }
  })
}
export function rangeBetween(b: Board, s: GameState, e: Entity, t: Entity) {
  const a = s.astra!.books
  if (a.rules.distance === 'cm') {
    const [x, , z] = e.components.Transform.position,
      [u, , v] = t.components.Transform.position
    const radii = a.rules.fromBases ? radius(a, e) + radius(a, t) : 0
    return Math.max(0, Math.hypot(x - u, z - v) / b.cellSize - radii) * (b.cmPerCell ?? 2.54)
  }
  if (!a.rules.fromBases) return count(b, piece(e).at, piece(t).at)
  const occupied = (o: Entity) =>
    footprint(b, piece(o).at, Math.max(0, radius(a, o) - a.rules.tolerance))
  const target = occupied(t)
  let min = Infinity
  for (const n of occupied(e)) for (const m of target) min = Math.min(min, count(b, n, m))
  return min
}
export function volley(
  b: Board,
  s: GameState,
  lead: Entity,
  target: Entity,
  group: Formation = 'individual',
  gear: AstraAction['gear'] = {},
) {
  const a = s.astra!.books,
    { stats } = s.astra!,
    owner = lead.components.Ownership!,
    members = formation(s, lead, group)
  const valid =
    live(target) && astraVisible(s, target, owner) && !team(s, owner, target.components.Ownership!)
  if (!valid || members.length > a.army.maxMembers) return []
  return members.map((e) => {
    const p = profile(a, e),
      t = piece(target).at,
      z = footprint(b, t, Math.max(0, radius(a, target) - a.rules.tolerance)).flatMap((n) =>
        zones(b, s, target, n),
      ),
      price = actionCost(s, e, group, 'attack')
    const [x, y, w] = e.components.Transform.position,
      [u, v, j] = target.components.Transform.position
    const from: Vec = [x, y + p.height * p.scale * b.cellSize * 0.68, w]
    const to: Vec = [
      u,
      v + profile(a, target).height * profile(a, target).scale * b.cellSize * 0.68,
      j,
    ]
    const distance = rangeBetween(b, s, e, target)
    const ix = gear[e.id] ?? p.gear.findIndex((q) => q.range >= distance)
    const item = p.gear[ix] ?? p.gear[0]
    const reason =
      price.reason ||
      (count(b, piece(e).at, piece(lead).at) > a.army.cohesion
        ? 'Cohesion'
        : gear[e.id] !== undefined && !p.gear[ix]
          ? 'Equipment'
          : item.range < distance
            ? 'Range'
            : (denied(zones(b, s, e, piece(e).at), 'interact') ??
              (a.rules.blockSight &&
              (terrainBlocks(b, from, to) ||
                s.entities.some((o) => !o.components.Unit && collision(b, a, o, from, to, 0, 0)))
                ? 'Line of sight'
                : '')))
    const bonus =
      item.bonus +
      stats[e.id].status.reduce((sum, x) => sum + (x.kind === 'inspire' ? x.amount : 0), 0) -
      Math.max(0, ...z.map((z) => z.cover))
    return { e, item, reason, bonus, distance, index: Math.max(0, ix) }
  })
}
export function playAstra(b: Board, prev: GameState, a: GameAction, actor: number) {
  if (prev.winner !== null || actor !== prev.active || !prev.players[actor]) throw Error('Inactive')
  const s = structuredClone(prev),
    { books, stats } = s.astra!,
    phase = books.rules.phases[s.phase]
  const ev: GameEvent = {
    type: a.type,
    revision: s.revision + 1,
    player: actor,
    message: '',
    trace: [],
  }
  const participants = new Set<string>(),
    involved = (e: Entity) => participants.add(e.id)
  if (a.type === 'phase' || a.type === 'end') {
    const before = s.phase
    if (a.type === 'phase') {
      if (s.phase + 1 >= s.phases.length) throw Error('Last phase')
      s.phase++
    } else {
      for (const e of s.entities)
        if (e.components.Ownership === actor && stats[e.id]) {
          const v = stats[e.id]
          delete v.abilities
          v.status = v.status.filter((x) => !x.left || --x.left > 0)
        }
      for (let k = 0; k < s.players.length; k++) {
        s.active = (s.active + 1) % s.players.length
        s.turn++
        if (s.active === 0) awardObjectives(s, ev.trace)
        if (s.entities.some((e) => e.components.Ownership === s.active && live(e))) break
      }
      s.phase = 0
    }
    if (a.type === 'end' || phase.reset === 'phase')
      for (const v of Object.values(stats)) v.individual = v.unit = v.squad = 0
    refreshPhase(s, before)
    ev.message = s.players[s.active].name + ' · ' + s.phases[s.phase]
  } else if (a.type === 'astra') {
    if (a.revision !== prev.revision) throw Error('Stale action')
    const e = s.entities.find((o) => o.id === a.id)
    if (!e || !live(e) || e.components.Ownership !== actor) throw Error('Unavailable')
    const g = a.group,
      price = actionCost(s, e, g, a.kind)
    const members = formation(s, e, g)
    if (!members.length || members.length > books.army.maxMembers) throw Error('Composition')
    ev.pieceId = e.id
    involved(e)
    if (a.kind === 'ability') {
      const index = a.ability
      if (index === undefined) throw Error('Missing ability')
      const ready = abilityPlan(b, s, e, g, index).filter((q) => !q.reason)
      if (!ready.length) throw Error('Unavailable')
      const rule = books.rules.rules[index]
      spend(
        s,
        ready.map((q) => q.e),
        g,
        price.price,
      )
      for (const part of ready) {
        involved(part.e)
        const state = stats[part.e.id]
        state.abilities = [...(state.abilities ?? []), index]
        resolve(s, part.e, 'ability', ev.trace, part.tags, '', rule)
      }
      ev.message = rule.name + ' · ' + ready.map((q) => q.e.name).join(', ')
    } else if (a.kind === 'move') {
      const dest = a.dest
      if (dest === undefined || dest >= 2 * b.rows * b.cols) throw Error('Destination')
      // Never pick a detour based on unseen units. Reject a blocked request atomically.
      const seen = s.entities.filter((o) => astraVisible(s, o, actor))
      const r = routes(b, { ...s, entities: seen }, e, g),
        path = r.map.get(dest)
      if (!path || r.errors.has(dest)) throw Error(r.reason || r.errors.get(dest) || 'Unreachable')
      const unseen = s.entities.filter((o) => !seen.includes(o)),
        start = piece(e).at
      for (const rider of members) {
        const p = profile(books, rider),
          points = path.positions[rider.id]
        if (
          points.some(
            (v, i) =>
              i > 0 &&
              unseen.some((o) =>
                collision(
                  b,
                  books,
                  o,
                  points[i - 1],
                  v,
                  (p.base * p.scale) / 2,
                  p.height * p.scale,
                ),
              ),
          )
        )
          throw Error('Unavailable')
        const x = piece(rider),
          cells = path.nodes.map((n) => offset(b, x.at, start, loc(b, n)))
        involved(rider)
        traverse(s, rider, cells, ev.trace)
        x.at = cells.at(-1)!
        x.level = path.levels[rider.id]
        rider.components.Transform.position = points.at(-1)!
      }
      ev.routes = path.positions
      spend(s, members, g, price.price)
      ev.message =
        e.name +
        ' · ' +
        path.steps +
        (path.steps === 1 ? ' step · ' : ' steps · ') +
        path.cost +
        ' MP'
    } else {
      const t = s.entities.find((o) => o.id === a.target && astraVisible(s, o, actor))
      if (!t) throw Error('Unavailable')
      involved(t)
      if (a.kind === 'open') {
        const near = members.filter(
          (o) =>
            count(b, piece(o).at, piece(e).at) <= books.army.cohesion &&
            !interaction(b, s, o, t, g),
        )
        if (!near.length) throw Error('Unavailable')
        piece(t).open = true
        t.components.Mesh.opacity = 0.25
        t.components.Transform.rotation[1] += 90
        spend(s, near, g, price.price)
        for (const o of near) {
          involved(o)
          resolve(s, o, 'open', ev.trace, profile(books, t).tags)
        }
        ev.message = t.name + ' · Open'
      } else {
        const list = volley(b, s, e, t, g, a.gear).filter((v) => !v.reason)
        if (!list.length) throw Error('Unavailable')
        const unit = t.components.Unit!,
          before = unit.health
        spend(
          s,
          list.map((v) => v.e),
          g,
          price.price,
        )
        ev.rolls = []
        for (const { e: o, item, bonus } of list) {
          involved(o)
          const values = Array.from({ length: item.dice }, () => {
            s.seed = (Math.imul(1664525, s.seed) + 1013904223) >>> 0
            return 1 + Math.floor((s.seed / 4294967296) * item.sides)
          })
          const hits = values.filter((x) => x + bonus >= item.threshold).length
          ev.rolls.push({
            name: o.name,
            item: item.name,
            sides: item.sides,
            color: item.color,
            values,
            bonus,
            hits,
            threshold: item.threshold,
          })
          unit.health = Math.max(0, unit.health - hits * item.damage)
          resolve(s, t, hits ? 'hit' : 'miss', ev.trace, [
            ...profile(books, t).tags,
            ...zones(b, s, t, piece(t).at).flatMap((z) => z.tags),
          ])
        }
        if (!unit.health) s.players[actor].points += books.rules.eliminationPoints ?? 1
        const damage = before - unit.health
        ev.pulse = {
          from: list[0].e.components.Transform.position,
          to: t.components.Transform.position,
          damage,
          target: t.id,
        }
        ev.message = e.name + ' → ' + t.name + ' · ' + damage + ' HP'
      }
    }
    ev.participants = [...participants]
    const viewers = [-1, ...s.players.map((_, i) => i)].filter((i) =>
      ev.participants!.every(
        (id) =>
          astraVisible(prev, prev.entities.find((o) => o.id === id)!, i) &&
          astraVisible(s, s.entities.find((o) => o.id === id)!, i),
      ),
    )
    // A movement trace can contain a concealed intermediate cell. Only the
    // moving side receives those waypoints if concealment was triggered.
    if (ev.routes && ev.trace.some((v) => v.endsWith('→ hide'))) ev.audience = [actor]
    else if (viewers.length !== s.players.length + 1) ev.audience = viewers
  } else throw Error('Use Astra controls')
  finish(s)
  ev.trace = ev.trace.slice(0, 100)
  s.revision++
  s.events = [ev, ...s.events.slice(0, 29)]
  return s
}
