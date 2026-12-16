import * as T from 'three'
import { useLayoutEffect, useRef } from 'react'
import { useThree } from '@react-three/fiber'
import { Billboard } from '@react-three/drei'
import type { Entity, GameEvent } from '@tableverse/game-schema'

export function Pulse({ hit }: { hit: NonNullable<GameEvent['pulse']> }) {
  const orb = useRef<T.Mesh>(null),
    wave = useRef<T.Mesh>(null),
    sparks = useRef<T.Group>(null)
  const invalidate = useThree((s) => s.invalidate)
  useLayoutEffect(() => {
    const start = performance.now()
    let frame = 0
    const source = new T.Vector3(...hit.from).add(new T.Vector3(0, 1, 0))
    const destination = new T.Vector3(...hit.to).add(new T.Vector3(0, 0.65, 0))
    const step = (now: number) => {
      const elapsed = Math.max(0, now - start)
      const t = Math.min(1, elapsed / 340)
      const ball = orb.current!,
        ring = wave.current!,
        particles = sparks.current!
      ball.visible = t < 1
      ball.position.lerpVectors(source, destination, t)
      ball.position.y += 0.45 * 4 * t * (1 - t)
      const u = Math.min(1, Math.max(0, (elapsed - 340) / 460))
      particles.visible = ring.visible = u > 0 && u < 1
      ring.position.copy(destination)
      ring.scale.setScalar(0.13 + 0.93 * (1 - (1 - u) ** 2))
      ;(ring.material as T.MeshBasicMaterial).opacity = 1 - u
      particles.position.copy(destination)
      particles.children.forEach((dot, i) => {
        const angle = i * 2.4
        dot.position.set(
          u * Math.cos(angle),
          u * (1 + (i % 4) * 0.4) - 1.7 * u * u,
          u * Math.sin(angle),
        )
        dot.scale.setScalar((1 - u) * 0.078)
      })
      invalidate()
      if (u < 1) frame = requestAnimationFrame(step)
    }
    step(start)
    return () => cancelAnimationFrame(frame)
  }, [hit.target, invalidate])
  const color = hit.damage ? '#ffbf6e' : '#84f4ff'
  return (
    <>
      <mesh ref={orb}>
        <icosahedronGeometry args={[0.15, 1]} />
        <meshBasicMaterial color="#c7ffff" />
        <mesh>
          <sphereGeometry args={[0.28, 12, 8]} />
          <meshBasicMaterial color="#64ceff" transparent opacity={0.38} depthWrite={false} />
        </mesh>
      </mesh>
      <mesh ref={wave} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.83, 1, 32]} />
        <meshBasicMaterial transparent color={color} side={T.DoubleSide} depthWrite={false} />
      </mesh>
      <group ref={sparks}>
        {Array.from({ length: 14 }, (_, i) => (
          <mesh key={i}>
            <octahedronGeometry />
            <meshBasicMaterial color={i % 2 ? color : '#fffbea'} />
          </mesh>
        ))}
      </group>
    </>
  )
}

export function UnitMark({
  unit,
  color,
  target,
  height,
}: {
  unit: NonNullable<Entity['components']['Unit']>
  color: string
  target: boolean
  height: number
}) {
  const n = Math.max(unit.health, unit.maxHealth ?? 0)
  const step = Math.min(0.128, 1.48 / Math.max(1, n))
  return (
    <>
      <mesh position={[0, 0.058, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.452, 0.52, 48]} />
        <meshBasicMaterial color={target ? '#ff667e' : color} side={T.DoubleSide} />
      </mesh>
      <Billboard position={[0, height + 0.185, 0]}>
        <mesh>
          <planeGeometry args={[n * step + 0.07, 0.162]} />
          <meshBasicMaterial color="#161624" />
        </mesh>
        {Array.from({ length: n }, (_, i) => (
          <mesh key={i} position={[(i - (n - 1) / 2) * step, 0, 0.01]}>
            <planeGeometry args={[step * 0.81, 0.09]} />
            <meshBasicMaterial
              color={i >= unit.health ? '#767584' : target ? '#ff667e' : color}
              toneMapped={false}
            />
          </mesh>
        ))}
      </Billboard>
    </>
  )
}
