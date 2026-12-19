import { expect, it } from 'vitest'
import { blank, entity } from '../packages/asset-library/src'
import { Board, fromJSON, type Vec, type TerrainTrack } from '../packages/game-schema/src'
import {
  cell,
  gradient,
  rise,
  surfaceParts,
  place,
  trackMesh,
  terrainLocal,
  terrainPoint,
} from '../packages/shared/src'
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
  expect(Board.safeParse({ ...d.board, tracks: Array(49).fill(loop) }).success).toBe(false)
  expect(Board.safeParse({ ...d.board, tracks: [{ ...loop, radius: -1 }] }).success).toBe(false)
})

for (const grid of ['hex', 'square'] as const)
  it('joins two half faces without changing the cell identity on ' + grid, () => {
    const doc = blank(),
      b = doc.board
    b.grid = grid
    for (const direction of [0, 30, 45, 90, 177, 270, 360]) {
      for (const split of ['foot', 'crest'] as const) {
        terrain(doc, [32], 'flat', 0, 1)
        terrain(doc, [32], 'slope', 0, 0, { angle: 30, direction, split, slip: 0.8 })
        const [x, h, z] = cell(b, 2, 3)
        const g = gradient(b, 2, 3)
        const parts = surfaceParts(b, g)
        expect(parts).toHaveLength(2)
        const area = (face: number[][]) =>
          face.reduce((sum, a, i) => {
            const next = face[(i + 1) % face.length]
            return sum + (a[2] * next[0] - a[0] * next[2]) / 2
          }, 0)
        const whole = surfaceParts(b, { ...g, split: undefined })[0]
        for (const face of parts) {
          expect(area(face)).toBeCloseTo(area(whole) / 2, 8)
          expect(face.filter(([u, , v]) => Math.abs(g.x * u + g.z * v) < 1e-8)).toHaveLength(2)
        }
        const sample = (k: number) => place(b, x + k * g.x, z + k * g.z, false)[1]
        expect(sample(0.3)).toBeCloseTo(h + (split === 'foot' ? 0.1 : 0), 2)
        expect(sample(-0.3)).toBeCloseTo(h - (split === 'crest' ? 0.1 : 0), 2)
        expect(fromJSON(JSON.stringify(doc)).board).toEqual(b)
      }
    }
    terrain(doc, [32], 'slope', 0, 0, { angle: 20, direction: 0, slip: 0 })
    expect(surfaceParts(b, gradient(b, 2, 3))).toHaveLength(1)
  })

it('joins a hex ramp to the low ground across a staggered row', () => {
  const doc = blank(),
    b = doc.board
  b.grid = 'hex'
  terrain(doc, [32, 33, 34, 24], 'slope', 0, 0, {
    angle: 30,
    direction: 345,
    split: 'foot',
    slip: 1,
  })
  const [x, h, z] = cell(b, 4, 3)
  expect(h).toBe(0)
  const g = gradient(b, 4, 3)
  expect(g.split).toBe('foot')
  for (const [i, j] of [
    [3, 3],
    [4, 2],
  ]) {
    const [u, y, v] = cell(b, i, j)
    const other = gradient(b, i, j)
    expect(h + rise(g, (u - x) / 2, (v - z) / 2)).toBeCloseTo(
      y + rise(other, (x - u) / 2, (z - v) / 2),
      7,
    )
  }
  expect(surfaceParts(b, gradient(b, 4, 2))).toHaveLength(2)
  expect(fromJSON(JSON.stringify(doc)).board).toEqual(b)
})

for (const grid of ['hex', 'square'] as const)
  it('Tilt automatically folds the toe onto flat ground, including old ramps on ' + grid, () => {
    const doc = blank(),
      b = doc.board
    b.grid = grid
    const selection = [22, 23, 24, 32, 33, 34, 42, 43, 44]
    const apply = (angle: number) =>
      terrain(doc, selection, 'slope', 0, 0, { angle, direction: 0, slip: 1 })
    terrain(doc, selection, 'slope', 0, 0, { angle: 20, direction: 0, slip: 1, split: 'full' })
    expect(cell(b, 4, 3)[1]).toBeGreaterThan(0)
    for (const floor of [0, 0.6]) {
      terrain(doc, [25, 35, 45], 'flat', floor, 1)
      for (const angle of [15, 30, 60]) {
        apply(angle)
        const g = gradient(b, 4, 3)
        expect(g.split).toBe('foot')
        expect(surfaceParts(b, g)).toHaveLength(2)
        expect(cell(b, 4, 3)[1]).toBeCloseTo(floor)
        for (const row of [2, 3, 4]) {
          const [x, h] = cell(b, 4, row)
          const edge = x + b.cellSize / 2
          expect(h + rise(gradient(b, 4, row), edge - x, 0)).toBeCloseTo(floor)
        }
        expect(fromJSON(JSON.stringify(doc)).board).toEqual(b)
      }
    }
  })

const land: TerrainTrack = {
  kind: 'area',
  base: 0.7,
  radius: 1,
  x: 2,
  z: -1,
  direction: 33,
  width: 0.6,
  thickness: 0.4,
  scaleX: 1.3,
  scaleZ: 0.7,
  texture: 'rock',
  tint: '#868486',
  points: [
    [0, 0, 0],
    [2, 0, 0],
    [2, 0, 2],
    [1, 0.6, 1],
    [0, 0, 2],
  ],
}
it('keeps edited local coordinates and texture through rotation, scaling and save', () => {
  const doc = blank()
  doc.board.tracks = [land]
  expect(fromJSON(JSON.stringify(doc)).board.tracks).toEqual([land])
  for (const point of land.points!) {
    const local = terrainLocal(land, terrainPoint(land, point))
    point.forEach((v, i) => expect(local[i]).toBeCloseTo(v))
  }
})
it('triangulates concave contours in either orientation with watertight sides', () => {
  for (const points of [land.points!, land.points!.slice().reverse()]) {
    const { vertices, indices } = trackMesh({ ...land, points })
    expect(indices.length).toBe(48)
    const edges = new Map<string, number>()
    for (let i = 0; i < indices.length; i++) {
      const x = indices[i],
        y = indices[i % 3 === 2 ? i - 2 : i + 1]
      const key = [Math.min(x, y), Math.max(x, y)].join()
      edges.set(key, (edges.get(key) ?? 0) + (x < y ? 1 : -1))
    }
    expect([...edges.values()].every((v) => v === 0)).toBe(true)
    for (let i = 1; i < vertices.length; i += 6)
      expect(vertices[i] - vertices[i + 3]).toBeCloseTo(0.4)
  }
})
it('rejects malformed shapes before loading a scene', () => {
  const b = blank().board
  const invalid: Partial<TerrainTrack>[] = [
    { points: undefined },
    {
      points: [
        [0, 0, 0],
        [2, 0, 2],
        [2, 0, 0],
        [0, 0, 2],
      ],
    },
    {
      kind: 'path',
      points: [
        [0, 0, 0],
        [0, 2, 0],
      ],
    },
    { thickness: 0 },
    { scaleX: -1 },
  ]
  for (const value of invalid)
    expect(Board.safeParse({ ...b, tracks: [{ ...land, ...value }] }).success).toBe(false)
})
it('creates a graded ribbon with straight or smooth sections and closed seams', () => {
  const points: Vec[] = [
    [0, 0, 0],
    [2, 1, 0],
    [2, 2, 2],
  ]
  for (const smooth of [false, true])
    for (const closed of [true, false]) {
      const { vertices, indices } = trackMesh({ ...land, kind: 'path', points, smooth, closed })
      expect([...vertices].every(Number.isFinite)).toBe(true)
      expect(Math.max(...indices)).toBeLessThan(vertices.length / 3)
      expect(vertices[(smooth ? 8 : 1) * 12 + 1]).toBeCloseTo(1.7)
    }
})
it('places pieces on a transformed surface and leaves concave cutouts empty', () => {
  const board = blank().board
  const t = { ...land, x: 0, z: 0 }
  board.tracks = [t]
  const [x, , z] = terrainPoint(t, [1, 0, 1])
  expect(place(board, x, z, false)[1]).toBeCloseTo(1.3, 2)
  const gap = terrainPoint(t, [1, 0, 1.7])
  expect(place(board, gap[0], gap[2], false)[1]).toBe(0)
  t.base = 1.7
  expect(place(board, x, z, false)[1]).toBeCloseTo(2.3, 2)
})
it('supports a sphere on an elevated custom terrain in the physics sandbox', async () => {
  const board = blank().board
  board.tracks = [
    {
      ...land,
      x: 0,
      z: 0,
      base: 1,
      points: [
        [-2, 0, -2],
        [2, 0, -2],
        [2, 0, 2],
        [-2, 0, 2],
      ],
    },
  ]
  const ball = entity('sphere', [0, 2, 0])
  ball.components.PhysicsBody = {
    shape: 'ball',
    fixed: false,
    vx: 0,
    vz: 0,
    bounce: 0,
    friction: 0.5,
  }
  const frames = await sandbox(board, [ball])
  expect(frames.at(-1)!.get(ball.id)![1]).toBeCloseTo(1, 1)
})

import { parseMTL, baseFinish } from '../apps/web/src/terrainImport'
import { TerrainSwatch } from '../packages/game-schema/src'
it('reads named MTL materials, factors and local maps without contacting external sources', () => {
  const library = parseMTL(
    'newmtl Basalt\nKd 0.5 0.25 0\nmap_Kd ./maps/Rock Base.png\nnorm rock_n.png\nPr 0.7\nPm 0.35\nnewmtl Sand\nmap_Pr rough.png',
  )
  expect(library).toHaveLength(2)
  expect(library[0]).toMatchObject({
    tint: '#804000',
    finish: { name: 'Basalt', roughness: 0.7, metalness: 0.35 },
    files: { albedo: 'rock base.png', normal: 'rock_n.png' },
  })
  expect(library[1].files.rough).toBe('rough.png')
  expect(() => parseMTL('not a material')).toThrow()
})
it('keeps custom maps on a portable terrain, rejecting invalid images and material parameters', () => {
  const doc = blank()
  const finish = {
    ...baseFinish('Wood'),
    albedo: 'A'.repeat(262144),
    normal: 'A'.repeat(65536),
    rough: 'A'.repeat(21846) + '==',
    metal: 'A'.repeat(21846) + '==',
  }
  const material = TerrainSwatch.parse({ finish, tint: '#ffffff', repeat: 0.75 })
  doc.board.tracks = [{ ...land, ...material, texture: 'plain' }]
  expect(fromJSON(JSON.stringify(doc)).board.tracks?.[0].finish).toEqual(finish)
  for (const bad of [
    { normal: 'https://example.org/bad' },
    { metalness: 2 },
    { albedo: '-'.repeat(262144) },
    { rough: 'AAA=' },
  ])
    expect(TerrainSwatch.safeParse({ ...material, finish: { ...finish, ...bad } }).success).toBe(
      false,
    )
})
