import { expect, it } from 'vitest'
import { blank, deckFile, entity, pack, packs, type Pack } from '../packages/asset-library/src'
import { act, project, start, options } from '../packages/engine/src'
import { parseProject, Graph } from '../packages/game-schema/src'
import { applyPatch, difference } from '../packages/networking/src'
import { patterns, appendPattern } from '../packages/rules-engine/src'
import { cell, distances, inTemplate, obstructed, uid } from '../packages/shared/src'

it('ships independent ready-to-play card sets and rejects oversized decks', () => {
  const sizes: Record<Pack, number> = {
    classic: 52,
    jokers: 54,
    short: 32,
    double: 108,
    numbered: 50,
    colors: 50,
    arcana: 60,
  }
  for (const k of Object.keys(packs) as Pack[]) {
    const list = pack(k)
    expect(list).toHaveLength(sizes[k])
    expect(deckFile(JSON.stringify(list))).toEqual(list)
    expect(new Set(list.map((c) => c.name)).size).toBe(k === 'double' ? 54 : sizes[k])
  }
  const d = blank(),
    stack = entity('deck')
  d.entities.push(stack)
  const cards = pack('numbered', 250)
  stack.components.Deck = { cards }
  expect(parseProject(d)).toEqual(d)
  expect(deckFile(JSON.stringify(cards))).toHaveLength(250)
  cards.push(cards[0])
  expect(() => parseProject(d)).toThrow()
  expect(() => pack('numbered', 251)).toThrow()
  expect(() => deckFile(JSON.stringify(cards))).toThrow()
})

it('deals full rounds, publishes only played cards and replays a win from an editable pattern', () => {
  const d = blank(),
    stack = entity('deck')
  d.entities.push(stack)
  stack.components.Deck = { cards: pack('classic'), opening: 2, shuffleOnStart: true }
  appendPattern(d.rules, 'empty', 1, uid)
  const initial = start(d)
  expect(initial).toEqual(start(d))
  expect(initial.players.map((p) => p.hand.length)).toEqual([2, 2])
  expect(initial.entities[0].components.Deck!.cards.length).toBe(48)
  const [one, two] = initial.players[0].hand
  const before = project(initial, 1)
  expect(JSON.stringify(before)).not.toContain(one.name)
  const next = act(d, initial, { type: 'play', index: 0 })
  expect(next.winner).toBeNull()
  const after = project(next, 1)
  expect(applyPatch(before, difference(before, after))).toEqual(after)
  expect(after.played).toMatchObject([{ player: 0, name: one.name }])
  expect(JSON.stringify(after)).not.toContain(two.name)
  expect(act(d, next, { type: 'play', index: 0 }).winner).toBe(0)
  expect(next.players[0].gold).toBe(initial.players[0].gold)
  expect(stack.components.Deck.cards).toHaveLength(52)
  stack.components.Deck = { cards: pack('numbered', 3), opening: 3 }
  expect(start(d).players.map((p) => p.hand.length)).toEqual([1, 1])
  stack.components.Ownership = 1
  expect(start(d).players.map((p) => p.hand.length)).toEqual([0, 3])
})

it('keeps all templates serializable, composable and bounded', () => {
  const d = blank(),
    die = entity('die')
  d.entities.push(die)
  for (const key of Object.keys(patterns)) appendPattern(d.rules, key, 1, uid)
  expect(Graph.parse(JSON.parse(JSON.stringify(d.rules)))).toEqual(d.rules)
  expect(act(d, start(d), { type: 'roll', id: die.id }).winner).toBe(0)
  expect(() => appendPattern(d.rules, 'constructor', 1, uid)).toThrow()
  expect(() => appendPattern(d.rules, 'income', NaN, uid)).toThrow()
  const g = structuredClone(d.rules)
  while (g.nodes.length < 99) appendPattern(g, 'income', 1, uid)
  const copy = structuredClone(g)
  expect(() => appendPattern(g, 'income', 1, uid)).toThrow()
  expect(g).toEqual(copy)
})

it('measures scale, elevation, grid steps and 60 degree sectors separately', () => {
  const b = blank().board
  b.grid = 'square'
  b.cellSize = 2
  b.cmPerCell = 2.54
  const m = distances(b, [0, 0, 0], [6, 2, 8])
  expect(m.inches).toBeCloseTo(5)
  expect(m.vertical).toBeCloseTo(2.54)
  expect(m.space).toBeCloseTo(Math.sqrt(26) * 2.54)
  expect(m.steps).toBe(7)
  b.grid = 'hex'
  expect(distances(b, cell(b, 2, 2), cell(b, 2, 3)).steps).toBe(1)
  b.grid = 'none'
  expect(distances(b, [0, 0, 0], [0, 0, 2]).steps).toBeUndefined()
  expect(inTemplate('circle', [0, 0, 0], [0, 0, 2], [-2, 1, 0])).toBe(true)
  expect(inTemplate('cone', [0, 0, 0], [0, 0, 2], [0, 0, -1])).toBe(false)
  expect(inTemplate('cone', [0, 0, 0], [0, 0, 2], [0.5, 0, 1])).toBe(true)
  expect(inTemplate('cone', [0, 0, 0], [0, 0, 2], [1, 0, 1])).toBe(false)
})

it.each(['square', 'hex'] as const)(
  'enforces optional opaque terrain on %s on the server and in the preview',
  (grid) => {
    const d = blank()
    d.board.grid = grid
    const a = entity('knight', cell(d.board, 1, 2)),
      b = entity('wizard', cell(d.board, 4, 2))
    for (const [i, e] of [a, b].entries()) {
      e.components.Ownership = i
      e.components.Unit = { health: 4, power: 1, threshold: 2, steps: 2, range: 4 }
    }
    const rock = entity('rock', cell(d.board, 2, 2))
    rock.components.Obstacle = true
    d.entities = [a, b, rock]
    const action = { type: 'pulse' as const, id: a.id, target: b.id }
    expect(act(d, start(d), action).revision).toBe(1)
    d.board.blockSight = true
    expect(options(d.board, d.entities, a).targets).toEqual([])
    expect(() => act(d, start(d), action)).toThrow(/portée/)
    rock.components.Transform.position = cell(d.board, 2, 3)
    expect(
      obstructed(d.board, a.components.Transform.position, b.components.Transform.position, [
        rock.components.Transform.position,
      ]),
    ).toBe(false)
    expect(act(d, start(d), action).revision).toBe(1)
  },
)

it('rejects incompatible families and repeated plays without mutating the pile or hand', () => {
  const d = blank(),
    deck = entity('deck'),
    display = entity('card')
  d.entities = [deck, display]
  const cards = pack('classic')
  deck.components.Deck = {
    cards: [cards[0], cards[15], cards[1], cards[13]],
    opening: 2,
    shuffleOnStart: false,
  }
  display.components.Card!.showPlayed = true
  for (const k of ['match', 'once', 'keep', 'empty']) appendPattern(d.rules, k, 1, uid)
  const s = act(d, start(d), { type: 'play', index: 0 })
  expect(s.entities[1].components.Card).toMatchObject({ faceUp: true, data: cards[0] })
  expect(() => act(d, s, { type: 'play', index: 0 })).toThrow(/Terminez/)
  const other = act(d, s, { type: 'end' })
  expect(() => act(d, other, { type: 'play', index: 0 })).toThrow(/famille/)
  expect(() => act(d, other, { type: 'discard', index: 1 })).toThrow(/interdite/)
  expect(other.players[1].hand.length).toBe(2)
  expect(other.played?.length).toBe(1)
  expect(act(d, other, { type: 'play', index: 1 }).played?.[0].name).toBe('2♥')
})
