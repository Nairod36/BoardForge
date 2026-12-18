import { ParlorTable } from './ParlorTable'
import { useRef, useCallback, useState, useEffect, type PointerEvent } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { feltBasis, unproject, type Lens, type Steer, type Shot } from './tableCamera'
import { TraditionalBoard, kalahAt } from './TraditionalBoard'
import { useTableBeat, Transfer, Arrival, type Beat } from './TableMotion'
import { MissionBoard, Health } from './MissionBoard'
import { sheet } from '@tableverse/game-schema'
import { Mini, Rest, Disc, Print, Card, Contact } from './FeltObjects'
import { ClassicBoard, boardSize, cellOf, center, cellLabel } from './ClassicBoard'
import {
  address,
  allied,
  rail,
  seatAngles,
  collection,
  galeInk,
  galeMarks,
  galeColors,
  face,
  flora,
  homeCell,
  routes,
  units,
  type Title,
  type Lift,
  type Match,
  type TableSurface,
  type Kind,
  type Point,
  type Move,
} from '@tableverse/game-schema'

export type LiveTable = {
  trays?: import('@tableverse/game-schema').PlayerTray[]
  watchers?: number[]
  action?: { seat: number; revision: number }
  players: number[]
  turn?: number
  game?: string
  label: string
  detail: string
  project?: import('@tableverse/game-schema').ProjectSurface
  facing?: number[]
  surface?: TableSurface
  grips?: import('./ProjectTable').ProjectControls['grips']
  motion?: Lift
}
type Inspection = { revision: number; card?: number; source?: number }
export type Play = {
  inspection?: Inspection
  inspect?: (value: Inspection | undefined) => void
  padding?: { top: number; bottom: number }
  index: number
  seat: number
  can: boolean
  camera: 'room' | Shot
  lens: Lens
  steer: Steer
  choose: (move: Move, input?: string) => void
  preview: (lift: Lift | null) => void
}
type Art = { faces: string; covers: string }
type Props = {
  surface: TableSurface
  play?: Play
  scale: number
  motion?: Lift
  art: Art
  animate: boolean
}
type Drag = Pick<Lift, 'kind' | 'source'> & { hand?: number }
export type Target = Point & {
  label: string
  w: number
  d: number
  drag?: Drag
  tap?: () => void
  cell?: number
}
const team = ['#69dcff', '#ffb445', '#fa81bf', '#87e592']
const gardens: Kind[] = ['clubFalls', 'clubOrchard', 'clubRose', 'clubTemple']
const models: Record<string, Kind[]> = {
  courier: ['clubAerostat'],
  basalt: ['clubAtlas', 'clubFang', 'clubOracle'],
  armada: ['clubGalleon', 'clubSkiff'],
}
const landscapes = ['#50c9f9', '#acd956', '#ff799e', '#ff9f57']
const gold = '#ffda84'
const tileAt = (i: number) => ({ x: -2.75, z: center(i, 3, 1.12) })
const stockAt = { x: -2.85, z: -0.15 }
// Render and hit test the same fan, even when viewed from the far rail.
function handAt(i: number, total: number, seat: number, count: number, paging: boolean) {
  const lane = rail(seat, count)
  const gap = Math.min(0.81, (lane.span - (paging ? 1.96 : 0.93)) / Math.max(1, total - 1))
  const offset = center(i, total, gap)
  return {
    gap,
    sign: lane.sign,
    x: lane.x + lane.sign * offset,
    z: lane.sign * (1.39 + Math.abs(offset) * 0.028),
  }
}

const proofAt = (i: number) => ({ x: 2.03 + (i % 2) * 0.75, z: -0.5 + Math.floor(i / 2) })
const palmAt = (i: number) => ({ x: [-2.1, 0, 2.1, 0][i], z: [0, -1.46, 0, 1.46][i] })
function PartyFelt({ m, art, play, beat }: { m: Match; art: Art; play?: Play; beat?: Beat }) {
  const p = m.social!,
    ink = collection[m.id].accent
  if (m.id === 'pyramid') {
    const hand = m.hands[play?.seat ?? -1] ?? []
    let index = 0
    return (
      <>
        {Array.from({ length: m.limit }, (_, k) => {
          const count = m.limit - k
          return Array.from({ length: count }, (_, i) => {
            const slot = index++,
              current = slot === m.table.length - 1
            return (
              <group
                key={slot}
                position={[
                  center(i, count, 0.68) - 0.73,
                  0.03,
                  center(m.limit - k - 1, m.limit, 0.72),
                ]}
              >
                {current && <Disc r={0.424} c={gold} y={0.01} />}
                {beat?.played === slot ? (
                  <Arrival key={beat.revision} flip>
                    <Card
                      id={m.id}
                      art={art}
                      w={0.49}
                      tint={current ? gold : ink}
                      card={m.table[slot]}
                    />
                  </Arrival>
                ) : (
                  <Card
                    id={m.id}
                    art={art}
                    w={0.49}
                    tint={current ? gold : ink}
                    card={m.table[slot]}
                  />
                )}
              </group>
            )
          })
        })}
        {Array.from({ length: 4 }, (_, i) => {
          const at = proofAt(i)
          const v = p.phase === 'refresh' ? (i === m.step ? hand[0] : undefined) : hand[i]
          return (
            <group key={i} position={[at.x, 0.035, at.z]}>
              <Card id={m.id} art={art} w={0.56} tint="#ab94ff" card={v} />
              <Print label={String(i + 1)} y={0.09} z={0.408} color={gold} h={0.17} w={0.24} />
            </group>
          )
        })}
        {m.table.length > 0 && (
          <group position={[-2.92, 0.04, 0]}>
            <Card id={m.id} art={art} tint={gold} card={m.table.at(-1)} w={0.96} />
          </group>
        )}
      </>
    )
  }
  return (
    <>
      <Disc c={ink} r={1.46} y={0.018} ring={0.019} />
      {Array.from({ length: Math.min(24, m.stock) }, (_, k) => {
        const angle = (2 * Math.PI * k) / Math.min(24, m.stock)
        return (
          <group key={k} position={[Math.cos(angle) * 2.1, 0.025, Math.sin(angle) * 1.46]}>
            <Card id={m.id} art={art} w={0.31} tint={ink} angle={Math.PI / 2 - angle} />
          </group>
        )
      })}
      <mesh position-y={0.19}>
        <cylinderGeometry args={[0.26, 0.42, 0.38, 32]} />
        <meshStandardMaterial color="#24675e" metalness={0.4} roughness={0.25} />
      </mesh>
      <Disc c={gold} r={0.26} ring={0.04} y={0.39} />
      {p.pile.map((v, i) => (
        <group key={i} position={[v.x / 100, 0.41 + i * 0.059, v.z / 100]}>
          {beat?.stacked && i === p.pile.length - 1 ? (
            <Arrival key={beat.revision} dx={palmAt(v.direction).x} dz={palmAt(v.direction).z}>
              <Card
                id={m.id}
                art={art}
                w={0.76}
                card={v.card}
                tint={ink}
                angle={-Math.PI / 2 + (v.direction * Math.PI) / 2}
              />
            </Arrival>
          ) : (
            <Card
              id={m.id}
              art={art}
              w={0.76}
              card={v.card}
              tint={ink}
              angle={-Math.PI / 2 + (v.direction * Math.PI) / 2}
            />
          )}
        </group>
      ))}
      {p.phase === 'draw' &&
        ['←', '↑', '→', '↓'].map((arrow, i) => (
          <group key={i} position={[palmAt(i).x, 0.07, palmAt(i).z]}>
            <Disc r={0.233} y={0.02} c="#152338" />
            <Print w={0.38} h={0.32} color={gold} label={arrow} y={0.04} />
          </group>
        ))}
      {m.table.length > 0 && (
        <group position={[-2.96, 0.04, 0]}>
          <Card id={m.id} art={art} tint={gold} card={m.table[0]} w={0.93} />
        </group>
      )}
    </>
  )
}
function backAt(i: number, total: number) {
  const cols = Math.min(9, total)
  const row = Math.floor(i / cols)
  return {
    x: center(i % cols, Math.min(cols, total - row * cols), 0.58),
    z: center(row, Math.ceil(total / cols), 0.66),
  }
}
function Deck({
  beat,
  paging,
  m,
  art,
  colors,
  active,
  play,
  motion,
  selected,
  animate,
}: {
  beat?: Beat
  paging: boolean
  m: Match
  art: Art
  colors: string[]
  active: number
  play?: Play
  motion?: Lift
  selected?: Drag
  animate: boolean
}) {
  const me = play?.seat ?? -1,
    hand = m.hands[me] ?? [],
    yaw = me > 0 && me % 2 ? Math.PI : 0,
    id = m.id
  const backs = id === 'oldmaid' && play?.can ? m.choices : []
  const exposed = backs.length
    ? []
    : m.table.length
      ? m.table
      : id === 'hearts' || id === 'tides' || id === 'fireflies'
        ? m.history
        : []
  const hue = id === 'gale' ? galeInk[m.wind] : collection[id].accent
  const auction = id === 'masks'
  const secret = auction || id === 'fireflies'
  const holding = motion?.kind === 'card'
  const privatePick = selected?.hand !== undefined && holding ? hand[selected.hand] : undefined
  const drawPile =
    id === 'elixir' ||
    id === 'tides' ||
    (!!m.classic && !['hearts', 'oldmaid', 'president', 'poker'].includes(id))
  const chips = id === 'tides' && m.bids.includes(-1)
  const width = Math.min(0.83, 4.98 / Math.max(exposed.length, 1) - 0.04)
  return (
    <>
      <group rotation-y={yaw} position={[0, 0.005, 0]}>
        <Disc r={0.91} y={0} c={gold} ring={0.014} />
        <Disc r={0.855} y={0.002} c={hue} ring={0.014} />
        {(selected?.kind === 'card' || holding) && (
          <Disc r={0.84} y={0.004} c={hue} opacity={0.29} />
        )}
        {m.stakes && !exposed.length && (
          <Print
            w={1.42}
            h={0.33}
            y={0.02}
            label={
              id === 'poker' ? 'Pot · ' + m.stakes.paid.reduce((v, x) => v + x, 0) : 'Blackjack'
            }
            color={gold}
          />
        )}
        {!backs.length && !exposed.length && !chips && !m.stakes && (
          <Print
            w={1.3}
            h={0.37}
            y={0.014}
            label={id === 'elixir' ? 'Mélange' : secret ? 'Face cachée' : 'Jouer ici'}
            color={hue}
          />
        )}
      </group>
      {beat?.draw && (
        <Transfer key={beat.revision} from={beat.origin ?? stockAt} to={beat.draw}>
          <Card art={art} id={id} w={0.62} tint={colors[beat.seat]} />
        </Transfer>
      )}
      {backs.map((o, i) => {
        const p = backAt(i, backs.length)
        return (
          <group key={i} position={[p.x, 0.04, p.z]} rotation-y={yaw}>
            <Card id={id} art={art} w={0.47} tint={colors[m.classic!.target!]} />
            <Print label={String(i + 1)} y={0.081} w={0.21} h={0.23} />
          </group>
        )
      })}
      {exposed.map((c, i) => (
        <group
          key={i + '-' + c}
          rotation-y={yaw}
          position={[center(i, exposed.length, width + 0.047), 0.035, secret ? 0.19 : 0]}
        >
          {beat?.played === i && beat.origin ? (
            <Arrival
              key={beat.revision}
              dx={(beat.origin.x - center(i, exposed.length, width + 0.047)) * Math.cos(yaw)}
              dz={beat.origin.z * Math.cos(yaw)}
            >
              <Card variant={m.variant} art={art} card={c} tint={hue} id={id} w={width} />
            </Arrival>
          ) : (
            <Card variant={m.variant} art={art} card={c} tint={hue} id={id} w={width} />
          )}
          {(id === 'hearts' || id === 'tides') && m.table.length > 0 && (
            <Print
              w={0.36}
              h={0.181}
              y={0.093}
              z={-0.694 * width}
              label={'J' + (((m.lead + i) % colors.length) + 1)}
              color={colors[(m.lead + i) % colors.length]}
            />
          )}
        </group>
      ))}
      {beat?.stake && (
        <Transfer
          key={'stake' + beat.revision}
          from={beat.stake}
          to={{ x: center(beat.seat, colors.length, 0.72), z: -1.05 }}
        >
          <Mini kind="clubSeal" tint={colors[beat.seat]} wide={0.4} />
        </Transfer>
      )}
      {m.stakes?.paid.map(
        (paid, i) =>
          paid > 0 && (
            <group
              key={'chips' + i}
              rotation-y={yaw}
              position={[center(i, colors.length, 0.72), 0.03, -1.05]}
            >
              {Array.from({ length: Math.min(6, Math.ceil(paid / 20)) }, (_, k) => (
                <group key={k} position-y={k * 0.036}>
                  <Mini
                    kind="clubSeal"
                    wide={0.42}
                    tint={m.stakes!.folded[i] ? '#857d8f' : colors[i]}
                  />
                </group>
              ))}
              <Print w={0.46} h={0.22} label={String(paid)} y={0.34} color="#fff3c2" />
            </group>
          ),
      )}
      {chips &&
        Array.from({ length: 6 }, (_, i) => (
          <group key={i} rotation-y={yaw} position={[center(i, 6, 0.82), 0.03, -0.32]}>
            <Mini kind="clubSeal" wide={0.72} tint={play?.can ? colors[active] : hue} />
            <Print w={0.45} h={0.27} label={i + ''} y={0.19} />
          </group>
        ))}
      {drawPile && (
        <group rotation-y={yaw} position={[stockAt.x, 0.02, stockAt.z]}>
          <Mini kind="clubDeck" tint={hue} wide={0.78} />
          {(id === 'elixir' || m.classic) && (
            <Print w={0.93} h={0.27} y={0.41} z={0.37} label={'Pioche · ' + m.stock} />
          )}
        </group>
      )}
      {id === 'gale' && (
        <group rotation-y={yaw} position={[1.89, 0.035, -0.22]}>
          <Print
            w={1.65}
            h={0.43}
            color={hue}
            y={0.036}
            label={m.classic?.pending ? 'Boussole' : galeMarks[m.wind] + ' ' + galeColors[m.wind]}
          />
          <Print
            w={1.48}
            h={0.38}
            color={m.classic?.debt || m.classic?.exposed !== undefined ? '#ffb599' : gold}
            y={0.036}
            z={0.48}
            label={
              m.classic?.debt
                ? 'Rafale +' + m.classic.debt
                : m.classic?.exposed !== undefined
                  ? 'Contre · J' + (m.classic.exposed + 1)
                  : m.classic?.called
                    ? 'Rafale !'
                    : m.classic?.direction === 1
                      ? '↻'
                      : '↺'
            }
          />
        </group>
      )}
      {id === 'elixir' && (
        <group rotation-y={yaw} position={[2.94, 0, 0]}>
          <Mini kind="potion" wide={0.73} tint={m.guard ? '#b8ff44' : hue} />
          <Print y={0.08} w={0.96} h={0.3} z={0.69} label="Distiller" />
        </group>
      )}
      {m.handSizes.map((count, i) => {
        if (i === me || !count) return null
        const lane = rail(i, colors.length)
        const ally = me >= 0 && allied(m, i, me)
        const taken = holding && i === active ? 1 : 0
        const visible = Math.min(7, count - taken)
        return (
          <group
            key={i}
            position={[lane.x, 0.02, 1.48 * lane.sign]}
            rotation-y={i % 2 ? Math.PI : 0}
          >
            {Array.from({ length: visible }, (_, k) => (
              <group
                key={k}
                position={[
                  center(k, visible, ally ? Math.min(0.26, (lane.span - 0.6) / visible) : 0.094),
                  0.026 * k,
                  0,
                ]}
              >
                <Card
                  variant={m.variant}
                  id={id}
                  art={art}
                  card={ally ? m.hands[i]?.[k] : undefined}
                  bid={auction}
                  w={0.467}
                  tint={colors[i]}
                  angle={center(k, visible, -0.09)}
                />
              </group>
            ))}
          </group>
        )
      })}
      {secret &&
        m.sealed.map((v, i) =>
          v === -1 ? null : (
            <group
              key={i}
              rotation-y={yaw}
              position={[center(i, colors.length, 0.71), 0.02, -0.64]}
            >
              <Card
                variant={m.variant}
                id={id}
                art={art}
                w={0.34}
                tint={colors[i]}
                card={v >= 0 ? v : undefined}
                bid={auction}
              />
            </group>
          ),
        )}
      {hand.map((card, i) => {
        const chosen = selected?.hand === i
        const playable = play?.can && m.choices.some((o) => o.card === card)
        if (holding && chosen) return null
        const at = handAt(i, hand.length, me, colors.length, paging)
        return (
          <group
            key={card + '-' + i}
            position={[
              at.x,
              chosen ? 0.285 : 0.04 + i * 0.005,
              at.z - (chosen ? 0.21 : playable ? 0.065 : 0) * at.sign,
            ]}
            rotation={[0.136, yaw, 0, 'YXZ']}
          >
            <Card
              variant={m.variant}
              art={art}
              id={id}
              card={card}
              bid={auction}
              tint={colors[me]}
              angle={hand.length > 8 ? 0 : center(i, hand.length, -0.021)}
            />
            {playable && (
              <mesh position={[0, 0.002, -0.54]}>
                <boxGeometry args={[0.69, 0.022, 0.048]} />
                <meshBasicMaterial toneMapped={false} color={chosen ? gold : '#73ffe4'} />
              </mesh>
            )}
          </group>
        )
      })}
      {motion && (holding || motion.kind === 'deck') && (
        <Rest at={motion} y={0.39} animate={animate}>
          <Card
            variant={m.variant}
            angle={yaw}
            id={id}
            art={art}
            card={privatePick}
            tint={colors[active]}
            bid={auction}
            w={0.81}
          />
        </Rest>
      )}
    </>
  )
}

function Ground({
  m,
  i,
  colors,
  occupied,
}: {
  m: Match
  i: number
  colors: string[]
  occupied: boolean
}) {
  const tile = m.tiles[i],
    size = boardSize / m.width
  if (m.id === 'atolls') {
    const owner = m.owners[i]
    if (owner >= 0)
      return (
        <Mini
          kind={tile ? 'clubShrine' : 'clubPines'}
          wide={size * 0.69}
          height={size * 0.47}
          tint={tile ? gold : colors[owner]}
        />
      )
    return tile ? (
      <group position-z={-0.083}>
        <Disc c={gold} y={0.012} ring={0.021} r={0.193} />
        <Mini kind="clubJewel" tint={gold} wide={size * 0.43} />
      </group>
    ) : null
  }
  if (m.id === 'prism')
    return tile < 0 ? (
      <Disc r={size * 0.378} y={0.006} c="#100e24" />
    ) : (
      <Mini kind="clubJewel" tint={colors[tile]} wide={size * 0.83} />
    )
  if (m.id === 'garden') {
    if (tile < 0)
      return [7, 10, 14, 21, 25, 28].includes(i) ? (
        <Print label="×2" y={0.009} w={size * 0.73} h={0.22} color={gold} />
      ) : null
    return (
      <Mini kind={gardens[tile]} tint={landscapes[tile]} wide={size * 0.78} height={size * 0.57} />
    )
  }
  if (m.id === 'basalt') {
    if (tile === 3 && occupied) return <Disc r={size * 0.5} y={0.014} c="#ffd44d" ring={0.065} />
    if (occupied && tile === 2) return <Disc r={size * 0.48} ring={0.032} c="#6cee97" y={0.014} />
    if (tile === 1 || tile === 2 || tile === 3)
      return (
        <Mini
          kind={(['clubRange', 'clubPines', 'clubShrine'] as const)[tile - 1]}
          tint={['#9494aa', '#389d67', '#ffb841'][tile - 1]}
          wide={size * (occupied ? 0.37 : 0.815)}
          height={size * (occupied ? 0.15 : 0.58)}
        />
      )
    return null
  }
  const cargo = m.market.indexOf(i)
  const air = m.id === 'armada'
  const port = [0, 1, 2, 3].find((k) => homeCell(k, m.width) === i && (!air || k < colors.length))
  if (cargo >= 0 && !occupied)
    return (
      <Mini
        kind={air ? 'clubJewel' : 'clubParcel'}
        wide={size * 0.75}
        tint={air ? '#53f8ff' : team[cargo]}
      />
    )
  if (port !== undefined) {
    const c = air ? colors[port] : team[port]
    return (
      <>
        <Disc r={size * 0.472} y={0.012} c={c} ring={0.046} />
        {!occupied && <Mini kind="clubHarbour" tint={c} wide={size * 0.64} height={size * 0.44} />}
        {!occupied && (
          <Print
            w={0.397}
            h={0.15}
            z={i < 7 ? -0.21 : 0.21}
            label={air ? 'J' + (port + 1) : routes[port]}
            y={0.118}
            color={c}
          />
        )}
      </>
    )
  }
  if (occupied) return null
  if (tile === 1) return <Mini kind="clubSquall" tint="#9664ce" wide={size * 0.79} />
  return tile === 2 ? <Print label="★" w={0.245} h={0.19} y={0.02} color={gold} /> : null
}
function Board({
  beat,
  flip,
  m,
  colors,
  active,
  selected,
  legal,
  motion,
  animate,
  detail,
}: {
  m: Match
  colors: string[]
  active: number
  selected?: Drag
  legal: Move[]
  motion?: Lift
  animate: boolean
  beat?: Beat
  flip: boolean
  detail: boolean
}) {
  const size = boardSize / m.width
  if (m.mission)
    return <MissionBoard beat={beat} {...{ m, colors, legal, motion, animate, detail }} />
  if (['mills', 'boxes', 'kalah'].includes(m.id))
    return <TraditionalBoard {...{ m, colors, legal, selected, motion, animate, beat, flip }} />
  if (m.classic)
    return <ClassicBoard {...{ m, colors, active, selected, legal, motion, animate, beat }} />
  const base =
    m.id === 'basalt'
      ? '#584149'
      : m.id === 'garden'
        ? '#306154'
        : m.id === 'prism'
          ? '#352755'
          : '#23446a'
  return (
    <>
      <Mini kind="clubBoard" tint="#211c34" wide={4.075} height={0.41} />
      {m.tiles.map((_, i) => {
        const cell = cellOf(i, m.width)
        const opt = legal.find((o) => o.cell === i)
        const f = m.figures.find((u) => u.cell === i && u.hp > 0)
        const chosen = f && selected?.source === i
        const tint =
          opt?.kind === 'push' || opt?.kind === 'remove'
            ? '#ff7062'
            : opt?.kind === 'heal'
              ? '#aaff70'
              : '#8cfde6'
        const owner = m.owners[i]
        const color = m.winning.includes(i)
          ? gold
          : chosen
            ? colors[active]
            : owner >= 0 && !f
              ? colors[owner]
              : opt
                ? opt.kind === 'push'
                  ? '#a54641'
                  : '#295b67'
                : base
        return (
          <group key={i} position={[cell.x, 0.068, cell.z]}>
            <Mini kind="clubTile" wide={size * 0.987} height={0.31} tint={color} />
            <group position-y={0.06}>
              <Ground m={m} i={i} colors={colors} occupied={!!f} />
              {i === m.lastCell && <Disc c={gold} r={size * 0.487} y={0.021} ring={0.027} />}
              {opt && (
                <group position={[0, 0.02, m.id === 'garden' || m.id === 'atolls' ? 0.127 : 0]}>
                  <Disc r={size * (f ? 0.479 : 0.15)} ring={f ? 0.038 : 0} y={0.027} c={tint} />
                  {!detail &&
                    !f &&
                    (opt.kind === 'push' ||
                      opt.kind === 'heal' ||
                      opt.kind === 'remove' ||
                      m.id === 'garden' ||
                      (m.id === 'atolls' && opt.detail !== '+1') ||
                      opt.label.includes('Souffle')) && (
                      <Print
                        w={m.id === 'atolls' ? 0.41 : 0.338}
                        h={m.id === 'atolls' ? 0.2 : 0.161}
                        y={0.099}
                        color={tint}
                        label={
                          opt.kind === 'remove'
                            ? '−'
                            : opt.label.includes('Souffle')
                              ? '−1'
                              : (opt.detail ?? '')
                        }
                      />
                    )}
                </group>
              )}
            </group>
          </group>
        )
      })}
      {m.figures
        .filter((f) => f.hp > 0)
        .map((f) => {
          const held = motion?.kind === 'unit' && motion.source === f.cell
          const color = colors[f.owner]
          return (
            <Rest
              key={f.role + '-' + f.owner}
              animate={animate}
              at={held ? motion : cellOf(f.cell, m.width)}
              y={held ? 0.53 : 0.155}
            >
              {!held && <Contact size={size} />}
              <Disc r={size * 0.435} y={0.006} c={color} ring={0.046} />
              <Mini
                kind={models[m.id][f.role]}
                tint={color}
                wide={size * (m.id === 'armada' ? 0.633 : 0.733)}
                height={size * 0.52}
                yaw={(seatAngles(colors.length, m)[f.owner] * Math.PI) / 180}
              />
              {m.id !== 'courier' && f.hp < f.max && <Health hp={f.hp} max={f.max} color={color} />}
              {!detail && m.id !== 'courier' && (
                <Print
                  w={size * 0.56}
                  h={size * 0.27}
                  y={0.022}
                  z={size * 0.375}
                  color={f.spent && f.owner === active ? '#c3bfd1' : '#fff2db'}
                  label={f.hp + '/' + f.max + '♥'}
                />
              )}
              {f.cargo >= 0 && (
                <group position={[0.154, 0.39, 0.081]}>
                  <Mini
                    kind="clubJewel"
                    wide={0.18}
                    tint={m.id === 'courier' ? team[f.cargo] : '#76ffe5'}
                  />
                </group>
              )}
            </Rest>
          )
        })}
      {m.id === 'garden' &&
        m.market.map((type, i) => {
          const held = motion?.kind === 'tile' && motion.source === i
          return (
            <Rest key={i} at={held ? motion : tileAt(i)} y={held ? 0.51 : 0.018} animate={animate}>
              <Disc r={0.511} y={0} c={selected?.source === i ? gold : '#aaa1cd'} ring={0.029} />
              <Mini kind={gardens[type]} tint={landscapes[type]} wide={0.685} height={0.49} />
            </Rest>
          )
        })}
      {m.id === 'prism' && (
        <Rest
          at={motion?.kind === 'jewel' ? motion : { x: -2.72, z: 0 }}
          y={motion?.kind === 'jewel' ? 0.55 : 0.035}
          animate={animate}
        >
          <Mini kind="clubJewel" tint={colors[active]} wide={0.79} />
        </Rest>
      )}
      {m.id === 'atolls' ? (
        <group position={[2.74, 0, 0]}>
          <Mini kind="clubPines" wide={0.87} tint={colors[active]} />
        </group>
      ) : (
        <group position={[2.86, 0, 0.03]} rotation-y={-0.113}>
          <Mini kind="compass" tint={collection[m.id].accent} wide={0.94} />
        </group>
      )}
    </>
  )
}

// The DOM layer only supplies keyboard focus, names and pointer capture. It follows
// the projection of the felt each frame. Every visible card and unit is a mesh.
export function Touch({
  scale,
  targets,
  play,
  drop,
  select,
  reset,
  revision,
}: {
  scale: number
  targets: Target[]
  play: Play
  drop: (source: Drag, point: Point) => void
  select: (d: Drag) => void
  reset: () => void
  revision: number
}) {
  const field = useRef<HTMLDivElement>(null)
  const held = useRef<
    | {
        pointer: number
        drag: Drag
        tap?: () => void
        x: number
        y: number
        lift: Lift
        at: number
      }
    | undefined
  >(undefined)
  const { camera } = useThree()
  // Html mounts in its own root. The last frame of a demand-rendered
  // scene can run before the DOM exists, especially with reduced motion.
  const projectField = useCallback(
    (el: HTMLDivElement | null) => {
      field.current = el
      if (!el) return
      const u = camera.zoom * scale
      el.style.width = 7.76 * u + 'px'
      el.style.height = 4.16 * u + 'px'
      const { a, b, c, d } = feltBasis(camera.rotation.y, -camera.rotation.x)
      el.style.transform = 'matrix(' + [a, b, c, d, 0, 0].join(',') + ')'
    },
    [camera, scale],
  )
  useFrame(() => projectField(field.current))
  const preview = useRef(play.preview)
  preview.current = play.preview
  function stop() {
    if (!held.current) return
    held.current = undefined
    preview.current(null)
  }
  useEffect(() => {
    const clear = () => stop()
    const handle = window.setInterval(() => {
      if (held.current && performance.now() - held.current.at > 480) {
        held.current.at = performance.now()
        preview.current(held.current.lift)
      }
    }, 500)
    window.addEventListener('blur', clear)
    return () => {
      clear()
      window.clearInterval(handle)
      window.removeEventListener('blur', clear)
    }
  }, [revision])
  function point(e: PointerEvent) {
    const r = field.current!.getBoundingClientRect()
    return unproject(
      e.clientX - r.left - r.width / 2,
      e.clientY - r.top - r.height / 2,
      camera.zoom * scale,
      feltBasis(camera.rotation.y, -camera.rotation.x),
    )
  }
  return (
    <Html center position={[0, 0.112, 0]} zIndexRange={[2, 2]} style={{ pointerEvents: 'none' }}>
      <div
        ref={projectField}
        className="felt-input"
        data-revision={revision}
        onPointerDown={(e) => {
          if (e.target === field.current) reset()
        }}
        onPointerMove={(e) => {
          const h = held.current
          if (!h || h.pointer !== e.pointerId) return
          const p = point(e)
          h.lift = {
            ...h.lift,
            x: Math.max(-3.8, Math.min(3.8, p.x)),
            z: Math.max(-2, Math.min(2, p.z)),
          }
          preview.current(h.lift)
          h.at = performance.now()
        }}
        onPointerCancel={() => {
          stop()
          reset()
        }}
        onLostPointerCapture={() => {
          if (held.current) {
            stop()
            reset()
          }
        }}
        onPointerUp={(e) => {
          const h = held.current
          if (!h || h.pointer !== e.pointerId) return
          const tap = Math.hypot(e.clientX - h.x, e.clientY - h.y) < 6
          stop()
          if (!tap) drop(h.drag, point(e))
          else if (h.tap) h.tap()
          else if (h.drag.kind === 'deck') drop(h.drag, { x: 0, z: 0 })
          else select(h.drag)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            stop()
            reset()
          }
        }}
      >
        {targets.map((t, i) => (
          <button
            key={t.cell === undefined ? 't' + i : 'c' + t.cell}
            type="button"
            aria-label={t.label}
            title={t.label}
            data-source={t.drag?.kind}
            data-cell={t.cell}
            data-column={(t.cell !== undefined && t.d > t.w * 4) || undefined}
            style={{
              width: (t.w / 7.76) * 100 + '%',
              height: (t.d / 4.16) * 100 + '%',
              left: 50 + (t.x / 7.76) * 100 + '%',
              top: 50 + (t.z / 4.16) * 100 + '%',
            }}
            onPointerDown={(e) => {
              if (e.button !== 0 || !e.isPrimary || held.current || !t.drag) return
              e.preventDefault()
              field.current!.setPointerCapture(e.pointerId)
              select(t.drag)
              const lift: Lift = {
                kind: t.drag.kind,
                ...(t.drag.source === undefined ? {} : { source: t.drag.source }),
                x: t.x,
                z: t.z,
              }
              held.current = {
                pointer: e.pointerId,
                x: e.clientX,
                y: e.clientY,
                drag: t.drag,
                tap: t.tap,
                lift,
                at: performance.now(),
              }
              preview.current(lift)
            }}
            onClick={(e) => {
              if (!t.drag) t.tap?.()
              else if (e.detail === 0) {
                if (t.tap) t.tap()
                else if (t.drag.kind === 'deck') drop(t.drag, { x: 0, z: 0 })
                else select(t.drag)
              }
            }}
          />
        ))}
      </div>
    </Html>
  )
}

export function Tabletop(props: Props) {
  return props.surface.match.parlor ? (
    <ParlorTable key={props.surface.match.id} {...props} Touch={Touch} />
  ) : (
    <StandardTable {...props} />
  )
}
function StandardTable({ surface, play, scale, motion, art, animate }: Props) {
  const beat = useTableBeat(surface, animate)
  const { match: original, active, revision, colors } = surface
  const width = useThree((s) => s.size.width)
  const [page, setPage] = useState(0)
  const full = original.hands[play?.seat ?? -1] ?? []
  const me = play?.seat ?? 0
  const lane = rail(Math.max(0, me), colors.length)
  const pageSize = lane.span < 3 ? 3 : lane.span < 5 ? 5 : width < 660 ? 7 : 12
  const pages = Math.max(1, Math.ceil(full.length / pageSize))
  const pageX = (d: number) => lane.x + d * lane.sign * (lane.span / 2 - 0.32)
  const current = Math.min(pages - 1, page)
  // Open at a playable card when the turn changes. Manual paging stays free.
  const legalIndex = play?.can
    ? full.findIndex((c) => original.choices.some((o) => o.card === c))
    : -1
  useEffect(() => {
    if (legalIndex >= 0) setPage(Math.floor(legalIndex / pageSize))
  }, [revision, legalIndex, pageSize])
  const m =
    pages === 1
      ? original
      : {
          ...original,
          hands: original.hands.map((h, i) =>
            i === play?.seat ? h.slice(current * pageSize, (current + 1) * pageSize) : h,
          ),
        }
  const [pick, mark] = useState<{ revision: number; drag: Drag }>()
  const chosen = pick?.revision === revision ? pick.drag : undefined
  const hand = m.hands[play?.seat ?? -1] ?? []
  const inspect = play?.inspect
  const inspecting = play?.can && play.camera !== 'room' && !motion
  const card = chosen?.hand !== undefined ? hand[chosen.hand] : undefined
  const sourceCell = chosen?.kind === 'unit' ? chosen.source : undefined
  // Only the local controls see what the player is considering.
  useEffect(() => {
    inspect?.(
      inspecting && (card !== undefined || sourceCell !== undefined)
        ? { revision, card, source: sourceCell }
        : undefined,
    )
  }, [inspecting, inspect, card, sourceCell, revision])
  const available = play?.can ? m.choices : []
  const first = m.classic ? undefined : available.find((o) => o.from !== undefined)
  const selected: Drag | undefined =
    chosen ??
    (m.id === 'garden'
      ? { kind: 'tile', source: 0 }
      : first
        ? { kind: 'unit', source: first.from }
        : undefined)
  function suits(o: Move, d?: Drag) {
    return (
      (o.from === undefined || o.from === d?.source) &&
      (o.slot === undefined || o.slot === d?.source)
    )
  }
  const legal = available.filter((o) => suits(o, selected))
  const targets: Target[] = []
  const paging = pages > 1 && play && play.camera !== 'room'
  if (paging) {
    for (const d of [-1, 1])
      targets.push({
        x: pageX(d),
        z: 1.39 * lane.sign,
        w: 0.56,
        d: 1.06,
        label: d < 0 ? 'Cartes précédentes' : 'Cartes suivantes',
        tap() {
          mark(undefined)
          setPage((current + d + pages) % pages)
        },
      })
  }
  const act = (o?: Move) => {
    if (o && play?.can) play.choose(o)
    mark(undefined)
  }
  function drop(d: Drag, p: Point) {
    if (m.width) {
      const n = m.width
      const x = Math.floor((0.5 + p.x / boardSize) * n),
        z = Math.floor((0.5 + p.z / boardSize) * n)
      if (x < 0 || z < 0 || x >= n || z >= n) return mark(undefined)
      act(
        available.find(
          (o) =>
            suits(o, d) &&
            (d.kind === 'jewel' && (m.id === 'four' || m.id === 'prism')
              ? o.kind === 'drop' && o.cell! % n === x
              : o.cell === z * n + x),
        ),
      )
    } else if (Math.abs(p.x) < 2.584 && Math.abs(p.z) < 0.845) {
      act(
        available.find((o) =>
          d.kind === 'deck'
            ? o.label === 'Piocher' || o.label === 'Retourner' || o.label.startsWith('Encaisser +')
            : o.card === hand[d.hand!],
        ),
      )
    } else mark(undefined)
  }
  if (play?.can) {
    if (m.social?.phase === 'proof' || m.social?.phase === 'draw') {
      available.forEach((o, i) =>
        targets.push({
          ...(m.id === 'pyramid' ? proofAt(i) : palmAt(i)),
          w: 0.69,
          d: 0.88,
          label: o.label,
          tap: () => act(o),
        }),
      )
    } else if (m.id === 'oldmaid') {
      available.forEach((o, i) =>
        targets.push({
          ...backAt(i, available.length),
          w: 0.57,
          d: 0.65,
          label: o.label,
          tap: () => act(o),
        }),
      )
    } else if (m.width) {
      const side = boardSize / m.width
      m.tiles.forEach((_, i) => {
        const f = m.figures.find((u) => u.cell === i && u.hp > 0)
        const move = legal.find((o) => o.cell === i)
        const source = available.some((o) => o.from === i)
        if (!source && !move) return
        const label = [
          m.id === 'kalah'
            ? String((i % 7) + 1)
            : m.classic
              ? cellLabel(m, i)
              : address(i, m.width),
          f &&
            (m.mission ? sheet(m.mission.book, f).name : units[m.id as keyof typeof units][f.role]),
          f && m.id !== 'courier' && f.hp + ' PV',
          move?.label,
          move?.detail,
        ]
          .filter(Boolean)
          .join(' · ')
        targets.push({
          ...(m.id === 'kalah' ? kalahAt(i) : cellOf(i, m.width)),
          ...(m.id === 'four' ? { z: 0 } : {}),
          cell: i,
          w: m.id === 'kalah' ? 0.72 : m.id === 'boxes' && (i % m.width) % 2 ? 1.85 * side : side,
          d:
            m.id === 'kalah'
              ? 1.18
              : m.id === 'boxes' && !((i % m.width) % 2)
                ? 1.85 * side
                : m.id === 'four'
                  ? side * 6
                  : side,
          label,
          drag: source ? { kind: 'unit', source: i } : undefined,
          tap: move ? () => act(move) : undefined,
        })
      })
      if (m.id === 'garden')
        m.market.forEach((v, i) =>
          targets.push({
            ...tileAt(i),
            w: 1.02,
            d: 1.02,
            label: flora[v],
            drag: { kind: 'tile', source: i },
          }),
        )
      if (m.id === 'prism' || (m.classic && available.some((o) => o.kind === 'drop')))
        targets.push({
          x: -2.72,
          z: 0,
          w: 0.97,
          d: 1.08,
          label: m.classic ? 'Glisser le jeton' : 'Glisser le cristal',
          drag: { kind: 'jewel' },
        })
    } else {
      if (available.some((o) => o.card !== undefined))
        targets.push({
          x: 0,
          z: 0,
          w: 5.3,
          d: 1.64,
          label: 'Poser la carte',
          tap: () => {
            if (chosen) drop(chosen, { x: 0, z: 0 })
          },
        })
      hand.forEach((v, i) => {
        const opt = available.find((o) => o.card === v)
        const at = handAt(i, hand.length, me, colors.length, !!paging)
        const w = i === hand.length - 1 ? 0.77 : at.gap
        if (opt)
          targets.push({
            z: at.z,
            x: at.x + (at.sign * (w - 0.77)) / 2,
            label: opt.label,
            w,
            d: 1.12,
            drag: { kind: 'card', hand: i },
            tap: chosen?.hand === i ? () => act(opt) : undefined,
          })
      })
      if (m.id === 'tides' && m.bids.includes(-1))
        available.forEach((o, i) =>
          targets.push({
            x: center(i, 6, 0.82),
            z: -0.32,
            w: 0.8,
            d: 0.81,
            label: o.label,
            tap: () => act(o),
          }),
        )
      if (m.id === 'elixir' || m.classic) {
        const draw = available.find(
          (o) =>
            o.label === 'Piocher' || o.label === 'Retourner' || o.label.startsWith('Encaisser +'),
        )
        const bank = available.find((o) => o.label === 'Distiller')
        if (draw)
          targets.push({ ...stockAt, w: 1.12, d: 1.4, label: draw.label, drag: { kind: 'deck' } })
        const waste = available.find((o) => o.label === 'Prendre la défausse')
        if (waste)
          targets.push({
            x: 0,
            z: 0,
            w: 1.13,
            d: 1.3,
            label: waste.label,
            tap: () => act(waste),
          })
        if (bank)
          targets.push({ x: 2.94, z: 0, w: 1.16, d: 1.66, label: bank.label, tap: () => act(bank) })
      }
    }
  }
  return (
    <>
      {m.width ? (
        <Board
          beat={beat}
          flip={me % 2 === 1}
          detail={!!play && (play.camera === 'mini' || play.lens.pitch < 38)}
          m={m}
          colors={colors}
          active={active}
          selected={selected}
          legal={legal}
          motion={motion}
          animate={animate}
        />
      ) : m.social ? (
        <PartyFelt beat={beat} m={m} art={art} play={play} />
      ) : (
        <Deck
          beat={beat}
          paging={!!paging}
          {...{ m, art, colors, active, play, motion, selected, animate }}
        />
      )}
      {paging && (
        <>
          {[-1, 1].map((d) => (
            <group
              key={d}
              rotation-y={lane.sign < 0 ? Math.PI : 0}
              position={[pageX(d), 0.09, 1.39 * lane.sign]}
            >
              <Print label={d < 0 ? '◀' : '▶'} w={0.5} h={0.49} y={0.01} color={gold} />
            </group>
          ))}
          <group
            position={[pageX(1), 0.02, 1.8 * lane.sign]}
            rotation-y={lane.sign < 0 ? Math.PI : 0}
          >
            <Print
              label={String(current + 1) + ' / ' + pages}
              w={0.54}
              h={0.21}
              y={0.057}
              color={gold}
            />
          </group>
        </>
      )}
      {play && (play.can || paging) && play.camera !== 'room' && (
        <Touch
          revision={revision}
          scale={scale}
          targets={targets}
          play={play}
          drop={drop}
          select={(drag) => mark({ revision, drag })}
          reset={() => mark(undefined)}
        />
      )}
    </>
  )
}
