import type { GameAction, GameDefinition, GameState } from '@tableverse/game-schema'
import type { BotLevel } from './bots'
import { moves, provinces, relays, playSeries, coordinate } from './series'
import { controller, standing } from './tactics'
import { gridDistance } from '@tableverse/shared'

// The input is the player's projection. Never evaluate a future die roll or read a draw pile.
export function seriesDecision(
  d: GameDefinition,
  s: GameState,
  level: BotLevel,
  rng: () => number,
) {
  const b = d.board,
    i = s.active,
    j = 1 - i,
    p = s.players[i],
    rival = s.players[j],
    v = s.variables
  const choices = moves(b, s)
  if (level === 'easy' && rng() < 0.65) return choices[Math.floor(rng() * choices.length)]
  const hard = level === 'hard'
  const score = (a: GameAction) => {
    if (s.series === 'path') {
      const distance = v.finish - p.progress
      const danger = s.players.some((q, n) => n !== i && v.finish - q.progress <= 6)
      const bonus = !!d.settings.bonuses[p.progress]
      if (a.type === 'choose')
        return distance <= 2 ? 100 : d.settings.bonuses[p.progress + 2] ? 10 : danger ? 6 : 3
      if (a.type === 'roll')
        return !v.rolls ? 20 : danger && distance > 2 ? 9 : 7 - (p.progress - v.origin) * 0.8
      return bonus ? 6 : 2
    }
    if (s.series === 'arcane') {
      if (a.type === 'draw') return 30
      if (a.type !== 'play') return 0
      const c = p.hand[a.index],
        f = c.family,
        shield = v['ward' + j]
      const marked = !!v['mark' + j]
      if (f === 'ward') return v['ward' + i] ? -1 : p.health <= 4 ? 11 : 3
      const damage = Math.max(
        0,
        c.power + (f === 'burst' && marked ? 3 : 0) - (f === 'pierce' ? 0 : shield),
      )
      if (damage >= rival.health) return 50
      if (f === 'mark' && !marked && p.hand.some((x) => x.family === 'burst')) return 14
      if (f === 'burst' && marked) return 13
      if (f === 'pierce' && shield) return 12
      if (f === 'drain' && p.health <= 14) return 8
      if (f === 'echo') return 7
      return damage + 1
    }
    if (a.type === 'end') return s.series === 'ether' ? -2 : 0
    const next = playSeries(d, s, a, i, rng)
    if (next.winner !== null) return next.winner === i ? 100 : next.winner < 0 ? 0 : -100
    if (s.series === 'kingdom' && a.type === 'claim') {
      const r = provinces(b, s).regions.find((r) => r.e.id === a.id)!
      const front = provinces(b, next, j).regions.some((q) => q.e.id === a.id && q.accessible)
      const diff = next.players[i].points - p.points + rival.points - next.players[j].points
      const center = 3 - Math.abs(3 - coordinate(b, r.e).i)
      if (r.own) return front && r.points === 3 ? 4 : -2
      return 3 * diff + center + (r.mine ? 1 : 0) - (front && hard && rival.gold >= 3 ? 1 : 0)
    }
    if (a.type === 'pulse') {
      const hp = next.entities.find((q) => q.id === a.target)!.components.Unit!.health
      return 4 + (hp ? 0 : 8) + next.events[0].pulse!.damage
    }
    if (a.type === 'claim') return 1
    if (a.type === 'move') {
      const e = next.entities.find((e) => e.id === a.id)!
      const before = coordinate(b, s.entities.find((x) => x.id === e.id)!),
        after = coordinate(b, e)
      let swing = 0,
        approach = -5
      relays(s).forEach((q, k) => {
        const weight = k === v.hot ? 2 : 1
        const value = (owner?: number) => (owner === i ? 1 : owner === j ? -1 : 0)
        const was = controller(b, s.entities, q)
        swing += weight * (value(controller(b, next.entities, q)) - value(was))
        const tile = coordinate(b, q)
        if (was !== i)
          approach = Math.max(
            approach,
            (gridDistance(b, before, tile) - gridDistance(b, after, tile)) * weight,
          )
      })
      const exposed =
        hard &&
        next.entities.some(
          (q) =>
            standing(q) &&
            q.components.Ownership === j &&
            gridDistance(b, after, coordinate(b, q)) <= q.components.Unit!.range,
        )
      return 5 * swing + approach * 0.6 - (exposed ? 1 : 0)
    }
    return 0
  }
  return choices
    .map((a) => ({ a, value: score(a) + rng() * (hard ? 0.2 : 2) }))
    .sort((x, y) => y.value - x.value)[0]?.a
}
