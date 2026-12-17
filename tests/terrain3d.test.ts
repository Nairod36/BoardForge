import { expect, it } from 'vitest'
import { blank, entity } from '../packages/asset-library/src'
import { Board, fromJSON, type TerrainTrack } from '../packages/game-schema/src'
import { cell, gradient, place, trackMesh } from '../packages/shared/src'
import { terrain } from '../packages/editor/src/astra'
import { sandbox } from '../packages/physics/src'

for (const grid of ['hex', 'square'] as const)
  it('fits a continuous slope, saves and flattens ' + grid, () => {
    const doc = blank(),
      b = doc.board
    b.grid = grid
    terrain(doc, [32, 33, 34], 'slope', 0, 0, { angle: 20, direction: 0, slip: 1 })
    const a = cell(b, 2, 3),
      c = cell(b, 3, 3)
    expect(a[1] - c[1]).toBeCloseTo(Math.tan(Math.PI / 9))
    expect(gradient(b, 2, 3).x).toBeCloseTo(gradient(b, 3, 3).x)
    expect(place(b, a[0] + 0.3, a[2], false)[1]).toBeLessThan(a[1])
    expect(fromJSON(JSON.stringify(doc)).board).toEqual(b)
    terrain(doc, [32], 'flat', 0, 1)
    expect(b.terrain['2,3'].slope).toBeUndefined()
  })
it('a slippery ramp moves a body downhill under gravity', async () => {
  const doc = blank()
  doc.board.grid = 'square'
  terrain(doc, [32, 33, 34, 35], 'slope', 0, 0, { angle: 20, direction: 0, slip: 1 })
  const [x, y, z] = cell(doc.board, 2, 3)
  const ball = entity('sphere', [x, y + 0.1, z])
  ball.components.Transform.scale = [0.35, 0.35, 0.35]
  ball.components.PhysicsBody = {
    shape: 'ball',
    fixed: false,
    vx: 0,
    vz: 0,
    bounce: 0,
    friction: 1,
  }
  const frames = await sandbox(doc.board, [ball])
  expect(frames.some((f) => f.get(ball.id)![0] > x + 1)).toBe(true)
}, 20000)
it('provides a vertical loop and a grade-separated figure eight', () => {
  const d = blank()
  const track: TerrainTrack = {
    kind: 'eight',
    x: 0,
    base: 0.2,
    z: 0,
    direction: 0,
    width: 0.7,
    radius: 1.5,
  }
  const { vertices: v, indices } = trackMesh(track)
  expect(v[1] - v[64 * 12 + 1]).toBeCloseTo(1.5)
  expect(Math.max(...indices)).toBeLessThan(v.length / 3)
  const loop = { ...track, kind: 'loop' as const }
  const ribbon = trackMesh(loop).vertices
  expect(ribbon[64 * 12 + 1]).toBeCloseTo(3.2)
  expect(ribbon[16 * 12 + 2]).not.toEqual(ribbon[112 * 12 + 2])
  d.board.tracks = [track, loop]
  expect(fromJSON(JSON.stringify(d)).board.tracks).toEqual(d.board.tracks)
  expect(Board.safeParse({ ...d.board, tracks: Array(13).fill(loop) }).success).toBe(false)
  expect(Board.safeParse({ ...d.board, tracks: [{ ...loop, radius: -1 }] }).success).toBe(false)
})
