import type { AstraZone, GameState } from '@tableverse/game-schema'
import { applies, contains, live, piece, profile, team } from './geometry'
import { gridOf } from './effects'

import { fact, modified } from './language'
export function scoreSides(s: GameState) {
  const sides: { seat: number; points: number; hp: number; seats: number[] }[] = []
  s.players.forEach((p, i) => {
    let side = sides.find((t) => team(s, t.seat, i))
    if (!side) {
      side = { seat: i, points: 0, hp: 0, seats: [] }
      sides.push(side)
    }
    side.seats.push(i)
    side.points += p.points
    const hp = s.entities.reduce(
      (sum, e) => sum + (e.components.Ownership === i && live(e) ? e.components.Unit!.health : 0),
      0,
    )
    if (!side.hp && hp) side.seat = i
    side.hp += hp
  })
  return sides
}

// Only openly visible pieces can contest. Otherwise a public score would
// disclose a hidden opponent to the other seats or to spectators.
export function control(s: GameState, zone: AstraZone) {
  const a = s.astra!,
    grid = gridOf(s)
  const sides: { seat: number; count: number }[] = []
  for (const e of s.entities) {
    if (!live(e) || !contains(grid, zone, piece(e).at)) continue
    const status = a.stats[e.id].status
    if (status.some((v) => v.kind === 'hide') && !status.some((v) => v.kind === 'reveal')) continue
    if (!applies(zone, profile(a.books, e), e, s.phase)) continue
    const seat = e.components.Ownership!
    const side = sides.find((t) => team(s, t.seat, seat))
    const ctx = { s, self: e, areas: [zone] }
    const weight =
      zone.objective?.mode === 'majority'
        ? Math.max(0, modified(ctx, 'STA06', fact(ctx, 'STA06')))
        : 1
    if (!weight) continue
    if (side) {
      side.count += weight
      side.seat = Math.min(side.seat, seat)
    } else sides.push({ seat, count: weight })
  }
  if (!sides.length) return { state: 'vacant' as const }
  sides.sort((x, y) => y.count - x.count)
  if (
    sides.length > 1 &&
    (zone.objective?.mode !== 'majority' || sides[1].count === sides[0].count)
  )
    return { state: 'contested' as const }
  return { state: 'held' as const, seat: sides[0].seat }
}
export function awardObjectives(s: GameState, trace: string[]) {
  for (const zone of s.astra!.books.field.zones) {
    if (!zone.objective) continue
    const result = control(s, zone)
    if (result.state !== 'held') continue
    const player = s.players[result.seat]
    player.points += zone.objective.points
    trace.push(zone.name + ' · ' + (player.team || player.name) + ' +' + zone.objective.points)
  }
}
export function victors(s: GameState) {
  const seat = s.winner
  return seat === null || seat < 0 ? [] : s.players.flatMap((_, i) => (team(s, i, seat) ? [i] : []))
}
export function finish(s: GameState) {
  const { rules: r } = s.astra!.books
  const sides = scoreSides(s)
    .filter((t) => t.hp > 0)
    .sort((a, b) => b.points - a.points || b.hp - a.hp)
  if (!sides.length) s.winner = -1
  else if (sides.length === 1) s.winner = sides[0].seat
  else if (
    (r.goal && sides[0].points >= r.goal) ||
    (r.rounds && s.turn > r.rounds * s.players.length)
  ) {
    const [first, second] = sides
    s.winner = first.points === second.points && first.hp === second.hp ? -1 : first.seat
  }
}
