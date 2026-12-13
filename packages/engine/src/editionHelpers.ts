import type { GameState, Move } from '@tableverse/game-schema'
export type Option = Move & { apply: () => string }
export const range = (count: number) => Array.from({ length: count }, (_, i) => i)
export function shuffle(s: GameState, values: number[]) {
  for (let i = values.length - 1; i > 0; i--) {
    s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0
    const j = Math.floor((s.seed / 4294967296) * (i + 1))
    ;[values[j], values[i]] = [values[i], values[j]]
  }
  return values
}
export function finish(s: GameState, winners?: number[]) {
  const high = Math.max(...s.players.map((p) => p.points))
  const top = winners ?? range(s.players.length).filter((i) => s.players[i].points === high)
  s.match!.victors = top
  s.winner = top[0]
}
