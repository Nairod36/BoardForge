import type { Board, GameState, GameAction, AstraAction, Formation } from '@tableverse/game-schema'
import { applies, count, piece, profile, team, live, loc } from './geometry'
import { abilityPlan, interaction, volley } from './action'
import { routes } from './routes'
import { control } from './objectives'
import { astraVisible } from './effects'

import { candidates } from './resolution'
// Estimate expected results from public profiles only. Never sample the server's next roll.
export function astraDecision(
  b: Board,
  raw: GameState,
  level: 'easy' | 'medium' | 'hard',
  rng: () => number,
  limit: number,
): GameAction {
  const s = {
    ...raw,
    entities: raw.entities.filter((e) => astraVisible(raw, e, raw.active)),
  }
  const pick = candidates(s)[0]
  if (pick)
    return {
      type: 'astra',
      kind: 'allocate',
      group: 'individual',
      id: pick.id,
      revision: s.revision,
    }
  const a = s.astra!.books
  const own = s.entities.filter((e) => live(e) && e.components.Ownership === s.active)
  const enemies = s.entities.filter((e) => live(e) && !team(s, e.components.Ownership!, s.active))
  const aims = a.field.zones
    .filter((z) => z.objective && z.cells.length)
    .map((z) => ({ z, held: control(s, z) }))

  if (s.astra!.scouting) {
    for (const e of own)
      if (s.astra!.stats[e.id].memory?.free) {
        const plan = routes(b, s, e, 'individual')
        const dest = [...plan.map.keys()]
          .filter((n) => !plan.errors.has(n))
          .sort(
            (i, j) =>
              count(b, loc(b, i), Math.floor((b.cols * b.rows) / 2)) -
              count(b, loc(b, j), Math.floor((b.cols * b.rows) / 2)),
          )[0]
        if (dest !== undefined)
          return {
            type: 'astra',
            kind: 'move',
            id: e.id,
            group: 'individual',
            revision: s.revision,
            dest,
          }
      }
    return { type: 'end' }
  }
  let score = -Infinity,
    action: GameAction = s.phase + 1 < s.phases.length ? { type: 'phase' } : { type: 'end' }
  const choose = (candidate: AstraAction, v: number) => {
    const value = v + rng() * (level === 'hard' ? 0.1 : level === 'medium' ? 2 : 16)
    if (value > score) {
      score = value
      action = candidate
    }
  }
  for (const e of own) {
    const activation = a.mode === 'skirmish' ? 'individual' : a.army.activation
    const groups: Formation[] =
      activation === 'choice' ? ['individual', 'unit', 'squad'] : [activation]
    for (const group of groups) {
      if (group !== 'individual' && !piece(e)[group]) continue
      const base = {
        type: 'astra' as const,
        revision: s.revision,
        group,
        id: e.id,
      }
      a.rules.rules.forEach((r, index) => {
        if (r.when !== 'ability' || !['heal', 'inspire'].includes(r.effect)) return
        const parts = abilityPlan(b, s, e, group, index).filter((v) => !v.reason)
        if (parts.length && (r.effect === 'heal' || enemies.length))
          choose({ ...base, kind: 'ability', ability: index }, r.effect === 'heal' ? 14 : 6)
      })
      for (const t of enemies) {
        const list = volley(b, s, e, t, group).filter((q) => !q.reason)
        if (!list.length) continue
        const expected = list.reduce(
          (sum, { item: q, bonus }) =>
            sum +
            q.damage *
              q.dice *
              Math.min(1, Math.max(0, (q.sides + 1 + bonus - q.threshold) / q.sides)),
          0,
        )
        choose(
          { ...base, kind: 'attack', target: t.id },
          12 + expected * 2 + (expected >= t.components.Unit!.health ? 5 : 0),
        )
      }
      if (score >= 12 && !aims.length) continue
      for (const door of s.entities.filter((o) => profile(a, o).role === 'door'))
        if (!interaction(b, s, e, door, group))
          choose({ ...base, kind: 'open', target: door.id }, 3)
      const plan = routes(b, s, e, group)
      const distance = (n: number) =>
        Math.min(
          ...(enemies.length
            ? enemies.map((t) => piece(t).at)
            : [Math.floor((b.cols * b.rows) / 2)]
          ).map((x) => count(b, n, x)),
        )
      const initial = distance(piece(e).at)
      for (const [dest, path] of plan.map) {
        if (plan.errors.has(dest)) continue
        let v = initial - distance(loc(b, dest))
        let abandoning = false
        for (const { z, held } of aims) {
          if (!applies(z, profile(a, e), e, s.phase)) continue
          const steps = (n: number) =>
            Math.max(0, Math.min(...z.cells.map((t) => count(b, n, t))) - z.radius)
          const gain = steps(piece(e).at) - steps(loc(b, dest))
          if (held.state === 'held' && team(s, held.seat, s.active)) {
            if (!steps(piece(e).at) && gain < 0) abandoning = true
            continue
          }
          const points = z.objective!.points
          if (gain > 0)
            v = Math.max(v, gain + (steps(loc(b, dest)) === 0 ? 9 + 4 * points : 2 * points))
        }
        if (v > 0 && !abandoning) choose({ ...base, kind: 'move', dest }, v - path.cost * 0.05)
      }
      if (performance.now() > limit) return action
    }
  }
  return action
}
