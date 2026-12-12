import { expect, it } from 'vitest'
import { blank, duel } from '../packages/asset-library/src'
import { act, canRecharge, duelCard, project, start } from '../packages/engine/src'
import { applyPatch, difference } from '../packages/networking/src'

const strike = { type: 'duel', choice: 'strike' } as const
const guard = { type: 'duel', choice: 'guard' } as const
const again = { type: 'duel', choice: 'again' } as const

it('deals a single 52-card pack, keeps the draw order private and rejects illegal actions', () => {
  const d = duel(),
    s = start(d, 1)
  const deck = s.entities.find((e) => e.id === 'draw')!.components.Deck!
  const visible = s.entities.flatMap((e) => (e.components.Card ? [e.components.Card.data] : []))
  expect(visible).toHaveLength(6)
  expect(deck.cards).toHaveLength(46)
  expect(new Set([...visible, ...deck.cards].map((c) => c.name)).size).toBe(52)
  for (const viewer of [-1, 0, 1]) {
    const v = project(s, viewer)
    expect(v.seed).toBe(0)
    expect(
      v.entities.find((e) => e.id === 'draw')!.components.Deck!.cards.every((c) => c.name === '?'),
    ).toBe(true)
    expect(duelCard(v, 0, 'attack').data.power).toBe(7)
  }
  expect(() => act(d, s, strike, 1)).toThrow()
  expect(() => act(d, s, strike, -1)).toThrow()
  expect(() => act(d, s, again)).toThrow()
  expect(() => act(d, s, { type: 'end' })).toThrow()
  expect(() => act(d, s, { type: 'draw', id: 'draw' })).toThrow()
  expect(() => act(blank(), start(blank()), strike)).toThrow()
  d.entities.pop()
  expect(() => start(d)).toThrow()
})

it('absorbs overkill and consumes the next attack only on the next turn', () => {
  const d = duel(),
    s = start(d, 1)
  let next = act(d, s, strike)
  expect(duelCard(s, 1, 'shield').data.power).toBe(6)
  expect(duelCard(next, 1, 'shield').data.power).toBe(0)
  expect(next.players[1].health).toBe(20)
  expect(next.events[0].pieceId).toBe('shield-1')
  expect(next.active).toBe(1)
  expect(duelCard(next, 1, 'attack').data.power).toBe(10)
  expect(duelCard(next, 0, 'attack').data.power).toBe(11)
  next = act(d, act(d, next, strike), strike)
  expect(next.players[1].health).toBe(9)
  expect(duelCard(next, 1, 'life').data.power).toBe(9)
  expect(next.events[0].pieceId).toBe('life-1')
})

it('requires a stronger card to recharge and enforces the two-charge limit', () => {
  const d = duel()
  expect(() => act(d, start(d, 2), guard)).toThrow()
  let s = start(d, 1)
  const first = duelCard(s, 0, 'attack').data
  s = act(d, s, guard)
  expect(duelCard(s, 0, 'shield').data).toEqual(first)
  expect(s.players[0].recharges).toBe(1)
  s = act(d, act(d, s, strike), guard)
  expect(duelCard(s, 0, 'shield').data.power).toBe(11)
  expect(s.players[0].recharges).toBe(0)
  s = act(d, s, strike)
  duelCard(s, 0, 'shield').data.power = 0
  expect(canRecharge(s, 0)).toBe(false)
  expect(() => act(d, s, guard)).toThrow()
})

it('synchronizes a complete game and a fresh rematch, including both players and observers', () => {
  const d = duel()
  let s = start(d, 37)
  for (let i = 0; i < 36; i++) {
    const prior = s
    if (s.winner === null) s = act(d, s, canRecharge(s, s.active) ? guard : strike)
    else {
      expect(() => act(d, s, strike)).toThrow()
      expect(() => act(d, s, again, -1)).toThrow()
      s = act(d, s, again, 1 - s.winner)
      expect(s.turn).toBe(1)
      expect(s.active).toBe(1 - prior.winner!)
      expect(s.players.map((p) => [p.health, p.recharges])).toEqual([
        [20, 2],
        [20, 2],
      ])
      expect(s.winner).toBeNull()
      expect(s.events).toHaveLength(1)
    }
    for (const seat of [0, 1, -1]) {
      const before = project(prior, seat),
        after = project(s, seat)
      const patch = JSON.parse(JSON.stringify(difference(before, after)))
      expect(applyPatch(before, patch)).toEqual(after)
    }
    if (prior.winner !== null) return
  }
  throw Error('Duel did not finish')
})
