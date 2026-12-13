import { it, expect } from 'vitest'
import { act, start, project } from '../packages/engine/src'
import { edition } from '../packages/asset-library/src'
import type { Title, Move, GameState } from '../packages/game-schema/src'
import { pokerScore, twentyOne, matched } from '../packages/engine/src/classicCards'

function play(id: Title, n = 2) {
  const d = edition(id, n)
  let s = start(d, 811)
  const choices = () => project(s, s.active).match!.choices
  function move(where: Partial<Move>) {
    const index = choices().findIndex((o) =>
      Object.entries(where).every(([k, v]) => o[k as keyof Move] === v),
    )
    expect(index, JSON.stringify(where)).toBeGreaterThanOrEqual(0)
    s = act(d, s, { type: 'choose', index })
    return s
  }
  return { choices, move, state: () => s, m: () => s.match! }
}

it('reproduces the first three chess move tree counts and finds mate', () => {
  const d = edition('chess', 2)
  function walk(s: GameState, depth: number): number {
    const moves = project(s, s.active).match!.choices
    return depth === 1
      ? moves.length
      : moves.reduce((n, _, index) => n + walk(act(d, s, { type: 'choose', index }), depth - 1), 0)
  }
  expect([1, 2, 3].map((d0) => walk(start(d), d0))).toEqual([20, 400, 8902])
  const { move, state } = play('chess')
  for (const [from, cell] of [
    [53, 45],
    [12, 28],
    [54, 38],
    [3, 39],
  ])
    move({ from, cell })
  expect(state().winner).toBe(1)
  expect(state().events[0].message).toContain('échec et mat')
}, 30000)
it('handles castling, attacked transit squares, en passant, underpromotion and stalemate', () => {
  const g = play('chess')
  for (const [from, cell] of [
    [52, 36],
    [8, 16],
    [36, 28],
    [11, 27],
    [28, 19],
  ])
    g.move({ from, cell })
  expect(g.m().tiles[27]).toBe(0)
  const b = play('chess')
  const t = b.m().tiles
  t.fill(0)
  t[4] = -6
  t[60] = 6
  t[63] = 4
  t[5] = -4
  expect(b.choices()).not.toContainEqual(expect.objectContaining({ from: 60, cell: 62 }))
  t[5] = 0
  b.move({ from: 60, cell: 62 })
  expect(b.m().tiles.slice(60)).toEqual([0, 4, 6, 0])
  const p = play('chess')
  const u = p.m().tiles
  u.fill(0)
  u[4] = -6
  u[60] = 6
  u[8] = 1
  p.move({ from: 8, cell: 0 })
  expect(p.choices()).toHaveLength(4)
  p.move({ label: 'Cavalier' })
  expect(p.m().tiles[0]).toBe(2)
  expect(p.m().victors).toEqual([0, 1])
  const pat = play('chess')
  const v = pat.m().tiles
  v.fill(0)
  v[0] = -6
  v[18] = 6
  v[17] = 5
  pat.move({ from: 17, cell: 10 })
  expect(pat.state().events[0].message).toContain('pat')
})
it('captures stones, rejects suicide and repeated positions and counts komi', () => {
  const g = play('go')
  g.m().tiles[1] = 1
  g.m().tiles[2] = g.m().tiles[10] = 0
  g.move({ cell: 0 })
  expect(g.m().tiles[1]).toBe(-1)
  expect(g.m().tricks[0]).toBe(1)
  expect(g.choices().some((o) => o.cell === 1)).toBe(false)
  const other = play('go')
  const next = other.m().tiles.slice()
  next[40] = 0
  other.m().classic!.positions!.push(next.join(''))
  expect(other.choices().some((o) => o.cell === 40)).toBe(false)
  other.move({ label: 'Passer' })
  other.move({ label: 'Passer' })
  expect(other.state().players.map((p) => p.points)).toEqual([0, 6.5])
  expect(other.state().winner).toBe(1)
})
it('uses a 7 by 6 gravity board without extraction, and finds a diagonal', () => {
  const g = play('four')
  expect(g.m().tiles).toHaveLength(42)
  for (const col of [0, 1, 1, 2, 4, 2, 2, 3, 4, 3, 5, 3, 3]) {
    expect(g.choices().every((o) => o.kind === 'drop')).toBe(true)
    g.move({ cell: g.choices().find((o) => o.cell! % 7 === col)!.cell })
  }
  expect(g.m().winning).toHaveLength(4)
  expect(g.state().winner).toBe(0)
})
it('forces a chain of jumps, flips discs and ends a row of three', () => {
  const g = play('draughts'),
    t = g.m().tiles
  t.fill(0)
  t[49] = t[55] = 1
  t[42] = t[28] = -1
  expect(g.choices()).toHaveLength(1)
  g.move({ from: 49, cell: 35 })
  expect(g.state().active).toBe(0)
  expect(g.m().classic?.chain).toBe(35)
  g.move({ from: 35, cell: 21 })
  expect(g.state().winner).toBe(0)
  const r = play('reversi')
  expect(r.choices()).toHaveLength(4)
  r.move({ cell: 19 })
  expect(r.state().players.map((p) => p.points)).toEqual([4, 1])
  const m = play('noughts')
  for (const cell of [0, 3, 1, 5, 2]) m.move({ cell })
  expect(m.state().winner).toBe(0)
})
it('uses all 54 unique cards, lets the player announce a suit, chains eclipses, and compares bundles', () => {
  for (const id of ['president', 'eight', 'battle', 'aurora'] as const) {
    const m = play(id).m()
    expect(new Set([...m.deck, ...m.table, ...m.hands.flat()]).size).toBe(54)
  }
  const e = play('eight')
  e.m().hands[0] = [52, 3]
  e.move({ card: 52 })
  e.move({ label: '♥' })
  expect(e.m().wind).toBe(1)
  expect(e.state().active).toBe(1)
  const c = play('aurora')
  c.m().table = [2]
  c.m().hands[0] = [23, 3]
  c.move({ card: 23 })
  expect(c.state().active).toBe(0)
  expect(c.m().classic?.direction).toBe(-1)
  const p = play('president')
  p.m().hands = [
    [1, 14, 5],
    [2, 15, 7],
  ]
  p.move({ label: 'Paire' })
  p.move({ card: 1 })
  expect(p.m().table.length).toBe(2)
  expect(p.choices().some((o) => o.card === 7)).toBe(false)
  p.move({ card: 15 })
  expect(p.m().hands[1]).toEqual([7])
})
it('scores aces, poker tiebreaks and runs, and keeps replacements private until showdown', () => {
  expect(twentyOne([12, 25, 8])).toBe(12)
  expect(twentyOne([12, 11])).toBe(21)
  expect(pokerScore([12, 0, 1, 2, 3]).type).toBe(8)
  expect(pokerScore([12, 25, 38, 51, 9]).score).toBeGreaterThan(
    pokerScore([12, 25, 38, 51, 8]).score,
  )
  expect(matched([12, 0, 1, 2, 15, 28, 41])).toBe(7)
  const p = play('poker')
  p.move({ card: p.m().hands[0][0] })
  const observer = project(p.state(), -1).match!
  expect(observer.market).toEqual([])
  expect(observer.hands.flat()).toEqual([])
  expect(observer.classic?.waste).toBeUndefined()
  expect(p.choices().some((o) => o.card === p.m().market[0])).toBe(false)
  p.move({ label: 'Valider' })
  p.move({ label: 'Valider' })
  expect(project(p.state(), -1).match!.sets.flat()).toHaveLength(10)
})
