import { useMemo, useEffect } from 'react'
import * as T from 'three'
import {
  address,
  chessNames,
  type Kind,
  type Lift,
  type Match,
  type Move,
} from '@tableverse/game-schema'
import { Disc, Mini, Rest } from './FeltObjects'
export const center = (i: number, count: number, gap: number) => (i - (count - 1) / 2) * gap
export const boardSize = 3.76
export const cellOf = (i: number, n: number) => ({
  x: center(i % n, n, boardSize / n),
  z: center(Math.floor(i / n), n, boardSize / n),
})
const models: Kind[] = ['pawn', 'pawn', 'horse', 'bishop', 'rook', 'queen', 'king']
export function cellLabel(m: Match, i: number) {
  if (m.id === 'chess')
    return (chessNames[Math.abs(m.tiles[i])] + ' ' + 'abcdefgh'[i % 8] + (8 - (i >> 3))).trim()
  return address(i, m.width)
}
function Inlay({ id, n }: { id: Match['id']; n: number }) {
  const tex = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = n * 112
    const c = canvas.getContext('2d')!,
      end = canvas.width
    c.fillStyle = id === 'go' ? '#d79b55' : id === 'four' ? '#173255' : '#382837'
    c.fillRect(0, 0, end, end)
    if (id === 'go') {
      for (let i = 0; i < 290; i++) {
        c.strokeStyle = 'rgba(112,59,27,' + (0.02 + 0.055 * (i % 3)) + ')'
        const x = (i * end) / 290
        c.beginPath()
        c.moveTo(x, 0)
        c.bezierCurveTo(x + Math.sin(i) * 22, 355, x + Math.cos(i * 0.7) * 12, 710, x, end)
        c.stroke()
      }
      for (let i = 56; i < end; i += 112) {
        c.fillStyle = '#4d2716'
        c.fillRect(i - 2, 56, 4, end - 112)
        c.fillRect(56, i - 2, end - 112, 4)
      }
      for (const i of [20, 24, 40, 56, 60]) {
        c.beginPath()
        c.arc(((i % 9) + 0.5) * 112, (((i / 9) | 0) + 0.5) * 112, 10, 0, Math.PI * 2)
        c.fill()
      }
    } else {
      for (let i = 0; i < (id === 'four' ? 42 : n * n); i++) {
        const x = i % n,
          z = (i / n) | 0
        const dark = (x + z) % 2
        if (id === 'four') {
          c.fillStyle = '#3874a8'
          c.fillRect(x * 112 + 1, (z + 0.5) * 112 + 1, 110, 110)
          c.fillStyle = '#132439'
          c.beginPath()
          c.arc(x * 112 + 56, z * 112 + 112, 47, 0, Math.PI * 2)
          c.fill()
          continue
        }
        c.fillStyle =
          id === 'reversi'
            ? dark
              ? '#16775c'
              : '#1b8365'
            : id === 'noughts'
              ? '#514074'
              : dark
                ? '#925a43'
                : '#ffe4b1'
        const inset = id === 'noughts' ? 2 : id === 'reversi' ? 1 : 0
        c.fillRect(x * 112 + inset, z * 112 + inset, 112 - inset * 2, 112 - inset * 2)
        if (id === 'chess') {
          c.fillStyle = dark ? '#ffedcc' : '#744834'
          c.font = 'bold 21px Georgia'
          if (x === 0) c.fillText(String(8 - z), 4, z * 112 + 23)
          if (z === 7) c.fillText('abcdefgh'[x], x * 112 + 94, end - 6)
        }
      }
    }
    const t = new T.CanvasTexture(canvas)
    t.colorSpace = T.SRGBColorSpace
    t.anisotropy = 4
    return t
  }, [id, n])
  useEffect(() => () => tex.dispose(), [tex])
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={0.084}>
      <planeGeometry args={[boardSize, boardSize]} />
      <meshBasicMaterial toneMapped={false} map={tex} />
    </mesh>
  )
}

// An engraved silhouette stays readable when the overhead camera hides the profile.
const emblems = [
  '',
  '',
  'M18 83Q16 66 47 51L39 39L20 51L12 40L32 17L29 7L45 14Q83 14 77 80Z M36 27a4 4 0 1 0 8 0a4 4 0 1 0-8 0',
  'M28 78L39 61Q11 44 45 12L51 6L58 15L42 41L49 45L64 23Q87 46 61 61L72 78Z',
  'M17 78L26 66L26 39L17 30V12H31V23H42V12H58V23H69V12H83V30L74 39V66L83 78Z',
  'M23 66L9 17L35 41L50 7L65 41L91 17L77 66Z M20 78V70H80V78Z',
  'M44 5H56V16H69V27H56V37Q91 13 84 50L72 73H28L16 50Q9 13 44 37V27H31V16H44Z',
]
function Emblem({ value, size }: { value: number; size: number }) {
  const map = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const ctx = c.getContext('2d')!
    ctx.scale(1.28, 1.28)
    const path = new Path2D(emblems[Math.abs(value)] + ' M16 82H84V94H16Z')
    ctx.lineJoin = 'round'
    ctx.lineWidth = 7
    ctx.strokeStyle = value > 0 ? '#fff8da' : '#191326'
    ctx.fillStyle = value > 0 ? '#301f39' : '#fff4cb'
    ctx.stroke(path)
    ctx.fill(path, 'evenodd')
    const t = new T.CanvasTexture(c)
    t.colorSpace = T.SRGBColorSpace
    return t
  }, [value])
  useEffect(() => () => map.dispose(), [map])
  return (
    <mesh position={[0, 0.12, 0.054]} rotation-x={-Math.PI / 2} renderOrder={8}>
      <planeGeometry args={[size * 0.73, size * 0.73]} />
      <meshBasicMaterial
        map={map}
        transparent
        depthWrite={false}
        depthTest={false}
        toneMapped={false}
      />
    </mesh>
  )
}
function Piece({
  id,
  value,
  size,
  colors,
}: {
  id: string
  value: number
  size: number
  colors: string[]
}) {
  const chess = id === 'chess',
    draughts = id === 'draughts'
  const seat = chess || draughts ? Number(value < 0) : value
  const color =
    id === 'four'
      ? ['#fa514c', '#ffcf44'][seat]
      : id === 'noughts'
        ? colors[seat]
        : seat === Number(!chess)
          ? '#fff4dc'
          : '#211d39'
  if (chess)
    return (
      <group>
        {Math.abs(value) > 1 && <Emblem value={value} size={size} />}
        <Disc r={size * 0.404} y={0.004} c={seat ? '#0f122a' : '#bb8b41'} />
        <Mini
          kind={models[Math.abs(value)]}
          tint={color}
          wide={size * (Math.abs(value) === 1 ? 0.64 : 0.78)}
          height={size * 0.7}
          yaw={seat ? Math.PI : 0}
        />
      </group>
    )
  if (id === 'go')
    return (
      <mesh scale={[size * 0.464, size * 0.181, size * 0.464]} position-y={size * 0.125}>
        <sphereGeometry args={[1, 20, 12]} />
        <meshStandardMaterial color={color} roughness={0.34} />
      </mesh>
    )
  if (id === 'noughts')
    return seat ? (
      <Disc c={color} r={size * 0.325} ring={size * 0.075} y={0.04} />
    ) : (
      <>
        {[-1, 1].map((i) => (
          <mesh key={i} rotation-y={(i * Math.PI) / 4} position-y={0.04}>
            <boxGeometry args={[0.8 * size, 0.07, 0.097 * size]} />
            <meshStandardMaterial color={color} />
          </mesh>
        ))}
      </>
    )
  const king = draughts && Math.abs(value) === 2
  return (
    <>
      <mesh position-y={0.047}>
        <cylinderGeometry args={[size * 0.395, size * 0.425, 0.093, 32]} />
        <meshStandardMaterial color={color} roughness={0.42} />
      </mesh>
      <Disc
        r={size * 0.32}
        y={0.096}
        c={king ? '#ffcb52' : seat ? '#cd9d55' : '#797099'}
        ring={king ? 0.034 : 0.012}
      />
      {king && <Disc r={size * 0.18} y={0.097} c="#ffcb52" ring={0.024} />}
    </>
  )
}
type Props = {
  m: Match
  colors: string[]
  active: number
  selected?: Pick<Lift, 'source'>
  legal: Move[]
  motion?: Lift
  animate: boolean
}
export function ClassicBoard({ m, colors, active, selected, legal, motion, animate }: Props) {
  const n = m.width,
    size = boardSize / n
  const hasUnits = m.id === 'chess' || m.id === 'draughts'
  return (
    <>
      <Mini kind="clubBoard" tint="#482936" wide={4.075} height={0.41} />
      <Inlay id={m.id} n={n} />
      {m.tiles.map((v, i) => {
        const p = cellOf(i, n)
        if (m.id === 'four') p.z += size / 2
        const held = motion?.kind === 'unit' && motion.source === i
        const occupied = hasUnits ? v !== 0 : v !== -1
        const opt = legal.find((o) => o.cell === i)
        const highlight = m.winning.includes(i) || i === m.lastCell
        const checked = m.id === 'chess' && m.classic?.check && v === (active ? -6 : 6)
        const chosen = i === selected?.source
        return (
          <group key={i}>
            <group position={[p.x, 0.092, p.z]}>
              {(highlight || chosen || checked) && (
                <Disc
                  r={size * 0.49}
                  c={checked ? '#ff303f' : chosen ? '#2bfce9' : '#ffcb48'}
                  y={0.003}
                  ring={0.029}
                />
              )}
              {opt && m.id !== 'go' && (
                <Disc
                  r={size * (occupied ? 0.465 : 0.147)}
                  y={0.01}
                  ring={occupied ? 0.035 : 0}
                  c={opt.kind === 'push' ? '#ff3a53' : '#49f0d3'}
                />
              )}
            </group>
            {occupied && (
              <Rest at={held ? motion : p} animate={animate} y={held ? 0.45 : 0.099}>
                <Piece value={v} size={size} colors={colors} id={m.id} />
              </Rest>
            )}
          </group>
        )
      })}
      {!hasUnits && (
        <Rest
          at={motion?.kind === 'jewel' ? motion : { x: -2.72, z: 0 }}
          y={motion?.kind === 'jewel' ? 0.42 : 0.04}
          animate={animate}
        >
          <Disc r={0.53} ring={0.022} c="#efc479" y={0.001} />
          <Piece value={active} size={0.84} id={m.id} colors={colors} />
        </Rest>
      )}
    </>
  )
}
