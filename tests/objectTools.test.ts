import { expect, it } from 'vitest'
import { blank, entity } from '../packages/asset-library/src'
import { attachBooks, syncLayout, objectTools as tools } from '../packages/editor/src'
import { fromJSON } from '../packages/game-schema/src'

const box: tools.Bounds = { min: [-0.5, 0, -0.25], max: [0.5, 1, 0.25] }
it('snaps endpoints, repeats along the rotated local axis and stretches from a fixed off-centre pivot', () => {
  const d = blank(),
    a = entity('cube'),
    b = entity('cube', [1.14, 0, 0])
  d.entities = [a, b]
  const sizes = new Map([
    [a.id, box],
    [b.id, box],
  ])
  expect(tools.align(d, b, b.components.Transform, sizes).position).toEqual([1, 0, 0])
  const t = a.components.Transform
  t.rotation[1] = 90
  const bounds: tools.Bounds = { min: [0, 0, -0.25], max: [1, 1, 0.25] }
  const stretched = tools.extendObject(d, a, bounds, 0, 0, [0, 0, 1], true)[0].components.Transform
  expect(stretched.scale[0]).toBe(2)
  expect(tools.footprint(stretched, bounds).ends(0)[1][2]).toBeCloseTo(-1)
  const repeated = tools.extendObject(d, a, bounds, 0, 1, [0, 0, -3], false)
  expect(repeated.slice(2).map((q) => q.components.Transform.position[2])).toEqual([-1, -2])
  expect(t.position).toEqual([0, 0, 0])
})

it.each([true, false])(
  'keeps measured stack contact and detaches a manually moved child (books %s)',
  (books) => {
    const start = blank()
    start.entities = [entity('cube'), entity('cube', [2, 0, 0])]
    const d = books ? attachBooks(start, 'skirmish') : start
    const [a, b] = d.entities
    const sizes = new Map([
      [a.id, { min: [0, 0, 0], max: [1, 2, 1] } as tools.Bounds],
      [b.id, box],
    ])
    tools.setSupport(d, a, true)
    tools.setSupport(d, b, true)
    const before = structuredClone(d)
    expect(tools.stackObject(d, b, a, sizes)).toBe(true)
    expect(tools.stackObject(d, a, b, sizes)).toBe(false)
    function sync(last: typeof d) {
      tools.syncObjects(last, d)
      if (books) syncLayout(last, d)
    }
    sync(before)
    expect(b.components.Transform.position).toEqual([0.5, 2, 0.5])
    const stacked = fromJSON(JSON.stringify(d))
    a.components.Transform.position[0] = 1
    sync(stacked)
    expect(b.components.Transform.position).toEqual([1.5, 2, 0.5])
    const moved = structuredClone(d)
    b.components.Transform.position[2] += 1
    sync(moved)
    expect(tools.parentOf(b)).toBeUndefined()
  },
)

it('previews reproducible scatter, keeps edited copies on reroll and respects zero frequency', () => {
  const d = blank(),
    e = entity('cube')
  d.entities = [e]
  const sizes = new Map([[e.id, box]])
  const rules = [{ id: e.id, count: 4, frequency: 100, spacing: 2, maxHeight: 3 }]
  const preview = tools.scatterObjects(d, rules, 23, sizes)
  expect(preview).toEqual(tools.scatterObjects(d, rules, 23, sizes))
  expect(preview.added).toBe(4)
  expect(d.entities).toHaveLength(1)
  tools.commitObjects(d, preview.entities)
  const first = structuredClone(d)
  const kept = d.entities[2]
  kept.components.Transform.rotation[1] = 45
  tools.syncObjects(first, d)
  rules[0].frequency = 0
  const again = tools.scatterObjects(d, rules, 29, sizes)
  expect(again.entities.map((q) => q.id)).toEqual([e.id, kept.id])
  expect(again.missing).toBe(4)
})

it('preserves group membership on reload, clamps motion as a unit, rotates around the centre and ungroups in place', () => {
  const d = blank()
  d.entities = [entity('cube', [-1, 0, 0]), entity('cube', [1, 0, 0])]
  const ids = d.entities.map((e) => e.id)
  tools.groupSelection(d, ids, true)
  const saved = fromJSON(JSON.stringify(d))
  expect(tools.expandSelection(saved, [ids[0]])).toEqual(ids)
  const t = structuredClone(saved.entities[0].components.Transform)
  t.position[0] = 90
  const positions = tools.moveTogether(saved, ids, ids[0], t)
  expect(positions.get(ids[1])!.position[0] - positions.get(ids[0])!.position[0]).toBeCloseTo(2)
  t.rotation[1] = 90
  const rotated = tools.moveTogether(saved, ids, ids[0], t)
  expect(rotated.get(ids[1])!.position[2]).toBeCloseTo(-1)
  expect(rotated.get(ids[0])!.position[2]).toBeCloseTo(1)
  tools.groupSelection(saved, ids, false)
  expect(tools.expandSelection(saved, [ids[0]])).toEqual([ids[0]])
  expect(saved.entities[0].components.Transform.position).toEqual([-1, 0, 0])
})
