import { prepareTable } from '../apps/multiplayer/src/salon'
import { it, expect } from 'vitest'
import { edition, duel } from '../packages/asset-library/src'
import { act, start, project, duelCard } from '../packages/engine/src'
import {
  collection,
  GameDefinition,
  initialRule,
  knobs,
  titles,
  type Title,
  type Variant,
} from '../packages/game-schema/src'
const variant = (values: Record<string, number>): Variant => ({ values, rules: [], guide: '' })
function model(id: Title, values: Record<string, number>, n = 2) {
  const d = edition(id, n)
  d.settings.variant = variant(values)
  return d
}
it('rejects unsupported effects, invalid settings and unbounded modifiers', () => {
  expect(() => start(model('chess', { hand: 3 }))).toThrow()
  expect(() => start(model('gale', { hand: 11 }))).toThrow()
  expect(() => start(model('eight', { hand: 2.3 }))).toThrow()
  const d = model('poker', {})
  d.settings.variant!.rules = [{ ...initialRule, event: 'card', card: 7 }]
  expect(() => start(d)).toThrow()
  d.settings.variant!.rules = [{ ...initialRule, effect: 'draw' }]
  expect(() => start(d)).toThrow()
  d.settings.variant!.rules = Array.from({ length: 17 }, () => initialRule)
  expect(() => start(d)).toThrow()
})
it('loads every template at its parameter bounds, plays through and restores ongoing matches', () => {
  for (const id of titles) {
    for (const extreme of ['min', 'max'] as const) {
      const v = Object.fromEntries(
        Object.entries(knobs[id]).map(([k, value]) => [k, value[extreme]]),
      )
      const d = model(id, v, collection[id].max)
      let s = start(GameDefinition.parse(JSON.parse(JSON.stringify(d))), 71)
      let r = 157
      while (s.winner === null && s.revision < 1500) {
        const m = project(s, s.active).match!
        expect(m.choices.length, id + ' ' + extreme).toBeGreaterThan(0)
        expect(m.hands.flat().every(Number.isInteger), id).toBe(true)
        r = (Math.imul(1664525, r) + 1013904223) >>> 0
        const action = { type: 'choose' as const, index: r % m.choices.length }
        const next = act(d, s, action)
        if (s.revision % 83 === 0)
          expect(act(d, JSON.parse(JSON.stringify(s)), action)).toEqual(next)
        s = next
      }
      expect(s.winner, id + ' ' + extreme).not.toBeNull()
    }
  }
}, 70000)
it('tunes a duel and changes alignment rules for a new game', () => {
  const d = duel()
  d.settings.variant = variant({ life: 28, recharges: 3, shield: 10 })
  const s = start(d)
  expect(duelCard(s, 0, 'shield').data.power).toBe(10)
  expect(s.players[0]).toMatchObject({ health: 28, recharges: 3 })
  const line = model('four', { line: 3 })
  let g = start(line)
  for (const col of [0, 1, 0, 1, 0]) {
    const index = project(g, g.active).match!.choices.findIndex((c) => c.cell! % 7 === col)
    g = act(line, g, { type: 'choose', index })
  }
  expect(g.winner).toBe(0)
})
it('handles card filters, allied rewards, repeated actions and a custom win condition', () => {
  const d = model('gale', { hand: 4, counter: 0 }, 4)
  d.settings.teams = ['Azur', 'Corail', 'Azur', 'Corail']
  d.settings.variant!.rules = [
    { ...initialRule, event: 'card', card: 0, effect: 'points', target: 'allies', amount: 3 },
    { ...initialRule, event: 'action', every: 2, effect: 'points', amount: 4 },
    { ...initialRule, event: 'action', minPoints: 4, effect: 'win' },
  ]
  let s = start(d)
  expect(s.match!.hands.map((h) => h.length)).toEqual([4, 4, 4, 4])
  s.match!.hands = [
    [0, 1],
    [2, 3],
    [4, 5],
    [6, 7],
  ]
  s.match!.wind = 0
  for (let i = 0; i < 2; i++) {
    s = act(d, s, { type: 'choose', index: 0 })
    expect(s.match!.classic?.exposed).toBeUndefined()
    if (i === 0) expect(s.players.map((p) => p.points)).toEqual([3, 0, 3, 0])
  }
  expect(s.players.map((p) => p.points)).toEqual([3, 4, 3, 0])
  expect(s.winner).toBe(1)
  expect(s.match!.victors).toEqual([1, 3])
})
it('reflects twice and permits another +2, even at two players', () => {
  const d = edition('gale', 2)
  let s = start(d)
  s.match!.hands = [
    [10, 14, 5],
    [30, 26, 4],
  ]
  s.match!.wind = 0
  for (const card of [10, 30, 14, 26]) {
    const index = project(s, s.active).match!.choices.findIndex((o) => o.card === card)
    s = act(d, s, { type: 'choose', index })
  }
  expect(s.match!.classic).toMatchObject({ debt: 4, direction: 1, sender: 1 })
  expect(s.active).toBe(0)
  s = act(d, s, { type: 'choose', index: 0 })
  expect(s.match!.hands[0]).toHaveLength(5)
})
it('settles a final shield and supports an explicit absorb-only house rule', () => {
  for (const reflect of [1, 0]) {
    const d = model('gale', { reflect, stack: 0 })
    let s = start(d)
    s.match!.hands = [[10, 12, 3], reflect ? [14] : [14, 26]]
    s.match!.wind = 0
    s = act(d, s, { type: 'choose', index: 0 })
    expect(project(s, 1).match!.choices.some((c) => c.card === 26)).toBe(false)
    s = act(d, s, { type: 'choose', index: 0 })
    expect(s.match!.classic!.debt).toBe(0)
    expect(s.winner).toBe(reflect ? 1 : null)
    expect(s.match!.hands[0].length).toBe(reflect ? 4 : 2)
    if (!reflect) expect(s.active).toBe(1)
  }
})

it('keeps preset teams optional unless explicitly requested by the workshop host', () => {
  const d = model('gale', { hand: 4 }, 4)
  d.settings.teams = ['Azur', 'Corail', 'Azur', 'Corail']
  const normal = prepareTable(d, false).game
  expect(project(normal, 0).match!.hands[2]).toEqual([])
  const team = prepareTable(d, false, 0, 'preset').game
  expect(project(team, 0).match!.hands.map((h) => h.length)).toEqual([4, 0, 4, 0])
})
it('uses configured public duel events to score a custom objective', () => {
  const d = duel()
  d.settings.variant = variant({ life: 30, face: 4, ace: 9 })
  d.settings.variant.rules = [
    { ...initialRule, event: 'strike', amount: 3 },
    { ...initialRule, event: 'strike', minPoints: 3, effect: 'win' },
  ]
  const s = act(d, start(d), { type: 'duel', choice: 'strike' })
  expect(s.winner).toBe(0)
  expect(s.players[0].points).toBe(3)
  expect(s.events[0].message).toContain('objectif atteint')
})
it('preserves extra points when discs are recounted and refuses invalid cell and card filters', () => {
  const d = model('reversi', {})
  d.settings.variant!.rules = [{ ...initialRule, event: 'drop', amount: 5 }]
  let s = start(d)
  for (let i = 0; i < 2; i++) s = act(d, s, { type: 'choose', index: 0 })
  expect(s.players.map((p) => p.points)).toEqual(
    [0, 1].map((i) => 5 + s.match!.tiles.filter((t) => t === i).length),
  )
  d.settings.variant!.rules[0].cell = 64
  expect(() => start(d)).toThrow()
  const t = model('tides', {})
  t.settings.variant!.rules = [{ ...initialRule, event: 'card', card: 10 }]
  expect(() => start(t)).toThrow()
})
