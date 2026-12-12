import { it, expect } from 'vitest'
import { kits, parseProject } from '../packages/game-schema/src'
import { modelTriangles, entity, blank } from '../packages/asset-library/src'
import { kitGeometry, loadModel } from '../packages/renderer/src/kits'
import { project, start } from '../packages/engine/src'

it('validates every bundled KayKit mesh and sends only its catalog reference', async () => {
  const unique = new Set<string>()
  for (const [group, { names }] of Object.entries(kits)) {
    for (const name of names) {
      const item = entity('cube')
      item.components.Mesh.kit = group + ':' + name
      const basic = blank()
      basic.entities.push(item)
      parseProject(basic)
      const data = await loadModel(item.components.Mesh.kit)
      unique.add(data)
      const geometry = kitGeometry(data, '#ffffff')
      geometry.computeBoundingBox()
      const { min, max } = geometry.boundingBox!
      expect(Math.max(max.x - min.x, max.z - min.z, max.y)).toBeCloseTo(1, 3)
      expect(min.y).toEqual(0)
      expect(geometry.attributes.position.count / 3).toBeLessThanOrEqual(1500)
      expect(geometry.attributes.color.count).toEqual(geometry.attributes.position.count)
      geometry.dispose()
    }
  }
  expect(unique.size).toBe(638)
  const def = blank()
  const e = entity('cube')
  const m = e.components.Mesh
  def.entities.push(e)
  m.kit = 'town:car_taxi'
  const parsed = parseProject(JSON.parse(JSON.stringify(def)))
  const state = project(start(parsed), 0)
  expect(state.entities[0].components.Mesh).toEqual(m)
  expect(JSON.stringify(state.entities[0]).length).toBeLessThan(500)
  m.triangles = [0, 0, 0, 1, 0, 0, 0, 1, 0]
  expect(() => parseProject(def)).toThrow()
  delete m.triangles
  m.kind = 'oak'
  expect(() => parseProject(def)).toThrow()
  m.kind = 'cube'
  for (const id of [
    'town:unknown',
    'town:__proto__',
    'toString:car_taxi',
    '../town:car_taxi',
    'https://example.com',
  ]) {
    m.kit = id
    expect(() => parseProject(def)).toThrow()
  }
})
const bytes = (s: string) => new TextEncoder().encode(s).buffer
it('loads OBJ faces with relative indices and rejects malformed or oversized files', () => {
  const obj = 'mtllib external.mtl\nv 0 0 0\nv 2 0 0\nv 2 2 0\nv 0 2 0\n'
  const read = (f: string) => modelTriangles('Test.OBJ', bytes(obj + f))
  expect(read('f -4 -3 -2 -1 # quad')).toEqual(read('f 1/1 2/2 3/3\nf 1//1 3//1 4//1'))
  expect(read('f 1 2 3 4')).toHaveLength(18)
  for (const f of [
    '',
    'f 1 1 1',
    'f 0 2 3',
    'f 1 nan 2',
    'f 1 2 5',
    'f 1 2',
    'f -5 1 2',
    'f 1 2 3\n'.repeat(1501),
    'v 0 NaN 1\nf 2 3 5',
  ])
    expect(() => read(f)).toThrow()
  expect(() => modelTriangles('a.obj', new ArrayBuffer(2000001))).toThrow()
  expect(() => modelTriangles('a.svg', bytes(obj + 'f 1 2 3'))).toThrow()
})
it('reads binary and ASCII STL with Z converted to the vertical axis', () => {
  const stl =
    'solid test\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 1 0 0\nvertex 0 0 1\nendloop\nendfacet\nendsolid test'
  const binary = new ArrayBuffer(134)
  const data = new DataView(binary)
  data.setUint32(80, 1, true)
  data.setFloat32(108, 1, true)
  data.setFloat32(128, 1, true)
  const result = modelTriangles('example.stl', binary)
  expect(result).toEqual(modelTriangles('mesh.STL', bytes(stl)))
  expect(result[7]).toBe(1)
  data.setFloat32(108, NaN, true)
  expect(() => modelTriangles('broken.stl', binary)).toThrow()
  expect(() => modelTriangles('broken.stl', bytes(stl.slice(0, -15)))).toThrow()
})
