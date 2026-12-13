import { expect, it } from 'vitest'
import { dieFaces, dieGeometry, diePose } from '../packages/renderer/src/dice'
import { blank, entity } from '../packages/asset-library/src'
import { act, project, start } from '../packages/engine/src'
import { fromJSON, parseProject } from '../packages/game-schema/src'
import { applyPatch, difference } from '../packages/networking/src'

it('builds 99 distinct dice with one numbered outcome per value and a grounded mesh', () => {
  const shapes = new Set<string>()
  for (let n = 2; n <= 100; n++) {
    const faces = dieFaces(n)
    const numbered = faces.filter((f) => f.value !== undefined)
    expect(numbered.map((f) => f.value).sort((a, b) => a! - b!)).toEqual(
      Array.from({ length: n }, (_, i) => i + 1),
    )
    shapes.add(JSON.stringify(faces.map((f) => f.corners)))
    for (const f of numbered) {
      const { rotation } = diePose(n, f.value!)
      expect(f.normal.clone().applyQuaternion(rotation).y).toBeCloseTo(n === 4 ? -1 : 1, 6)
    }
    const g = dieGeometry(n, n, '#262443')
    expect(g.boundingBox!.min.y).toBeCloseTo(0, 5)
    expect(g.boundingBox!.max.y).toBeGreaterThan(0)
    expect(g.attributes.color.count).toBe(g.attributes.position.count)
    expect(g.attributes.normal.array.every(Number.isFinite)).toBe(true)
    g.dispose()
  }
  expect(shapes.size).toBe(99)
  for (const [n, edges] of [
    [4, 3],
    [6, 4],
    [8, 3],
    [10, 4],
    [12, 5],
    [20, 3],
  ]) {
    expect(dieFaces(n).every((f) => f.corners.length === edges)).toBe(true)
  }
})

it('saves non-standard dice and shares exactly the rolled face with players and observers', () => {
  const d = blank(),
    die = entity('die')
  d.entities = [die]
  for (const sides of [2, 3, 4, 5, 6, 7, 10, 12, 17, 20, 37, 99, 100]) {
    die.components.Dice = { sides, value: sides }
    const saved = fromJSON(JSON.stringify(d))
    expect(saved.entities[0].components.Dice).toEqual({ sides, value: sides })
    const before = start(saved)
    const after = act(saved, before, { type: 'roll', id: die.id })
    const result = after.entities[0].components.Dice!.value
    expect(result).toBeGreaterThanOrEqual(1)
    expect(result).toBeLessThanOrEqual(sides)
    for (const seat of [-1, 0, 1]) {
      const prev = project(before, seat)
      const next = applyPatch(prev, difference(prev, project(after, seat)))!
      expect(next.events[0]).toMatchObject({ dieId: die.id, message: 'D' + sides + ' → ' + result })
      expect(next.entities[0].components.Dice).toEqual({ sides, value: result })
    }
  }
  for (const sides of [1, 2.5, 101]) {
    die.components.Dice = { sides, value: 1 }
    expect(() => parseProject(d)).toThrow()
  }
})
