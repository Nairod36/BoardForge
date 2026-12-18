import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as T from 'three'
import { district, ports, portPrice, rooms, hallLinks, type Match } from '@tableverse/game-schema'

const inks = [
  '#ae6848',
  '#488fc3',
  '#b74c88',
  '#d78129',
  '#b73743',
  '#e2b930',
  '#24826a',
  '#494ca7',
]
const gold = '#edcb86',
  cream = '#fff1ce',
  navy = '#112d38'
const perimeter = (i: number, n: number, x: number, z: number) => {
  const t = ((i % n) / n) * 2 - 1
  return [
    { x: -t * x, z },
    { x: -x, z: -t * z },
    { x: t * x, z: -z },
    { x, z: t * z },
  ][Math.floor(i / n)]
}
export const portAt = (i: number) => perimeter(i, 7, 2.26, 1.66)
export function roomAt(i: number) {
  if (i < 8) return perimeter(i, 2, 1.91, 1.49)
  if (i < 24) return perimeter(i - 8, 4, 1.25, 0.92)
  if (i === 28) return { x: 0, z: 0 }
  return perimeter(2 * (i - 24) + 1, 2, 0.62, 0.46)
}
function printBoard(m: Match, colors: string[], available: number[], selected?: number) {
  const el = document.createElement('canvas')
  el.width = 2080
  el.height = 1520
  const c = el.getContext('2d')!
  c.translate(1040, 760)
  c.scale(400, 400)
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  const box = (
    x: number,
    z: number,
    w: number,
    h: number,
    fill: string,
    stroke = '',
    radius = 0.025,
  ) => {
    c.beginPath()
    c.roundRect(x - w / 2, z - h / 2, w, h, radius)
    c.fillStyle = fill
    c.fill()
    if (stroke) {
      c.strokeStyle = stroke
      c.lineWidth = 0.009
      c.stroke()
    }
  }
  function label(str: string, x: number, z: number, size: number, max: number, fill = cream) {
    c.save()
    c.translate(x, z)
    c.scale(0.001, 0.001)
    c.font = 'bold ' + size * 1000 + 'px Georgia,serif'
    c.fillStyle = fill
    c.fillText(str, 0, 0, max * 1000)
    c.restore()
  }
  function line(x: number, z: number, u: number, v: number, color: string, width = 0.013) {
    c.beginPath()
    c.moveTo(x, z)
    c.lineTo(u, v)
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  }
  if (m.id === 'quays') {
    box(0, 0, 5.2, 3.8, '#143944')
    box(0, 0, 4.38, 3.05, '#16616b', gold)
    for (let j = -6; j <= 6; j++)
      for (let i = -5; i <= 5; i++)
        label('∿', i * 0.34 + (j % 2) * 0.06, j * 0.19, 0.2, 0.29, '#33757b')
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8,
        r = i % 2 ? 0.6 : 1.04
      line(0, 0, Math.sin(a) * r, Math.cos(a) * r, '#83aaa1', 0.011)
    }
    for (const r of [0.77, 0.81, 1.11]) {
      c.beginPath()
      c.arc(0, 0, r, 0, Math.PI * 2)
      c.lineWidth = 0.008
      c.strokeStyle = '#76a39a'
      c.stroke()
    }
    box(0, 0, 3.23, 0.66, navy, gold, 0.07)
    label('MONOPOLE', 0, -0.07, 0.32, 2.83)
    label('L E S   Q U A I S', 0, 0.195, 0.112, 2, gold)
    if (selected !== undefined && portPrice[selected]) {
      const cost = portPrice[selected]
      box(0, 0, 3.72, 1.17, navy, gold, 0.075)
      box(0, -0.427, 3.57, 0.216, inks[district(selected)])
      label(ports[selected].toUpperCase(), 0, -0.42, 0.169, 2.73)
      label('Terrain ' + cost + '   ·   Construction ' + cost / 2, 0, -0.17, 0.142, 3.32)
      for (let k = 0; k <= 5; k++) {
        const u = (k - 2.5) * 0.57
        label(k === 0 ? 'Nu' : k === 5 ? 'Hôtel' : String(k) + ' ⌂', u, 0.11, 0.131, 0.48, gold)
        label(String(Math.round((cost / 10) * [1, 5, 11, 19, 29, 40][k])), u, 0.344, 0.142, 0.49)
      }
    }
    for (const k of [-1, 1]) {
      c.save()
      c.translate(k * 1.13, k * 0.82)
      c.rotate(-0.18)
      for (let j = 2; j >= 0; j--)
        box(0.018 * j, 0.025 * j, 1.08, 0.48, k < 0 ? '#9e4238' : '#154151', gold)
      label(k < 0 ? 'COURRIER' : 'MARÉE', 0, 0, 0.133, 0.91)
      c.restore()
    }
    ports.forEach((name, i) => {
      const { x, z } = portAt(i),
        owner = m.owners[i],
        price = portPrice[i],
        ink = inks[district(i)]
      box(
        x,
        z,
        0.632,
        0.462,
        price ? '#f7e8c6' : i % 7 === 0 ? '#9e4338' : '#264961',
        selected === i ? '#fff890' : navy,
      )
      if (price) box(x, z - 0.169, 0.596, 0.091, ink)
      label(name, x, z - 0.035, 0.126, 0.58, price ? navy : cream)
      label(
        m.parlor?.mortgage?.includes(i)
          ? 'Hypothèque'
          : price
            ? owner >= 0
              ? 'J' + (owner + 1) + ' · ' + m.tiles[i]
              : '◉ ' + price
            : (['+65', 'Visite', 'Pause', '→ Fort'][i / 7] ?? (name === 'Taxe' ? '−150' : '✦')),
        x,
        z + 0.114,
        0.108,
        0.52,
        price ? navy : gold,
      )
      if (owner >= 0) box(x - 0.266, z + 0.033, 0.038, 0.26, colors[owner])
      if (selected === i || available.includes(i)) {
        c.strokeStyle = selected === i ? '#fffdaa' : '#69ffcd'
        c.lineWidth = 0.024
        c.strokeRect(x - 0.302, z - 0.217, 0.604, 0.434)
      }
    })
  } else {
    box(0, 0, 5.2, 3.8, '#231d2c')
    for (let i = -12; i <= 12; i++)
      for (let j = -9; j <= 9; j++)
        if ((i + j) % 2 === 0) box(i * 0.21, j * 0.21, 0.203, 0.203, '#332c39')
    for (let i = 0; i <= 28; i++)
      for (const k of hallLinks(i)) {
        if (k < i) continue
        const a = roomAt(i),
          b = roomAt(k)
        line(a.x, a.z, b.x, b.z, '#a58a67', 0.174)
        line(a.x, a.z, b.x, b.z, '#665644', 0.142)
      }
    for (let i = 0; i <= 28; i++) {
      const { x, z } = roomAt(i),
        lit = available.includes(i)
      if (i < 8) {
        const col = [
          '#256051',
          '#634354',
          '#2e536d',
          '#713d39',
          '#665231',
          '#3f435e',
          '#815232',
          '#2b6063',
        ][i]
        box(x, z, 1.27, 0.755, lit ? '#68f4c1' : col, lit ? '#61ffbf' : gold, 0.06)
        box(x, z, 1.194, 0.682, lit ? '#114e46' : col, lit ? '#61ffbf' : '#cba578', 0.04)
        for (const k of [-1, 1])
          for (const h of [-1, 1]) box(x + k * 0.535, z + h * 0.28, 0.044, 0.044, gold)
        label(['❧', '▧', '♫', '♜', '⚒', '▤', '♨', '▥'][i], x, z - 0.17, 0.225, 0.4, gold)
        label(rooms[i], x + (i === 3 ? -0.06 : i === 7 ? 0.06 : 0), z + 0.038, 0.163, 1.01)
        if (lit) {
          box(x - 0.418, z - 0.192, 0.21, 0.21, '#72f3c8')
          label('+', x - 0.418, z - 0.194, 0.19, 0.18, navy)
        }
        label(i % 2 ? '◆' : '↗ ' + rooms[(i + 4) % 8], x, z + 0.234, 0.095, 0.98, '#f2d199')
      } else {
        box(x, z, 0.29, 0.29, lit ? '#6fe2bf' : '#d1b488', '#241a25', 0.062)
        label(i === 28 ? '✦' : lit ? '＋' : '·', x, z, 0.159, 0.25, navy)
      }
    }
  }
  const texture = new T.CanvasTexture(el)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}
function Pawn({ i, m, color, animate }: { i: number; m: Match; color: string; animate: boolean }) {
  const ref = useRef<T.Group>(null),
    invalidate = useThree((s) => s.invalidate)
  const at = m.id === 'quays' ? portAt : roomAt
  const pos = m.tokens[i],
    travel = m.parlor?.journey
  const path = travel?.seat === i && travel.path.at(-1) === pos ? travel.path : [pos]
  const elapsed = useRef(0)
  const peers = m.tokens.flatMap((v, k) => (v === pos ? [k] : []))
  const shift = peers.indexOf(i) - (peers.length - 1) / 2
  useFrame((_, dt) => {
    if (!ref.current) return
    const end = path.length - 1
    const progress = animate
      ? Math.max(0, Math.min(end, ((elapsed.current += dt) - (travel?.roll ? 0.72 : 0)) / 0.135))
      : end
    const j = Math.floor(progress),
      f = progress - j
    const a = at(path[j]),
      b = at(path[Math.min(end, j + 1)])
    ref.current.position.set(
      a.x + (b.x - a.x) * f + shift * 0.135,
      0.025 + Math.sin(f * Math.PI) * 0.12,
      a.z + (b.z - a.z) * f + (pos < 8 || m.id === 'quays' ? -0.092 : 0),
    )
    if (progress < end) invalidate()
  })
  return (
    <group ref={ref}>
      <mesh position-y={0.025}>
        <cylinderGeometry args={[0.083, 0.092, 0.05, 20]} />
        <meshStandardMaterial color={gold} />
      </mesh>
      <mesh position-y={0.112}>
        <cylinderGeometry args={[0.039, 0.076, 0.14, 16]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <mesh position-y={0.206}>
        <sphereGeometry args={[0.071, 16, 12]} />
        <meshStandardMaterial color={color} roughness={0.28} />
      </mesh>
    </group>
  )
}
export function CityBoard({
  m,
  colors,
  available,
  selected,
  animate,
}: {
  m: Match
  colors: string[]
  available: number[]
  selected?: number
  animate: boolean
}) {
  const map = useMemo(
    () => printBoard(m, colors, available, selected),
    [
      m.id,
      m.owners.join(),
      m.tiles.join(),
      m.parlor!.mortgage?.join(),
      available.join(),
      selected,
      colors.join(),
    ],
  )
  useEffect(() => () => map.dispose(), [map])
  return (
    <group position={[-1.15, 0.018, 0]}>
      <mesh rotation-x={-Math.PI / 2}>
        <planeGeometry args={[5.2, 3.8]} />
        <meshBasicMaterial map={map} toneMapped={false} />
      </mesh>
      {m.id === 'alibis' &&
        rooms.map((_, i) => {
          const { x, z } = roomAt(i)
          return (
            <group key={'walls' + i} position={[x, 0.035, z]}>
              {[-1, 1].map((side) => (
                <group key={side}>
                  {Math.sign(z) === side && (
                    <mesh position={[0, 0, side * 0.364]}>
                      <boxGeometry args={[1.26, 0.074, 0.033]} />
                      <meshStandardMaterial color="#936b42" />
                    </mesh>
                  )}
                  {Math.sign(x) === side && (
                    <mesh position={[side * 0.62, 0, 0]}>
                      <boxGeometry args={[0.033, 0.074, 0.735]} />
                      <meshStandardMaterial color="#936b42" />
                    </mesh>
                  )}
                  <mesh position={[side * 0.59, 0.035, Math.sign(z || 1) * 0.336]}>
                    <cylinderGeometry args={[0.033, 0.041, 0.115, 8]} />
                    <meshStandardMaterial color={gold} />
                  </mesh>
                </group>
              ))}
            </group>
          )
        })}
      {m.tokens.map((pos, i) =>
        m.parlor!.insolvent?.includes(i) || m.parlor!.eliminated?.includes(i) ? null : (
          <Pawn
            key={
              i + '-' + pos + '-' + (m.parlor!.journey?.seat === i ? m.parlor!.journey.turn : '')
            }
            i={i}
            m={m}
            color={colors[i]}
            animate={animate}
          />
        ),
      )}
      {m.id === 'quays' &&
        m.tiles.map((v, i) => {
          const { x, z } = portAt(i)
          return Array.from({ length: v === 5 ? 1 : v }, (_, j) => (
            <group
              key={i + '-' + j}
              position={[x + (v === 5 ? 0 : (j - (v - 1) / 2) * 0.104), 0.061, z - 0.174]}
            >
              <mesh>
                <boxGeometry args={[v === 5 ? 0.236 : 0.088, v === 5 ? 0.16 : 0.093, 0.093]} />
                <meshStandardMaterial color={v === 5 ? '#b12e28' : '#19674e'} />
              </mesh>
              <mesh position-y={v === 5 ? 0.106 : 0.071} rotation-y={Math.PI / 4}>
                <coneGeometry args={[v === 5 ? 0.124 : 0.076, 0.068, 4]} />
                <meshStandardMaterial color={cream} />
              </mesh>
            </group>
          ))
        })}
    </group>
  )
}
