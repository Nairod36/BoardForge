// Cosmetic motion only. The final face is chosen by the authoritative engine.
let trajectory: Promise<number[]> | undefined
export function dieBounce() {
  return (trajectory ??= simulate())
}
async function simulate() {
  const R = await import('@dimforge/rapier3d-compat')
  await R.init()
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
