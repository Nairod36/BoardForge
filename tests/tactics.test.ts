import { it, expect } from 'vitest'
import { parseProject, kinds, atelierKinds } from '../packages/game-schema/src'
import { act, controller, options, project, start } from '../packages/engine/src'
import { applyPatch, difference } from '../packages/networking/src'
import { model } from '../packages/renderer/src/models'
import { cell } from '../packages/shared/src'
import { assets, entity } from '../packages/asset-library/src'
import ether from '../apps/web/src/examples/ether.json'

it('builds every palette entry, including recolorable Blender meshes', () => {
  expect(kinds.length).toBeGreaterThanOrEqual(67)
  expect(new Set(kinds).size).toBe(kinds.length)
  for (const k of kinds) {
    expect(assets[k]).toBeDefined()
    const geometry = model(k, '#ff0000')
    geometry.computeBoundingSphere()
    expect(geometry.boundingSphere!.radius).toBeGreaterThan(0)
    expect(geometry.attributes.position.count).toEqual(geometry.attributes.color.count)
    if (atelierKinds.some((kind) => k === kind)) {
      expect(geometry.attributes.position.count / 3).toBeLessThanOrEqual(1500)
      const colors = geometry.attributes.color
      expect(
        Array.from(
          { length: colors.count },
          (_, i) => colors.getX(i) === 1 && colors.getY(i) === 0 && colors.getZ(i) === 0,
        ).some(Boolean),
      ).toBe(true)
    }
    geometry.dispose()
  }
})
it('checks movement, blocking, actions and territory victory, with no mutation', () => {
  const d = parseProject(ether),
    first = start(d),
    id = first.entities[0].id
  const move = (i: number, j: number) => ({
    type: 'move' as const,
    id,
    position: cell(d.board, i, j),
  })
  expect(() => act(d, first, move(2, 2))).toThrow()
  expect(() => act(d, first, move(5, 1))).toThrow()
  expect(() => act(d, first, move(2, 1), 1)).toThrow()
  let s = act(d, first, move(4, 1))
  expect(first.actions?.remaining).toBe(2)
  expect(controller(d.board, s.entities, s.entities[6])).toEqual(0)
  s = act(d, s, { type: 'move', id: s.entities[1].id, position: cell(d.board, 3, 3) })
  expect(() => act(d, s, move(3, 1))).toThrow()
  for (let i = 0; i < 5; i++) s = act(d, s, { type: 'end' })
  expect(s.players[0].points).toBe(6)
  expect(s.winner).toBe(0)
  expect(() => act(d, s, { type: 'end' })).toThrow()
  expect(start(d)).toEqual(first)
})
it('resolves a seeded pulse, contested relay, defeat and network projection', () => {
  const d = parseProject(ether)
  const [unit, , , opponent] = d.entities
  unit.components.Transform.position = cell(d.board, 3, 1)
  opponent.components.Transform.position = cell(d.board, 5, 1)
  d.entities = d.entities.filter((e) => e.components.Ownership !== 1 || e === opponent)
  opponent.components.Unit!.health = 1
  unit.components.Unit!.threshold = 1
  const before = start(d)
  expect(
    controller(d.board, before.entities, before.entities.find((e) => e.components.Objective)!),
  ).toBeUndefined()
  const cast = { type: 'pulse' as const, id: unit.id, target: opponent.id }
  const after = act(d, before, cast)
  expect(after).toEqual(act(d, before, cast))
  expect(after.winner).toBe(0)
  expect(after.events[0].pulse?.damage).toBe(1)
  const prev = project(before, 1),
    next = project(after, 1)
  expect(applyPatch(prev, difference(prev, next))).toEqual(next)
})
it('rejects distant, allied and hidden targets and filters the animation', () => {
  const d = parseProject(ether)
  const [u, a, , v] = d.entities
  const pulse = { type: 'pulse' as const, id: u.id, target: v.id }
  expect(() => act(d, start(d), pulse)).toThrow()
  v.components.Transform.position = cell(d.board, 2, 1)
  v.components.Visibility = 'owner'
  expect(() => act(d, start(d), pulse)).toThrow()
  delete v.components.Visibility
  u.components.Visibility = 'owner'
  const s = start(d)
  expect(() => act(d, s, { ...pulse, target: a.id })).toThrow()
  expect(project(act(d, s, pulse), 1).events).toEqual([])
})
it('finds six neighbours on a hex grid and cannot pass through barriers', () => {
  const { board } = parseProject(ether)
  board.grid = 'hex'
  const u = entity('warden', cell(board, 4, 3))
  u.components.Ownership = 0
  u.components.Unit = { steps: 1, power: 1, threshold: 2, range: 1, health: 2 }
  const adjacent = options(board, [u], u).points
  expect(adjacent.length).toEqual(6)
  const blocks = adjacent.map((p) => {
    const block = entity('pillar', p)
    block.components.Obstacle = true
    return block
  })
  u.components.Unit.steps = 4
  expect(options(board, [u, ...blocks], u).points).toHaveLength(0)
})
