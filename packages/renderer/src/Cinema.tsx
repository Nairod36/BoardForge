import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox, Html } from '@react-three/drei'
import { Vector3 } from 'three'
import { finishes, sofaZ, type Decor, type ScreenPosition } from '@tableverse/game-schema'

// Let the browser composite live video even while the 3D scene is idle.
// This also works for cross-origin clips which cannot be sampled by WebGL.
// Project the actual screen corners onto the same viewport for the HTML player.
function WallPlayer({
  panel,
  display: { x, y, scale },
}: {
  panel: HTMLElement
  display: ScreenPosition
}) {
  const point = useMemo(() => new Vector3(), [])
  useFrame(({ camera, size }) => {
    point.set(x - 3.415 * scale, y + 1.785 * scale, -13.29).project(camera)
    const left = ((1 + point.x) * size.width) / 2
    const top = ((1 - point.y) * size.height) / 2
    point.set(x + 3.415 * scale, y - 1.785 * scale, -13.29).project(camera)
    const width = ((1 + point.x) * size.width) / 2 - left
    const height = ((1 - point.y) * size.height) / 2 - top
    panel.style.setProperty('--tv-left', left + 'px')
    panel.style.setProperty('--tv-top', top + 'px')
    panel.style.setProperty('--tv-width', width + 'px')
    panel.style.setProperty('--tv-height', height + 'px')
  })
  return null
}

function Pillow({
  at,
  dim,
  color,
  tilt = 0,
}: {
  at: [number, number, number]
  dim: [number, number, number]
  color: string
  tilt?: number
}) {
  return (
    <RoundedBox position={at} rotation-x={tilt} args={dim} radius={0.14} smoothness={2}>
      <meshStandardMaterial color={color} roughness={0.82} />
    </RoundedBox>
  )
}
export function Cinema({
  theme,
  fabric,
  labels,
  display,
  live,
  panel,
  onScreen,
  onSit,
  seated,
}: {
  theme: Decor['theme']
  labels?: { stand: string; sit: string; sofa: string; leave: string }
  fabric?: string
  display: ScreenPosition
  live: boolean
  panel?: HTMLElement | null
  onScreen?: () => void
  onSit?: () => void
  seated: boolean
}) {
  const cloth = fabric ?? finishes[theme].sofa
  return (
    <>
      <group position={[display.x, display.y, 0]} scale={[display.scale, display.scale, 1]}>
        {live && (
          <mesh position={[0, 0, -13.31]}>
            <planeGeometry args={[6.86, 3.6]} />
            <meshBasicMaterial color="#14142d" />
          </mesh>
        )}
        {live && panel && <WallPlayer panel={panel} display={display} />}
        {onScreen && (
          <mesh
            position={[0, 0, -13.24]}
            onPointerDown={(e) => {
              if (e.button === 0) {
                e.stopPropagation()
                onScreen()
              }
            }}
          >
            <planeGeometry args={[6.86, 3.6]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        )}
        {live && (
          <group position={[0, 0, -13.28]}>
            <mesh>
              <circleGeometry args={[1.12, 48]} />
              <meshBasicMaterial color={cloth} toneMapped={false} />
            </mesh>
            <mesh position-z={0.008}>
              <ringGeometry args={[1.07, 1.12, 48]} />
              <meshBasicMaterial color="#ffd497" toneMapped={false} />
            </mesh>
            <mesh position-z={0.015}>
              <circleGeometry args={[0.71, 3]} />
              <meshBasicMaterial color="#fff5d9" toneMapped={false} />
            </mesh>
            {[-1, 1].flatMap((side) =>
              [0.42, 1.03, 1.62, 0.81, 1.11, 0.47].map((h, i) => (
                <mesh key={side * (1 + i)} position-x={side * (1.52 + i * 0.29)}>
                  <planeGeometry args={[0.13, h]} />
                  <meshBasicMaterial color={i % 2 ? '#bc9bf6' : '#f495a2'} toneMapped={false} />
                </mesh>
              )),
            )}
          </group>
        )}
      </group>
      <group
        position={[display.x, 0, sofaZ]}
        onPointerDown={(e) => {
          if (onSit && e.button === 0) {
            e.stopPropagation()
            onSit()
          }
        }}
      >
        <mesh rotation-x={-Math.PI / 2} position-y={0.068} position-z={-0.68}>
          <planeGeometry args={[10.89, 5.5]} />
          <meshStandardMaterial color="#39264d" />
        </mesh>
        {[-1, 1].map((side) => (
          <group key={side}>
            <mesh position={[side * 5.18, 0.075, -0.68]} rotation-x={-Math.PI / 2}>
              <planeGeometry args={[0.081, 5.15]} />
              <meshBasicMaterial color="#edba72" />
            </mesh>
            <mesh position={[0, 0.077, -0.68 + side * 2.57]} rotation-x={-Math.PI / 2}>
              <planeGeometry args={[10.39, 0.08]} />
              <meshBasicMaterial color="#edba72" />
            </mesh>
            <Pillow at={[side * 4.19, 0.84, 0.03]} dim={[0.52, 1.1, 2.19]} color={cloth} />
            <Pillow
              at={[side * 3.76, 1.15, 0.3]}
              dim={[0.4, 0.72, 1.18]}
              color="#ffc876"
              tilt={0.25}
            />
            <mesh position={[side * 4.23, 1.93, -3.68]}>
              <cylinderGeometry args={[0.31, 0.45, 0.62, 16]} />
              <meshBasicMaterial color="#ffce87" />
            </mesh>
            <mesh position={[side * 4.23, 0.86, -3.68]}>
              <cylinderGeometry args={[0.062, 0.08, 1.65, 12]} />
              <meshStandardMaterial color="#eda441" />
            </mesh>
            <mesh position={[side * 4.23, 0.13, -3.68]}>
              <cylinderGeometry args={[0.32, 0.4, 0.15, 12]} />
              <meshStandardMaterial color="#7b4652" />
            </mesh>
          </group>
        ))}
        <Pillow at={[0, 0.38, 0.04]} dim={[8.49, 0.53, 2.02]} color="#3c293c" />
        <Pillow at={[0, 0.525, 0.06]} dim={[8.35, 0.114, 2.08]} color="#dfa65e" />
        {[-3, -1, 1, 3].map((x) => (
          <group key={x}>
            <Pillow at={[x, 0.72, -0.24]} dim={[1.986, 0.47, 1.65]} color={cloth} />
            <Pillow at={[x, 1.09, 0.78]} dim={[1.988, 1.46, 0.54]} color={cloth} tilt={0.12} />
          </group>
        ))}
        {onSit && (
          <Html center position={[0, 0.28, 1.69]} zIndexRange={[2, 2]}>
            <button
              className="cinema-spot"
              onClick={onSit}
              aria-label={
                seated
                  ? (labels?.leave ?? 'Quitter le canapé')
                  : (labels?.sit ?? 'Rejoindre le canapé')
              }
            >
              {seated ? (labels?.stand ?? 'Se lever') : (labels?.sofa ?? 'Canapé')}
            </button>
          </Html>
        )}
      </group>
    </>
  )
}
