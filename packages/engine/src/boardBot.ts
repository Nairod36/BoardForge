import { allied, value, type GameState, type Match } from '@tableverse/game-schema'
import {
  adjacentCells,
  classicBoardMoves,
  goPlacements,
  goScore,
  group,
  winningLines,
} from './classicBoard'
import type { BotLevel } from './bots'

const timeout = Symbol('incomplete board search')

// Drop and placement games have small, reversible positions. Search the tiles
// directly, but return the original index from the table's legal move list.
export function lineDecision(s: GameState, level: BotLevel, deadline: number, rng: () => number) {
  const m = s.match!,
    t = m.tiles.slice(),
    width = m.width
  const lines = winningLines(m)
  const around = t.map((_, i) => lines.filter((l) => l.includes(i)))
  const roots = classicBoardMoves(s, m).map(({ cell }, index) => ({ index, cell: cell!, score: 0 }))
  const win = 10000000
  const free = t.filter((v) => v === -1).length
  function options() {
    const cells: number[] = []
    for (let i = 0; i < t.length; i++)
      if (t[i] === -1 && (m.id !== 'four' || t[i + width] !== -1)) cells.push(i)
    return cells.sort((a, b) => around[b].length - around[a].length)
  }
  function potential(seat: number) {
    let score = 0
    for (const line of lines) {
      let own = 0,
        other = 0
      for (const i of line)
        if (t[i] === seat) own++
        else if (t[i] !== -1) other++
      if (!other) score += 6 ** own
      if (!own) score -= 6 ** other
    }
    return score
  }
  let nodes = 0
  function place(
    cell: number,
    seat: number,
    ply: number,
    depth: number,
    alpha: number,
    beta: number,
  ): number {
    if ((++nodes & 127) === 0 && performance.now() >= deadline) throw timeout
    t[cell] = seat
    let score = win - ply
    if (!around[cell].some((l) => l.every((i) => t[i] === seat))) {
      if (ply === free) score = 0
      else if (depth === 1) score = potential(seat)
      else {
        score = Infinity
        for (const reply of options()) {
          score = Math.min(score, -place(reply, 1 - seat, ply + 1, depth - 1, -beta, -alpha))
          beta = Math.min(beta, score)
          if (alpha >= beta) break
        }
      }
    }
    t[cell] = -1
    return score
  }
  if (level === 'easy' && rng() < 0.55) return roots[Math.floor(rng() * roots.length)]?.index
  const max = level === 'easy' ? 1 : level === 'medium' ? 2 : Math.min(free, 12)
  for (let depth = 1; depth <= max; depth++) {
    if (depth > 2 && performance.now() >= deadline) break
    try {
      let best = -Infinity
      for (const r of roots) {
        const noise = level === 'medium' ? rng() * 10 : 0
        r.score = place(r.cell, s.active, 1, depth, best - noise, Infinity) + noise
        best = Math.max(best, r.score)
      }
    } catch (e) {
      if (e !== timeout) throw e
      break
    }
    roots.sort((a, b) => b.score - a.score)
    if (roots[0]?.score >= win - depth) break
  }
  return roots[0]?.index
}

// Evaluate liberties rather than just counting stones. Rescue a group in
// atari, connect nearby stones and avoid filling our own eyes.
export function goDecision(m: Match, seat: number, level: BotLevel, rng: () => number) {
  const placements = goPlacements(m, seat)
  const pass = placements.length
  if (!pass) return pass
  if (level === 'easy' && rng() < 0.8) return Math.floor(rng() * pass)
  const near = adjacentCells(m.tiles.length)
  const finalPass = (m.classic!.passes ?? 0) + 1 >= value(m, 'passes', 2)
  const score = goScore(m.tiles, value(m, 'komi', 6.5), value(m, 'scoring', 0), m.tricks)
  const ahead = score[seat] > score[1 - seat]
  if (finalPass && ahead && value(m, 'capture', 0) !== 2) return pass
  const groups = new Map<number, { size: number; liberties: number }>()
  for (const [cell, side] of m.tiles.entries()) {
    if (side === -1 || groups.has(cell)) continue
    const { members } = group(m.tiles, cell)
    const liberties = new Set<number>()
    for (const i of members) for (const j of near[i]) if (m.tiles[j] === -1) liberties.add(j)
    const record = { size: members.size, liberties: liberties.size }
    for (const i of members) groups.set(i, record)
  }
  let best = finalPass && !ahead ? -Infinity : -1,
    index = pass
  for (const [i, { cell, next, captures }] of placements.entries()) {
    if (captures && value(m, 'capture', 0) === 2) return i
    const { members } = group(next, cell)
    const liberties = new Set<number>()
    for (const j of members) for (const n of near[j]) if (next[n] === -1) liberties.add(n)
    const seen = new Set<object>()
    const x = cell % m.width,
      y = Math.floor(cell / m.width)
    const edge = Math.min(x, y, m.width - 1 - x, m.width - 1 - y)
    let v =
      captures * 30 +
      Math.min(edge, 2) * 2 +
      Math.min(5, liberties.size) +
      rng() * (level === 'hard' ? 1 : 7)
    if (near[cell].every((j) => m.tiles[j] === seat)) v -= 25
    if (liberties.size === 1 && !captures) v -= 20 * members.size
    for (const j of near[cell]) {
      const g = groups.get(j)
      if (!g || seen.has(g)) continue
      seen.add(g)
      if (m.tiles[j] === seat && g.liberties === 1 && liberties.size > 1) v += g.size * 22
      if (m.tiles[j] !== seat && g.liberties === 2) v += level === 'hard' ? 7 + 2 * g.size : 3
    }
    if (v > best) {
      best = v
      index = i
    }
  }
  return index
}

export function boardScore(m: Match, seat: number) {
  let score = 0
  for (const [i, v] of m.tiles.entries()) {
    const x = i % 8,
      y = i >> 3
    if (m.id === 'draughts' && v) {
      const side = Math.sign(v)
      const worth = Math.abs(v) === 2 ? 185 : 100 + 4 * (side > 0 ? 7 - y : y)
      score += (seat ? -side : side) * (worth + (x === 0 || x === 7 ? 5 : 0))
    } else if (m.id === 'reversi' && v !== -1) {
      const corner = (x < 4 ? 0 : 7) + (y < 4 ? 0 : 56)
      const edge = x === 0 || x === 7 || y === 0 || y === 7
      const near = Math.abs((corner % 8) - x) <= 1 && Math.abs((corner >> 3) - y) <= 1
      const worth = i === corner ? 140 : near && m.tiles[corner] === -1 ? -44 : edge ? 12 : 2
      score += (v === seat ? 1 : -1) * worth
    }
  }
  return score
}

// Reversi can skip an opponent and draughts can force another jump by the
// same player. Minimize or maximize by actual active seat, never ply parity.
export function boardSearch<T extends { next: GameState }>(
  roots: T[],
  seat: number,
  level: BotLevel,
  deadline: number,
  successors: (s: GameState) => T[],
  evaluate: (s: GameState) => number,
  rng: () => number,
) {
  const ordered = roots
    .map((move) => ({ move, score: evaluate(move.next) + rng() * (level === 'hard' ? 1 : 8) }))
    .sort((a, b) => b.score - a.score)
  function visit(s: GameState, depth: number, alpha: number, beta: number): number {
    if (s.winner !== null || depth === 0) return evaluate(s)
    if (performance.now() >= deadline) throw timeout
    const max = allied(s.match!, s.active, seat)
    let value = max ? -Infinity : Infinity
    const children = successors(s)
    if (!children.length) return evaluate(s)
    for (const child of children) {
      const score = visit(child.next, depth - 1, alpha, beta)
      if (max) {
        value = Math.max(value, score)
        alpha = Math.max(alpha, value)
      } else {
        value = Math.min(value, score)
        beta = Math.min(beta, value)
      }
      if (alpha >= beta) break
    }
    return value
  }
  for (let depth = 2; depth <= (level === 'hard' ? 7 : 2); depth++) {
    let alpha = -Infinity
    try {
      for (const r of ordered) {
        r.score = visit(r.move.next, depth - 1, alpha, Infinity)
        alpha = Math.max(r.score, alpha)
      }
    } catch (e) {
      if (e !== timeout) throw e
      break
    }
    ordered.sort((a, b) => b.score - a.score)
    if (alpha >= 1e6) break
  }
  return ordered[0].move
}
