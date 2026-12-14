// Computer players. They only ever submit actions through act(), so a bot can never
// do anything a person at the same seat could not. Hidden information is reshuffled
// before any lookahead so that bots do not read other hands or the deck order.
import {
  allied,
  totals,
  type GameAction,
  type GameDefinition,
  type GameState,
} from '@tableverse/game-schema'
import { act } from './index'
import { editionChoiceCount } from './collection'
import { options } from './tactics'
import { visible } from './visibility'
import { cell } from '@tableverse/shared'

export const botLevels = ['easy', 'medium', 'hard'] as const
export type BotLevel = (typeof botLevels)[number]
type Move = { action: GameAction; next: GameState }

const pick = <T>(list: T[], rng: () => number) => list[Math.floor(rng() * list.length)]
const turnOf = (s: GameState) => s.turn + ':' + s.active

function candidates(d: GameDefinition, s: GameState, seat: number): GameAction[] {
  if (s.winner !== null) return []
  const list: GameAction[] = []
  if (s.match) {
    if (s.match.id === 'gale')
      list.push({ type: 'gale', choice: 'counter' }, { type: 'gale', choice: 'recover' })
    if (s.active === seat)
      for (let i = 0; i < editionChoiceCount(s); i++) list.push({ type: 'choose', index: i })
    return list
  }
  if (d.settings.duel)
    return s.active === seat
      ? [
          { type: 'duel', choice: 'strike' },
          { type: 'duel', choice: 'guard' },
        ]
      : []
  if (d.settings.turns && s.active !== seat) return []
  const player = s.players[seat]
  player?.hand.forEach((_, index) => list.push({ type: 'play', index }))
  const shown = s.entities.filter((e) => !e.hidden && visible(s, e, seat))
  for (const e of shown) {
    const c = e.components
    if (e.locked || (c.Ownership !== undefined && c.Ownership !== seat)) continue
    if (c.Dice) list.push({ type: 'roll', id: e.id })
    if (c.Deck?.cards.length) list.push({ type: 'draw', id: e.id })
    if (c.Objective) list.push({ type: 'claim', id: e.id })
    if (c.Unit) {
      const reach = options(d.board, shown, e, s.runtime)
      for (const position of reach.points) list.push({ type: 'move', id: e.id, position })
      for (const target of reach.targets) list.push({ type: 'pulse', id: e.id, target: target.id })
    } else if (c.Draggable && c.Ownership === seat && !c.Card && !c.Deck && !c.Dice) {
      // Free pieces: a handful of squares is enough to try out the rules that react to moves.
      for (let k = 0; k < 6; k++) {
        const i = Math.floor(Math.random() * d.board.cols),
          j = Math.floor(Math.random() * d.board.rows)
        list.push({ type: 'move', id: e.id, position: cell(d.board, i, j) })
      }
    }
  }
  if (s.phases.length > 1 && s.phase + 1 < s.phases.length) list.push({ type: 'phase' })
  if (d.settings.turns) list.push({ type: 'end' })
  return list
}

/** Every action this seat may take now, with the state it leads to. */
export function legalMoves(d: GameDefinition, s: GameState, seat: number): Move[] {
  const moves: Move[] = []
  for (const action of candidates(d, s, seat)) {
    try {
      moves.push({ action, next: act(d, s, action, seat) })
    } catch {
      // Rejected by the rules: not a legal move.
    }
  }
  return moves
}

/** +1 win, -1 loss, 0 draw or unfinished. A cooperative victory counts for every ally. */
function outcome(s: GameState, seat: number) {
  if (s.winner === null) return 0
  const m = s.match
  if (m?.mission?.outcome) return m.mission.outcome === 'won' ? 1 : -1
  if (m) {
    if (m.victors.length > 1 && !m.teams) return m.victors.includes(seat) ? 0 : -1
    return m.victors.some((v) => allied(m, v, seat)) ? 1 : -1
  }
  return s.winner === seat ? 1 : -1
}

const chessValue = [0, 1, 3, 3, 5, 9, 0, 3]
/** Material on classic boards, from the seat's side (seat 0 owns the positive pieces). */
function material(s: GameState, seat: number) {
  const m = s.match
  if (!m?.classic || !m.width) return 0
  const side = seat === 0 ? 1 : -1
  let total = 0
  if (m.id === 'chess')
    for (const t of m.tiles) total += Math.sign(t) * (chessValue[Math.abs(t)] ?? 3) * side
  else if (m.id === 'draughts') for (const t of m.tiles) total += t * side
  else for (const t of m.tiles) total += t === seat ? 1 : t >= 0 ? -1 : 0
  return total
}

/** Rough position value from the seat's point of view, used when nobody has won yet. */
function evaluate(s: GameState, seat: number) {
  const result = outcome(s, seat)
  if (result) return result * 1e6
  const board = material(s, seat)
  if (board) return board * 10
  const score = s.match ? totals(s.match, s.players) : s.players.map((p) => p.points)
  const value = (i: number) => {
    const p = s.players[i]
    return (
      score[i] * 10 + p.progress * 3 + p.health + p.gold * 0.5 + (s.match?.sets[i]?.length ?? 0)
    )
  }
  let others = 0,
    n = 0
  for (let i = 0; i < s.players.length; i++) {
    if (i === seat || (s.match && allied(s.match, i, seat))) continue
    others += value(i)
    n++
  }
  return value(seat) - (n ? others / n : 0)
}

/** Shuffles what the seat cannot know: other hands and the draw piles. */
function determinize(s: GameState, seat: number, rng: () => number) {
  const copy = structuredClone(s)
  const shuffle = <T>(list: T[]) => {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1))
      ;[list[i], list[j]] = [list[j], list[i]]
    }
  }
  const m = copy.match
  if (m) {
    const hidden = m.hands.map((_, i) => i).filter((i) => !allied(m, i, seat))
    const pool = [...m.deck, ...hidden.flatMap((i) => m.hands[i])]
    shuffle(pool)
    m.deck = pool.splice(0, m.deck.length)
    for (const i of hidden) m.hands[i] = pool.splice(0, m.hands[i].length).sort((a, b) => a - b)
  }
  copy.players.forEach((p, i) => {
    if (i !== seat) shuffle(p.hand)
  })
  for (const e of copy.entities) if (e.components.Deck) shuffle(e.components.Deck.cards)
  return copy
}

/** One random legal move without simulating every alternative (rejection sampling). */
function randomStep(
  d: GameDefinition,
  s: GameState,
  seat: number,
  rng: () => number,
  endFirst: boolean,
) {
  const list = candidates(d, s, seat)
  if (endFirst) {
    const end = list.findIndex((a) => a.type === 'end')
    if (end >= 0) {
      try {
        return act(d, s, list[end], seat)
      } catch {}
    }
  }
  for (let left = list.length; left > 0; left--) {
    const i = Math.floor(rng() * left)
    const action = list[i]
    list[i] = list[left - 1]
    try {
      return act(d, s, action, seat)
    } catch {
      // Illegal here: try another candidate.
    }
  }
  return undefined
}

/** Plays random legal moves until the end or a depth limit, then scores the result. */
function rollout(
  d: GameDefinition,
  start: GameState,
  seat: number,
  rng: () => number,
  depth: number,
  deadline: number,
) {
  let s = start
  let steps = 0,
    turn = turnOf(s),
    inTurn = 0
  // Slow games (chess…) stop at the deadline and fall back on the position's value.
  while (s.winner === null && steps < depth && Date.now() < deadline) {
    // Free-form games: end the turn after a few actions so the playout keeps moving.
    if (turnOf(s) !== turn) {
      turn = turnOf(s)
      inTurn = 0
    }
    const next = randomStep(d, s, s.active, rng, inTurn >= 3 || rng() < 0.3)
    if (!next) break
    s = next
    steps++
    inTurn++
  }
  const result = outcome(s, seat)
  return result ? result : Math.tanh(evaluate(s, seat) / 50) * 0.5
}

export type BotRequest = {
  definition: GameDefinition
  state: GameState
  seat: number
  level: BotLevel
  /** Actions this bot already took during the current turn (free-form games). */
  turnActions?: number
  budgetMs?: number
}

/** Chooses one action for a computer player, or undefined if it has nothing to do. */
export function decide(
  { definition: d, state, seat, level, turnActions = 0, budgetMs }: BotRequest,
  rng: () => number = Math.random,
): GameAction | undefined {
  let moves = legalMoves(d, state, seat)
  if (!moves.length) return
  // Out-of-turn reactions (Rafale): only answer when it actually helps.
  if (state.active !== seat && level === 'easy' && rng() < 0.5) return
  const end = moves.find((m) => m.action.type === 'end')
  const others = moves.filter((m) => m.action.type !== 'end')
  if (end && (!others.length || turnActions >= { easy: 2, medium: 4, hard: 5 }[level]))
    return end.action
  if (end && others.length) moves = others.concat(turnActions ? [end] : [])
  if (level === 'easy') return pick(moves, rng).action

  const win = moves.find((m) => outcome(m.next, seat) === 1)
  if (win) return win.action
  const budget = budgetMs ?? (level === 'hard' ? 900 : 250)
  const started = Date.now()
  // Avoid handing an opponent an immediate win, within part of the thinking time.
  const checkUntil = started + (level === 'hard' ? budget * 0.3 : budget)
  const safe = moves.filter((m) => {
    const next = m.next
    if (Date.now() > checkUntil) return true
    if (next.winner !== null || next.active === seat) return true
    if (next.match && allied(next.match, next.active, seat)) return true
    const replies = legalMoves(d, next, next.active)
    return !replies.some((r) => outcome(r.next, seat) === -1)
  })
  if (safe.length) moves = safe

  if (level === 'medium') {
    let best: Move[] = [],
      top = -Infinity
    for (const m of moves) {
      const v = evaluate(m.next, seat) + rng() * 0.5
      if (v > top + 1e-9) {
        top = v
        best = [m]
      } else if (Math.abs(v - top) < 1e-9) best.push(m)
    }
    return pick(best, rng).action
  }

  // Hard: flat Monte Carlo over the remaining candidates within the time budget.
  const deadline = started + budget
  const stats = moves.map(() => ({ total: 0, n: 0 }))
  let round = 0
  while (Date.now() < deadline || round === 0) {
    for (let i = 0; i < moves.length && (Date.now() < deadline || round === 0); i++) {
      const sample = determinize(moves[i].next, seat, rng)
      stats[i].total += rollout(d, sample, seat, rng, 120, deadline)
      stats[i].n++
    }
    round++
    if (round > 400) break
  }
  let best = 0
  stats.forEach((s, i) => {
    const avg = s.n ? s.total / s.n : -Infinity
    const top = stats[best].n ? stats[best].total / stats[best].n : -Infinity
    if (avg > top) best = i
  })
  return moves[best].action
}
