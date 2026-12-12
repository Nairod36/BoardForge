import { Line } from '@react-three/drei'
import type { Vec } from '@tableverse/game-schema'
import type { Measure } from '@tableverse/shared'

export function MeasureOverlay({ measure, scale }: { measure: Measure; scale: number }) {
  if (!measure.from) return null
  const { shape, from: a, to: b = a } = measure
  const dx = b[0] - a[0],
    dz = b[2] - a[2],
    h = b[1] - a[1]
  const r = Math.hypot(dx, dz),
    theta = Math.atan2(-dz, dx)
  const arc = shape === 'circle' ? Math.PI * 2 : Math.PI / 3
  const point = (f: number): Vec => [a[0] + f * dx, a[1] + 0.07 + f * h, a[2] + f * dz]
  const ticks: Vec[] = []
  for (let i = 1; i * scale < r; i++) {
    const [x, y, z] = point((i * scale) / r)
    const w = scale * (i % 5 === 0 ? 0.16 : 0.085)
    ticks.push([x + (dz * w) / r, y, z - (dx * w) / r], [x - (dz * w) / r, y, z + (dx * w) / r])
  }
  const outline: Vec[] = Array.from({ length: 81 }, (_, i) => {
    const v = theta + arc * (i / 80 - 0.5)
    return [a[0] + r * Math.cos(v), a[1] + 0.07, a[2] - r * Math.sin(v)]
  })
  if (shape === 'cone') {
    outline.unshift(point(0))
    outline.push(point(0))
  }
  return (
    <group>
      {shape !== 'line' && r > 0.001 && (
        <>
          <mesh position={point(0)} rotation={[-Math.PI / 2, 0, 0]} renderOrder={25}>
            <circleGeometry args={[r, 80, theta - arc / 2, arc]} />
            <meshBasicMaterial
              color="#59efd7"
              transparent
              opacity={0.19}
              depthTest={false}
              depthWrite={false}
            />
          </mesh>
          <Line
            points={outline}
            color="#76ffe3"
            lineWidth={2}
            transparent
            depthTest={false}
            renderOrder={26}
          />
        </>
      )}
      {r > 0.001 && (
        <>
          <Line
            points={[point(0), point(1)]}
            lineWidth={6}
            color="#14213b"
            transparent
            depthTest={false}
            renderOrder={27}
          />
          <Line
            points={[point(0), point(1)]}
            lineWidth={3}
            color="#ffde84"
            transparent
            depthTest={false}
            renderOrder={28}
          />
          {!!ticks.length && (
            <Line
              segments
              points={ticks}
              lineWidth={2}
              color="#ffedb6"
              transparent
              depthTest={false}
              renderOrder={29}
            />
          )}
        </>
      )}
      {[0, 1].map((i) => (
        <mesh key={i} position={point(i)} renderOrder={30}>
          <sphereGeometry args={[0.085 * scale, 14, 10]} />
          <meshBasicMaterial color={i ? '#ffc456' : '#fff3c9'} transparent depthTest={false} />
        </mesh>
      ))}
    </group>
  )
}
