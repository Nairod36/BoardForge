import { skillChoices } from './mechanics'
import { traditionalBot } from './traditional'
import { isTraditional } from '@tableverse/game-schema'
import { astraDecision } from './astra/bot'
import { boardSearch, goDecision, lineDecision } from './boardBot'
import { classicCardMoves, pokerScore, twentyOne } from './classicCards'
import { cardPlan, positionScore } from './botStrategy'
import { chessDecision } from './chessBot'
// Computer players. They only ever submit actions through act(), so a bot can never
// do anything a person at the same seat could not. Hidden information is reshuffled
// before any lookahead so that bots do not read other hands or the deck order.
import {
  allied,
  plausible,
  teamWin,
  type GameAction,
  type GameDefinition,
  type GameState,
} from '@tableverse/game-schema'
import { act, project } from './index'
import { seriesDecision } from './seriesBot'
import { moves as seriesMoves } from './series'
import { editionChoiceCount } from './collection'
import { options } from './tactics'
import { visible } from './visibility'
import { cell } from '@tableverse/shared'

export const botLevels = ['easy', 'medium', 'hard'] as const
export type BotLevel = (typeof botLevels)[number]
type Move = { action: GameAction; next: GameState }

const pick = <T>(list: T[], rng: () => number) => list[Math.floor(rng() * list.length)]
const turnOf = (s: GameState) => s.turn + ':' + s.active

function candidates(
  d: GameDefinition,
  s: GameState,
  seat: number,
  rng: () => number,
): GameAction[] {
  if (s.winner !== null) return []
  // Reactions interrupt the normal turn, including on an adapted catalogue game.
  if (s.runtime?.pending) {
    const hit = s.runtime.pending
    if (seat !== hit.seat) return []
    const answers =
      hit.kind === 'riposte'
        ? [0]
        : s.players[seat].hand.flatMap((card, index) =>
            card.ability &&
            ['counter', 'shield', 'retaliate'].includes(card.ability.kind) &&
            card.cost <= s.players[seat].gold
              ? [index]
              : [],
          )
    return [...answers, -1].map((index) => ({ type: 'craft', kind: 'reply', index }))
  }
  if (s.series) return s.active === seat ? seriesMoves(d.board, s) : []
  const list: GameAction[] = []
  const menu = s.runtime?.menu
  if (s.runtime && menu && s.active === seat) {
    const journey = s.runtime.journeys[seat]
    if (!journey.role)
      menu.roles.forEach((_, index) => list.push({ type: 'craft', kind: 'role', index }))
    menu.allowed.forEach((index) => list.push({ type: 'craft', kind: 'dialogue', index }))
    menu.skills.forEach((skill, index) => {
      if (!journey.learned.includes(skill.id)) {
        if (journey.xp >= skill.xp) list.push({ type: 'craft', kind: 'learn', index })
      } else if (skill.effect === 'restore' || skill.effect === 'blast') {
        // Bound search on large boards and only consider targets visible at this seat.
        const seen = project(s, seat)
        for (const { source, target } of skillChoices(seen, d.board, seat, skill).slice(0, 8))
          list.push({ type: 'craft', kind: 'skill', index, source, target })
      } else list.push({ type: 'craft', kind: 'skill', index })
    })
  }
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
        const i = Math.floor(rng() * d.board.cols),
          j = Math.floor(rng() * d.board.rows)
        list.push({ type: 'move', id: e.id, position: cell(d.board, i, j) })
      }
    }
  }
  if (s.phases.length > 1 && s.phase + 1 < s.phases.length) list.push({ type: 'phase' })
  if (d.settings.turns) list.push({ type: 'end' })
  return list
}

/** Every action this seat may take now, with the state it leads to. */
export function legalMoves(
  d: GameDefinition,
  s: GameState,
  seat: number,
  rng: () => number = Math.random,
): Move[] {
  const moves: Move[] = []
  for (const action of candidates(d, s, seat, rng)) {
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
    if (m.victors.length > 1 && !teamWin(m)) return m.victors.includes(seat) ? 0 : -1
    return m.victors.some((v) => allied(m, v, seat)) ? 1 : -1
  }
  return s.winner === seat ? 1 : -1
}

function evaluate(s: GameState, seat: number) {
  if (s.winner !== null) return outcome(s, seat) * 1e6
  return positionScore(s, seat)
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
  copy.seed = Math.floor(rng() * 4294967296) >>> 0
  const m = copy.match
  if (m) {
    const hidden = m.hands.map((_, i) => i).filter((i) => !allied(m, i, seat))
    // Simultaneous bids and draft picks are secret, even before the final
    // player chooses. Each bidder keeps their own remaining set of bids.
    for (const [i, card] of m.sealed.entries()) {
      if (i === seat || card < 0) continue
      const pool = [...m.hands[i], card].sort((a, b) => a - b)
      shuffle(pool)
      m.sealed[i] = pool.pop()!
      m.hands[i] = pool
    }
    if (m.id !== 'masks') {
      const pool = [...m.deck, ...hidden.flatMap((i) => m.hands[i])].sort((a, b) => a - b)
      shuffle(pool)
      m.deck = pool.splice(0, m.deck.length)
      for (const i of hidden) m.hands[i] = pool.splice(0, m.hands[i].length).sort((a, b) => a - b)
    } else shuffle(m.deck.sort((a, b) => a - b))
    const c = m.mission
    if (c && c.culprit !== undefined) {
      const possible = plausible(c)
      if (possible.length) c.culprit = pick(possible, rng)
    }
  }
  const packs = copy.entities.flatMap((e) => (e.components.Deck ? [e.components.Deck.cards] : []))
  const hands = copy.players.filter((_, i) => i !== seat).map((p) => p.hand)
  // Keep separate workshop decks separate: cards from two packs may have
  // different owners, powers or roles.
  for (const cards of [...packs, ...hands])
    shuffle(cards.sort((a, b) => a.name.localeCompare(b.name)))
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
  const list = candidates(d, s, seat, rng)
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
  while (s.winner === null && steps < depth && performance.now() < deadline) {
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
  return s.winner !== null ? outcome(s, seat) : Math.tanh(evaluate(s, seat) / 50) * 0.5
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
  if (state.winner !== null || !state.players[seat]) return
  const budget = Math.max(0, budgetMs ?? (level === 'hard' ? 900 : 250))
  const deadline = performance.now() + budget
  if (state.runtime?.pending) {
    const answers = candidates(d, state, seat, rng)
    return level === 'easy' && answers.length ? pick(answers, rng) : answers[0]
  }
  if (state.series)
    return state.active === seat ? seriesDecision(d, project(state, seat), level, rng) : undefined
  if (state.astra) {
    if (state.active !== seat) return
    if (state.astra.deployment) {
      const complete = state.astra.deployment.roster.every(
        (e) => e.components.Ownership !== seat || state.entities.some((q) => q.id === e.id),
      )
      return { type: 'deployment', kind: complete ? 'ready' : 'default', revision: state.revision }
    }
    if (!state.astra.allocation && turnActions >= 18) return { type: 'end' }
    const choice = astraDecision(d.board, state, level, rng, deadline)
    try {
      act(d, state, choice, seat)
      return choice
    } catch {
      return { type: 'end' }
    }
  }
  const m = state.match
  if (m && state.active !== seat && m.id !== 'gale') return
  if (m?.parlor) {
    const choices = project(state, seat).match!.choices
    const best = Math.max(...choices.map((c) => c.amount ?? 0))
    const options = choices
      .map((_, i) => i)
      .filter(
        (i) =>
          (level === 'easy' && m.id !== 'alibis' && m.id !== 'lexicon' && m.id !== 'quays') ||
          (choices[i].amount ?? 0) === best,
      )
    return { type: 'choose', index: pick(options, rng) }
  }
  if (m && isTraditional(m.id))
    return { type: 'choose', index: traditionalBot(project(state, seat).match!, seat, level, rng) }
  if (m?.mission?.phase === 'accuse' && level !== 'easy') {
    const remaining = plausible(m.mission)
    if (remaining.length) return { type: 'choose', index: pick(remaining, rng) }
  }
  if (m?.stakes && state.active === seat && !m.classic?.result) {
    const b = m.stakes
    if (b.phase !== 'draw') {
      const options = classicCardMoves(state, m)
      const wager = b.phase === 'wager'
      const strength = wager ? 0 : pokerScore(m.hands[seat], m.variant).type
      const price = Math.max(...b.paid) - b.paid[seat]
      const risk = level === 'easy' ? rng() * 130 : 20 + strength * 25 + (rng() < 0.1 ? 60 : 0)
      const wanted = wager ? Math.max(2, Math.min(100, b.opening[seat] * 0.1)) : risk
      let index = !wager && price > risk && options[1]?.label === 'Se coucher' ? 1 : 0
      if (wager || (!index && (strength > 1 || rng() < 0.15)))
        options.forEach((o, i) => {
          if (o.amount && o.amount <= wanted) index = i
        })
      return { type: 'choose', index }
    }
    if (
      m.id === 'blackjack' &&
      level === 'hard' &&
      twentyOne(m.hands[seat]) === 11 &&
      twentyOne(m.table) < 11 &&
      classicCardMoves(state, m).length === 3
    )
      return { type: 'choose', index: 2 }
  }
  const basic = m && !m.variant?.rules.length && !d.settings.workshop && !m.mission
  if (basic && m.id === d.settings.edition && seat === state.active) {
    const index =
      m.id === 'chess'
        ? chessDecision(m, seat, level, deadline, rng)
        : m.id === 'four' || m.id === 'noughts'
          ? lineDecision(state, level, deadline, rng)
          : m.id === 'go'
            ? goDecision(m, seat, level, rng)
            : level !== 'easy'
              ? cardPlan(m, seat, level === 'hard')
              : undefined
    if (index !== undefined) return { type: 'choose', index }
  }
  // Sample private information BEFORE generating successors. Otherwise the
  // first draw, a hidden bid or a die roll could give away the real outcome.
  const sample = determinize(state, seat, rng)
  let moves = legalMoves(d, sample, seat, rng)
  if (!moves.length) return
  if (m?.id === 'gale' && state.active !== seat && level === 'easy' && rng() < 0.5) return
  const end = moves.find((m) => m.action.type === 'end')
  const others = moves.filter((m) => m.action.type !== 'end')
  if (end && (!others.length || turnActions >= { easy: 2, medium: 4, hard: 5 }[level]))
    return end.action
  if (end && others.length) moves = others.concat(turnActions ? [end] : [])
  if (moves.length === 1) return moves[0].action
  if (level === 'easy') return pick(moves, rng).action
  const win = moves.find((v) => outcome(v.next, seat) === 1)
  if (win) return win.action

  if (m?.id === 'gale') {
    const reaction = moves.find((v) => v.action.type === 'gale')
    if (reaction) return reaction.action
    if (!m.classic?.called) {
      const announce = moves.find((v) => v.next.match?.classic?.called)
      if (announce) return announce.action
    }
    if (m.classic?.debt) {
      const defend = moves.filter((v) => v.next.match!.hands[seat].length < m.hands[seat].length)
      if (defend.length) moves = defend
    }
  }
  if (m?.id === 'president' && !m.table.length && !m.variant?.rules.length) {
    // Selecting a group size is a separate action. Never switch sizes forever.
    const play = moves.filter((v) => v.next.match!.hands[seat].length < m.hands[seat].length)
    const bigger = moves.filter((v) => v.next.match!.step > m.step && !v.next.match!.table.length)
    if (bigger.length && level === 'hard') return bigger[bigger.length - 1].action
    if (play.length) moves = play
  }
  if (state.duel) {
    const safe = moves.filter(
      (v) =>
        v.next.winner !== null ||
        !legalMoves(d, v.next, v.next.active, rng).some((r) => outcome(r.next, seat) < 0),
    )
    if (safe.length) moves = safe
  }
  if (m?.id === 'draughts' || m?.id === 'reversi' || m?.id === 'prism' || m?.id === 'chess')
    return boardSearch(
      moves,
      seat,
      level,
      deadline,
      (s) => legalMoves(d, s, s.active, rng),
      (s) => evaluate(s, seat),
      rng,
    ).action

  // Baseline score for every legal choice. Only compare complete batches:
  // each action faces the same unknown deal and receives the same sample count.
  const graded = moves.map((move) => ({
    move,
    base: evaluate(move.next, seat),
    total: 0,
    tie: rng(),
  }))
  let rounds = 0
  if (level === 'hard') {
    const depth = m?.mission ? 6 : 14
    const maxRounds = Math.min(96, Math.ceil(600 / moves.length))
    for (; rounds < maxRounds && performance.now() < deadline; rounds++) {
      const world = rounds === 0 ? sample : determinize(state, seat, rng)
      const results: number[] = []
      for (const { move } of graded) {
        if (performance.now() >= deadline) break
        try {
          const next = rounds === 0 ? move.next : act(d, world, move.action, seat)
          results.push(rollout(d, next, seat, rng, depth, deadline))
        } catch {
          // A move may be unavailable in a sampled workshop position.
          results.push(-1)
        }
      }
      if (results.length !== graded.length || performance.now() >= deadline) break
      for (const [i, v] of results.entries()) graded[i].total += v
    }
  }
  const score = (v: (typeof graded)[number]) =>
    v.base + v.tie * (level === 'medium' ? 3 : 0.25) + (28 * v.total) / (rounds + 2)
  return graded.sort((a, b) => score(b) - score(a))[0].move.action
}
