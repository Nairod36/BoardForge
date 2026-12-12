import { use } from 'react'
import { unzlibSync } from 'three/examples/jsm/libs/fflate.module.js'
import { BufferGeometry, BufferAttribute, Color, SRGBColorSpace } from 'three'
import type { Kit } from '@tableverse/game-schema'

// Keep the dynamic imports explicit. A project can reference a catalog ID, never a URL.
type Pack = Record<string, string>
const bundles: Record<Kit, () => Promise<{ default: Pack }>> = {
  town: () => import('./kits/town.json'),
  home: () => import('./kits/home.json'),
  dungeon: () => import('./kits/dungeon.json'),
  hex: () => import('./kits/hex.json'),
  orbit: () => import('./kits/orbit.json'),
  food: () => import('./kits/food.json'),
  spooky: () => import('./kits/spooky.json'),
}
const cache = new Map<Kit, Promise<Pack>>()
function bundle(group: Kit) {
  let result = cache.get(group)
  if (!result) {
    result = bundles[group]()
      .then((m) => m.default)
      .catch((error: unknown) => {
        // A stale browser tab may request a previous version's asset after deployment.
        // Keep the project editable and surface the missing collection to the user.
        console.error('KayKit', group, error)
        if (typeof window !== 'undefined')
          window.dispatchEvent(new Event('boardforge:model-unavailable'))
        return {}
      })
    cache.set(group, result)
  }
  return result
}
export async function loadModel(id: string) {
  const [group, key] = id.split(':')
  const packed = (await bundle(group as Kit))[key]
  if (!packed) throw new Error('Missing model')
  return packed
}
export function useModel(id?: string) {
  if (!id) return
  const [group, key] = id.split(':')
  return use(bundle(group as Kit))[key]
}

// The generator stores indexed positions at 1/20,000 scale and one sRGB color per face.
// Expand here for flat normals and independent face colors, matching the Blender pipeline.
export function kitGeometry(encoded: string, color: string) {
  const bytes = unzlibSync(Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0)))
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const start = 4 + 6 * view.getUint16(0, true),
    count = view.getUint16(2, true)
  const vertices = new Float32Array(count * 9),
    colors = new Float32Array(count * 9)
  const tint = new Color(color),
    face = new Color()
  for (let i = 0; i < count; i++) {
    const offset = start + i * 9
    face
      .setRGB(
        bytes[offset + 6] / 255,
        bytes[offset + 7] / 255,
        bytes[offset + 8] / 255,
        SRGBColorSpace,
      )
      .multiply(tint)
    for (let j = 0; j < 3; j++) {
      const index = 4 + 6 * view.getUint16(offset + j * 2, true)
      const dst = i * 9 + j * 3
      for (let k = 0; k < 3; k++) vertices[dst + k] = view.getInt16(index + 2 * k, true) / 20000
      face.toArray(colors, dst)
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(vertices, 3))
  g.setAttribute('color', new BufferAttribute(colors, 3))
  g.computeVertexNormals()
  return g
}
