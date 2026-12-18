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
import { deploy } from './deployment'
import { awardObjectives, finish } from './objectives'
import { astraVisible, refreshPhase, resolve, traverse } from './effects'

import { nextScout, boundary, expire, fire, gate, remember, repeatReason, fact } from './language'
import { allocate, resolveShot, shotPlan, shotDenied } from './resolution'
import { proximity, reveal, sight } from './land'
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
    gate({ s, self: e, target: t }, 'ACT08', repeatReason({ s, self: e }, 'ACT08')) ||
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
      : gate({ s, self: e }, 'ability', repeatReason({ s, self: e }, 'ability')) ||
        cost.reason ||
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
  // Targeting effects are previewed on a private copy before the confirmed roll.
  // Never consume a status or a die when the player merely inspects a target.
  let planning = s
  if (a.rules.language?.rules.some((r) => 'at' in r && r.at === 'DCL08' && r.enabled)) {
    planning = structuredClone(s)
    const t = planning.entities.find((o) => o.id === target.id)!,
      source = planning.entities.find((o) => o.id === lead.id)!
    const distance = rangeBetween(b, planning, source, t)
    const gearList = profile(a, source).gear
    const item =
      gearList[gear[source.id] ?? gearList.findIndex((q) => q.range >= distance)] ?? gearList[0]
    fire({ s: planning, self: t, source, target: t, item, distance }, 'DCL08', [])
  }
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
    const baseBonus =
      item.bonus +
      stats[e.id].status.reduce((sum, x) => sum + (x.kind === 'inspire' ? x.amount : 0), 0)
    const detail = a.rules.language?.combat
      ? shotPlan(
          b,
          planning,
          planning === s ? e : planning.entities.find((o) => o.id === e.id)!,
          planning === s ? target : planning.entities.find((o) => o.id === target.id)!,
          item,
          distance,
          baseBonus,
        )
      : undefined
    const ctx = { s, self: e, target, item, distance }
    const reason =
      (detail?.reason ??
        (gate(ctx, 'ACT05', shotDenied(ctx)) ||
          (a.rules.language ? gate(ctx, 'MES03', sight(b, s, e, target).reason) : ''))) ||
      price.reason ||
      (count(b, piece(e).at, piece(lead).at) > a.army.cohesion
        ? 'Cohesion'
        : gear[e.id] !== undefined && !p.gear[ix]
          ? 'Equipment'
          : (detail?.range ?? item.range) < distance
            ? 'Range'
            : (denied(zones(b, s, e, piece(e).at), 'interact') ??
              (a.rules.blockSight &&
              (terrainBlocks(b, from, to) ||
                s.entities.some((o) => !o.components.Unit && collision(b, a, o, from, to, 0, 0)))
                ? 'Line of sight'
                : '')))
    const bonus = detail?.bonus ?? baseBonus - Math.max(0, ...z.map((z) => z.cover))
    return {
      e,
      item: detail
        ? { ...item, dice: detail.dice, range: detail.range, sides: 6, damage: detail.damage }
        : item,
      detail,
      reason,
      bonus,
      distance,
      index: Math.max(0, ix),
    }
  })
}
export function advanceReason(s: GameState, e: Entity, g: Formation) {
  const a = s.astra!.books,
    parts = formation(s, e, g)
  if (!a.rules.language || !parts.length || parts.length > a.army.maxMembers) return 'Unavailable'
  for (const self of parts) {
    const ctx = { s, self }
    const reason =
      actionCost(s, self, g, 'move').reason ||
      gate(ctx, 'ACT01', repeatReason(ctx, 'ACT01')) ||
      gate(ctx, 'ACT02', fact(ctx, 'done.ACT05') ? 'ACT02 · ETA10 · ACT05' : '')
    if (reason) return reason
    if (fact(ctx, 'ETA03') || s.astra!.stats[self.id].memory?.free) return 'ETA03'
  }
  return ''
}
export function playAstra(b: Board, prev: GameState, a: GameAction, actor: number) {
  if (prev.winner !== null || actor !== prev.active || !prev.players[actor]) throw Error('Inactive')
  if (prev.astra!.deployment) {
    if (a.type !== 'deployment') throw Error('Deployment in progress')
    return deploy(b, prev, a)
  }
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
  if (s.astra!.allocation && (a.type !== 'astra' || a.kind !== 'allocate')) throw Error('REG01')
  if (s.astra!.scouting && a.type === 'end') {
    nextScout(s, true)
    ev.message = 'CAP01'
  } else if (
    s.astra!.scouting &&
    (a.type !== 'astra' ||
      a.kind !== 'move' ||
      a.group !== 'individual' ||
      !stats[a.id]?.memory?.free)
  ) {
    throw Error('CAP01')
  } else if (a.type === 'phase' || a.type === 'end') {
    if (a.type === 'phase' && s.phase + 1 >= s.phases.length) throw Error('Last phase')
    boundary(s, 'DCL04')
    if (a.type === 'end') boundary(s, 'DCL15')
    for (const o of s.entities)
      if (o.components.Ownership === actor && stats[o.id]) expire(s, o, a.type === 'end')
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
    refreshPhase(s, before, b)
    if (a.type === 'end') boundary(s, 'DCL14')
    boundary(s, 'DCL03')
    ev.message = s.players[s.active].name + ' · ' + s.phases[s.phase]
  } else if (a.type === 'astra') {
    if (a.revision !== prev.revision) throw Error('Stale action')
    const e = s.entities.find((o) => o.id === a.id)
    if (!e || !live(e) || e.components.Ownership !== actor) throw Error('Unavailable')
    if (a.kind === 'allocate') {
      if (!s.astra!.allocation) throw Error('REG01')
      ev.message = 'REG01 · ' + e.name
      allocate(s, ev, involved, e.id)
    } else if (a.kind === 'advance') {
      const reason = advanceReason(s, e, a.group)
      if (reason) throw Error(reason)
      s.seed = (Math.imul(1664525, s.seed) + 1013904223) >>> 0
      const value = 1 + Math.floor((s.seed / 4294967296) * 6)
      for (const part of formation(s, e, a.group)) {
        involved(part)
        remember(s, part, 'ACT02')
        stats[part.id].memory!.advance = value
      }
      ev.message = e.name + ' · ACT02 +' + value
      ev.rolls = [
        {
          name: e.name,
          item: 'ACT02',
          sides: 6,
          values: [value],
          threshold: 1,
          bonus: 0,
          hits: 1,
          color: '#7ae3df',
        },
      ]
    } else {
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
          remember(s, part.e, 'ability')
          fire({ s, self: part.e }, 'afterAbility', ev.trace)
        }
        ev.message = rule.name + ' · ' + ready.map((q) => q.e.name).join(', ')
      } else if (a.kind === 'move') {
        const dest = a.dest
        if (dest === undefined || dest >= 2 * b.rows * b.cols) throw Error('Destination')
        if (a.route && a.route.at(-1) !== dest) throw Error('Destination')
        // Never pick a detour based on unseen units. Reject a blocked request atomically.
        const seen = s.entities.filter((o) => astraVisible(s, o, actor))
        const r = routes(b, { ...s, entities: seen }, e, g, false, a.route),
          path = r.map.get(dest)
        if (!path || r.errors.has(dest))
          throw Error(r.reason || r.errors.get(dest) || 'Unreachable')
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
          const granted = g === 'individual' && !!prev.astra!.stats[rider.id].memory?.free
          if (granted) delete stats[rider.id].memory!.free
          traverse(s, rider, cells, ev.trace, b)
          x.at = cells.at(-1)!
          x.level = path.levels[rider.id]
          rider.components.Transform.position = points.at(-1)!
          if (stats[rider.id].memory) delete stats[rider.id].memory!.advance
          if (!granted) remember(s, rider, 'ACT01')
          fire({ s, self: rider }, 'afterMove', ev.trace)
        }
        if (s.astra!.scouting) nextScout(s)
        ev.routes = path.positions
        if (g !== 'individual' || !prev.astra!.stats[e.id].memory?.free)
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
            remember(s, o, 'ACT08')
            fire({ s, self: o, target: t }, 'afterOpen', ev.trace)
          }
          ev.message = t.name + ' · Open'
        } else {
          const options = volley(b, s, e, t, g, a.gear)
          const list = options.filter((v) => !v.reason)
          if (!list.length) throw Error(options[0]?.reason || 'Unavailable')
          const unit = t.components.Unit!,
            before = unit.health
          spend(
            s,
            list.map((v) => v.e),
            g,
            price.price,
          )
          ev.rolls = []
          fire(
            {
              s,
              self: t,
              source: e,
              target: t,
              item: profile(books, e).gear[options[0].index],
              distance: options[0].distance,
            },
            'DCL08',
            ev.trace,
          )
          for (const { e: o, item, bonus, detail, distance } of list) {
            involved(o)
            remember(s, o, 'ACT05')
            reveal(s, o)
            if (detail) {
              const hits = resolveShot(s, ev, o, t, item, detail)
              resolve(s, t, hits ? 'hit' : 'miss', ev.trace, [
                ...profile(books, t).tags,
                ...zones(b, s, t, piece(t).at).flatMap((z) => z.tags),
              ])
              fire({ s, self: o, target: t, item, distance }, 'afterShot', ev.trace)
              continue
            }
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
          if (!list[0].detail)
            for (const v of list)
              fire(
                { s, self: v.e, target: t, item: v.item, distance: v.distance },
                'afterShot',
                ev.trace,
              )
          if (!unit.health) s.players[actor].points += books.rules.eliminationPoints ?? 1
          if (s.astra!.allocation) allocate(s, ev, involved)
          if (!ev.rolls.length) delete ev.rolls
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
    }
    proximity(s)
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
  } else throw Error('Use the wargame controls')
  if (a.type === 'end' || a.type === 'phase') proximity(s)
  if (!s.astra!.allocation) finish(s)
  ev.trace = ev.trace.slice(0, 100)
  s.revision++
  s.events = [ev, ...s.events.slice(0, 29)]
  return s
}
