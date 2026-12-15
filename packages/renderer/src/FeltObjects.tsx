import type { Variant } from '@tableverse/game-schema'
import { useMemo, useEffect, useRef, type ReactNode } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as T from 'three'
import { model } from './models'
import {
  isClassic,
  isSocialGame,
  face,
  type Point,
  type Kind,
  type Title,
} from '@tableverse/game-schema'
import { cardInk } from './cardInk'
type Art = { faces: string; covers: string }
// All silhouettes and tint slots use the same Blender import as the editor.
export function Mini({
  kind,
  tint,
  wide,
  depth = wide,
  height = wide,
  y = 0,
  yaw = 0,
}: {
  kind: Kind
  tint: string
  wide: number
  depth?: number
  height?: number
  y?: number
  yaw?: number
}) {
  const geometry = useMemo(() => model(kind, tint), [kind, tint])
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <mesh geometry={geometry} scale={[wide, height, depth]} rotation-y={yaw} position-y={y}>
      <meshStandardMaterial
        vertexColors
        roughness={kind === 'clubTile' || kind === 'clubBoard' ? 0.78 : 0.37}
        side={T.DoubleSide}
      />
    </mesh>
  )
}
export function Rest({
  at,
  y = 0,
  animate,
  children,
}: {
  at: Point
  y?: number
  animate: boolean
  children: ReactNode
}) {
  const group = useRef<T.Group>(null)
  const start = useRef<[number, number, number]>([at.x, y, at.z])
  useFrame(({ invalidate }, dt) => {
    const p = group.current!.position
    const dx = at.x - p.x,
      dy = y - p.y,
      dz = at.z - p.z
    if (animate && Math.hypot(dx, dy, dz) > 0.003) {
      const t = 1 - Math.exp(-Math.min(0.045, dt) * 24)
      p.set(p.x + dx * t, p.y + dy * t, p.z + dz * t)
      invalidate()
    } else p.set(at.x, y, at.z)
  })
  return (
    <group ref={group} position={start.current}>
      {children}
    </group>
  )
}
// Soft contact shadow on the playing surface, independent of the team's
// colour. It follows a miniature without a second shadow-map pass per table.
export function Contact({ size }: { size: number }) {
  return (
    <mesh position={[size * 0.035, 0.001, size * 0.035]} rotation-x={-Math.PI / 2}>
      <planeGeometry args={[size * 1.07, size * 1.07]} />
      <shaderMaterial
        transparent
        depthWrite={false}
        vertexShader={`varying vec2 pos;
       void main(){pos=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`}
        fragmentShader={`varying vec2 pos;
       void main(){gl_FragColor=vec4(.063,.037,.10,.61*(1.-smoothstep(.37,1.,length(pos))));}`}
      />
    </mesh>
  )
}
export function Disc({
  r,
  y,
  c,
  ring = 0,
  opacity = 1,
}: {
  r: number
  y: number
  c: string
  ring?: number
  opacity?: number
}) {
  return (
    <mesh position-y={y} rotation-x={-Math.PI / 2}>
      {ring ? <ringGeometry args={[r - ring, r, 36]} /> : <circleGeometry args={[r, 36]} />}
      <meshBasicMaterial
        toneMapped={false}
        color={c}
        transparent={opacity < 1}
        opacity={opacity}
        depthWrite={opacity === 1}
      />
    </mesh>
  )
}
const sheets = new Map<string, Promise<HTMLImageElement>>()
function sheet(url: string) {
  let promise = sheets.get(url)
  if (!promise) {
    promise = new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = reject
      img.src = url
    })
    sheets.set(url, promise)
  }
  return promise
}
// Ink belongs to the physical mesh. A card's face is never built for an unknown hand.
export function Print({
  w,
  h,
  y,
  label,
  color = '#fff1cd',
  id,
  art,
  card,
  variant,
  bid = false,
  z = 0,
}: {
  w: number
  h: number
  y: number
  z?: number
  label: string
  color?: string
  id?: Title
  art?: Art
  card?: number
  variant?: Variant
  bid?: boolean
}) {
  const invalidate = useThree((s) => s.invalidate)
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = id ? 256 : 192
    canvas.height = id ? 352 : 80
    const t = new T.CanvasTexture(canvas)
    t.colorSpace = T.SRGBColorSpace
    t.anisotropy = 4
    return t
  }, [id])
  useEffect(() => {
    let mounted = true
    const c = (texture.image as HTMLCanvasElement).getContext('2d')!
    function paint(img?: HTMLImageElement, pos = 0, n = 4) {
      if (!mounted) return
      c.clearRect(0, 0, 256, 352)
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      if (id && (isClassic(id) || isSocialGame(id)) && card !== undefined)
        cardInk(c, id, card, variant)
      else if (id && card !== undefined) {
        c.fillStyle = '#fff0c9'
        c.beginPath()
        c.roundRect(2, 2, 252, 348, 19)
        c.fill()
        c.fillStyle = '#2e1e32'
        c.beginPath()
        c.roundRect(9, 10, 238, 269, 18)
        c.fill()
        if (img) {
          c.save()
          c.beginPath()
          c.roundRect(14, 15, 228, 259, 16)
          c.clip()
          const sw = img.width / n,
            sh = img.height / n
          c.drawImage(
            img,
            sw * (pos % n) + 3,
            sh * Math.floor(pos / n) + 3,
            sw - 6,
            sh - 6,
            14,
            15,
            228,
            259,
          )
          c.restore()
        }
        c.fillStyle = '#ffeac0'
        c.beginPath()
        c.roundRect(5, 4, 79, 95, 16)
        c.fill()
        c.fillStyle = '#2c1c31'
        c.font = '900 79px Georgia'
        c.fillText(id === 'fireflies' ? '✦' : String(card % 10), 44, 54, 74)
        c.font = 'bold 44px Georgia'
        c.fillText(label, 128, 314, 236)
      } else {
        c.fillStyle = '#100f20ee'
        c.beginPath()
        c.roundRect(1, 1, 190, 78, 24)
        c.fill()
        c.fillStyle = color
        c.font = 'bold 56px system-ui'
        c.fillText(label, 96, 39, 177)
      }
      texture.needsUpdate = true
      invalidate()
    }
    paint()
    if (art && id && !isClassic(id) && !isSocialGame(id) && card !== undefined) {
      const family = Math.floor(card / 10)
      const mask = id === 'masks' && !bid && family === 2
      const slot = bid
        ? 5
        : mask
          ? 1
          : id === 'tides'
            ? family
            : id === 'masks'
              ? 10 + family
              : id === 'fireflies'
                ? 12 + card
                : 4 + family
      sheet(mask ? art.covers : art.faces)
        .then((img) => paint(img, slot, mask ? 3 : 4))
        .catch(() => {})
    }
    return () => {
      mounted = false
    }
  }, [texture, art, label, id, card, bid, color, invalidate, variant])
  useEffect(() => () => texture.dispose(), [texture])
  return (
    <mesh position={[0, y, z]} rotation-x={-Math.PI / 2}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial map={texture} toneMapped={false} alphaTest={0.45} />
    </mesh>
  )
}
export function Card({
  id,
  card,
  art,
  variant,
  bid = false,
  w = 0.77,
  tint,
  angle = 0,
}: {
  id: Title
  card?: number
  art: Art
  variant?: Variant
  bid?: boolean
  w?: number
  tint: string
  angle?: number
}) {
  return (
    <group rotation-y={angle}>
      <mesh position={[0.026, -0.002, 0.03]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[w * 1.04, w * 1.446]} />
        <meshBasicMaterial transparent opacity={0.45} color="#160f2e" />
      </mesh>
      <Mini kind="clubCard" tint={tint} wide={w} />
      {card !== undefined && (
        <Print
          w={w * 0.953}
          h={w * 1.338}
          y={w * 0.06}
          art={art}
          card={card}
          id={id}
          variant={variant}
          bid={bid}
          label={bid ? 'Mise' : face(id, card).split(' ')[0]}
        />
      )}
    </group>
  )
}
