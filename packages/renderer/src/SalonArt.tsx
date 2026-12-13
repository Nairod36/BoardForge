import * as T from 'three'
import { memo, useMemo, useEffect } from 'react'
import {
  type Interior,
  type Kind,
  type Vec,
  type Decor,
  galleryDefaults,
} from '@tableverse/game-schema'
import { model } from './models'

const shadowGeometry = new T.PlaneGeometry(1, 1)
function poolMap() {
  const side = 64,
    pixels = new Uint8Array(side * side * 4)
  for (let y = 0; y < side; y++)
    for (let x = 0; x < side; x++) {
      const i = 4 * (x + side * y)
      pixels[i] = pixels[i + 1] = pixels[i + 2] = 255
      pixels[i + 3] = Math.round(
        255 * Math.max(0, 1 - ((x - 31.5) ** 2 + (y - 31.5) ** 2) / 1024) ** 2,
      )
    }
  const map = new T.DataTexture(pixels, side, side)
  map.magFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}
const texture = poolMap()
export function Pool({
  at,
  size,
  color = '#180923',
  strength = 0.72,
}: {
  at: Vec
  size: [number, number]
  color?: string
  strength?: number
}) {
  return (
    <mesh position={at} rotation-x={-Math.PI / 2} scale={[...size, 1]} geometry={shadowGeometry}>
      <meshBasicMaterial
        color={color}
        transparent
        opacity={strength}
        map={texture}
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  )
}
const Piece = memo(function Piece({
  kind,
  color,
  height,
  angle = 0,
}: {
  kind: Kind
  color: string
  height: number
  angle?: number
}) {
  const geo = useMemo(() => {
    const g = model(kind, color)
    g.computeBoundingBox()
    const box = g.boundingBox!,
      ext = box.getSize(new T.Vector3()),
      center = box.getCenter(new T.Vector3())
    const s = 1 / Math.max(ext.x, ext.z, ext.y)
    g.translate(-center.x, -box.min.y, -center.z)
    g.scale(s, s, s)
    return g
  }, [kind, color])
  useEffect(() => () => geo.dispose(), [geo])
  return (
    <mesh geometry={geo} scale={height} rotation-y={(angle * Math.PI) / 180}>
      <meshStandardMaterial vertexColors roughness={0.52} />
    </mesh>
  )
})
const positions: [number, number][] = [
  [-11.6, -5.85],
  [11.6, -5.85],
  [-11.65, 0.2],
  [11.65, 0.2],
  [-9.38, 7.69],
  [9.38, 7.69],
]
function Lanterns({ color }: { color: string }) {
  const wire = useMemo(
    () =>
      new T.CatmullRomCurve3(
        Array.from(
          { length: 33 },
          (_, i) =>
            new T.Vector3(-12 + i * 0.75, 3.78 - 0.36 * Math.sin((i * Math.PI) / 8) ** 2, -8.7),
        ),
      ),
    [],
  )
  return (
    <group>
      <mesh>
        <tubeGeometry args={[wire, 80, 0.026, 5, false]} />
        <meshStandardMaterial color="#251a31" />
      </mesh>
      {Array.from({ length: 31 }, (_, i) => {
        const v = wire.getPoint((i + 1) / 32)
        return (
          <mesh key={i} position={v} scale={[0.083, 0.118, 0.083]}>
            <sphereGeometry args={[1, 8, 6]} />
            <meshBasicMaterial toneMapped={false} color={i % 3 ? '#ffedaa' : color} />
          </mesh>
        )
      })}
    </group>
  )
}
export function GalleryArt({
  interior,
  wood,
  trim,
}: {
  interior?: Interior
  wood: string
  trim: string
}) {
  return (
    <>
      {interior?.garland !== false && <Lanterns color={trim} />}
      {(interior?.collection ?? galleryDefaults).map((item, i) => {
        if (!item) return null
        const [x, z] = positions[i]
        return (
          <group key={i} position={[x, 0, z]}>
            <Pool at={[0, 0.022, 0.14]} size={[3.7, 2.82]} />
            <mesh position-y={0.38}>
              <cylinderGeometry args={[0.65, 0.83, 0.76, 12]} />
              <meshStandardMaterial color={wood} />
            </mesh>
            {[0.08, 0.69].map((y) => (
              <mesh key={y} position-y={y}>
                <cylinderGeometry args={[0.824, 0.844, 0.088, 12]} />
                <meshStandardMaterial color={trim} metalness={0.25} />
              </mesh>
            ))}
            <mesh position-y={0.79}>
              <cylinderGeometry args={[0.84, 0.85, 0.12, 24]} />
              <meshStandardMaterial color="#29233e" />
            </mesh>
            <mesh position-y={0.857} rotation-x={-Math.PI / 2}>
              <ringGeometry args={[0.672, 0.725, 40]} />
              <meshBasicMaterial color={trim} />
            </mesh>
            <group position-y={0.854}>
              <Piece
                kind={item.kind}
                color={item.color}
                angle={item.angle}
                height={1.42 * item.scale}
              />
            </group>
          </group>
        )
      })}
    </>
  )
}
export function DisplayGame({ theme }: { theme: Decor['theme'] }) {
  const center = theme === 'neon' ? 'rocket' : theme === 'garden' ? 'mill' : 'castle'
  return (
    <>
      <Pool at={[0, 1.97, 0.12]} size={[3, 2.6]} />
      <group position={[0, 1.98, -0.18]}>
        <Piece
          kind={center}
          color={theme === 'garden' ? '#f47d57' : '#a58bff'}
          angle={22}
          height={1.57}
        />
      </group>
      {[-1, 1].map((s) => (
        <group key={s}>
          <group position={[s * 1.11, 1.97, -0.7]}>
            <Piece
              kind={theme === 'neon' ? 'crystal' : 'tree'}
              color={theme === 'neon' ? '#59ecff' : '#5bdbaf'}
              height={0.97}
            />
          </group>
          <group position={[s * 0.845, 1.97, 0.806]}>
            <Piece kind="pawn" color={s > 0 ? '#ff807c' : '#ffc359'} height={0.68} />
          </group>
          <group position={[s * 2.42, 1.97, s * 0.15]}>
            <Piece
              kind={s < 0 ? 'deck' : 'die'}
              color={s < 0 ? '#7744c8' : '#ffe4c1'}
              height={s < 0 ? 1.39 : 0.86}
              angle={s * 24}
            />
          </group>
          {[0, 1, 2].map((i) => (
            <mesh key={i} position={[s * (1.95 + i * 0.245), 2.02, 1.11 + s * i * 0.08]}>
              <cylinderGeometry args={[0.135, 0.135, 0.084, 16]} />
              <meshStandardMaterial color="#ffc563" metalness={0.26} />
            </mesh>
          ))}
        </group>
      ))}
    </>
  )
}
