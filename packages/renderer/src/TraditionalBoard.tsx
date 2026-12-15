import { millLines, millRings, type Match, type Move, type Lift } from '@tableverse/game-schema'
import { boardSize, cellOf, center } from './ClassicBoard'
import { Disc, Mini, Rest, Print } from './FeltObjects'
import { Arrival, type Beat } from './TableMotion'

export const kalahAt = (i: number) =>
  i % 7 === 6
    ? { x: i === 6 ? 2.64 : -2.64, z: 0 }
    : { x: center(i < 6 ? i : 12 - i, 6, 0.742), z: i < 6 ? 0.67 : -0.67 }
const gold = '#ffd285',
  mint = '#6cffe2'
function Slab({
  w,
  d,
  c,
  y,
  h = 0.016,
}: {
  w: number
  d: number
  c: string
  y: number
  h?: number
}) {
  return (
    <mesh position-y={y}>
      <boxGeometry args={[w, h, d]} />
      <meshStandardMaterial color={c} roughness={0.62} />
    </mesh>
  )
}
function Pit({
  count,
  store,
  color,
  lit,
  last,
  flip,
}: {
  count: number
  store: boolean
  color: string
  lit: boolean
  last: boolean
  flip: boolean
}) {
  const seeds = Math.min(count, store ? 24 : 12)
  return (
    <group rotation-y={flip ? Math.PI : 0}>
      <group scale-z={store ? 2.55 : 1}>
        <Disc c={last ? gold : lit ? mint : color} r={0.35} y={0.092} />
        <Disc c="#45212b" r={0.314} y={0.094} />
        <Disc c="#281827" r={0.267} y={0.096} />
      </group>
      {Array.from({ length: seeds }, (_, k) => {
        const angle = k * 2.39996,
          r = 0.22 * Math.sqrt((k + 0.5) / seeds)
        return (
          <mesh
            key={k}
            position={[Math.cos(angle) * r, 0.151, Math.sin(angle) * r * (store ? 2.85 : 1)]}
          >
            <sphereGeometry args={[seeds > 8 ? 0.058 : 0.078, 12, 8]} />
            <meshStandardMaterial
              color={[gold, '#fff3d1', color, '#64dfc2'][k % 4]}
              roughness={0.24}
            />
          </mesh>
        )
      })}
      <Print
        w={0.43}
        h={0.265}
        y={0.145}
        z={store ? 1.05 : 0.47}
        label={String(count)}
        color={lit ? mint : '#fff3d9'}
      />
    </group>
  )
}
type Props = {
  m: Match
  colors: string[]
  legal: Move[]
  motion?: Lift
  animate: boolean
  selected?: Pick<Lift, 'source'>
  beat?: Beat
  flip: boolean
}
export function TraditionalBoard({
  m,
  colors,
  legal,
  motion,
  animate,
  selected,
  beat,
  flip,
}: Props) {
  const n = m.width,
    side = boardSize / n
  if (m.id === 'kalah')
    return (
      <>
        <Mini kind="clubBoard" wide={6.35} depth={3.02} height={0.41} tint="#7a3926" />
        <Slab w={6.04} d={2.74} c="#a96439" y={0.075} />
        <Slab w={4.46} d={0.02} c={gold} y={0.091} />
        {m.tiles.map((count, i) => {
          const p = kalahAt(i)
          const pit = (
            <Pit
              count={count}
              store={i % 7 === 6}
              color={colors[+(i > 6)]}
              lit={legal.some((o) => o.cell === i)}
              last={m.lastCell === i}
              flip={flip}
            />
          )
          return (
            <group key={i} position={[p.x, 0, p.z]}>
              {beat?.target === i ? <Arrival key={beat.revision}>{pit}</Arrival> : pit}
            </group>
          )
        })}
      </>
    )
  const boxes = m.id === 'boxes'
  return (
    <>
      <Mini kind="clubBoard" tint="#45293d" wide={4.075} height={0.41} />
      <Slab w={3.77} d={3.77} c={boxes ? '#193251' : '#224647'} y={0.075} />
      {boxes ? (
        m.owners.map((v, i) => {
          const { x, z } = cellOf(i, n)
          const vertical = (i % n) % 2 === 0,
            edge = i % 2 === 1,
            lit = legal.some((o) => o.cell === i)
          const color = i === m.lastCell ? gold : v >= 0 ? colors[v] : lit ? '#75bccc' : '#40617b'
          const tile = edge ? (
            <Slab
              w={vertical ? side * (v < 0 ? 0.08 : 0.2) : side * 1.99}
              d={!vertical ? side * (v < 0 ? 0.08 : 0.2) : side * 1.99}
              c={color}
              y={0.101}
            />
          ) : vertical ? (
            <Disc r={side * 0.17} c="#fff0cb" y={0.121} />
          ) : v >= 0 ? (
            <>
              <Slab w={side * 1.62} d={side * 1.62} c={color} y={0.1} />
              <Disc c="#1c2242" r={side * 0.29} y={0.121} ring={0.026} />
            </>
          ) : null
          return (
            <group key={i} position={[x, 0, z]}>
              {beat?.target === i ? <Arrival key={beat.revision}>{tile}</Arrival> : tile}
            </group>
          )
        })
      ) : (
        <>
          {millLines.map(([a, b, c]) => {
            const p = cellOf(b, n),
              length = a % n === c % n ? (c - a) / n : c - a
            return (
              <group key={a + '-' + c} position={[p.x, 0, p.z]}>
                <Slab
                  y={0.095}
                  w={a % n === c % n ? 0.034 : Math.abs(length) * side}
                  d={a % n !== c % n ? 0.034 : Math.abs(length) * side}
                  c={gold}
                />
              </group>
            )
          })}
          {millRings.flat().map((i) => {
            const p = cellOf(i, n),
              v = m.tiles[i],
              lit = legal.some((o) => o.cell === i),
              held = motion?.kind === 'unit' && motion.source === i
            const from = beat?.source === undefined ? p : cellOf(beat.source, n)
            const token = (
              <>
                <mesh position-y={0.062}>
                  <cylinderGeometry args={[0.174, 0.201, 0.122, 32]} />
                  <meshStandardMaterial color={colors[v]} roughness={0.25} />
                </mesh>
                <Disc c={v ? '#5a202e' : '#122e50'} r={0.134} ring={0.024} y={0.127} />
              </>
            )
            return (
              <group key={i}>
                <group position={[p.x, 0.11, p.z]}>
                  <Disc
                    c={
                      lit
                        ? v < 0
                          ? mint
                          : '#ff5e5e'
                        : selected?.source === i
                          ? mint
                          : i === m.lastCell
                            ? gold
                            : '#13242f'
                    }
                    r={v < 0 ? 0.096 : 0.244}
                    y={0.005}
                  />
                  <Disc c={lit ? mint : gold} r={0.045} y={0.009} />
                </group>
                {v >= 0 && (
                  <Rest at={held ? motion : p} y={held ? 0.45 : 0.125} animate={animate}>
                    {beat?.target === i ? (
                      <Arrival key={beat.revision} dx={from.x - p.x} dz={from.z - p.z}>
                        {token}
                      </Arrival>
                    ) : (
                      token
                    )}
                  </Rest>
                )}
              </group>
            )
          })}
        </>
      )}
    </>
  )
}
