import { expect, it } from 'vitest'
import { edition } from '../packages/asset-library/src'
import { start, project, act } from '../packages/engine/src'
import { placement, parlorFace } from '../packages/game-schema/src'
it('war hides both piles and the face-down stakes, resolving an ace high over a king', () => {
  const d = edition('battlecards', 2)
  let s = start(d, 17)
  expect(new Set(s.match!.hands.flat()).size).toBe(52)
  expect(project(s, 0).match!.hands.flat()).toEqual([])
  s.match!.hands = [
    [0, 1, 12],
    [13, 14, 11],
  ]
  s = act(d, s, { type: 'choose', index: 0 })
  expect(s.match!.parlor!.duel).toBe(true)
  expect(project(s, 1).match!.table).toEqual([])
  s = act(d, s, { type: 'choose', index: 0 })
  expect(s.winner).toBe(0)
  expect(s.match!.hands[0]).toHaveLength(6)
  expect(parlorFace('battlecards', 12)).toBe('A♠')
})
it('tarot redeals when all pass, without assigning a contract', () => {
  const d = edition('tarot', 4)
  let s = start(d, 22)
  const before = s.match!.hands[0]
  for (let i = 0; i < 4; i++) s = act(d, s, { type: 'choose', index: 0 })
  expect(s.match!.hands[0]).not.toEqual(before)
  expect(s.match!.parlor!.taker).toBeUndefined()
  expect(s.match!.deck).toHaveLength(6)
})
it('checks the rack, edges, centre, intersections and reused premiums', () => {
  const empty = Array(121).fill(-1)
  expect(placement(empty, [0, 18], 0, 1, 'AS')).toBeUndefined()
  expect(placement(empty, [0, 18], 60, 1, 'AA')).toBeUndefined()
  const first = placement(empty, [0, 18], 60, 1, 'AS')!
  expect(first.score).toBe(4)
  expect(placement(first.tiles, [8], 60, 11, 'AI')!.score).toBe(2)
  expect(placement(first.tiles, [8, 11], 60, 11, 'IL')).toBeUndefined()
  expect(placement(first.tiles, [0, 18], 0, 1, 'AS')).toBeUndefined()
  expect(placement(first.tiles, [0, 18], 65, 1, 'AS')).toBeUndefined()
})
it('revalidates free placements server side', () => {
  const d = edition('lexicon', 2)
  const s = start(d, 1)
  s.match!.hands[0] = [0, 18, 0, 0, 0, 0, 0]
  expect(() => act(d, s, { type: 'choose', index: 0, input: '60:1:XYZ' })).toThrow()
  const next = act(d, s, { type: 'choose', index: 0, input: '60:1:AS' })
  expect(next.match!.tiles.slice(60, 62)).toEqual([0, 18])
  expect(next.match!.hands[0]).toHaveLength(7)
})
it('keeps refutations private and can reconstruct the notebook', () => {
  const d = edition('alibis', 3)
  let s = start(d, 9)
  s.match!.hands = [[0], [1, 6], [2, 14]]
  s.match!.tokens[0] = 0
  s.match!.parlor!.phase = 'Interroger'
  s = act(d, s, { type: 'choose', index: 6 })
  expect(s.active).toBe(1)
  s = act(d, s, { type: 'choose', index: 0 })
  expect(project(s, 0).match!.parlor!.notes![0]).toContain(1)
  expect(project(s, 2).match!.parlor!.notes![0]).toEqual([])
  expect(project(s, -1).match!.parlor!.notes!.flat()).toEqual([])
})
it('three dreamers submit five scenes and neither decoy may be voted for by its author', () => {
  const d = edition('visions', 3)
  let s = act(d, start(d, 3), { type: 'choose', index: 0, input: 'Le train de minuit' })
  for (let i = 0; i < 5; i++) s = act(d, s, { type: 'choose', index: 0 })
  const m = s.match!
  expect(m.market).toHaveLength(5)
  const view = project(s, 1).match!
  expect(view.parlor!.extra).toBeUndefined()
  expect(view.choices.map((c) => c.card)).not.toContain(m.parlor!.extra![1])
  expect(view.choices).toHaveLength(3)
  for (let i = 0; i < 2; i++) {
    const index = project(s, s.active).match!.choices.findIndex((x) => x.card === m.sealed[0])
    s = act(d, s, { type: 'choose', index })
  }
  expect(s.players.map((x) => x.points)).toEqual([0, 2, 2])
})
it('harbor uses two dice before allowing purchase and auctions', () => {
  const d = edition('quays', 2)
  const s = start(d, 10)
  expect(project(s, 0).match!.choices.map((x) => x.label)).toEqual(['Lancer les dés'])
  const next = act(d, s, { type: 'choose', index: 0 })
  expect(next.match!.market).toHaveLength(2)
  next.match!.tokens[0] = 1
  next.match!.parlor!.phase = 'Acheter ou vendre aux enchères'
  const auction = act(d, next, { type: 'choose', index: 1 })
  expect(auction.active).toBe(1)
  const bid = act(d, auction, { type: 'choose', index: 1 })
  const paid = act(d, bid, { type: 'choose', index: 0 })
  expect(paid.match!.owners[1]).toBe(1)
  expect(paid.players[1].points).toBe(990)
})
