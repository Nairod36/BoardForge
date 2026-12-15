import type { Board, GameState, GameAction, AstraAction, Formation } from '@tableverse/game-schema'
import { count, piece, profile, team, live, loc } from './geometry'
import { interaction, volley } from './action'
import { routes } from './routes'
import { astraVisible } from './effects'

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
  const a = s.astra!.books
  const own = s.entities.filter((e) => live(e) && e.components.Ownership === s.active)
  const enemies = s.entities.filter((e) => live(e) && !team(s, e.components.Ownership!, s.active))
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
      if (score >= 12) continue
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
        const v = initial - distance(loc(b, dest))
        if (v > 0) choose({ ...base, kind: 'move', dest }, v - path.cost * 0.05)
      }
      if (performance.now() > limit) return action
    }
  }
  return action
}
