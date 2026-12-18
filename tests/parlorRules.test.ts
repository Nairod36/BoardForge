import { expect, it } from 'vitest'
import { edition } from '../packages/asset-library/src'
import { start, project, act } from '../packages/engine/src'
import { placement, parlorFace, banknotes, portPrice, draftWord } from '../packages/game-schema/src'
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
  expect(s.active).toBe(1)
  expect(s.match!.lead).toBe(1)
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
  expect(next.match!.hands[0]).toHaveLength(5)
  expect(next.players[0].points).toBe(0)
  const accepted = act(d, next, { type: 'choose', index: 0 })
  expect(accepted.players[0].points).toBe(4)
  expect(accepted.match!.hands[0]).toHaveLength(7)
  const challenged = act(d, next, { type: 'choose', index: 1 })
  const undone = act(d, challenged, { type: 'choose', index: 1 })
  expect(undone.active).toBe(1)
  expect(undone.match!.tiles).toEqual(s.match!.tiles)
  expect(undone.match!.deck).toEqual(s.match!.deck)
  expect(undone.players[0].points).toBe(0)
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
  expect(view.parlor!.reveal).toBeUndefined()
  expect(view.choices.map((c) => c.card)).not.toContain(m.parlor!.extra![1])
  expect(view.choices).toHaveLength(3)
  for (let i = 0; i < 2; i++) {
    const index = project(s, s.active).match!.choices.findIndex((x) => x.card === m.sealed[0])
    s = act(d, s, { type: 'choose', index })
  }
  expect(s.players.map((x) => x.points)).toEqual([0, 2, 2])
  expect(s.match!.parlor!.roundScores).toEqual([0, 2, 2])
  expect(s.match!.parlor!.reveal!.find((x) => x.card === s.match!.parlor!.answer)?.votes).toEqual([
    1, 2,
  ])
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
  expect(paid.match!.parlor!.payments![0]).toMatchObject({ from: 1, to: -1, value: 10 })
})
it('only offers a purchase on a free lot and keeps it free when everyone declines', () => {
  const d = edition('quays', 2),
    choose = { type: 'choose' as const, index: 0 }
  let lots = 0,
    events = 0
  for (let seed = 1; seed < 35; seed++) {
    const s = start(d, seed)
    const rolled = act(d, s, choose)
    const i = rolled.match!.tokens[0]
    const opts = project(rolled, 0).match!.choices
    if (!portPrice[i]) {
      events++
      expect(opts.some((x) => x.label.startsWith('Acheter ') || x.label.includes('enchères'))).toBe(
        false,
      )
      continue
    }
    lots++
    expect(opts[1].label).toContain('Passer')
    const refused = act(d, rolled, { ...choose, index: 1 })
    const done = act(d, act(d, refused, choose), choose)
    expect(done.match!.owners[i]).toBe(-1)
    expect(done.active).toBe(0)
    expect(done.match!.parlor!.phase).toBe('Gestion')
    expect(done.players[0].points).toBe(1000)
    s.match!.owners[i] = 1
    const rent = act(d, s, choose)
    expect(rent.match!.parlor!.payments![0]).toMatchObject({
      from: 0,
      to: 1,
      value: 1000 - rent.players[0].points,
    })
    expect(rent.match!.parlor!.phase).toBe('Gestion')
  }
  expect(Math.min(lots, events)).toBeGreaterThan(0)
  expect(banknotes(987).reduce((v, x) => v + x.value * x.count, 0)).toBe(987)
})
it('includes existing tiles in the draft and keeps blanks at zero on later turns', () => {
  const board = Array(121).fill(-1)
  const first = placement(board, [26, 18], 60, 1, 'aS')!
  expect(first.score).toBe(2)
  const draft = draftWord(first.tiles, 62, 1, 'E')!
  expect(draft).toMatchObject({ word: 'ASE', start: 60, placed: [62] })
  expect(placement(first.tiles, [4], 60, 1, draft.word)?.score).toBe(2)
  expect(draftWord(board, 10, 1, 'AS')).toBeUndefined()
})
it('exchanges selected tiles only and rejects duplicate rack positions', () => {
  const d = edition('lexicon', 2)
  const s = start(d, 19)
  const m = s.match!,
    hand = [...m.hands[0]]
  const choose = { type: 'choose' as const, index: 0 }
  expect(() => act(d, s, { ...choose, input: 'swap:11' })).toThrow()
  hand[1] = m.deck[0]
  hand[5] = m.deck[1]
  const after = act(d, s, { ...choose, input: 'swap:15' })
  expect(after.match!.hands[0]).toEqual(hand)
  expect(after.match!.deck.length).toBe(m.deck.length)
  expect(after.active).toBe(1)
})
it('allows a summoned investigator to question in place on their turn', () => {
  const d = edition('alibis', 3)
  let s = start(d, 9)
  s.match!.tokens[0] = 0
  s.match!.tokens[1] = 1
  s.match!.hands = [[0], [1, 6], [2, 14]]
  s.match!.parlor!.phase = 'Interroger'
  s = act(d, s, { type: 'choose', index: 6 })
  s = act(d, s, { type: 'choose', index: 0 })
  expect(s.active).toBe(0)
  expect(project(s, 0).match!.choices.some((o) => o.caseId !== undefined)).toBe(true)
  s = act(d, s, { type: 'choose', index: 0 })
  const index = project(s, 1).match!.choices.findIndex((c) => c.label === 'Interroger sur place')
  expect(index).toBeGreaterThan(0)
  expect(act(d, s, { type: 'choose', index }).match!.parlor!.phase).toBe('Interroger')
})
it('accepts affordable custom bids only during a live auction', () => {
  const d = edition('quays', 2),
    s = start(d, 33)
  const bid = { type: 'choose' as const, index: 0, input: '3' }
  expect(() => act(d, s, bid)).toThrow()
  s.match!.tokens[0] = 1
  s.match!.parlor!.phase = 'Acheter ou vendre aux enchères'
  const auction = act(d, s, { type: 'choose', index: 1 })
  expect(() => act(d, auction, { ...bid, input: '1001' })).toThrow()
  const offer = act(d, auction, bid)
  expect(() => act(d, offer, bid)).toThrow()
  const high = act(d, offer, { ...bid, input: '17' })
  const won = act(d, high, { type: 'choose', index: 0 })
  expect(won.match!.owners[1]).toBe(0)
  expect(won.players.map((p) => p.points)).toEqual([983, 1000])
})
it('returns the lead to a slam bidder and counts the final Fool and penultimate One', () => {
  const d = edition('tarot', 4)
  let s = start(d, 13)
  const m = s.match!
  m.parlor!.phase = 'Annonce du chelem'
  m.parlor!.taker = s.active = 1
  m.parlor!.contract = 1
  m.tricks[1] = 17
  m.history = [56, 0, 1, 2]
  m.hands = [[4], [77], [5], [76]]
  m.sets[1] = Array.from({ length: 78 }, (_, i) => i).filter((c) => ![4, 77, 5, 76].includes(c))
  s = act(d, s, { type: 'choose', index: 1 })
  expect(s.match!.lead).toBe(1)
  for (let i = 0; i < 4; i++) s = act(d, s, { type: 'choose', index: 0 })
  expect(s.match!.tricks[1]).toBe(18)
  expect(s.match!.parlor!.lastPetit).toBe(true)
  expect(s.match!.parlor!.note).toContain('400')
  expect(s.players[1].points).toBe(3 * (25 + 91 - 36 + 10 + 400))
})
it('keeps captured cards face down in Scopa and excludes the final sweep', () => {
  const d = edition('scopa', 2)
  let s = start(d, 10)
  const m = s.match!
  m.hands = [[0], [11]]
  m.market = [10]
  s = act(d, s, { type: 'choose', index: 0 })
  expect(s.match!.parlor!.sweeps).toEqual([1, 0])
  expect(project(s, 1).match!.sets[0]).toEqual([-1, -1])
  s.match!.deck = []
  s.match!.market = [1]
  s.players[0].points = 15
  s = act(d, s, { type: 'choose', index: 0 })
  expect(s.match!.parlor!.sweeps).toEqual([1, 0])
})
it('matches the number of hidden stakes when a player only has one card left', () => {
  const d = edition('battlecards', 2)
  let s = start(d, 17)
  s.match!.hands = [
    [0, 12],
    [13, 14, 11],
  ]
  for (let i = 0; i < 2; i++) s = act(d, s, { type: 'choose', index: 0 })
  expect(s.match!.market).toEqual([12, 14])
  expect(s.match!.hands.map((h) => h.length)).toEqual([4, 1])
})
