import type { Board, Entity, Formation, GameState, Vec } from '@tableverse/game-schema'
import {
  within,
  actionCost,
  applies,
  center,
  collision,
  contains,
  count,
  denied,
  footprint,
  formation,
  geometry,
  loc,
  neighbours,
  node,
  offset,
  piece,
  profile,
  radius,
} from './geometry'

import { ground, land } from './land'
import { fact, gate, modified, repeatReason } from './language'

export type Route = {
  nodes: number[]
  cost: number
  steps: number
  positions: Record<string, Vec[]>
  levels: Record<string, number>
  extra: number[]
}
export function routes(
  b: Board,
  s: GameState,
  lead: Entity,
  group: Formation = 'individual',
  deploy = false,
  prefix: readonly number[] = [],
) {
  const a = s.astra!.books,
    area = b.cols * b.rows,
    src = node(b, lead),
    start = loc(b, src)
  const members = formation(s, lead, group),
    blocks = s.entities.filter((e) => !members.includes(e))
  const map = new Map<number, Route>(),
    errors = new Map<number, string>()
  const surface = geometry(b, a, s.entities)
  const free = group === 'individual' ? s.astra!.stats[lead.id]?.memory?.free : undefined
  const budget =
    free ??
    Math.max(
      0,
      Math.min(
        ...members.map(
          (e) =>
            (s.astra!.stats[e.id].memory?.advance ?? 0) +
            modified({ s, self: e }, 'STA01', profile(a, e).speed) -
            s.astra!.stats[e.id].status.reduce((t, x) => t + (x.kind === 'slow' ? x.amount : 0), 0),
        ),
      ),
    )
  const fail = (reason: string) => ({ map, errors, budget, reason })
  if (!members.length || members.length > a.army.maxMembers) return fail('Composition')
  if (!deploy) {
    if (s.astra!.scouting && !free) return fail('CAP01')
    for (const e of members) {
      const { reason } = actionCost(s, e, group, 'move')
      const ctx = { s, self: e }
      const why = gate(ctx, 'ACT01', free ? '' : repeatReason(ctx, 'ACT01'))
      if (why && !s.astra!.scouting) return fail(e.name + ' · ' + why)
      if (reason && (!free || reason === 'Inactive')) return fail(e.name + ' · ' + reason)
      if (count(b, start, piece(e).at) > a.army.cohesion) return fail('Cohesion')
    }
  }
  function surfaceNode(e: Entity, n: number) {
    const k = offset(b, piece(e).at, start, loc(b, n))
    if (e === lead) return n
    if (n === src) return node(b, e)
    if (k < 0) return -1
    return surface(k + area) && (!surface(k) || piece(e).level) ? k + area : k
  }
  const cache = new Map<number, ReturnType<typeof inspect>>()
  const plans = members.map((e) => {
    const p = profile(a, e)
    return {
      e,
      p,
      r: radius(a, e),
      height: p.height * p.scale,
      zones: land(s, e),
      flying: !deploy && !!fact({ s, self: e }, 'PRO04'),
    }
  })
  // Rigid formations translate in axial coordinates. The most expensive member
  // sets the pace of each step. All members must be able to take that step.
  function inspect(n: number) {
    const spots: Vec[] = [],
      costs: number[] = []
    let reason = '',
      stop = '',
      cross = ''
    for (const { e, p, r, height, zones, flying } of plans) {
      const k = offset(b, piece(e).at, start, loc(b, n))
      if (k < 0) {
        reason = 'Board edge'
        break
      }
      const surf = surface(surfaceNode(e, n))
      if (!surf) {
        reason = 'No surface'
        break
      }
      const { point, p: tile, deck } = surf
      const [x, y, z] = point
      if (tile?.role === 'bridge') {
        if (!deck && height > tile.clear * tile.scale) {
          reason = 'Headroom'
          break
        }
        if (deck && 2 * r > tile.width * tile.scale + 0.001) {
          reason = 'Width'
          break
        }
        if (deck && !tile.stop && !(surf.e && fact({ s, self: surf.e }, 'TER02')))
          stop = 'Bridge · stop'
      }
      const cells = footprint(b, k, Math.max(0, r - a.rules.tolerance))
      if (r > 0.5 && !within(b, k, r - a.rules.tolerance)) {
        reason = 'Board edge'
        break
      }
      if (!flying && cells.some((c) => center(b, c)[1] > y + a.rules.step * b.cellSize + 0.001)) {
        reason = 'Relief'
        break
      }
      const active = zones.filter((z) => cells.some((c) => contains(b, z, c)))
      if (
        p.surfaces.length &&
        !p.surfaces.some(
          (tag) => active.some((z) => z.tags.includes(tag)) || tile?.tags.includes(tag),
        )
      ) {
        reason = 'Surface'
        break
      }
      reason =
        (deploy ? denied(active, 'deploy') : n === src ? undefined : denied(active, 'enter')) ?? ''
      if (reason) break
      stop ||= denied(active, 'stop') ?? ''
      cross ||= denied(active, 'cross') ?? ''
      const rules = ground(s, e, active, cells, deploy, n === src)
      if (rules.reason) {
        reason = rules.reason
        break
      }
      stop ||= rules.stop
      if (blocks.some((o) => collision(b, a, o, point, point, r, height))) {
        if (flying) stop = 'TER01'
        else {
          reason = 'Occupied'
          break
        }
      }
      if (
        spots.some(
          ([u, v, w], i) =>
            Math.abs(v - y) < Math.min(height, plans[i].height) * b.cellSize &&
            Math.hypot(u - x, w - z) < (r + plans[i].r) * b.cellSize - 0.001,
        )
      ) {
        reason = 'Bases overlap'
        break
      }
      costs.push(rules.cost)
      spots.push(point)
    }
    return { spots, cost: Math.max(1, ...costs), reason, stop, cross }
  }
  function get(n: number) {
    if (!cache.has(n)) cache.set(n, inspect(n))
    return cache.get(n)!
  }
  const home = get(src)
  if (deploy) return fail(home.reason || home.stop)
  if (home.reason) return fail(home.reason)
  // Lock the chosen edges. The normal search can branch only after the last
  // waypoint, so all previews keep the same costs and crossing restrictions.
  const forced = new Map<number, number>()
  let last = src
  for (const next of prefix) {
    if (next === last || forced.has(next) || next < 0 || next >= area * 2)
      return fail('Unreachable')
    forced.set(last, next)
    last = next
  }
  const best = new Map([[src, 0]]),
    prev = new Map<number, number>()
  const queue = [[0, src]]
  while (queue.length) {
    queue.sort((u, v) => v[0] - u[0])
    const [price, n] = queue.pop()!
    if (price !== best.get(n)) continue
    const here = get(n)
    if (n !== src && here.cross) continue
    for (const k of neighbours(b, loc(b, n)))
      for (const dest of [k, k + area]) {
        if (forced.has(n) && forced.get(n) !== dest) continue
        if (!surface(dest) || price + 1 >= (best.get(dest) ?? Infinity)) continue
        const there = get(dest)
        if (there.reason) {
          errors.set(dest, there.reason)
          continue
        }
        let reason = ''
        for (let i = 0; i < plans.length; i++) {
          if (plans[i].flying) continue
          const { e, r, height } = plans[i],
            u = here.spots[i],
            v = there.spots[i]
          const a0 = surface(surfaceNode(e, n))!,
            a1 = surface(surfaceNode(e, dest))!
          if (a0.p?.role === 'bridge' && a1.p?.role === 'bridge' && a0.deck !== a1.deck) {
            reason = 'Different levels'
            break
          }
          // A raised cell at the inside of a turn must clear the whole swept base.
          const fromTile = loc(b, surfaceNode(e, n)),
            toTile = loc(b, surfaceNode(e, dest))
          if (
            r > 0.35 &&
            neighbours(b, fromTile).some((h) => {
              if (h === toTile) return false
              const [hx, hy, hz] = center(b, h)
              if (hy <= Math.max(u[1], v[1]) + a.rules.step * b.cellSize + 0.001) return false
              const dx = v[0] - u[0],
                dz = v[2] - u[2]
              const f = Math.max(
                0,
                Math.min(1, ((hx - u[0]) * dx + (hz - u[2]) * dz) / (dx * dx + dz * dz)),
              )
              return (
                Math.hypot(u[0] + f * dx - hx, u[2] + f * dz - hz) <
                (r + 0.499 - a.rules.tolerance) * b.cellSize
              )
            })
          ) {
            reason = 'Relief'
            break
          }
          let climb = a.rules.step
          for (const part of [a0, a1]) {
            if (part.p?.role === 'stairs')
              climb = Math.max(climb, (part.p.clear * part.p.scale) / 2)
            if (!part.p || part.p.access !== 'axis') continue
            const angle = (part.e!.components.Transform.rotation[1] * Math.PI) / 180
            const across =
              Math.abs((u[0] - v[0]) * Math.sin(angle) + (u[2] - v[2]) * Math.cos(angle)) >
              0.26 * b.cellSize
            if (across === (part.deck || part.p.role === 'stairs')) reason = 'Access'
          }
          if (Math.abs(u[1] - v[1]) > climb * b.cellSize + 0.001) reason = 'Height'
          if (blocks.some((o) => collision(b, a, o, u, v, r, height))) reason = 'Blocked path'
          if (reason) break
        }
        if (reason) {
          errors.set(dest, reason)
          continue
        }
        const next = price + there.cost
        if (next >= (best.get(dest) ?? Infinity)) continue
        prev.set(dest, n)
        best.set(dest, next)
        queue.push([next, dest])
      }
  }
  if (!best.has(last)) return fail('Unreachable')
  for (const [n, cost] of best) {
    if (n === src) continue
    const path = [n]
    while (path[0] !== src) path.unshift(prev.get(path[0])!)
    const positions = Object.fromEntries(
      plans.map(({ e, flying }, i) => [
        e.id,
        path.map((k, j) => {
          const pt = get(k).spots[i]
          if (!flying || j === 0 || j === path.length - 1) return pt
          return [pt[0], pt[1] + 3 * b.cellSize, pt[2]] as Vec
        }),
      ]),
    )
    const levels = Object.fromEntries(
      plans.map(({ e }) => [e.id, Number(surfaceNode(e, n) >= area)]),
    )
    map.set(n, {
      levels,
      cost,
      steps: path.length - 1,
      nodes: path,
      positions,
      extra: path.slice(1).map((k) => get(k).cost - 1),
    })
    const reason = get(n).stop || (cost > budget ? 'Budget' : '')
    if (reason) errors.set(n, reason)
    else errors.delete(n)
  }
  return { map, errors, budget, reason: '' }
}

export function deploymentIssues(b: Board, s: GameState) {
  const issues: string[] = []
  const { books: a } = s.astra!
  for (const side of s.players.keys())
    if (!s.entities.some((e) => e.components.Ownership === side && e.components.Unit?.health))
      issues.push(s.players[side].name + ' · No miniatures')
  const starts = a.field.starts
  if (starts) {
    const cells = starts.flat()
    if (
      starts.length !== s.players.length ||
      cells.some((n) => n >= b.cols * b.rows) ||
      new Set(cells).size !== cells.length
    )
      issues.push('Invalid starting areas')
  }
  const surfaces = new Set<number>()
  for (const e of s.entities) {
    const x = piece(e),
      p = profile(a, e)
    if (['stairs', 'bridge'].includes(p.role)) {
      if (surfaces.has(x.at)) issues.push('Overlapping surfaces · ' + e.name)
      surfaces.add(x.at)
    }
    if (!e.components.Unit?.health) continue
    if (starts && !starts[e.components.Ownership!]?.includes(x.at))
      issues.push(e.name + ' #' + (x.at + 1) + ' · Outside starting area')
    const reason = routes(b, s, e, 'individual', true).reason
    if (reason) issues.push(e.name + ' #' + (x.at + 1) + ' · ' + reason)
    if (a.mode === 'wargame')
      for (const group of ['unit', 'squad'] as const) {
        const members = formation(s, e, group)
        if (group === 'unit' && piece(e).unit && members.length < (a.army.minUnit ?? 1))
          issues.push(e.name + ' · ENT10')
        if (members.length > a.army.maxMembers || (a.army.activation === group && !members.length))
          issues.push(e.name + ' · Composition')
      }
  }
  return issues
}
