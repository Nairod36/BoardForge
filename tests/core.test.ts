import { expect, it } from 'vitest'
import { island, blank, entity } from '../packages/asset-library/src'
import { fromJSON, parseProject, GameAction } from '../packages/game-schema/src'
import { start, act, project } from '../packages/engine/src'
import { cell, nearest } from '../packages/shared/src'
import { node } from '../packages/rules-engine/src'

it('exports the whole scene and migrates v0', () => {
  const d = island()
  expect(fromJSON(JSON.stringify(d))).toEqual(d)
  expect(parseProject({ ...d, schemaVersion: 0 })).toEqual(d)
  expect(() => parseProject({ ...d, schemaVersion: 2 })).toThrow()
  expect(() => parseProject({ ...d, entities: [d.entities[0], d.entities[0]] })).toThrow()
  expect(() => fromJSON('X'.repeat(2000001))).toThrow()
  expect(GameAction.safeParse({ type: 'end', player: 1 }).success).toBe(false)
})
it('roundtrips every cell center', () => {
  const b = island().board
  for (const grid of ['square', 'hex'] as const) {
    b.grid = grid
    for (let j = 0; j < b.rows; j++)
      for (let i = 0; i < b.cols; i++) {
        const [x, , z] = cell(b, i, j)
        expect(nearest(b, x, z)).toMatchObject({ i, j })
      }
  }
})
it('isolates the test, rejects forbidden moves, reproduces dice and evaluates graphs', () => {
  const d = island(),
    before = JSON.stringify(d),
    id = d.entities.find((x) => x.components.Dice)!.id
  d.rules = {
    nodes: [node('event', 'a', 0, 0), { ...node('effect', 'b', 1, 1), source: 'die' }],
    edges: [{ source: 'a', target: 'b' }],
  }
  const s = start(d),
    a = act(d, s, { type: 'roll', id })
  expect(a).toEqual(act(d, start(d), { type: 'roll', id }))
  expect(a.players[0].points).toBeGreaterThan(0)
  expect(s.revision).toBe(0)
  expect(act(d, a, { type: 'end' }).active).toBe(1)
  expect(() => act(d, a, { type: 'end' }, 1)).toThrow()
  expect(() => act(d, s, { type: 'move', id, position: [40, 5, 3] })).toThrow()
  expect(JSON.stringify(d.entities)).toEqual(JSON.stringify(JSON.parse(before).entities))
  d.rules.edges.push({ source: 'b', target: 'b' })
  expect(() => start(d)).toThrow()
})
it('draws and plays a card without leaking a private hand or deck order', () => {
  const d = blank(),
    e = entity('deck'),
    id = e.id
  d.entities.push(e)
  const s = act(d, act(d, start(d), { type: 'shuffle', id }), { type: 'draw', id })
  expect(s.players[0].hand).toHaveLength(1)
  expect(s.entities[0].components.Deck?.cards).toHaveLength(5)
  expect(JSON.stringify(project(s, 1))).not.toContain(s.players[0].hand[0].name)
  expect(project(s, 1).seed).toBe(0)
  expect(act(d, s, { type: 'play', index: 0 }).players[0].hand).toHaveLength(0)
})
it('simulates a Rapier bounce and returns to rest', async () => {
  const { dieBounce } = await import('../packages/physics/src')
  const values = await dieBounce()
  expect(Math.max(...values)).toBeGreaterThan(0.5)
  expect(values.every((v) => v >= 0 && Number.isFinite(v))).toBe(true)
  expect(values.at(-1)).toBe(0)
})
