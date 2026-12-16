import { describe, expect, it } from 'vitest'
import { act, decide, legalMoves, project, start, type BotLevel } from '../packages/engine/src'
import { edition } from '../packages/asset-library/src'
import type { GameDefinition, GameState } from '../packages/game-schema/src'

const chess = edition('chess', 2)
const square = (s: string) => (8 - Number(s[1])) * 8 + 'abcdefgh'.indexOf(s[0])
function play(line: string) {
  let state = start(chess, 1)
  for (const step of line.split(' ')) {
    const index = project(state, state.active).match!.choices.findIndex(
      (m) => m.from === square(step) && m.cell === square(step.slice(2)),
    )
    state = act(chess, state, { type: 'choose', index })
  }
  return state
}
function pick(
  definition: GameDefinition,
  state: GameState,
  level: BotLevel = 'hard',
  budgetMs = 180,
) {
  const action = decide({ definition, state, level, seat: state.active, budgetMs }, () => 0.41)
  if (!action) throw Error('Bot failed to play')
  return action
}

describe('chess tactics', () => {
  it('still prevents mate in one when the search starts with no time left', () => {
    const danger = play('e2e4 e7e5 f1c4 b8c6 d1h5')
    for (const level of ['medium', 'hard'] as const) {
      const defended = act(chess, danger, pick(chess, danger, level, 0))
      expect(legalMoves(chess, defended, 0).some((m) => m.next.match!.victors.length === 1)).toBe(
        false,
      )
    }
  })
  for (const level of ['medium', 'hard'] as const) {
    it(level + ' delivers mate and defends against the four-move mate', () => {
      const attack = play('f2f3 e7e5 g2g4')
      expect(act(chess, attack, pick(chess, attack, level)).match!.victors).toEqual([1])
      const danger = play('e2e4 e7e5 f1c4 b8c6 d1h5')
      const before = structuredClone(danger)
      const reply = act(chess, danger, pick(chess, danger, level, 400))
      expect(danger).toEqual(before)
      expect(legalMoves(chess, reply, 0).some((m) => m.next.match!.victors.length === 1)).toBe(
        false,
      )
    })
    it(level + ' takes a hanging queen but refuses a pawn defended by a rook', () => {
      const loose = play('e2e4 e7e5 d1h5 b8c6 h5e5')
      const reply = act(chess, loose, pick(chess, loose, level))
      expect(reply.match!.tiles).not.toContain(5)
      const trap = start(chess, 1)
      const m = trap.match!
      m.tiles.fill(0)
      m.classic = { positions: [], castle: 0, quiet: 0 }
      m.tiles[square('a1')] = 6
      m.tiles[square('h8')] = -6
      m.tiles[square('d1')] = 5
      m.tiles[square('d5')] = -1
      m.tiles[square('d8')] = -4
      const move = act(chess, trap, pick(chess, trap, level))
      expect(move.match!.tiles[square('d5')]).toBe(-1)
    })
  }
  it('sets up a forced mate in two against every legal defense', () => {
    const s = start(chess, 1),
      m = s.match!
    m.tiles.fill(0)
    m.tiles[square('a8')] = -6
    m.tiles[square('c6')] = 6
    m.tiles[square('f2')] = 5
    m.classic = { castle: 0, quiet: 0, positions: [] }
    const next = act(chess, s, pick(chess, s, 'hard', 750))
    expect(next.winner).toBeNull()
    const replies = legalMoves(chess, next, 1)
    expect(replies.length).toBeGreaterThan(0)
    for (const { next: response } of replies) {
      expect(response.winner).toBeNull()
      expect(act(chess, response, pick(chess, response)).match!.victors).toEqual([0])
    }
  })

  it('avoids repeating a position when a winning alternative is available', () => {
    const s = play('e2e4 e7e5 d1h5 b8c6 h5e5')
    const draw = legalMoves(chess, s, 1).find((v) => v.next.match!.tiles[square('e7')] === -5)!
    const key = draw.next.match!.classic!.positions!.at(-1)!
    s.match!.classic!.positions!.push(key, key)
    expect(act(chess, s, draw.action).match!.victors).toHaveLength(2)
    const next = act(chess, s, pick(chess, s))
    expect(next.winner).toBeNull()
    expect(next.match!.tiles).not.toContain(5)
  })
  it('handles the second promotion choice and picks a mating piece', () => {
    const s = start(chess, 1)
    const m = s.match!
    m.tiles.fill(0)
    m.tiles[square('c7')] = 6
    m.tiles[square('a8')] = -6
    m.tiles[square('g8')] = 1
    m.tiles[square('a7')] = -1
    m.classic = { castle: 0, positions: [], quiet: 0, promote: square('g8') }
    expect(act(chess, s, pick(chess, s)).match!.victors).toEqual([0])
  })
  it('keeps a useful move when the budget runs out before a full search', () => {
    const s = start(chess, 1)
    const move = pick(chess, s, 'hard', 0)
    expect(move).not.toEqual({ type: 'choose', index: 0 })
    expect(act(chess, s, move).active).toBe(1)
    expect(decide({ definition: chess, state: s, seat: 1, level: 'hard' })).toBeUndefined()
  })
})

describe('other tables', () => {
  it('blocks an immediate line in Connect Four and plays for the center', () => {
    const d = edition('four', 2)
    const s = start(d, 3)
    expect(act(d, s, pick(d, s, 'hard', 15)).match!.tiles[38]).toBe(0)
    s.match!.tiles.splice(35, 7, 1, 1, 1, -1, 0, 0, -1)
    for (const level of ['medium', 'hard'] as const)
      expect(act(d, s, pick(d, s, level, 60)).match!.tiles[38]).toBe(0)
  })
  it('fights a fork instead of taking another corner in tic-tac-toe', () => {
    const d = edition('noughts', 2)
    const s = start(d, 2)
    s.match!.tiles = [0, -1, -1, -1, 1, -1, -1, -1, 0]
    s.active = 1
    const next = act(d, s, pick(d, s))
    expect(next.match!.lastCell! % 2).toBe(1)
  })
  it('rescues a group in atari instead of filling its last liberty elsewhere', () => {
    const d = edition('go', 2)
    const s = start(d, 7)
    const t = s.match!.tiles
    t[10] = 0
    t[1] = t[9] = t[11] = 1
    expect(act(d, s, pick(d, s)).match!.lastCell).toBe(19)
  })
  it('announces Rafale, counters, and reflects a penalty instead of drawing', () => {
    const d = edition('gale', 2)
    const s = start(d, 4),
      m = s.match!
    m.hands = [
      [0, 14],
      [16, 18, 20],
    ]
    m.wind = 0
    const next = act(d, s, pick(d, s))
    expect(next.match!.classic!.called).toBe(true)
    m.hands[1] = [16]
    m.classic!.exposed = 1
    expect(pick(d, s)).toEqual({ type: 'gale', choice: 'counter' })
    delete m.classic!.exposed
    m.classic!.debt = 4
    m.classic!.sender = 1
    m.hands[0].push(22)
    const reply = act(d, s, pick(d, s))
    expect(reply.active).toBe(1)
    expect(reply.match!.classic!.debt).toBe(4)
    expect(reply.match!.hands[0]).not.toContain(14)
  })
  it('keeps a strong blackjack hand regardless of the next card and dealer hole card', () => {
    const d = edition('blackjack', 2)
    const s = start(d, 7)
    s.active = 1
    s.match!.hands[1] = [8, 21]
    expect(pick(d, s)).toEqual({ type: 'choose', index: 1 })
    s.match!.deck.reverse()
    expect(pick(d, s)).toEqual({ type: 'choose', index: 1 })
  })
  it('does not consult hidden cards when comparing unseen draws', () => {
    const d = edition('rummy', 2)
    const s = start(d, 7)
    const copy = structuredClone(s),
      m = copy.match!
    m.deck.reverse()
    ;[m.deck[0], m.hands[1][0]] = [m.hands[1][0], m.deck[0]]
    for (const level of ['medium', 'hard'] as const)
      expect(pick(d, s, level, 0)).toEqual(pick(d, copy, level, 0))
  })
  it('validates a poker hand once the last exchange is used', () => {
    const d = edition('poker', 2)
    let s = start(d, 7)
    for (let i = 0; i < 3; i++) s = act(d, s, { type: 'choose', index: 0 })
    expect(act(d, s, pick(d, s)).active).toBe(1)
  })
})
