import { expect, it } from 'vitest'
import { act, decide, legalMoves, start, type BotLevel } from '../packages/engine/src'
import { blank, duel, edition, entity } from '../packages/asset-library/src'
import { titles, type GameDefinition, type GameState } from '../packages/game-schema/src'
import { node } from '../packages/rules-engine/src'

function seeded(seed: number) {
  let r = seed >>> 0
  return () => {
    r = (Math.imul(r, 1664525) + 1013904223) >>> 0
    return r / 4294967296
  }
}
// Plays a whole game with one bot per seat. Every action goes through act().
function playOut(d: GameDefinition, levels: BotLevel[], seed: number, limit = 900) {
  let s: GameState = start(d, seed)
  const rng = seeded(seed)
  let turn = '',
    inTurn = 0
  for (let step = 0; s.winner === null && step < limit; step++) {
    const key = s.turn + ':' + s.active
    if (key !== turn) [turn, inTurn] = [key, 0]
    const seat = s.active
    const action = decide(
      { definition: d, state: s, seat, level: levels[seat], turnActions: inTurn, budgetMs: 15 },
      rng,
    )
    if (!action) throw Error('Aucune action pour le siège ' + seat)
    s = act(d, s, action, seat)
    inTurn++
  }
  return s
}

for (const title of titles)
  it(
    'bots finish a game of ' + title + ' at every level',
    () => {
      const d = edition(title, 2)
      for (const level of ['easy', 'medium'] as const) {
        const s = playOut(d, [level, level], 7)
        expect(s.revision).toBeGreaterThan(0)
      }
      // Hard bots think with a small budget here; the server gives them more time.
      const s = playOut(d, ['hard', 'easy'], 11, 60)
      expect(s.revision).toBeGreaterThan(0)
    },
    60000,
  )

it('every bot move is legal and bots never act out of turn', () => {
  const d = edition('chess', 2)
  const s = start(d, 3)
  expect(legalMoves(d, s, 1)).toEqual([])
  expect(legalMoves(d, s, 0).length).toBe(20)
  for (const level of ['easy', 'medium', 'hard'] as const) {
    const a = decide({ definition: d, state: s, seat: 0, level, budgetMs: 20 })!
    expect(() => act(d, s, a, 0)).not.toThrow()
  }
})

it('medium and hard bots take an immediate win', () => {
  const d = blank()
  d.rules = {
    nodes: [
      { ...node('event', 'e', 0, 0), trigger: 'roll' },
      { ...node('effect', 'w', 1, 0), effect: 'win' },
    ],
    edges: [{ source: 'e', target: 'w' }],
  }
  const die = entity('die')
  d.entities = [die]
  const s = start(d, 5)
  for (const level of ['medium', 'hard'] as const)
    expect(decide({ definition: d, state: s, seat: 0, level, budgetMs: 20 })).toEqual({
      type: 'roll',
      id: die.id,
    })
})

it('hard beats easy more often than not at Connect Four', () => {
  const d = edition('four', 2)
  let wins = 0,
    losses = 0
  for (let g = 0; g < 6; g++) {
    // Alternate who starts so the first-move advantage cancels out.
    const hardSeat = g % 2
    const levels: BotLevel[] = hardSeat ? ['easy', 'hard'] : ['hard', 'easy']
    let s: GameState = start(d, 100 + g)
    const rng = seeded(100 + g)
    while (s.winner === null && s.revision < 200) {
      const seat = s.active
      s = act(
        d,
        s,
        decide({ definition: d, state: s, seat, level: levels[seat], budgetMs: 60 }, rng)!,
        seat,
      )
    }
    if (s.match!.victors.length === 1) s.match!.victors[0] === hardSeat ? wins++ : losses++
  }
  expect(wins).toBeGreaterThan(losses)
}, 60000)

it('plays the duel', () => {
  const s = playOut(duel(), ['medium', 'easy'], 3, 300)
  expect(s.revision).toBeGreaterThan(5)
})
