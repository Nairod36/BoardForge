import { Mesh, MeshStandardMaterial } from 'three'
import type { Entity } from '@tableverse/game-schema'
import { kitGeometry, loadModel } from './kits'
import { model } from './models'

// Export only the miniature, never its rules, private data, or table position.
export async function miniatureGLB(e: Entity): Promise<ArrayBuffer> {
  const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js')
  const { Mesh: m, Transform: t, Dice: d } = e.components
  const g = m.kit
    ? kitGeometry(await loadModel(m.kit), m.color)
    : model(m.kind, m.color, d?.value, d?.sides)
  const material = new MeshStandardMaterial({
    vertexColors: true,
    roughness: m.material === 'matte' ? 0.97 : 0.46,
    metalness: m.material === 'metal' ? 0.6 : 0.06,
    opacity: m.opacity,
    transparent: m.opacity < 1,
  })
  try {
    const mesh = new Mesh(g, material)
    mesh.name = e.name
    g.scale(...t.scale)
    const result = await new GLTFExporter().parseAsync(mesh, { binary: true })
    if (!(result instanceof ArrayBuffer)) throw new Error('GLB')
    return result
  } finally {
    g.dispose()
    material.dispose()
  }
}
