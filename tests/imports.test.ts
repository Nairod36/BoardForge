import { expect, it } from 'vitest'
import { imageSize, triangles } from '../packages/asset-library/src'
import { sampleModel } from './sample'
import { parseProject } from '../packages/game-schema/src'
import { island } from '../packages/asset-library/src'
it('imports bounded embedded glTF/GLB and rejects external data, malformed ranges and images', () => {
  const { gltf, glb } = sampleModel()
  const json = () => new TextEncoder().encode(JSON.stringify(gltf)).buffer
  expect(triangles(json())).toEqual(triangles(Uint8Array.from(glb).buffer))
  expect(triangles(json()).slice(0, 3)).toEqual([-0.5, 0, 0])
  gltf.accessors[0].count = 6
  expect(() => triangles(json())).toThrow()
  gltf.accessors[0].count = 3
  gltf.buffers[0].uri = 'https://example.org/buffer.bin'
  expect(() => triangles(json())).toThrow()
  expect(() => imageSize(json())).toThrow()
  const d = island()
  d.entities[0].components.Mesh.texture = 'data:image/svg+xml;utf8,'
  expect(() => parseProject(d)).toThrow()
})
