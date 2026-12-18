import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import * as T from 'three'
import type { Title } from '@tableverse/game-schema'
import { faceArt, evidence } from './parlorArt'

const gold = '#e2b466'
type TileProps = {
  w: number
  d: number
  title?: string
  sub?: string
  ink?: string
  fill?: string
  card?: number
  game?: Title
  lit?: boolean
  thick?: number
  file?: number
}
function texture({ w, d, title, sub, ink, fill, card, game, lit, file }: TileProps) {
  const el = document.createElement('canvas')
  el.width = card !== undefined ? 300 : Math.max(120, Math.round(w * 185))
  el.height = card !== undefined ? 440 : Math.max(80, Math.round(d * 185))
  const x = el.width,
    y = el.height,
    c = el.getContext('2d')!
  if (card !== undefined && game) faceArt(c, game, card)
  else {
    c.fillStyle = fill ?? '#f4dfae'
    c.fillRect(0, 0, x, y)
    const g = c.createLinearGradient(0, 0, x, y)
    g.addColorStop(0, '#ffffff1e')
    g.addColorStop(1, '#00000019')
    c.fillStyle = g
    c.fillRect(0, 0, x, y)
    c.strokeStyle = ink ?? '#603c24'
    c.globalAlpha = 0.52
    c.lineWidth = 2
    c.strokeRect(6, 6, x - 12, y - 12)
    c.globalAlpha = 1
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = ink ?? '#27262a'
    c.font =
      'bold ' +
      Math.floor(y * (sub ? 0.36 : title?.length === 1 ? 0.66 : 0.47)) +
      'px Georgia,serif'
    if (file !== undefined) evidence(c, file, ink ?? '#342118', fill ?? '#f4dfae')
    c.fillText(
      title ?? '',
      file !== undefined ? x * 0.66 : x / 2,
      y * (sub ? 0.36 : 0.52),
      file !== undefined ? x * 0.56 : x * 0.89,
    )
    if (sub) {
      c.font = 'bold ' + Math.floor(y * 0.24) + 'px sans-serif'
      c.fillText(sub, x / 2, y * 0.73, x * 0.88)
    }
  }
  if (lit) {
    c.strokeStyle = '#ffcc56'
    c.lineWidth = 12
    c.strokeRect(0, 0, x, y)
  }
  const tex = new T.CanvasTexture(el)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}
// Printed face and edge share one physical footprint. A bevel catches the room light.
export function Tile({
  w,
  d,
  title,
  sub,
  ink,
  fill,
  card,
  game,
  lit,
  file,
  thick = card === undefined ? 0.065 : 0.025,
}: TileProps) {
  const map = useMemo(
    () => texture({ w, d, title, sub, ink, fill, card, game, lit, file }),
    [w, d, title, sub, ink, fill, card, game, lit, file],
  )
  useEffect(() => () => map.dispose(), [map])
  const shape = useMemo(() => {
    const s = new T.Shape(),
      x = w / 2,
      z = d / 2,
      r = Math.min(0.046, x / 4, z / 4)
    s.moveTo(-x + r, -z)
    s.lineTo(x - r, -z)
    s.quadraticCurveTo(x, -z, x, -z + r)
    s.lineTo(x, z - r)
    s.quadraticCurveTo(x, z, x - r, z)
    s.lineTo(-x + r, z)
    s.quadraticCurveTo(-x, z, -x, z - r)
    s.lineTo(-x, -z + r)
    s.quadraticCurveTo(-x, -z, -x + r, -z)
    const g = new T.ShapeGeometry(s),
      p = g.attributes.position,
      uv = g.attributes.uv
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / d + 0.5)
    const rim = new T.ExtrudeGeometry(s, {
      depth: thick,
      bevelSegments: 1,
      bevelSize: 0.008,
      bevelThickness: 0.007,
      curveSegments: 3,
    })
    return { rim, g }
  }, [w, d, thick])
  useEffect(
    () => () => {
      shape.g.dispose()
      shape.rim.dispose()
    },
    [shape],
  )
  return (
    <group rotation-x={-Math.PI / 2}>
      <mesh position={[0.025, -0.025, 0.002]} geometry={shape.g} scale={1.03}>
        <meshBasicMaterial transparent opacity={0.34} color="#0b0809" depthWrite={false} />
      </mesh>
      <mesh position-z={0.009} geometry={shape.rim}>
        <meshStandardMaterial
          color={lit ? '#ffc453' : card !== undefined ? '#e4d3b9' : '#995b32'}
          roughness={0.54}
        />
      </mesh>
      <mesh geometry={shape.g} position-z={thick + 0.017}>
        <meshBasicMaterial map={map} toneMapped={false} />
      </mesh>
    </group>
  )
}
type Motion = 'flip' | 'deal' | 'slam' | 'stamp' | 'sweep' | 'rise' | 'drop'
export function Arrive({
  children,
  mode,
  dx = 0,
  dz = 0,
  delay = 0,
  animate = true,
}: {
  children: ReactNode
  mode: Motion
  dx?: number
  dz?: number
  delay?: number
  animate?: boolean
}) {
  const ref = useRef<T.Group>(null),
    time = useRef(-delay)
  useFrame(({ invalidate }, dt) => {
    const g = ref.current!
    if (time.current >= 1) return
    time.current = animate
      ? Math.min(
          1,
          time.current +
            Math.min(dt, 0.14) / (mode === 'slam' ? 0.82 : mode === 'stamp' ? 0.36 : 0.63),
        )
      : 1
    const t = Math.max(0, time.current),
      u = t * t * (3 - 2 * t),
      arc = Math.sin(Math.PI * t)
    const q = mode === 'sweep' ? u : 1 - u
    g.position.set(dx * q, arc * (mode === 'stamp' ? 0.46 : 0.32), dz * q)
    if (mode === 'flip' || mode === 'slam') g.rotation.z = Math.PI * (1 - u)
    if (mode === 'deal' || mode === 'sweep') g.rotation.y = arc * 0.27
    if (mode === 'slam') g.position.x += arc * dx * -0.54
    if (mode === 'stamp') g.position.y += q * 0.17
    if (mode === 'stamp') g.rotation.x = -q * 0.46
    g.scale.setScalar(mode === 'sweep' ? 1 - u * 0.999 : mode === 'rise' ? 0.001 + 0.999 * u : 1)
    if (time.current < 1) invalidate()
  })
  return (
    <group ref={ref} position-y={animate && mode === 'stamp' ? 0.17 : 0}>
      {children}
    </group>
  )
}
export function Cloth({ id }: { id: Title }) {
  const map = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 1536
    canvas.height = 816
    const c = canvas.getContext('2d')!,
      hue: Record<string, string> = {
        tarot: '#423158',
        scopa: '#166454',
        visions: '#293760',
        battlecards: '#542738',
        lexicon: '#1a4c4a',
        alibis: '#513825',
        quays: '#175974',
      }
    const g = c.createRadialGradient(768, 408, 0, 768, 408, 864)
    g.addColorStop(0, hue[id])
    g.addColorStop(1, '#0c1822')
    c.fillStyle = g
    c.fillRect(0, 0, 1536, 816)
    c.fillStyle = gold
    c.strokeStyle = gold
    c.lineWidth = 2
    c.globalAlpha = 0.78
    for (const r of [14, 23]) {
      c.beginPath()
      c.roundRect(r, r, 1536 - 2 * r, 816 - 2 * r, 46)
      c.stroke()
    }
    c.globalAlpha = 0.22
    for (let i = 0; i < 4; i++) {
      c.save()
      c.translate(i % 2 ? 1464 : 72, i < 2 ? 72 : 744)
      for (let n = 0; n < 8; n++) {
        c.rotate(Math.PI / 4)
        c.strokeRect(-8, -34, 16, 34)
      }
      c.restore()
    }
    if (id === 'alibis') {
      c.globalAlpha = 1
      c.fillStyle = '#684634'
      c.fillRect(33, 32, 1470, 752)
      for (let i = 1; i <= 24000; i++) {
        c.fillStyle = i % 2 ? '#24160438' : '#f3cd9a35'
        c.fillRect(33 + ((i * 757) % 1466), 32 + ((i * i * 7 + i * 121) % 749), 3, 2)
      }
      c.fillStyle = '#d2b789'
      c.fillRect(1074, 60, 414, 706)
      c.fillStyle = '#f9edcc'
      c.fillRect(1082, 65, 400, 696)
      c.strokeStyle = '#91866a'
      c.lineWidth = 1
      for (let i = 0; i < 17; i++) {
        c.beginPath()
        c.moveTo(1098, 176 + 34 * i)
        c.lineTo(1463, 176 + 34 * i)
        c.stroke()
      }
    }
    c.translate(768, 408)
    if (id === 'quays') {
      c.save()
      for (let i = 0; i < 12; i++) {
        const { x, z } = portPoint(i)
        c.save()
        c.translate(x * 200, z * 199)
        for (let j = 0; j < 4; j++) {
          c.globalAlpha = [0.21, 0.28, 0.76, 0.95][j]
          c.fillStyle = ['#65f2e7', '#77deda', '#f5d394', '#508474'][j]
          c.beginPath()
          for (let k = 0; k < 60; k++) {
            const a = (k * Math.PI) / 30,
              r = 1 + Math.sin(5 * a + i) * 0.09 + Math.sin(12 * a - i) * 0.058
            c.lineTo(Math.cos(a) * r * (138 - j * 10), Math.sin(a) * r * (90 - j * 9))
          }
          c.closePath()
          c.fill()
        }
        c.restore()
      }
      c.setLineDash([11, 9])
      c.globalAlpha = 0.7
      c.lineWidth = 3
      c.strokeStyle = '#ffedb4'
      c.beginPath()
      c.ellipse(0, 0, 490, 215, 0, 0, Math.PI * 2)
      c.stroke()
      c.restore()
    }
    c.globalAlpha = id === 'alibis' ? 0 : 0.22
    if (id === 'quays' || id === 'lexicon') {
      for (let i = -12; i <= 12; i++) {
        c.fillRect(i * 64, -374, 1, 748)
        c.fillRect(-735, i * 64, 1470, 1)
      }
    }
    for (let j = 0; j < 3; j++) {
      c.beginPath()
      c.arc(0, 0, 177 + j * 16, 0, Math.PI * 2)
      c.stroke()
    }
    for (let j = 0; j < 48; j++) {
      c.rotate(Math.PI / 24)
      c.fillStyle = gold
      c.fillRect(0, 211, 3, j % 6 ? 9 : 35)
      if (j % 6 === 0) {
        c.beginPath()
        c.moveTo(0, -176)
        c.lineTo(36, 0)
        c.lineTo(0, 0)
        c.fill()
      }
    }
    if (id === 'lexicon') {
      c.globalAlpha = 1
      for (let j = 0; j < 2; j++) {
        c.fillStyle = '#422a21'
        c.fillRect(-724, -60 + j * 122, 1448, 129)
        c.fillStyle = '#b07135'
        c.fillRect(-724, 53 + j * 122, 1448, 16)
        c.fillStyle = gold
        c.fillRect(-724, 53 + j * 122, 1448, 3)
      }
    }
    const t = new T.CanvasTexture(canvas)
    t.colorSpace = T.SRGBColorSpace
    t.anisotropy = 4
    return t
  }, [id])
  useEffect(() => () => map.dispose(), [map])
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={0.004}>
      <planeGeometry args={[7.64, 4.04]} />
      <meshStandardMaterial map={map} roughness={1} />
    </mesh>
  )
}
export function portPoint(i: number) {
  const a = (i * Math.PI) / 6
  return { x: 3.09 * Math.sin(a), z: -1.5 * Math.cos(a) }
}
export function Boat({
  seat,
  port,
  color,
  animate,
}: {
  seat: number
  port: number
  color: string
  animate: boolean
}) {
  const ref = useRef<T.Group>(null),
    at = useRef(port)
  useFrame(({ invalidate }, dt) => {
    const delta = (port - at.current + 12) % 12
    if (!animate || delta < 0.002 || delta > 3.1) at.current = port
    else {
      at.current = (at.current + Math.min(delta, dt * 3.4)) % 12
      invalidate()
    }
    const { x, z } = portPoint(at.current),
      g = ref.current!
    g.position.set(
      x * 0.79 + ((seat % 2) - 0.5) * 0.31,
      0.12,
      z * 0.7 + (Math.floor(seat / 2) - 0.5) * 0.21,
    )
    g.rotation.y = (-at.current * Math.PI) / 6 + 0.28
    g.rotation.z = Math.sin(delta * Math.PI) * 0.15
  })
  return (
    <group ref={ref}>
      <mesh scale={[1, 0.48, 0.54]}>
        <sphereGeometry args={[0.168, 10, 6]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <mesh position-y={0.18}>
        <cylinderGeometry args={[0.012, 0.012, 0.33, 6]} />
        <meshStandardMaterial color={gold} />
      </mesh>
      <mesh position={[0.058, 0.19, 0]}>
        <coneGeometry args={[0.096, 0.265, 3]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.22} />
      </mesh>
    </group>
  )
}
