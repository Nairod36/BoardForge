import type { Match } from '@tableverse/game-schema'
import type { BotLevel } from './bots'
import { advanceChess, attacked, continuation, moves, promotions, type Step } from './chess'

const mate = 100000
const piece = [0, 100, 320, 335, 500, 920, 0, 325]
const center = (i: number) => 7 - Math.abs((i & 7) - 3.5) - Math.abs((i >> 3) - 3.5)

// Scores in hundredths of a pawn. A king wants shelter early, but should help
// its pawns and approach the opposing king when the heavy pieces are gone.
function evaluate(m: Match, seat: number) {
  const t = m.tiles
  let score = 0,
    heavy = 0,
    material = 0
  const pawns = new Int8Array(16)
  const bishops = [0, 0]
  for (let i = 0; i < 64; i++) {
    const p = Math.abs(t[i])
    if (!p) continue
    material += Math.sign(t[i]) * piece[p]
    if (p === 1) pawns[(t[i] > 0 ? 0 : 8) + (i & 7)]++
    else if (p !== 6) heavy += piece[p]
  }
  const endgame = heavy <= 2300
  for (let i = 0; i < 64; i++) {
    if (!t[i]) continue
    const side = Math.sign(t[i]),
      role = Math.abs(t[i]),
      file = i & 7
    const rank = side > 0 ? 7 - (i >> 3) : i >> 3
    const home = side > 0 ? 0 : 8
    let bonus = 0
    if (role === 1) {
      const column = home + file
      bonus = 4 * center(i) + (rank - 1) * (endgame ? 12 : 4)
      if (file === 3 || file === 4) bonus += rank >= 3 ? 24 : rank === 2 ? 8 : 0
      if (pawns[column] > 1) bonus -= 12
      if (!(file && pawns[column - 1]) && !(file < 7 && pawns[column + 1])) bonus -= 10
      if (endgame && !pawns[8 - home + file]) bonus += rank * rank * 2
    } else if (role === 2 || role === 3 || role === 7) {
      bonus = (role === 2 ? 9 : 5) * center(i) - (rank === 0 ? 16 : 0)
      if (role === 3 && ++bishops[home / 8] === 2) bonus += 28
    } else if (role === 4) {
      bonus = (rank === 6 ? 22 : 0) + (!pawns[home + file] ? 14 : 0)
    } else if (role === 5) {
      bonus = center(i) * 2 - (heavy > 6400 && rank > 1 ? 20 : 0)
    } else if (role === 6) {
      if (endgame) bonus = center(i) * 9
      else {
        const sheltered = file <= 2 || file >= 6
        bonus = rank === 0 && sheltered ? 40 : -rank * 20
        if (sheltered)
          for (let f = Math.max(0, file - 1); f <= Math.min(7, file + 1); f++)
            if (t[(side > 0 ? 48 : 8) + f] === side) bonus += 11
        if (!sheltered && !(m.classic!.castle! & (side > 0 ? 12 : 3))) bonus -= 25
      }
    }
    score += side * bonus
  }
  if (endgame && Math.abs(material) >= 400) {
    const white = t.indexOf(6),
      black = t.indexOf(-6)
    const distance = Math.abs((white & 7) - (black & 7)) + Math.abs((white >> 3) - (black >> 3))
    score += Math.sign(material) * (14 - distance) * 7
  }
  return (seat ? -1 : 1) * (score + material) - (m.classic!.check ? 24 : 0)
}

type Choice = { index: number; step?: Step; promotion?: number; priority: number }
function choices(m: Match, steps: Step[], tactical = false) {
  const list: Choice[] = []
  if (m.classic!.promote !== undefined)
    return promotions(m).map(
      (promotion, index): Choice => ({ index, promotion, priority: piece[promotion] }),
    )
  for (const [index, step] of steps.entries()) {
    const { from, cell, taken } = step
    const role = Math.abs(m.tiles[from])
    const promotes = role === 1 && (cell < 8 || cell >= 56)
    if (tactical && !taken && !promotes) continue
    const priority = taken
      ? 10000 + 10 * piece[Math.abs(m.tiles[cell]) || 1] - piece[role]
      : step.rook !== undefined
        ? 90
        : (center(cell) - center(from)) * 5
    if (promotes)
      for (const promotion of promotions(m))
        list.push({ index, step, promotion, priority: priority + 8000 + piece[promotion] })
    else list.push({ index, step, priority })
  }
  return list.sort((a, b) => b.priority - a.priority)
}

function child(m: Match, seat: number, choice: Choice) {
  const classic = { ...m.classic!, positions: m.classic!.positions!.slice() }
  const next = { ...m, classic }
  if (choice.step) advanceChess(next, seat, choice.step)
  if (choice.promotion !== undefined) {
    next.tiles = next.tiles.slice()
    next.tiles[classic.promote!] = (seat ? -1 : 1) * choice.promotion
    delete classic.promote
  }
  return { m: next, seat: 1 - seat, ...continuation(next, 1 - seat) }
}

type Position = ReturnType<typeof child>
const timeout = Symbol('incomplete chess search')

/** Search the engine's legal steps, without cloning unrelated room state at each node. */
export function chessDecision(
  m: Match,
  seat: number,
  level: BotLevel,
  deadline: number,
  rng: () => number,
) {
  const c = m.classic!
  const steps =
    c.promote !== undefined ? [] : moves(m.tiles, seat ? -1 : 1, c.castle!, c.ep, m.variant?.piece)
  const roots = choices(m, steps)
    .map((choice) => {
      const pos = child(m, seat, choice)
      const score =
        pos.result === 'mate' ? mate - 1 : pos.result === 'draw' ? 0 : -evaluate(pos.m, pos.seat)
      // Prefer fresh positions without refusing a necessary defensive repetition.
      const bias =
        (pos.visits > 1 && !pos.result ? -48 : 0) +
        (rng() - 0.5) * (level === 'easy' ? 180 : level === 'medium' ? 30 : 6)
      return { choice, pos, score: score + bias, bias }
    })
    .sort((a, b) => b.score - a.score)
  if (!roots.length) return
  if (level === 'easy' && rng() < 0.35) return roots[Math.floor(rng() * roots.length)].choice.index
  if (level === 'easy' || roots.length === 1 || roots[0].pos.result === 'mate')
    return roots[0].choice.index

  // Negamax with alpha-beta cutoffs. On hard, finish forcing exchanges and
  // respond to checks before evaluating a leaf (bounded quiescence search).
  const killers: number[] = []
  let nodes = 0,
    extend = false
  function search(pos: Position, depth: number, alpha: number, beta: number, ply: number): number {
    if ((++nodes & 31) === 0 && performance.now() >= deadline) throw timeout
    if (pos.result) return pos.result === 'mate' ? -mate + ply : 0
    const { m, seat, steps } = pos
    let best = -Infinity
    const quiet = depth <= 0
    if (quiet) {
      if (!extend || depth <= -5) return evaluate(m, seat)
      if (!m.classic!.check) {
        best = evaluate(m, seat)
        if (best >= beta) return best
        alpha = Math.max(alpha, best)
      }
    }
    const options = choices(m, steps, quiet && !m.classic!.check)
    const key = (o: Choice) => o.step!.from * 64 + o.step!.cell
    if (!quiet && killers[ply] !== undefined) {
      const i = options.findIndex((o) => key(o) === killers[ply])
      if (i > 0) options.unshift(...options.splice(i, 1))
    }
    for (const option of options) {
      const score = -search(child(m, seat, option), depth - 1, -beta, -alpha, ply + 1)
      best = Math.max(best, score)
      alpha = Math.max(alpha, best)
      if (alpha >= beta) {
        if (!option.step!.taken) killers[ply] = key(option)
        break
      }
    }
    return best
  }
  // Never replace a complete depth with the first few moves of a deeper one.
  // First cover all immediate replies, even before extending tactical branches.
  for (const depth of level === 'medium' ? [2] : [2, 2, 3, 4, 5, 6, 7, 8]) {
    if (performance.now() >= deadline) break
    let top = -Infinity
    try {
      for (const r of roots) {
        const bias = r.pos.result ? 0 : r.bias
        r.score = bias - search(r.pos, depth - 1, -Infinity, bias - top, 1)
        top = Math.max(top, r.score)
      }
    } catch (err) {
      if (err !== timeout) throw err
      break
    }
    extend = true
    roots.sort((a, b) => b.score - a.score)
    if (top > mate - 100) break
  }
  if (!extend) {
    // When the worker was preempted before the first full search, never fall
    // back to a positional move that allows mate in one if there is a defense.
    // The opponent's legal steps were already generated for each root.
    const side = seat ? -1 : 1
    for (const { choice, pos } of roots) {
      if (pos.result) return choice.index
      const king = pos.m.tiles.indexOf(6 * side)
      const allowsMate = choices(pos.m, pos.steps).some((reply) => {
        if (
          reply.promotion === undefined &&
          !attacked(reply.step!.next, king, side, m.variant?.piece)
        )
          return false
        return child(pos.m, pos.seat, reply).result === 'mate'
      })
      if (!allowsMate) return choice.index
    }
  }
  return roots[0].choice.index
}
