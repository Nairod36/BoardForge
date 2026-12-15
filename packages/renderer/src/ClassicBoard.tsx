import { Arrival, type Beat } from './TableMotion'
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
import { Disc, Mini, Rest, Contact } from './FeltObjects'
export const center = (i: number, count: number, gap: number) => (i - (count - 1) / 2) * gap
export const boardSize = 3.76
export const cellOf = (i: number, n: number) => ({
  x: center(i % n, n, boardSize / n),
  z: center(Math.floor(i / n), n, boardSize / n),
})
const models: Kind[] = ['footman', 'footman', 'horse', 'bishop', 'rook', 'queen', 'king', 'wizard']
export function cellLabel(m: Match, i: number) {
  if (m.id === 'chess')
    return (
      (chessNames[Math.abs(m.tiles[i])] ?? m.variant?.piece?.name ?? '') +
      ' ' +
      'abcdefgh'[i % 8] +
      (8 - (i >> 3))
    ).trim()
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
      const edge = n >= 13 ? 3 : n >= 7 ? 2 : 1
      const stars = [edge, n - edge - 1, ...(n === 19 ? [9] : [])]
      for (const i of new Set([
        Math.floor((n * n) / 2),
        ...stars.flatMap((x) => stars.map((y) => y * n + x)),
      ])) {
        c.beginPath()
        c.arc(((i % n) + 0.5) * 112, (((i / n) | 0) + 0.5) * 112, 10, 0, Math.PI * 2)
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
                ? '#81533f'
                : '#dcb581'
        const inset = id === 'noughts' ? 2 : id === 'reversi' ? 1 : 0
        c.fillRect(x * 112 + inset, z * 112 + inset, 112 - inset * 2, 112 - inset * 2)
        if (id === 'chess') {
          c.fillStyle = dark ? '#ffedcc' : '#503023'
          c.font = 'bold 21px Georgia'
          if (x === 0) c.fillText(String(8 - z), 4, z * 112 + 23)
          if (z === 7) c.fillText('abcdefgh'[x], x * 112 + 94, end - 6)
          c.save()
          c.translate(end, end)
          c.rotate(Math.PI)
          if (x === 7) c.fillText(String(8 - z), 4, (7 - z) * 112 + 23)
          if (z === 0) c.fillText('abcdefgh'[x], (7 - x) * 112 + 94, end - 6)
          c.restore()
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
          : chess
            ? '#383452'
            : '#211d39'
  if (chess)
    return (
      <group>
        <Mini
          kind={models[Math.abs(value)]}
          tint={color}
          wide={size * (Math.abs(value) === 1 ? 0.69 : 0.87)}
          height={size * 0.74}
          yaw={(seat ? Math.PI : 0) + (Math.abs(value) === 2 ? -0.24 : 0)}
        />
      </group>
    )
  if (id === 'go')
    return (
      <mesh scale={[size * 0.464, size * 0.181, size * 0.464]} position-y={size * 0.125}>
        <sphereGeometry args={[1, 32, 16]} />
        <meshStandardMaterial color={color} roughness={0.245} />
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
        <cylinderGeometry args={[size * 0.395, size * 0.425, 0.093, 48]} />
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
  beat?: Beat
  m: Match
  colors: string[]
  active: number
  selected?: Pick<Lift, 'source'>
  legal: Move[]
  motion?: Lift
  animate: boolean
}
export function ClassicBoard({ beat, m, colors, active, selected, legal, motion, animate }: Props) {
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
        const from =
          beat?.source !== undefined
            ? cellOf(beat.source, n)
            : m.id === 'four'
              ? { x: p.x, z: -1.87 }
              : p
        const piece = occupied ? <Piece value={v} size={size} colors={colors} id={m.id} /> : null
        return (
          <group key={i}>
            <group position={[p.x, 0.092, p.z]}>
              {beat?.source === i && <Disc r={size * 0.36} c="#ffce67" y={0.002} opacity={0.38} />}
              {(highlight || chosen || checked) && (
                <Disc
                  r={size * 0.49}
                  c={checked ? '#ff303f' : chosen ? '#2bfce9' : '#ffcb48'}
                  y={0.003}
                  ring={0.029}
                />
              )}
              {opt && m.id !== 'go' && (
                <group>
                  <Disc
                    r={size * (occupied ? 0.492 : 0.184)}
                    y={0.006}
                    ring={occupied ? 0.053 : 0}
                    c="#203046"
                  />
                  <Disc
                    r={size * (occupied ? 0.465 : 0.147)}
                    y={0.01}
                    ring={occupied ? 0.035 : 0}
                    c={opt.kind === 'push' ? '#ff5247' : '#49f0d3'}
                  />
                </group>
              )}
            </group>
            {occupied && (
              <Rest at={held ? motion : p} animate={animate} y={held ? 0.45 : 0.099}>
                {!held && m.id !== 'noughts' && (
                  <Contact size={size * (m.id === 'chess' && Math.abs(v) === 1 ? 0.8 : 1)} />
                )}
                {beat?.flip?.includes(i) ? (
                  <Arrival key={beat.revision} flip>
                    {piece}
                  </Arrival>
                ) : beat?.target === i ? (
                  <Arrival
                    key={beat.revision}
                    dx={from.x - p.x}
                    dz={from.z - p.z}
                    drop={m.id === 'four'}
                  >
                    {piece}
                  </Arrival>
                ) : (
                  piece
                )}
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
