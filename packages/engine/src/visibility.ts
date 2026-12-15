import { astraVisible } from './astra/effects'
import type { Entity, GameState } from '@tableverse/game-schema'

export const master = (s: GameState, seat: number) => s.gameMaster && seat === 0
function allowed(s: GameState, e: Entity, seat: number) {
  const { Ownership: owner, Visibility: scope } = e.components
  if (!scope || scope === 'public' || master(s, seat)) return true
  if (scope === 'gm' || seat < 0 || owner === undefined) return false
  return (
    seat === owner ||
    (scope === 'team' && !!s.players[seat]?.team && s.players[owner]?.team === s.players[seat].team)
  )
}
export function visible(s: GameState, e: Entity, seat: number) {
  if (s.astra) return astraVisible(s, e, seat)
  if (e.hidden || !allowed(s, e, seat)) return false
  const [x, , z] = e.components.Transform.position
  return !s.entities.some((zone) => {
    const c = zone.components
    if (!c.Zone || zone.hidden || zone === e || allowed(s, zone, seat)) return false
    const [cx, , cz] = c.Transform.position
    return Math.abs(x - cx) <= c.Zone.width / 2 && Math.abs(z - cz) <= c.Zone.depth / 2
  })
}
// A move between two audiences is never a public description of either endpoint.
export function audience(before: GameState, after: GameState, e: Entity) {
  const old = before.entities.find((x) => x.id === e.id)!
  const seats = [-1, ...after.players.map((_, i) => i)]
  const viewers = seats.filter((seat) => visible(before, old, seat) && visible(after, e, seat))
  return viewers.length === seats.length ? undefined : viewers
}
