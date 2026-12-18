import type { Board, Entity, Vec } from '@tableverse/game-schema'
import { cell, dimensions, round, surfaceParts, gradient, trackMesh } from '@tableverse/shared'

async function load() {
  const R = await import('@dimforge/rapier3d-compat')
  await R.init()
  return R
}
let ready: ReturnType<typeof load> | undefined
const physics = () => (ready ??= load())

// Cosmetic motion only. The final face is chosen by the authoritative engine.
let trajectory: Promise<number[]> | undefined
export function dieBounce() {
  return (trajectory ??= simulate())
}
async function simulate() {
  const R = await physics()
  const world = new R.World({ x: 0, y: -17, z: 0 })
  try {
    world.timestep = 1 / 60
    const table = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(0, -0.1, 0))
    world.createCollider(R.ColliderDesc.cuboid(2, 0.1, 2).setRestitution(0.38), table)
    const body = world.createRigidBody(
      R.RigidBodyDesc.dynamic().setTranslation(0, 0.4, 0).setLinvel(0, 5.3, 0).lockRotations(),
    )
    world.createCollider(R.ColliderDesc.cuboid(0.4, 0.4, 0.4).setRestitution(0.38), body)
    const heights = [0]
    for (let i = 0; i < 64; i++) {
      world.step()
      heights.push(Math.max(0, body.translation().y - 0.4))
    }
    heights.push(0)
    return heights
  } finally {
    world.free()
  }
}

// Fixed steps and upright colliders keep the origin at the foot of each piece.
export async function sandbox(board: Board, entities: Entity[]) {
  const list = entities.filter((e) => e.components.PhysicsBody && !e.hidden)
  if (list.length > 48) throw Error('Maximum 48 corps physiques dans le laboratoire.')
  const R = await physics()
  const world = new R.World({ x: 0, y: -9.81, z: 0 })
  try {
    world.timestep = 1 / 60
    const [w, d] = dimensions(board)
    const floor = world.createRigidBody(R.RigidBodyDesc.fixed())
    function box(x: number, y: number, z: number, sx: number, sy: number, sz: number) {
      world.createCollider(R.ColliderDesc.cuboid(sx, sy, sz).setTranslation(x, y, z), floor)
    }
    box(0, -0.25, 0, w / 2, 0.25, d / 2)
    for (const sign of [-1, 1]) {
      box((w / 2 + 0.1) * sign, 7, 0, 0.1, 10, d / 2)
      box(0, 7, (d / 2 + 0.1) * sign, w / 2, 10, 0.1)
    }
    for (const track of board.tracks ?? []) {
      const { vertices, indices } = trackMesh(track)
      world.createCollider(
        R.ColliderDesc.trimesh(vertices, indices)
          .setFriction(0.08)
          .setFrictionCombineRule(R.CoefficientCombineRule.Min),
        floor,
      )
    }
    for (let i = 0; i < board.cols; i++)
      for (let j = 0; j < board.rows; j++) {
        const [x, h, z] = cell(board, i, j)
        if (h <= 0 && !board.terrain[i + ',' + j]?.slope?.split) continue
        const tile = board.terrain[i + ',' + j]
        const g = gradient(board, i, j)
        for (const face of surfaceParts(board, g)) {
          const vertices = face.flatMap(([u, r, v]) => [u, -0.05, v, u, h + r, v])
          const hull = R.ColliderDesc.convexHull(new Float32Array(vertices))
          if (!hull) continue
          if (tile.slope)
            hull
              .setFriction(1 - tile.slope.slip)
              .setFrictionCombineRule(R.CoefficientCombineRule.Min)
          world.createCollider(hull.setTranslation(x, 0, z), floor)
        }
      }
    const pieces = list.map((e) => {
      const { Transform: t, PhysicsBody: info, Mesh } = e.components
      const p = info!,
        [x, y, z] = t.position
      const [a, b, c] = t.scale.map((s) => s * (Mesh.kind === 'sphere' ? 0.429 : 0.4))
      const r = Math.max(a, b, c),
        h = p.shape === 'box' ? b : r
      const desc =
        p.fixed || e.locked
          ? R.RigidBodyDesc.fixed()
          : R.RigidBodyDesc.dynamic().setLinvel(p.vx, 0, p.vz).setCcdEnabled(true)
      const body = world.createRigidBody(desc.setTranslation(x, y + h, z).lockRotations())
      const collider = p.shape === 'ball' ? R.ColliderDesc.ball(r) : R.ColliderDesc.cuboid(a, b, c)
      world.createCollider(collider.setFriction(p.friction).setRestitution(p.bounce), body)
      return { body, h, id: e.id }
    })
    const frames: Map<string, Vec>[] = []
    for (let n = 0; n < 240; n++) {
      world.step()
      const frame = new Map<string, Vec>()
      for (const { body, id, h } of pieces) {
        const v = body.translation()
        if (!body.isFixed()) frame.set(id, [round(v.x), Math.max(0, round(v.y - h)), round(v.z)])
      }
      frames.push(frame)
      if (pieces.every(({ body }) => body.isFixed() || body.isSleeping())) break
    }
    return frames
  } finally {
    world.free()
  }
}
