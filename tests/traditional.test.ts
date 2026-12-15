import { expect, it } from 'vitest'
import { edition } from '../packages/asset-library/src'
import { act, start, project } from '../packages/engine/src'
import { type Move, type Title, traditionalIds, collection } from '../packages/game-schema/src'

function table(id: Title, n = 2) {
  const d = edition(id, n)
  let s = start(d, 47)
  const moves = () => project(s, s.active).match!.choices
  return {
    get s() {
      return s
    },
    get m() {
      return s.match!
    },
    moves,
    play(where: (move: Move) => boolean = () => true) {
      const index = moves().findIndex(where)
      expect(index).toBeGreaterThanOrEqual(0)
      s = act(d, s, { type: 'choose', index })
    },
  }
}
it('keeps the passed cards private and starts with the two of clubs after a simultaneous exchange', () => {
  const t = table('hearts', 4)
  const first = t.m.hands[0].slice(0, 3)
  for (let i = 0; i < 3; i++) t.play()
  expect(project(t.s, 0).match!.classic!.outgoing![0]).toEqual(first)
  for (const viewer of [1, 2, 3, -1]) {
    const m = project(t.s, viewer).match!
    expect(m.classic!.outgoing!.flat()).toEqual([])
    expect(m.hands.flat().some((c) => first.includes(c))).toBe(false)
  }
  for (let i = 0; i < 9; i++) t.play()
  expect(t.m.hands[1]).toEqual(expect.arrayContaining(first))
  expect(new Set(t.m.hands.flat()).size).toBe(52)
  expect(t.moves().map((o) => o.card)).toEqual([26])
  t.play()
  expect(t.moves().every((o) => o.card! >= 26 && o.card! < 39)).toBe(true)
})
it('shooting the moon reverses all 26 penalties and the lowest total wins', () => {
  const t = table('hearts')
  t.m.classic = { broken: true }
  t.m.tricks = [25, 0]
  t.m.step = 25
  t.m.limit = 1
  t.m.hands = [[25], [1]]
  t.play()
  t.play()
  expect(t.s.players.map((x) => x.points)).toEqual([0, 26])
  expect(t.s.winner).toBe(0)
})
it('old maid only offers numbered backs, removes pairs and leaves the unpaired jack', () => {
  const t = table('oldmaid')
  t.m.hands = [[0], [26, 9]]
  expect(t.moves().map((o) => o.card)).toEqual([undefined, undefined])
  t.play((o) => o.slot === 0)
  expect(t.m.hands).toEqual([[], [9]])
  expect(t.s.winner).toEqual(0)
})
it('go fish takes every matching card, banks a book and keeps the hand', () => {
  const t = table('gofish', 3)
  t.m.hands = [[0, 13, 4], [26, 39, 6], [12]]
  t.m.deck = [10, 9]
  t.play((o) => o.slot === 1)
  t.play((o) => o.card === 0)
  expect(t.m.hands).toEqual([[4], [6], [12]])
  expect(t.m.sets[0]).toEqual([0])
  expect(t.s.players[0].points).toBe(1)
  expect(t.s.active).toBe(0)
  t.play((o) => o.slot === 2)
  t.play()
  expect(t.s.active).toBe(1)
  expect(t.m.hands[0]).toContain(9)
})
it('one shared edge can complete two boxes and keep the turn', () => {
  const t = table('boxes')
  for (const i of [1, 3, 9, 13, 19, 21]) t.play((o) => o.cell === i)
  t.play((o) => o.cell === 11)
  expect(t.m.owners[10]).toBe(0)
  expect(t.m.owners[12]).toBe(0)
  expect(t.s.active).toBe(0)
  expect(t.s.players[0].points).toBe(2)
})
it('a mill protects its stones while another stone can be taken', () => {
  const t = table('mills')
  for (const i of [0, 8, 3, 10, 21, 12]) t.play((o) => o.cell === i)
  expect(
    t
      .moves()
      .map((o) => o.cell)
      .sort(),
  ).toEqual([0, 21, 3])
  t.play((o) => o.cell === 21)
  t.play((o) => o.cell === 48)
  t.play((o) => o.cell === 32)
  t.play((o) => o.cell === 6)
  expect(t.moves().map((o) => o.cell)).toEqual([32])
})
it('Kalah gives an extra turn, captures opposite and sweeps on an empty row', () => {
  const t = table('kalah')
  t.play((o) => o.cell === 2)
  expect(t.s.active).toBe(0)
  expect(t.m.tiles.reduce((a, b) => a + b)).toBe(48)
  t.m.tiles = [1, 0, 0, 0, 0, 0, 20, 0, 0, 0, 0, 5, 2, 20]
  t.play()
  expect(t.s.players.map((x) => x.points)).toEqual([26, 22])
  expect(t.s.winner).toBe(0)
})
it('the six games reach results at maximum capacity and every public state hides unrevealed cards', () => {
  for (const id of traditionalIds) {
    const t = table(id, collection[id].max)
    while (t.s.winner === null && t.s.revision < 600) {
      const m = project(t.s, -1).match!
      expect(
        m.hands.flat().length +
          m.choices.length +
          m.deck.length +
          (m.classic?.outgoing?.flat().length ?? 0),
      ).toBe(0)
      t.play()
    }
    expect(t.s.winner, id).not.toBeNull()
  }
}, 30000)
