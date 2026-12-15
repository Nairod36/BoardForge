import { expect, it } from 'vitest'
import { battlefield, tableGame } from '../packages/asset-library/src'
import { builder } from '../packages/editor/src'
import { act, decide, project, start, series } from '../packages/engine/src'
import { parseProject, type GameDefinition, type GameState } from '../packages/game-schema/src'
import { applyPatch, difference } from '../packages/networking/src'
import path2 from '../apps/web/src/examples/crystal-2.json'
import path3 from '../apps/web/src/examples/crystal-3.json'
import path4 from '../apps/web/src/examples/crystal-4.json'
import arcane from '../apps/web/src/examples/arcane.json'
import kingdom from '../apps/web/src/examples/kingdom.json'
import ether from '../apps/web/src/examples/ether.json'

const games = [
  ...[path2, path3, path4].map((raw) => tableGame('path', parseProject(raw))),
  tableGame('arcane', parseProject(arcane)),
  tableGame('kingdom', parseProject(kingdom)),
  tableGame('ether', parseProject(ether)),
  ...(['banners', 'beacon', 'light'] as const).map(battlefield),
]
for (const d of games)
  it('starts ' + d.metadata.name + ' ' + d.players.length, () => {
    const s = start(d, 117)
    expect(s.players.length).toBe(d.players.length)
    if (s.astra) {
      const draft = structuredClone(d)
      draft.settings.astra!.field.starts = builder.startingAreas(draft)
      for (let seed = 1; seed < 21; seed++) {
        expect(start(d, seed).entities.filter((e) => e.components.Unit)).toHaveLength(6)
        expect(start(draft, seed).astra!.deployment?.roster).toHaveLength(6)
      }
    }
  })

function simulate(d: GameDefinition, seed: number) {
  let r = seed
  const rng = () => (r = (Math.imul(1664525, r) + 1013904223) >>> 0) / 4294967296
  let s = start(d, seed)
  let turnActions = 0
  while (s.winner === null && s.revision < 180) {
    const a = decide(
      {
        definition: d,
        state: s,
        seat: s.active,
        level: seed % 2 ? 'hard' : 'medium',
        budgetMs: 75,
        turnActions,
      },
      rng,
    )
    if (!a) throw Error('No move at ' + s.revision)
    const next = act(d, s, a)
    turnActions = next.active === s.active ? turnActions + 1 : 0
    s = next
  }
  return s
}
for (const d of games)
  it(
    'completes ' + d.metadata.name + ' ' + d.players.length,
    () => {
      for (const seed of [113, 194]) {
        const s = simulate(d, seed)
        expect(s.winner).not.toBeNull()
      }
    },
    30000,
  )

it('allows a bank, a paid sprint or a real bust, but never a free skip or wrong-seat roll', () => {
  const d = games[0],
    initial = start(d, 1)
  const die = initial.entities.find((e) => e.components.Dice)!
  const roll = { type: 'roll', id: die.id } as const
  expect(() => act(d, initial, { type: 'end' })).toThrow()
  expect(() => act(d, initial, roll, 1)).toThrow()
  const first = act(d, initial, roll)
  expect(first.players[0].progress).toBe(2)
  const bank = act(d, first, { type: 'end' })
  expect(bank.players[0].gold).toBe(2)
  const sprint = act(d, first, { type: 'choose', index: 0 })
  expect(sprint.players[0].progress).toBe(4)
  expect(sprint.players[0].gold).toBe(0)
  expect(sprint.active).toBe(1)
  const bust = act(d, { ...first, seed: 1 }, roll)
  expect(bust.players[0].progress).toBe(0)
  expect(bust.active).toBe(1)
  expect(first.players[0].progress).toBe(2)
})
it('keeps hands and piles private, publishes only resolved spells and limits free draws', () => {
  const d = games[3],
    s = start(d, 19)
  const pile = series.book(s)!
  const draw = { type: 'draw', id: pile.id } as const
  const drawn = act(d, s, draw)
  expect(drawn.players[0].hand).toHaveLength(4)
  expect(() => act(d, drawn, draw)).toThrow()
  expect(() => act(d, s, { type: 'draw', id: series.book(s, 1)!.id })).toThrow()
  const pool = d.entities.find((e) => e.components.Deck)!.components.Deck!.cards
  s.players[0].hand = ['mark', 'burst'].map((f) => pool.find((c) => c.family === f)!)
  s.players[0].gold = 4
  s.variables.ward1 = 2
  const marked = act(d, s, { type: 'play', index: 0 })
  expect(marked.variables).toMatchObject({ mark1: 1, ward1: 1 })
  const hit = act(d, marked, { type: 'play', index: 0 })
  expect(hit.players[1].health).toBe(11)
  expect(hit.variables).toMatchObject({ mark1: 0, ward1: 0 })
  for (const viewer of [-1, 1]) {
    const prev = project(s, viewer),
      next = project(marked, viewer)
    expect(next.players[0].hand).toHaveLength(0)
    expect(series.book(next, 0)!.components.Deck!.cards.every((c) => c.name === '?')).toBe(true)
    expect(next.entities.find((e) => e.id === 'spell-0')!.components.Card?.faceUp).toBe(true)
    expect(applyPatch(prev, difference(prev, next))).toEqual(next)
  }
})
it('a raid can cut off the crown and a fort raises its price', () => {
  const d = games[4],
    s = start(d)
  const region = (s: GameState, name: string) =>
    series.provinces(d.board, s).regions.find((r) => r.name === name)!
  const claim = (name: string) => ({ type: 'claim' as const, id: region(s, name).e.id })
  expect(() => act(d, s, claim('D3'))).toThrow()
  for (const name of ['B3', 'C3', 'D3']) region(s, name).e.components.Ownership = 0
  for (const name of ['F3', 'E3', 'D2', 'C2']) region(s, name).e.components.Ownership = 1
  expect(series.provinces(d.board, s).score).toBe(5)
  const fort = act(d, s, claim('C3'))
  expect(region(fort, 'C3').cost).toBe(5)
  fort.players[1].gold = 4
  expect(() => act(d, fort, claim('C3'))).toThrow()
  fort.players[1].gold = 5
  const cut = act(d, fort, claim('C3'))
  expect(cut.players[0].points).toBe(1)
  expect(region(cut, 'D3').connected).toBe(false)
})
it('scores the rotating relay only after both players act and prevents healing twice', () => {
  const d = games[5],
    s = start(d),
    unit = s.entities.find((e) => e.components.Unit)!
  unit.components.Transform.position = series.relays(s)[1].components.Transform.position
  unit.components.Unit!.health = 1
  const heal = { type: 'claim' as const, id: unit.id }
  const healed = act(d, s, heal)
  expect(healed.actions?.remaining).toBe(1)
  expect(() => act(d, healed, heal)).toThrow()
  const half = act(d, healed, { type: 'end' })
  expect(half.players[0].points).toBe(0)
  const full = act(d, half, { type: 'end' })
  expect(full.players[0].points).toBe(2)
  expect(full.variables.hot).toBe(2)
  expect(() => act(d, full, { type: 'move', id: unit.id, position: [100, 0, 0] })).toThrow()
})
