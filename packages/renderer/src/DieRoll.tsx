import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Html } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import * as T from 'three'
import { dieBounce } from '@tableverse/physics'
import type { Entity } from '@tableverse/game-schema'
import { diePose } from './dice'

type Components = Entity['components']

// The server chooses the value. Animate the already oriented mesh from the
// previous pose to identity, including consecutive throws of the same value.
export function DieRoll({
  dice,
  transform,
  geometry,
  roll,
  animate,
  children,
}: {
  dice: NonNullable<Components['Dice']>
  transform: Components['Transform']
  geometry: T.BufferGeometry
  roll?: number
  animate: boolean
  children: ReactNode
}) {
  const { sides, value } = dice
  const target = useRef<T.Group>(null)
  const invalidate = useThree((s) => s.invalidate)
  const last = useRef({ roll, value })
  const cancel = useRef<() => void>(() => {})
  const [result, show] = useState(false)
  useLayoutEffect(() => () => cancel.current(), [])
  useLayoutEffect(() => {
    const previous = last.current
    last.current = { roll, value }
    if (roll === undefined || roll === previous.roll) {
      if (!animate && !result) cancel.current()
      return
    }
    cancel.current()
    const group = target.current!
    let frame = 0,
      timeout = 0,
      stopped = false
    const settle = () => {
      group.position.set(0, 0, 0)
      group.quaternion.identity()
      invalidate()
    }
    cancel.current = () => {
      stopped = true
      cancelAnimationFrame(frame)
      clearTimeout(timeout)
      settle()
    }
    const reveal = () => {
      settle()
      show(true)
      timeout = window.setTimeout(() => show(false), 2200)
    }
    if (!animate) {
      reveal()
      return
    }
    show(false)
    const yaw = new T.Quaternion().setFromAxisAngle(
      new T.Vector3(0, 1, 0),
      T.MathUtils.degToRad(transform.rotation[1]),
    )
    const inverseYaw = yaw.clone().invert()
    const from = yaw
      .clone()
      .multiply(diePose(sides, previous.value).rotation)
      .multiply(diePose(sides, value).rotation.invert())
      .multiply(inverseYaw)
    const direction = roll % 2 ? 1 : -1
    const axis = new T.Vector3(
      1,
      Math.sin(roll * 1.17) * 0.72,
      Math.cos(roll * 1.71) * 0.81,
    ).normalize()
    const scale = new T.Vector3(...transform.scale)
    const pivot = new T.Vector3(0, (geometry.boundingBox!.max.y * scale.y) / 2, 0)
    const positions = geometry.getAttribute('position')
    const normal = new T.Vector3(),
      point = new T.Vector3()
    const spin = new T.Quaternion(),
      rest = new T.Quaternion()
    function pose(t: number, height: number) {
      const ease = 1 - (1 - t) ** 2
      spin.setFromAxisAngle(axis, direction * Math.PI * 4 * ease)
      group.quaternion.slerpQuaternions(from, rest, ease).premultiply(spin)
      // Lift the lowest vertex clear of the board throughout the tumble.
      normal
        .set(0, 1, 0)
        .applyQuaternion(spin.copy(group.quaternion).invert())
        .applyQuaternion(inverseYaw)
        .multiply(scale)
      let low = Infinity
      for (let i = 0; i < positions.count; i++)
        low = Math.min(low, point.fromBufferAttribute(positions, i).dot(normal))
      group.position.copy(pivot).negate().applyQuaternion(group.quaternion)
      group.position.x += 0.32 * Math.sin(t * Math.PI) * direction
      group.position.z += 0.16 * Math.sin(t * 2 * Math.PI)
      group.position.y = height - low
      invalidate()
    }
    pose(0, 0)
    // Keep a ballistic fallback for browsers without WebAssembly.
    dieBounce()
      .catch(() =>
        Array.from({ length: 66 }, (_, i) => {
          const t = i / 65
          return t < 0.64 ? 8 * t * (0.64 - t) : 5 * (t - 0.64) * (1 - t)
        }),
      )
      .then((heights) => {
        if (stopped) return
        const start = performance.now()
        function step(now: number) {
          const t = Math.max(0, (now - start) / 1080)
          if (t >= 1) {
            reveal()
            return
          }
          const sample = t * (heights.length - 1),
            i = Math.floor(sample)
          pose(t, T.MathUtils.lerp(heights[i], heights[i + 1], sample - i))
          frame = requestAnimationFrame(step)
        }
        frame = requestAnimationFrame(step)
      })
  }, [roll, animate, value, sides, invalidate])

  return (
    <>
      <group ref={target}>{children}</group>
      {result && (
        <Html
          center
          position={[0, geometry.boundingBox!.max.y * transform.scale[1] + 0.5, 0]}
          zIndexRange={[2, 2]}
          style={{ pointerEvents: 'none' }}
        >
          <div role="status" className="die-result">
            <span>D{sides}</span>
            <b>{value}</b>
          </div>
        </Html>
      )}
    </>
  )
}
