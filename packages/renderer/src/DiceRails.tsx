import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { type Mesh } from 'three'
import { resultColors, rail, type PlayerTray, type TableFit } from '@tableverse/game-schema'
import { dieGeometry } from './dice'

// The engine owns the result. Spin a numbered solid through whole turns,
// with three successively shorter free falls, landing on that face.
function Tumble({
  die,
  index,
  count,
  animate,
}: {
  die: PlayerTray['dice'][number]
  index: number
  count: number
  animate: boolean
}) {
  const ref = useRef<Mesh>(null)
  const geometry = useMemo(
    () => dieGeometry(die.sides, die.value, resultColors[die.result ?? 'neutral']),
    [die.sides, die.value, die.result],
  )
  useEffect(() => () => geometry.dispose(), [geometry])
  const age = useRef(-index * 0.023)
  const invalidate = useThree((s) => s.invalidate)
  useFrame((_, dt) => {
    const m = ref.current
    if (!m) return
    const time = animate ? Math.min(1, age.current + Math.min(0.08, dt) / 0.72) : 1
    age.current = time
    const p = Math.max(time, 0)
    const f = p < 0.55 ? p / 0.55 : p < 0.84 ? (p - 0.55) / 0.29 : (p - 0.84) / 0.16
    const h = p < 0.55 ? 0.26 : p < 0.84 ? 0.072 : 0.022
    m.position.x = (count <= 3 ? 0.25 : 0.039) * (1 - p) * Math.sin((p * 2 - 0.5) * Math.PI)
    m.position.z = (count <= 3 ? 0.11 : 0.015) * Math.sin(p * Math.PI * 2) * (index % 2 ? -1 : 1)
    m.position.y = 4 * h * f * (1 - f) + 0.035 * Math.sin(Math.PI * p)
    m.rotation.set(2 * Math.PI * (1 - p) ** 2, 0, (index % 2 ? 1 : -1) * Math.PI * 2 * (1 - p))
    if (p < 1) invalidate()
  })
  return (
    <mesh ref={ref} geometry={geometry} scale={count <= 3 ? 0.3 : count <= 4 ? 0.238 : 0.168}>
      <meshStandardMaterial vertexColors roughness={0.5} />
    </mesh>
  )
}
function Batch({ tray, animate }: { tray: PlayerTray; animate: boolean }) {
  const [page, set] = useState(0)
  useEffect(() => {
    if (tray.dice.length < 13) return
    const interval = setInterval(() => set((n) => n + 1), animate ? 2400 : 5000)
    return () => clearInterval(interval)
  }, [tray.dice.length, animate])
  const start = (page % Math.max(1, Math.ceil(tray.dice.length / 12))) * 12
  const dice = tray.dice.slice(start, start + 12)
  const columns = Math.min(6, dice.length)
  return (
    <>
      {dice.map((die, i) => (
        <group
          key={i + start}
          position={[
            ((i % columns) - (columns - 1) / 2) *
              (dice.length <= 3 ? 0.42 : dice.length <= 4 ? 0.31 : 0.217),
            0.057,
            dice.length <= 6 ? 0 : i < 6 ? -0.114 : 0.114,
          ]}
        >
          <Tumble
            die={die}
            index={i}
            count={dice.length}
            animate={animate && page < Math.ceil(tray.dice.length / 12)}
          />
        </group>
      ))}
    </>
  )
}
export function DiceRails({
  trays,
  fit,
  facing,
  animate,
}: {
  trays: PlayerTray[]
  fit: TableFit
  facing: number[]
  animate: boolean
}) {
  const count = trays.filter((t) => !t.neutral).length
  return (
    <>
      {trays.map((tray, i) => {
        const yaw = tray.neutral ? 90 : (facing[i] ?? 0)
        const span = fit.width / Math.ceil(count / 2)
        const offset = Math.min(1.12, Math.max(0, (span - 1.6) / 2)) * (Math.abs(yaw) > 90 ? -1 : 1)
        const side = Math.abs(yaw) === 90
        const x = side
          ? Math.sign(yaw) * (fit.width / 2 + 0.415)
          : yaw % 90
            ? Math.sign(yaw) * (fit.width / 2 - 1)
            : (rail(i, count).x * fit.width) / 7.73 + offset
        const z = side
          ? tray.neutral
            ? -fit.depth * 0.28
            : Math.sign(yaw) * fit.depth * 0.22
          : (Math.abs(yaw) > 90 ? -1 : 1) * (fit.depth / 2 + 0.415)
        return (
          <group
            key={i}
            position={[x, 1.93, z]}
            rotation-y={((side ? yaw : Math.abs(yaw) > 90 ? 180 : 0) * Math.PI) / 180}
            scale={side ? Math.min(1, fit.depth / 3.5) : Math.min(1, span / 1.68)}
          >
            <DiceTray tray={tray} animate={animate} />
          </group>
        )
      })}
    </>
  )
}

export function DiceTray({ tray, animate }: { tray: PlayerTray; animate: boolean }) {
  return (
    <>
      <mesh position-y={-0.101}>
        <boxGeometry args={[1.36, 0.115, 0.58]} />
        <meshStandardMaterial color="#482f24" />
      </mesh>
      <mesh>
        <boxGeometry args={[1.56, 0.095, 0.73]} />
        <meshStandardMaterial color="#31202a" />
      </mesh>
      <mesh position-y={0.05}>
        <boxGeometry args={[1.41, 0.01, 0.58]} />
        <meshStandardMaterial color="#164347" />
      </mesh>
      {[-1, 1].map((n) => (
        <group key={n}>
          <mesh position={[0, 0.072, n * 0.33]}>
            <boxGeometry args={[1.55, 0.085, 0.07]} />
            <meshStandardMaterial color={tray.color} />
          </mesh>
          <mesh position={[n * 0.74, 0.072, 0]}>
            <boxGeometry args={[0.075, 0.085, 0.6]} />
            <meshStandardMaterial color="#ebbd78" />
          </mesh>
        </group>
      ))}
      <Batch key={tray.revision} tray={tray} animate={animate} />
    </>
  )
}
