import type { GameState, Match, Move } from '@tableverse/game-schema'
import { allied, totals } from '@tableverse/game-schema'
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
  const m = s.match!
  const scores = totals(m, s.players)
  const high = Math.max(...scores)
  const top = winners ?? range(s.players.length).filter((i) => scores[i] === high)
  // Keep the finisher first so the recap can show their last card.
  m.victors = m.teams
    ? [
        ...new Set([
          ...top,
          ...range(s.players.length).filter((i) => top.some((j) => allied(m, i, j))),
        ]),
      ]
    : top
  s.winner = top[0]
}

export function take(s: GameState, m: Match, player: number) {
  if (!m.deck.length) m.deck = shuffle(s, m.classic!.waste!.splice(0))
  if (!m.deck.length) return false
  m.hands[player].push(m.deck.pop()!)
  m.hands[player].sort((a, b) => a - b)
  return true
}
