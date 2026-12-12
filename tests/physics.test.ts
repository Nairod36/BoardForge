import { it, expect } from 'vitest'
import { entity, emptyBoard } from '../packages/asset-library/src'
import { sandbox } from '../packages/physics/src'
it('drops a body on a fixed collider without mutating the source', async () => {
  const cube = entity('cube', [0, 0, 0]),
    ball = entity('sphere', [0, 3, 0])
  const body = { fixed: true, shape: 'box' as const, friction: 0.6, bounce: 0.1, vx: 0, vz: 0 }
  cube.components.PhysicsBody = body
  ball.components.PhysicsBody = { ...body, shape: 'ball', fixed: false }
  const result = await sandbox(emptyBoard(), [cube, ball])
  expect(result.length).toBeLessThanOrEqual(240)
  expect(result.at(-1)?.get(ball.id)?.[1]).toBeCloseTo(0.8, 1)
  expect(ball.components.Transform.position[1]).toBe(3)
  expect(result[0].has(cube.id)).toBe(false)
})
