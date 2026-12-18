import { expect, it } from 'vitest'
import { act, start, project } from '../packages/engine/src'
import { edition } from '../packages/asset-library/src'
import { collection, titles, type GameState } from '../packages/game-schema/src'
import { difference, applyPatch } from '../packages/networking/src'
for (const title of titles)
  it(
    'plays ' + title + ' with each seat count including private projections and reconnects',
    () => {
      for (let seats = 2; seats <= collection[title].max; seats++) {
        const d = edition(title, seats)
        let s = start(d, 91 + seats)
        expect(() => act(d, s, { type: 'choose', index: 0 }, 1)).toThrow()
        expect(() => act(d, s, { type: 'choose', index: 254 })).toThrow()
        expect(() => act(d, s, { type: 'end' })).toThrow()
        let r = seats * 731
        // Auctions, individual property actions and debt payments all advance the revision.
        const limit = title === 'quays' ? 1800 : 600
        while (s.winner === null && s.revision < limit) {
          const a = s.active,
            view = project(s, a),
            publicView = project(s, -1)
          const m = view.match!
          if (
            publicView.match!.deck.length ||
            publicView.match!.hands.some((h) => h.length) ||
            publicView.match!.sealed.some((v) => v >= 0) ||
            publicView.match!.choices.length ||
            publicView.seed
          )
            throw Error('secret')
          if (m.choices.length === 0 || m.hands.some((h, i) => i !== a && h.length))
            throw Error('no legal moves or invalid hands')
          r = (Math.imul(r, 1664525) + 1013904223) >>> 0
          const action = { type: 'choose' as const, index: r % m.choices.length }
          const next = act(d, s, action)
          if (s.revision % 15 === 0) {
            const after = project(next, a)
            expect(applyPatch(view, difference(view, after))).toEqual(after)
            expect(act(d, JSON.parse(JSON.stringify(s)), action)).toEqual(next)
          }
          s = next
        }
        expect(s.winner).not.toBeNull()
        expect(s.match?.victors).toContain(s.winner)
        expect(project(s, s.active).match!.choices).toEqual([])
        expect(() => act(d, s, { type: 'choose', index: 0 })).toThrow()
      }
    },
    30000,
  )
it('cancels tied bids, never leaks a sealed choice, then awards the entire pot', () => {
  const d = edition('masks', 3)
  let s = start(d, 19)
  const bid = (n: number) => {
    const idx = s.match!.hands[s.active].indexOf(n)
    s = act(d, s, { type: 'choose', index: idx })
  }
  bid(7)
  expect(project(s, 1).match!.sealed[0]).toBe(-2)
  expect(project(s, 0).match!.sealed[0]).toBe(7)
  bid(7)
  bid(7)
  expect(s.match!.table.length).toBe(2)
  bid(6)
  bid(6)
  bid(1)
  expect(s.match!.sets[0].length).toBe(2)
})
it('finds a winning line', () => {
  const d = edition('prism', 2)
  let s: GameState = start(d)
  for (const col of [0, 1, 0, 1, 0, 1, 0]) {
    const index = project(s, s.active).match!.choices.findIndex(
      (c) => c.kind === 'drop' && c.cell! % 7 === col,
    )
    s = act(d, s, { type: 'choose', index })
  }
  expect(s.winner).toBe(0)
  expect(s.match!.winning.length).toBe(4)
})
it('enforces following suit and awards a trump trick', () => {
  const d = edition('tides', 2)
  let s = start(d)
  Object.assign(s.match!, {
    bids: [1, 1],
    hands: [
      [3, 4],
      [1, 12],
    ],
    wind: 1,
  })
  s = act(d, s, { type: 'choose', index: 0 })
  expect(project(s, 1).match!.choices.map((c) => c.card)).toEqual([1])
  s.match!.hands[1] = [12, 13]
  s = act(d, s, { type: 'choose', index: 0 })
  expect(s.active).toBe(1)
})

it('applies forest cover, spends a golem once and awards a held shrine', () => {
  const d = edition('basalt', 2)
  let s = start(d)
  const [colossus, runner, , rival] = s.match!.figures
  colossus.cell = 15
  runner.cell = 22
  rival.cell = 16
  const push = project(s, 0).match!.choices.findIndex(
    (c) => c.kind === 'push' && c.from === 15 && c.cell === 16,
  )
  s = act(d, s, { type: 'choose', index: push })
  expect(s.match!.figures[3].hp).toBe(rival.hp - 1)
  expect(project(s, 0).match!.choices.some((c) => c.from === 15)).toBe(false)
  for (let i = 0; i < 2; i++)
    s = act(d, s, {
      type: 'choose',
      index: project(s, s.active).match!.choices.findIndex((c) => c.cell === undefined),
    })
  expect(s.players[0].points).toBe(2)
  expect(s.match!.round).toBe(2)
})
it('drops the stolen crystal and the carrier can no longer deliver it', () => {
  const d = edition('armada', 2)
  let s = start(d)
  const m = s.match!
  m.market[0] = -1
  m.figures[2].cargo = 0
  m.figures[2].cell = 2
  const push = project(s, 0).match!.choices.findIndex(
    (c) => c.kind === 'push' && c.from === 0 && c.cell === 2,
  )
  s = act(d, s, { type: 'choose', index: push })
  expect(s.match!.figures[2].cell).not.toBe(2)
  expect(s.match!.figures[2].cargo).toBe(-1)
  expect(s.match!.market[0]).toBe(2)
})
it('requires the matching port, then replenishes a delivered parcel', () => {
  const d = edition('courier', 2)
  let s = start(d)
  const m = s.match!
  m.figures[0].cargo = 0
  m.market[0] = -1
  m.figures[0].cell = 1
  const index = project(s, 0).match!.choices.findIndex((c) => c.cell === 0)
  s = act(d, s, { type: 'choose', index })
  expect(s.players[0].points).toBe(5)
  expect(s.match!.market[0]).toBeGreaterThan(0)
  expect(s.match!.figures[0].cargo).toBe(-1)
})
it('consumes an antidote on a duplicate and pays the four-family bonus', () => {
  const d = edition('elixir', 2)
  let s = start(d)
  s.match!.deck = [21, 12, 31, 2, 1]
  const actByName = (label: string) => {
    s = act(d, s, {
      type: 'choose',
      index: project(s, 0).match!.choices.findIndex((c) => c.label === label),
    })
  }
  actByName('Piocher')
  actByName('Antidote')
  actByName('Piocher')
  expect(s.match!.guard).toBe(false)
  expect(s.match!.tokens[0]).toBe(1)
  for (let i = 0; i < 3; i++) actByName('Piocher')
  actByName('Distiller')
  expect(s.players[0].points).toBe(10)
  expect(s.active).toBe(1)
})
