import { ProjectTable, type ProjectControls } from './ProjectTable'
import {
  fitTable,
  seatAngles,
  type TableFit,
  finishes,
  type Interior,
} from '@tableverse/game-schema'
import { DisplayGame, GalleryArt, Pool } from './SalonArt'
import { DiceRails } from './DiceRails'
import { Cinema } from './Cinema'
import { Tabletop, type LiveTable, type Play } from './Tabletop'
import { playerFrame, frameSize, radians, shortAngle } from './tableCamera'
import { useTableGestures } from './useTableGestures'
import { Inlay } from './Inlay'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { RoundedBox, Html } from '@react-three/drei'
import { memo, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Group } from 'three'
import {
  hallSize,
  onSofa,
  sofaPlace,
  tvWall,
  screenDefault,
  type ScreenPosition,
  sofaZ,
  desks,
  insideDesk,
  type LayoutSize,
  type Decor,
  type Desk,
  type Location,
  advanceWalker,
  type Point,
  type Positions,
  type Vec,
} from '@tableverse/game-schema'
import { Avatar, type Seat, type Spectator } from './Lounge'
import { Ball } from './Costume'

function Block({ at, size, color }: { at: Vec; size: Vec; color: string }) {
  return (
    <mesh position={at}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} />
    </mesh>
  )
}

type Destination = { icon: React.ReactNode; label: string; open: () => void }
type Places = { door: Destination; library?: Destination; studio?: Destination }
function Landmark({ place, at }: { place?: Destination; at: Vec }) {
  return place ? (
    <Html center position={at} zIndexRange={[3, 2]}>
      <button
        className="hall-place"
        title={place.label}
        aria-label={place.label}
        onClick={() => place.open()}
      >
        {place.icon}
        <span>{place.label}</span>
      </button>
    </Html>
  ) : null
}
function BackWall({
  places,
  personal,
  wood,
  trim,
}: {
  personal?: boolean
  places?: Places
  wood: string
  trim: string
}) {
  const click = (spot?: Destination) => (e: { button: number; stopPropagation: () => void }) => {
    if (spot && e.button === 0) {
      e.stopPropagation()
      spot.open()
    }
  }
  return (
    <>
      <group position={[-11.8, 0, -8.99]} onPointerDown={click(places?.door)}>
        <Block at={[0, 1.51, 0]} size={[2.06, 3.04, 0.34]} color={trim} />
        <Block at={[0, 1.45, 0.14]} size={[1.8, 2.9, 0.26]} color="#241b34" />
        <group rotation-y={-0.12}>
          <Block at={[0, 1.42, 0.3]} size={[1.58, 2.8, 0.14]} color={wood} />
          <Block at={[0, 1.91, 0.39]} size={[1.25, 1.27, 0.05]} color="#7a64bd" />
          <Block at={[0, 1.91, 0.44]} size={[0.048, 1.3, 0.05]} color={trim} />
          <Block at={[0, 1.91, 0.44]} size={[1.26, 0.045, 0.05]} color={trim} />
          <Block at={[0, 0.58, 0.39]} size={[1.25, 0.78, 0.045]} color="#402d3f" />
          <mesh position={[0.62, 1.19, 0.47]}>
            <sphereGeometry args={[0.092, 12, 8]} />
            <meshStandardMaterial color="#ffd582" metalness={0.5} />
          </mesh>
        </group>
        <Block at={[0, 0.04, 0.96]} size={[2.26, 0.07, 1.2]} color="#974e75" />
        <Landmark place={places?.door} at={[0, 3.72, 0.51]} />
      </group>
      {personal && (
        <group position={[11.67, 0, -8.3]} onPointerDown={click(places?.studio)}>
          <Block at={[0, 1.07, 0]} size={[2.28, 0.22, 1.47]} color={wood} />
          {[-1, 1].map((side) => (
            <Block key={side} at={[side * 0.82, 0.51, 0]} size={[0.36, 1.02, 1.12]} color={wood} />
          ))}
          <Block at={[-0.16, 1.2, 0.27]} size={[1.3, 0.035, 0.68]} color="#f0d7ab" />
          <group rotation-x={-0.2}>
            <Block at={[-0.03, 1.87, -0.25]} size={[1.59, 1.06, 0.12]} color={trim} />
            <Block at={[-0.03, 1.87, -0.17]} size={[1.48, 0.93, 0.05]} color="#25253e" />
            <mesh position={[0, 1.87, -0.055]} rotation={[0.4, 0.7, 0]}>
              <boxGeometry args={[0.46, 0.46, 0.46]} />
              <meshStandardMaterial color="#a679ff" />
            </mesh>
          </group>
          <mesh position={[0.86, 1.33, 0.33]}>
            <cylinderGeometry args={[0.153, 0.13, 0.32, 10]} />
            <meshStandardMaterial color={trim} />
          </mesh>
          <Landmark place={places?.studio} at={[0, 3.44, 0]} />
        </group>
      )}
    </>
  )
}
type Theme = Decor['theme']
const Room = memo(function Room({
  theme,
  interior,
  display,
  spots,
  personal,
}: {
  theme: Theme
  interior?: Interior
  display?: ScreenPosition
  personal?: boolean
  spots?: Places
}) {
  const base = finishes[theme]
  const { wood, trim: gold, wall } = { ...base, ...interior }
  const light = interior?.lights === 'moon' ? '#9fbdff' : theme === 'neon' ? '#fa88f7' : '#ffb264'
  const bright = interior?.lights === 'day',
    cool = interior?.lights === 'moon'
  return (
    <>
      <hemisphereLight
        args={[cool ? '#aac3ff' : '#fff7ee', '#bb9bea', bright ? 2.05 : cool ? 0.85 : 1.12]}
      />
      <directionalLight
        position={[-8, 12, 6]}
        color={cool ? '#b6bcff' : bright ? '#fff9f4' : '#ffd6a3'}
        intensity={bright ? 2.6 : 1.91}
      />
      <directionalLight position={[5, 4, -8]} color="#bbdeff" intensity={1.28} />
      <BackWall personal={personal} places={spots} wood={wood} trim={gold} />
      <GalleryArt interior={interior} wood={wood} trim={gold} />
      <RoundedBox args={[26.92, 0.46, 19.45]} radius={0.21} position-y={-0.71}>
        <meshStandardMaterial color={gold} metalness={0.27} />
      </RoundedBox>
      <RoundedBox args={[27, 0.6, 19.5]} radius={0.26} position-y={-0.986}>
        <meshStandardMaterial color="#251835" />
      </RoundedBox>
      <Block at={[0, -0.46, 0]} size={[26.6, 0.71, 19]} color="#422838" />
      <mesh position-y={0} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[26, 19]} />
        <Inlay theme={theme} interior={interior} art="floor" />
      </mesh>
      {interior?.plants !== false &&
        [-1, 1].map((s) => (
          <group key={s} position={[s * 12.33, 0, 8.72]}>
            <mesh position-y={0.43}>
              <cylinderGeometry args={[0.62, 0.39, 0.82, 12]} />
              <meshStandardMaterial color="#97565e" />
            </mesh>
            <mesh position-y={0.83}>
              <cylinderGeometry args={[0.68, 0.68, 0.16, 12]} />
              <meshStandardMaterial color={gold} />
            </mesh>
            {Array.from({ length: 9 }, (_, i) => (
              <group key={i} rotation-y={i * 2.4}>
                <Ball
                  at={[0.49, 1.58 + i * 0.07, 0]}
                  size={[0.25, 1.1, 0.19]}
                  tilt={-0.97 + i * 0.114}
                  color={['#2b7869', '#4eac95', '#36777b'][i % 3]}
                />
              </group>
            ))}
          </group>
        ))}
      <Block at={[0, 1.52, -9.5]} size={[26.6, 3.7, 0.48]} color={wall} />
      <Block at={[0, 3.45, -9.5]} size={[26.8, 0.23, 0.6]} color={wood} />
      <Block at={[0, 0.35, -9.15]} size={[26, 0.7, 0.24]} color={wood} />
      {[-1, 1].map((s) => (
        <group key={s}>
          <Block at={[13.15 * s, 0.4, 0]} size={[0.39, 1.2, 19]} color={wood} />
          <Block at={[13.15 * s, 1.02, 0]} size={[0.42, 0.1, 19]} color={gold} />
          <group
            position={[7.6 * s, 0, -9.08]}
            onPointerDown={(e) => {
              if (e.button === 0 && spots?.library) {
                e.stopPropagation()
                spots.library.open()
              }
            }}
          >
            {s === -1 && <Landmark place={spots?.library} at={[0, 3.82, 0.47]} />}
            <Block at={[0, 1.87, 0]} size={[5.8, 2.8, 0.62]} color="#372535" />
            {[0, 1].map((row) => (
              <group key={row} position-y={0.6 + row * 1.28}>
                <Block at={[0, 0, 0]} size={[6, 0.17, 0.83]} color={wood} />
                {Array.from({ length: 12 }, (_, i) => (
                  <Block
                    key={i}
                    at={[(i - 5.5) * 0.44, 0.53, 0.26]}
                    size={[0.38, 0.73 + ((i * 7 + row) % 5) * 0.075, 0.3]}
                    color={['#6888ab', '#dd8f6a', '#8168aa', '#518879', '#e5b773'][(row + i) % 5]}
                  />
                ))}
              </group>
            ))}
          </group>
          {(display && (Math.abs(display.x) > 0.3 || display.scale > 1.16) ? [] : [-3.6]).map(
            (x) => (
              <group key={x} position={[s * x, 2.14, -8.93]}>
                <Block at={[0, 0, 0]} size={[0.84, 1.77, 0.45]} color={wood} />
                <mesh position-z={0.22}>
                  <octahedronGeometry args={[0.63]} />
                  <meshBasicMaterial color={theme === 'neon' ? '#ffbbfb' : '#ffeab3'} />
                </mesh>
                <mesh position-z={0.68} rotation-x={-0.64}>
                  <planeGeometry args={[3.7, 3.7]} />
                  <Inlay theme={theme} art="lamp" />
                </mesh>
                <pointLight position={[0, 0, 1]} color={light} intensity={8} distance={5} />
              </group>
            ),
          )}
        </group>
      ))}
      {display && (
        <group
          position={[display.x / 1.5, display.y / 1.5, 0]}
          scale={[display.scale, display.scale, 1]}
        >
          <Block at={[0, 0, -9.18]} size={[4.85, 2.65, 0.28]} color={gold} />
          <Block at={[0, 0, -9]} size={[4.56, 2.41, 0.17]} color="#59479e" />
          <mesh position={[0, 0, -8.9]}>
            <planeGeometry args={[4.58, 2.4]} />
            <Inlay theme={theme} interior={interior} art="sky" />
          </mesh>
        </group>
      )}
      {theme === 'garden' &&
        interior?.plants !== false &&
        [-1, 1].map((s) => (
          <group key={s} position={[s * 12.62, 0, -6.99]}>
            {Array.from({ length: 13 }, (_, i) => (
              <Ball
                key={i}
                at={[s * Math.sin(i) * 0.44, 1 + i * 0.21, 0.85]}
                size={[0.37, 0.58, 0.33]}
                tilt={Math.sin(i) * 1.1}
                color={['#669954', '#7dd98c', '#2b885d'][i % 3]}
              />
            ))}
          </group>
        ))}
      {theme === 'neon' &&
        [-1, 1].map((s) => (
          <mesh key={s} position={[0, 3.52, -9.15]} rotation-z={s * 0.01}>
            <boxGeometry args={[26, 0.09, 0.12]} />
            <meshBasicMaterial color={s === 1 ? '#69ffff' : '#ff6ee3'} />
          </mesh>
        ))}
    </>
  )
})
const Furniture = memo(function Furniture({
  theme,
  playing,
  interior,
}: {
  theme: Theme
  playing: boolean
  interior?: Interior
}) {
  const { trim: gold, wood } = { ...finishes[theme], ...interior }
  return (
    <>
      <Pool at={[0, 0.023, 0.39]} size={[12.4, 8.63]} strength={0.92} />
      <RoundedBox args={[8.24, 0.127, 4.73]} radius={0.061} smoothness={1} position-y={1.25}>
        <meshStandardMaterial color={gold} metalness={0.38} />
      </RoundedBox>
      {[-1, 1].flatMap((x) =>
        [-1, 1].map((z) => (
          <Block
            key={x + ',' + z}
            at={[x * 3.15, 0.7, z * 1.72]}
            size={[0.63, 1.4, 0.63]}
            color="#4b2531"
          />
        )),
      )}
      <RoundedBox args={[8.45, 0.68, 4.86]} radius={0.3} smoothness={3} position-y={1.55}>
        <meshStandardMaterial color={wood} />
      </RoundedBox>
      <RoundedBox args={[7.96, 0.15, 4.37]} radius={0.07} smoothness={1} position-y={1.87}>
        <meshStandardMaterial color={gold} />
      </RoundedBox>
      <mesh position-y={1.96} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[7.73, 4.15]} />
        <Inlay theme={theme} interior={interior} art="table" />
      </mesh>
      {!playing && <DisplayGame theme={theme} />}
    </>
  )
})

const Figure = memo(Avatar)
const origin = { x: 0, z: 0, angle: 0, scale: 1, lateral: false }
function Walker({
  seat,
  facing,
  sofa,
  table,
  point,
  tables,
  me,
  animate,
}: {
  seat: Seat | Spectator
  sofa: boolean
  table?: Desk
  facing?: Point
  point: Location
  tables: Desk[]
  me: boolean
  animate: boolean
}) {
  const root = useRef<Group>(null)
  const [seated, sit] = useState(false)
  const goal = useRef(point)
  const stationary = useRef(0)
  const start = useRef<Vec>([point.x, 0, point.z])
  const stride = useRef(0),
    phase = useRef(0)
  const arrival = useRef(0)
  const weight = useRef(0)
  useFrame(({ invalidate }, delta) => {
    const g = root.current!
    const now = performance.now()
    if (point !== goal.current) {
      if (point.x !== goal.current.x || point.z !== goal.current.z) stationary.current = 0
      arrival.current = now
      goal.current = point
    }
    const age = Math.min(0.13, (now - arrival.current) / 1000)
    const velocity = point.velocity
    const moving = !!velocity && age < 0.13
    const target =
      velocity && animate
        ? advanceWalker(point, { x: velocity.x * age, z: velocity.z * age }, tables)
        : point
    const x = target.x - g.position.x,
      z = target.z - g.position.z
    const distance = Math.hypot(x, z)
    if (moving && animate) invalidate()
    if (facing && (sofa || !('slot' in seat)) && (!animate || distance < 0.06)) {
      stationary.current += delta
      if (!animate || stationary.current > 0.11) {
        if (!seated) sit(true)
      } else invalidate()
    } else if (seated) sit(false)
    if ((!moving && distance < 0.012) || !animate) {
      // Turn slightly toward the table and the other players when coming to rest.
      const angle = facing
        ? Math.atan2(facing.x - point.x, facing.z - point.z)
        : -Math.sign(point.x) * 0.27
      const diff = angle - g.rotation.y
      const turn = Math.atan2(Math.sin(diff), Math.cos(diff))
      if (animate && Math.abs(turn) > 0.01) {
        g.rotation.y += turn * (1 - Math.exp(-delta * 8))
        invalidate()
      } else g.rotation.y = angle
      g.position.set(target.x, 0, target.z)
      weight.current = animate ? weight.current * Math.exp(-delta * 24) : 0
      if (weight.current > 0.015) invalidate()
      else weight.current = 0
      stride.current = Math.sin(phase.current) * weight.current
      return
    }
    const ratio = 1 - Math.exp(-Math.min(delta, 0.05) * 18)
    const turn =
      (moving && velocity ? Math.atan2(velocity.x, velocity.z) : Math.atan2(x, z)) - g.rotation.y
    g.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * ratio
    phase.current += distance * ratio * 3.6
    weight.current += ((moving ? 1 : Math.min(1, distance * 5)) - weight.current) * ratio
    stride.current = Math.sin(phase.current) * weight.current
    g.position.set(g.position.x + x * ratio, 0, g.position.z + z * ratio)
    invalidate()
  })
  return (
    <group ref={root} position={start.current}>
      <mesh rotation-x={-Math.PI / 2} position-y={0.128}>
        <circleGeometry args={[0.79, 40]} />
        <meshBasicMaterial color="#291725" transparent opacity={0.38} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.135}>
        <ringGeometry args={[0.79, me ? 0.94 : 0.86, 40]} />
        <meshBasicMaterial
          color={seat.speaking ? '#73ffb5' : seat.active ? '#8dffcb' : me ? '#ffdf83' : seat.color}
        />
      </mesh>
      {seated && !sofa && (
        <group position-y={0.69}>
          <Block at={[0, 0, 0]} size={[1.32, 0.28, 1.26]} color="#744449" />
          <Block at={[0, 0.48, -0.57]} size={[1.32, 1.19, 0.19]} color="#995842" />
          <Block at={[0, 0.12, 0]} size={[1.24, 0.21, 1.12]} color={seat.color} />
          <Block at={[0, -0.38, 0]} size={[0.62, 0.76, 0.62]} color="#543344" />
        </group>
      )}
      <group position-y={2.03} scale={0.79}>
        <Figure
          held={seat.grip?.id}
          preview={seat.grip?.position}
          seated={seated}
          seat={seat}
          tagDesk={table}
          place={origin}
          animate={animate}
          stride={stride}
        />
      </group>
    </group>
  )
}

function Camera({
  point,
  focus,
  animate,
  desk,
  play,
  closeWidth,
  fit,
  facing,
  grid,
  seats,
}: {
  point?: Point
  focus?: boolean
  animate: boolean
  desk?: Desk
  play?: Play
  closeWidth: number
  fit: TableFit
  facing: number
  grid: number
  seats: Point[]
}) {
  const { size, camera, invalidate } = useThree()
  const wide = Math.min(size.width / 41.55, size.height / 26.85)
  const lens = play && !play.lens.overview && desk ? play.lens : undefined
  const angle = lens ? lens.pitch * radians : Math.PI / 4
  const yaw = lens ? (lens.yaw + facing) * radians : 0
  const height = Math.max(
    size.height * 0.5,
    size.height -
      (size.height <= 480 || (size.height <= 590 && size.width > 680)
        ? 122
        : size.width <= 680
          ? 213
          : 201),
  )
  const frame = frameSize(lens?.mode ?? 'table', closeWidth, angle, yaw, fit)
  const group =
    lens?.mode === 'table' && desk
      ? playerFrame(desk, fit, seats, angle, yaw, size, play?.padding)
      : undefined
  useTableGestures(lens ? desk : undefined, play?.steer, !!lens?.aim, grid, group?.x, group?.z)
  const zoom =
    lens && desk
      ? (group?.zoom ?? Math.min(size.width / frame.w, height / frame.h) / desk.scale) * lens.zoom
      : focus
        ? Math.min(
            size.height / 12,
            Math.max(wide * 1.43, Math.min(size.width / 11, size.height / 14), size.height / 26),
          )
        : wide
  const pan = (v: number, limit: number) =>
    focus && limit > 0 ? Math.max(-limit, Math.min(limit, v)) : 0
  const x =
    lens && desk
      ? desk.x + desk.scale * lens.x + (group?.x ?? 0)
      : pan(point?.x ?? 0, 19.5 - size.width / (2 * zoom))
  const z =
    lens && desk
      ? desk.z + desk.scale * lens.z + (group?.z ?? 0)
      : -1.85 + pan(point?.z ?? 0, 16 - size.height / (1.4 * zoom))
  const y = lens && desk ? 2.08 + fit.top * desk.scale : 0
  const current = useRef({ x, y, z, zoom, angle, yaw })
  useLayoutEffect(() => {
    invalidate()
  }, [x, y, z, zoom, angle, yaw, invalidate])
  useFrame((_, dt) => {
    const v = current.current,
      target = { x, y, z, zoom, angle, yaw }
    let moving = false
    for (const k of ['x', 'y', 'z', 'zoom', 'angle', 'yaw'] as const) {
      const d = target[k] - v[k]
      const delta = k === 'yaw' ? shortAngle(d) : d
      if (!animate || Math.abs(delta) < 0.0002) v[k] = target[k]
      else {
        v[k] += delta * (1 - Math.exp(-Math.min(dt, 0.05) * 13))
        moving = true
      }
    }
    const distance = 50 * Math.cos(v.angle)
    camera.position.set(
      v.x + Math.sin(v.yaw) * distance,
      v.y + Math.sin(v.angle) * 50,
      v.z + Math.cos(v.yaw) * distance,
    )
    camera.rotation.set(-v.angle, v.yaw, 0, 'YXZ')
    camera.zoom = v.zoom
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    if (moving) invalidate()
  }, -2)
  return null
}

export function Hall({
  play,
  controls,
  screen = true,
  display = screenDefault,
  personal,
  sitLabels,
  places,
  spots,
  live = false,
  panel,
  onScreen,
  art,
  focus,
  participants,
  layout = 1,
  theme = 'twilight',
  interior,
  tables,
  onTable,
  positions,
  me,
  onWalk,
  animate,
}: {
  play?: Play
  controls?: ProjectControls
  screen?: boolean
  sitLabels?: React.ComponentProps<typeof Cinema>['labels']
  display?: ScreenPosition
  places?: Point[]
  personal?: boolean
  spots?: Places
  live?: boolean
  panel?: HTMLElement | null
  onScreen?: () => void
  art: { faces: string; covers: string }
  focus?: boolean
  layout?: LayoutSize
  theme?: Theme
  interior?: Interior
  tables?: LiveTable[]
  onTable?: (id: number) => void
  participants: Record<number, Seat | Spectator>
  positions: Positions
  me: number
  onWalk: (p: Point) => void
  animate: boolean
}) {
  const plan = useMemo(() => desks(layout, places), [layout, places])
  const seated = onSofa(positions[me], display.x)
  const sit = () =>
    onWalk(seated ? { x: display.x, z: sofaZ + 2 } : sofaPlace(positions, me, display.x))
  const active = play ? tables?.[play.index] : undefined
  const match = active?.surface?.match
  const fit = fitTable(match, active?.project?.board)
  const facing = play
    ? ((active?.facing ??
        active?.project?.facing ??
        seatAngles(active?.players.length ?? 0, match))[play.seat] ?? 0)
    : 0
  const closeWidth = active?.trays?.length
    ? fit.width + 2
    : match?.mission
      ? 4.24
      : fit.width + 0.24
  return (
    <Canvas
      orthographic
      frameloop="demand"
      camera={{ position: [0, 26, 25] }}
      dpr={
        play && !play.lens.overview
          ? [1, matchMedia('(pointer: coarse)').matches ? 1.5 : 2]
          : [1, 1.5]
      }
    >
      <Camera
        desk={play ? plan[play.index] : undefined}
        seats={
          active
            ? [...active.players, ...(active.watchers ?? [])].flatMap((id) =>
                positions[id] ? [positions[id]] : [],
              )
            : []
        }
        play={play}
        grid={match?.width ?? 0}
        closeWidth={closeWidth}
        fit={active?.trays?.length ? { ...fit, depth: fit.depth + 1.65 } : fit}
        facing={facing}
        point={positions[me]}
        focus={!play && focus}
        animate={animate}
      />
      <group scale={[1.5, 1.5, 1.5]}>
        <Room
          personal={personal}
          spots={spots}
          display={screen ? display : undefined}
          theme={theme}
          interior={interior}
        />
      </group>
      {screen && (
        <Cinema
          labels={sitLabels}
          fabric={interior?.sofa}
          display={display}
          theme={theme}
          live={live}
          panel={panel}
          onScreen={onScreen}
          seated={seated && !play}
          onSit={!play ? sit : undefined}
        />
      )}
      {plan.map((d, i) => {
        const t = tables?.[i]
        const size = fitTable(t?.surface?.match, t?.project?.board)
        return (
          <group
            key={i}
            position={[d.x, 0, d.z]}
            scale={[d.scale, 1, d.scale]}
            onPointerDown={(e) => {
              if (t && !play && e.button === 0) {
                e.stopPropagation()
                onTable?.(i)
              }
            }}
          >
            <group scale={[size.width / 7.73, 1, size.depth / 4.15]}>
              <Furniture theme={theme} interior={interior} playing={!!t?.game} />
            </group>
            {t?.trays && (
              <DiceRails
                trays={t.trays}
                fit={size}
                animate={animate}
                facing={
                  t.facing ?? t.project?.facing ?? seatAngles(t.trays.length, t.surface?.match)
                }
              />
            )}
            {t?.project && (
              <ProjectTable
                grips={t.grips}
                surface={t.project}
                fit={size}
                scale={d.scale}
                animate={animate}
                controls={play?.index === i && !play.lens.overview ? controls : undefined}
              />
            )}
            {t?.surface && (
              <group position-y={1.977}>
                <Tabletop
                  surface={t.surface}
                  art={art}
                  scale={d.scale}
                  motion={t.motion}
                  animate={animate}
                  play={play?.index === i ? play : undefined}
                />
              </group>
            )}
            {t && !play && (
              <Html
                center
                position={t.game ? [0, 2.01, size.depth / 2 + 0.73] : [0, 2.02, 1.3]}
                zIndexRange={[1, 1]}
              >
                <button
                  className="desk-marker"
                  data-game={!!t.game}
                  data-surface={
                    t.surface?.match.id ??
                    (t.project?.duel ? 'duel' : t.project ? 'project' : undefined)
                  }
                  data-revision={t.surface?.revision ?? t.project?.revision}
                  data-lift={t.grips ? 'object' : t.motion?.kind}
                  data-mine={t.players.includes(me)}
                  onClick={() => onTable?.(i)}
                >
                  <b>{t.label}</b>
                  <small>{t.detail}</small>
                </button>
              </Html>
            )}
          </group>
        )
      })}
      <mesh
        rotation-x={-Math.PI / 2}
        position-y={0.01}
        onPointerDown={({ point, button }) => {
          if (play) return
          const desk = plan.findIndex((d) => insideDesk(point, d))
          if (button === 0 && tables && desk >= 0) return onTable?.(desk)
          if (button === 0)
            onWalk({
              x: Math.max(-hallSize.x, Math.min(hallSize.x, point.x)),
              z: Math.max(-hallSize.z, Math.min(hallSize.z, point.z)),
            })
        }}
      >
        <planeGeometry args={[39, 28.5]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      {Object.entries(participants).map(
        ([id, seat]) =>
          positions[+id] && (
            <Walker
              table={
                play?.camera === 'table' &&
                (active?.players.includes(+id) || active?.watchers?.includes(+id))
                  ? plan[play.index]
                  : undefined
              }
              sofa={screen && onSofa(positions[+id], display.x)}
              facing={
                screen && onSofa(positions[+id], display.x)
                  ? { ...tvWall, x: display.x }
                  : plan[
                      tables?.findIndex(
                        (t) => t.players.includes(+id) || t.watchers?.includes(+id),
                      ) ?? -1
                    ]
              }
              key={id}
              seat={seat}
              point={positions[+id]}
              tables={plan}
              me={me === +id}
              animate={animate}
            />
          ),
      )}
    </Canvas>
  )
}
