import { DiceTray } from './DiceRails'
import type { PlayerTray } from '@tableverse/game-schema'
import { ReactionIcon } from './ReactionIcon'
import { isHuman, humanColors, defaultLook, type Look, type Profile } from '@tableverse/game-schema'
import { Ball, Face, Clothes, Legs, Tail } from './Costume'
import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
const cream = '#fff4d9'
import { Html, RoundedBox } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as T from 'three'
import { gesture } from './gestures'
import {
  emoteDuration,
  type Emote,
  type Board,
  type GameEvent,
  type Vec,
} from '@tableverse/game-schema'
import { dimensions } from '@tableverse/shared'

export type Seat = {
  actionRevision?: number
  color: string
  name: string
  animal?: string
  look?: Look
  bubble?: { text: string; id: string; private: boolean }
  emote?: { kind: Emote; started: number; icon: string; label: string }
  speaking: boolean
  active: boolean
  grip?: { id: string; position: Vec }
}

export type Spectator = Seat & { slot: number; badge: string }

export function layout(board: Board, count: number) {
  const [w, d] = dimensions(board)
  const unit = Math.max(0.8, w / 10, d / 10)
  const width = Math.max(w + 0.4, unit * 5.8) + unit * 2.75
  const depth = Math.max(d + 0.4, unit * 5.2) + unit * 2.75
  const height = -board.thickness - 0.38
  // Keep seats fixed when somebody leaves, and the near edge clear for small groups.
  const sides = [0, 1, 2, 2, 0, 1, 3, 3, 0, 1, 2, 3, 0, 1, 2, 3].slice(0, count)
  const places = sides.map((side, i) => {
    const n = sides.filter((s) => s === side).length
    const index = sides.slice(0, i).filter((s) => s === side).length
    const span = side < 2 ? depth : width
    const scale = Math.min(unit, (span - 0.8 * unit) / (n * 2.55))
    const offset = (index - (n - 1) / 2) * Math.min(3.8 * unit, (span - 0.8 * unit) / n)
    const x = side < 2 ? (side === 0 ? -1 : 1) * (width / 2 + 0.69 * scale) : offset
    const z = side < 2 ? offset : side === 2 ? -depth / 2 - 0.69 * scale : depth / 2 + 0.69 * scale
    return {
      x,
      z,
      lateral: n > 1 && side < 2,
      angle: [Math.PI / 2, -Math.PI / 2, 0, Math.PI][side],
      scale,
    }
  })
  return { unit, width, depth, height, places }
}
type Layout = ReturnType<typeof layout>

// Keep the near edge free and slots stable when someone leaves the gallery.
export function spectatorPlace(plan: Layout, slot: number) {
  const side = slot % 2 === 0 ? -1 : 1
  const row = [-1, 1 / 3, -1 / 3, 1][Math.floor(slot / 2)]
  const scale = Math.min(0.88 * plan.unit, plan.depth / 9.8)
  return {
    x: side * (plan.width / 2 + 3.25 * plan.unit),
    y: plan.height - 2.7 * plan.unit + 2.62 * scale,
    z: (row * plan.depth) / 2,
    scale,
    lateral: false,
    angle: -side * (0.88 + 0.19 * row),
  }
}

function Furniture({ plan }: { plan: Layout }) {
  const { unit, height } = plan
  const w = plan.width / unit,
    d = plan.depth / unit
  return (
    <group position-y={height} scale={unit}>
      <group position-y={-2.72} scale={[w * 0.72, d * 0.84, 1]} rotation-x={-Math.PI / 2}>
        <mesh>
          <circleGeometry args={[1.15, 96]} />
          <meshBasicMaterial color="#322c47" />
        </mesh>
        {[1.04, 1.095, 1.115].map((r, i) => (
          <mesh key={r} position-z={0.002}>
            <ringGeometry args={[r, r + (i === 1 ? 0.009 : 0.003), 96]} />
            <meshBasicMaterial color={i === 1 ? '#625072' : '#786286'} />
          </mesh>
        ))}
      </group>
      <mesh rotation-x={-Math.PI / 2} position-y={-2.7} scale={[w * 0.64, d * 0.68, 1]}>
        <circleGeometry args={[1, 80]} />
        <meshBasicMaterial color="#1c192e" />
      </mesh>
      {[-1, 1].flatMap((a) =>
        [-1, 1].map((b) => (
          <group key={a + ',' + b} position={[a * (w / 2 - 0.85), 0, b * (d / 2 - 0.85)]}>
            <mesh position-y={-1.54}>
              <cylinderGeometry args={[0.36, 0.21, 2.18, 12]} />
              <meshStandardMaterial color="#543432" />
            </mesh>
            <mesh position-y={-2.52}>
              <cylinderGeometry args={[0.24, 0.2, 0.3, 12]} />
              <meshStandardMaterial color="#cd904a" metalness={0.35} />
            </mesh>
          </group>
        )),
      )}
      {(
        [
          [0.36, -0.59, 0.38, '#472a30'],
          [0.18, -0.42, 0.075, '#d89453'],
          [0, -0.24, 0.38, '#905237'],
          [0.12, -0.06, 0.065, '#c88048'],
          [0.32, -0.043, 0.066, '#512f31'],
          [0.64, -0.035, 0.05, '#d59a5d'],
          [0.73, -0.022, 0.044, '#205559'],
        ] as const
      ).map(([inset, y, h, color]) => (
        <RoundedBox
          key={inset}
          args={[w - inset, h, d - inset]}
          position-y={y}
          radius={Math.min(0.14, h * 0.46)}
          smoothness={3}
          receiveShadow
        >
          <meshStandardMaterial color={color} roughness={0.8} />
        </RoundedBox>
      ))}
      {[-1, 1].flatMap((a) =>
        [-1, 1].map((b) => (
          <group
            key={a + ',' + b}
            position={[a * (w / 2 - 0.72), 0.006, b * (d / 2 - 0.72)]}
            rotation={[0, Math.PI / 4, 0]}
          >
            <mesh>
              <boxGeometry args={[0.19, 0.014, 0.19]} />
              <meshStandardMaterial color="#f4c479" />
            </mesh>
            <mesh position-y={0.01}>
              <boxGeometry args={[0.11, 0.014, 0.11]} />
              <meshStandardMaterial color="#81513b" />
            </mesh>
          </group>
        )),
      )}
    </group>
  )
}

const axis = new T.Vector3(0, 1, 0)
function connect(mesh: T.Mesh, a: T.Vector3, b: T.Vector3) {
  const delta = new T.Vector3().subVectors(b, a)
  mesh.position.lerpVectors(a, b, 0.5)
  mesh.scale.y = delta.length()
  mesh.quaternion.setFromUnitVectors(axis, delta.normalize())
}

function useArm(sign: number, standing: boolean) {
  return {
    sign,
    hand: useRef<T.Group>(null),
    elbow: useRef<T.Group>(null),
    upper: useRef<T.Mesh>(null),
    lower: useRef<T.Mesh>(null),
    shoulder: useMemo(() => new T.Vector3(0.51 * sign, 0.46, 0.06), [sign]),
    rest: useMemo(
      () =>
        standing ? new T.Vector3(0.82 * sign, -0.54, 0.32) : new T.Vector3(0.61 * sign, 0.24, 1),
      [sign, standing],
    ),
  }
}
type Limb = ReturnType<typeof useArm>

function Arm({
  arm,
  color,
  skin,
  raised,
}: {
  arm: Limb
  color: string
  skin: string
  raised?: boolean
}) {
  const { hand, elbow, upper, lower, sign } = arm
  return (
    <>
      {[upper, lower].map((ref, i) => (
        <mesh ref={ref} key={i}>
          <cylinderGeometry args={[i ? 0.149 : 0.19, i ? 0.19 : 0.22, 1, 14]} />
          <meshStandardMaterial color={color} />
        </mesh>
      ))}
      <group ref={elbow}>
        <Ball at={[0, 0, 0]} size={[0.197, 0.197, 0.197]} color={color} />
      </group>
      <group ref={hand}>
        {raised && (
          <>
            <Ball at={[0, 0.292, 0]} size={[0.083, 0.326, 0.095]} color={skin} />
            {[-1, 0, 1].map((s) => (
              <Ball
                key={s}
                at={[s * 0.132, 0.123, 0.147]}
                size={[0.086, 0.104, 0.112]}
                color={skin}
              />
            ))}
          </>
        )}
        <Ball at={[0, 0, 0]} size={[0.235, 0.213, 0.265]} color={skin} />
        <Ball at={[-sign * 0.183, -0.016, 0.075]} size={[0.11, 0.13, 0.15]} color={skin} />
      </group>
    </>
  )
}

function bend(arm: Limb, extension: number) {
  const { shoulder, sign, elbow, hand } = arm
  const paw = hand.current!.position
  const joint = elbow.current!.position.lerpVectors(shoulder, paw, 0.42)
  joint.x += sign * 0.25
  joint.y += -0.22 + extension * (0.53 + Math.min(1.1, paw.distanceTo(shoulder) * 0.13))
  connect(arm.upper.current!, shoulder, joint)
  connect(arm.lower.current!, joint, paw)
}

function Speech({ bubble }: { bubble: NonNullable<Seat['bubble']> }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = ref.current!,
      tag = el.parentElement!
    const scene = el.closest('.table-view,main')
    if (!scene) return
    // Keep the bubble inside the moving camera's viewport at the room edges.
    function place() {
      const box = scene!.getBoundingClientRect(),
        anchor = tag.getBoundingClientRect()
      const center = (anchor.left + anchor.right) / 2
      const offset = Math.max(
        box.left + 6 + el.offsetWidth / 2 - center,
        Math.min(0, box.right - 6 - el.offsetWidth / 2 - center),
      )
      el.style.setProperty('--offset', offset + 'px')
      el.dataset.below = String(anchor.top - box.top < el.offsetHeight + 10)
    }
    place()
    const timer = window.setInterval(place, 100)
    return () => window.clearInterval(timer)
  }, [])
  return (
    <div ref={ref} className="speech" data-private={bubble.private} aria-hidden>
      <div dir="auto">
        {bubble.private && '🔒 '}
        {bubble.text}
      </div>
    </div>
  )
}

export function Avatar({
  seated = false,
  tagDesk,
  stride,
  seat,
  place,
  held,
  preview,
  event,
  animate,
}: {
  seated?: boolean
  tagDesk?: import('@tableverse/game-schema').Point
  stride?: { current: number }
  seat: Seat | Spectator
  place: Layout['places'][number]
  held?: string
  preview?: Vec
  event?: GameEvent
  animate: boolean
}) {
  const body = useRef<T.Group>(null),
    head = useRef<T.Group>(null)
  const anchor = useMemo(() => new T.Vector3(), [])
  const revision = event?.revision ?? seat.actionRevision
  const initial = useRef(revision)
  const action = useRef<{ until: number; id?: string }>({ until: 0 })
  const { angle } = place
  const sign = angle > 0 ? -1 : 1
  const standing = !!stride || 'slot' in seat
  const lead = useArm(sign, standing)
  const other = useArm(-sign, standing)
  const { rest } = lead
  const motion = useRef({ extension: 0, target: rest.clone() })
  const animal = seat.animal!
  useLayoutEffect(() => {
    if (!animate) action.current = { until: 0 }
    if (revision === initial.current) return
    initial.current = revision
    if (revision === undefined) return
    if (animate)
      action.current = {
        until: performance.now() + (event?.type === 'roll' ? 1050 : 715),
        id: event?.pieceId,
      }
  }, [event, revision, animate])
  useFrame(({ scene, invalidate }, delta) => {
    const { current: state } = motion
    const now = performance.now()
    const current = now < action.current.until
    const id = held ?? (current ? action.current.id : undefined)
    const active = animate && (!!held || current)
    // Manipulating a piece takes priority. Switching cameras never restarts a reaction.
    const emote = animate && !active ? seat.emote : undefined
    const progress = emote ? (now - emote.started) / emoteDuration : 1
    const pose = emote && progress < 1 ? gesture(emote.kind, progress) : undefined
    const dt = Math.min(0.05, delta)
    let following = false
    if (active) {
      const obj = id ? (scene.getObjectByName('piece:' + id) as T.Mesh | undefined) : undefined
      const goal = stride
        ? new T.Vector3(0.48 * sign, 0.35, 1.85)
        : new T.Vector3(0.73 * sign, 1.61, 1.13)
      if (stride && preview) {
        goal.set(...preview)
        body.current!.worldToLocal(goal)
        goal.y += 0.18
        // Reach towards a remote piece without stretching across the whole room.
        goal.sub(lead.shoulder).clampLength(0, 1.95).add(lead.shoulder)
      } else if (obj) {
        if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox()
        goal.set(0, obj.geometry.boundingBox!.max.y, 0)
        obj.localToWorld(goal)
        if (preview) {
          const origin = obj.getWorldPosition(new T.Vector3())
          goal.sub(origin).add(new T.Vector3(...preview))
        }
        body.current!.worldToLocal(goal)
        goal.y += 0.23
      }
      following = goal.distanceToSquared(state.target) > 0.0001
      if (state.extension === 0) state.target.copy(goal)
      else state.target.lerp(goal, 1 - Math.exp(-dt * 24))
    }
    state.extension = animate
      ? T.MathUtils.clamp(state.extension + (active ? 1 : -1) * dt * 4.6, 0, 1)
      : 0
    const u = state.extension
    const smooth = u * u * (3 - 2 * u)
    const paw = lead.hand.current!
    paw.position.lerpVectors(rest, state.target, smooth)
    paw.position.y += Math.sin(u * Math.PI) * 0.94
    paw.rotation.x = (emote?.kind === 'fuck' ? -0.1 : -0.65) * smooth
    const second = other.hand.current!
    second.position.copy(other.rest)
    second.rotation.x = 0
    if (stride) {
      paw.position.z += stride.current * 0.5
      second.position.z -= stride.current * 0.5
    }
    const face = head.current!
    face.position.y = 1.48 + (seat.speaking && animate ? 0.041 * Math.sin(now * 0.018) : 0)
    face.position.z = 0.26 * smooth
    const gaze = Math.abs(angle) === Math.PI / 2 ? sign * 0.77 : 0
    face.rotation.set((stride ? -0.44 : 0.025) + 0.28 * smooth, gaze * (1 - 0.81 * smooth), 0)
    if (pose) {
      const weight = T.MathUtils.smoothstep(Math.min(progress, 1 - progress), 0, 0.15)
      const move = (hand: T.Group, target: Vec) => {
        const [x, y, z] = target
        hand.position.lerp(new T.Vector3(sign * x, y, z), weight)
        hand.rotation.x -= weight * 0.65
      }
      if (pose.paw) move(paw, pose.paw)
      if (pose.other) move(second, pose.other)
      face.rotation.x += weight * (pose.pitch ?? 0)
      face.rotation.y += weight * sign * (pose.yaw ?? 0)
      face.rotation.z += weight * sign * (pose.tilt ?? 0)
      face.position.y += weight * (pose.bounce ?? 0)
    }
    bend(lead, smooth)
    bend(other, 0)
    if (animate && (following || current || pose || seat.speaking || (active ? u < 1 : u > 0)))
      invalidate()
  })
  const look = seat.look ?? { ...defaultLook, top: seat.color }
  const skin = isHuman(animal) ? humanColors(animal, look).skin : cream
  const sleeve = look.outfit === 'varsity' ? look.accent : look.top
  return (
    <group ref={body}>
      {standing && !seated && !isHuman(animal) && (
        <Tail animal={animal} look={look} stride={stride} />
      )}
      <Clothes look={look} />
      <Legs stride={stride} look={look} seated={!standing || seated} />
      <group ref={head} position-y={1.48} scale={standing ? 1.18 : 1.05}>
        <Face
          emotion={seat.emote?.kind}
          animal={animal}
          look={look}
          speaking={seat.speaking}
          animate={animate}
        />
      </group>
      <Arm arm={lead} color={sleeve} skin={skin} raised={animate && seat.emote?.kind === 'fuck'} />
      <Arm arm={other} color={sleeve} skin={skin} />
      {seat.name && (
        <Html
          center
          zIndexRange={seat.bubble ? [2, 2] : [1, 1]}
          style={{ pointerEvents: 'none' }}
          calculatePosition={
            tagDesk
              ? (object, camera, size) => {
                  // Move the badge away from the board on either side of the table.
                  const point = object.getWorldPosition(anchor)
                  const front =
                    (point.x - tagDesk.x) * Math.sin(camera.rotation.y) +
                      (point.z - tagDesk.z) * Math.cos(camera.rotation.y) >
                    0
                  point.project(camera)
                  const x = ((1 + point.x) * size.width) / 2
                  const y = ((1 - point.y) * size.height) / 2
                  const edge = Math.min(58, size.width / 2)
                  return [
                    Math.max(edge, Math.min(size.width - edge, x)),
                    y + (front ? 1 : -1) * (1.04 * (camera as T.OrthographicCamera).zoom + 13),
                  ]
                }
              : undefined
          }
          position={
            tagDesk
              ? [0, 1.48, 0]
              : stride
                ? [0, look.hat === 'wizard' ? 4.78 : 4.17, 0]
                : standing
                  ? [0, 1.45, 0]
                  : place.lateral
                    ? [0, 1.65, -1.8]
                    : [0, animal === 'rabbit' ? 3.38 : 2.92, 0]
          }
        >
          <div
            className="name-tag"
            data-avatar={animal}
            data-spectator={'slot' in seat}
            data-side={standing && !stride ? (place.x < 0 ? 'left' : 'right') : undefined}
            data-emote={seat.emote?.kind}
            data-lateral={place.lateral}
            data-speaking={seat.speaking}
            data-active={seat.active}
            data-holding={!!held}
          >
            {'slot' in seat ? (
              <svg width="16" height="16" viewBox="0 0 24 24" role="img" aria-label={seat.badge}>
                <path
                  d="M2 12 Q12 -3 22 12 Q12 27 2 12Z"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                />
                <circle cx="12" cy="12" r="3.5" fill="currentColor" />
              </svg>
            ) : (
              <i style={{ background: seat.color }} />
            )}
            <span>{seat.name}</span>
            {seat.bubble && <Speech bubble={seat.bubble} key={seat.bubble.id} />}
            {seat.emote && (
              <b className="avatar-emote" role="img" aria-label={seat.emote.label}>
                <ReactionIcon {...seat.emote} />
                <small>{seat.emote.label}</small>
              </b>
            )}
          </div>
        </Html>
      )}
    </group>
  )
}

function Observer({
  plan,
  person,
  animate,
}: {
  plan: Layout
  person: Spectator
  animate: boolean
}) {
  const place = spectatorPlace(plan, person.slot)
  return (
    <group position={[place.x, place.y, place.z]} rotation-y={place.angle} scale={place.scale}>
      <mesh position-y={-2.54}>
        <cylinderGeometry args={[0.94, 1, 0.16, 24]} />
        <meshStandardMaterial color="#1c3941" />
      </mesh>
      <mesh position-y={-2.455} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.83, 0.91, 24]} />
        <meshBasicMaterial color={person.color} />
      </mesh>
      <Avatar seat={person} place={place} animate={animate} />
    </group>
  )
}

export function Lounge({
  board,
  seats,
  trays,
  spectators,
  locks,
  event,
  drag,
  animate,
}: {
  board: Board
  seats: Seat[]
  trays?: PlayerTray[]
  spectators?: Spectator[]
  locks?: Record<string, number>
  event?: GameEvent
  drag?: { id: string; t: { position: Vec } }
  animate: boolean
}) {
  const plan = layout(board, seats.length)
  return (
    <>
      <Furniture plan={plan} />
      {spectators?.map((person) => (
        <Observer key={person.slot} plan={plan} person={person} animate={animate} />
      ))}
      {seats.map((seat, i) => {
        const place = plan.places[i]
        const held = Object.keys(locks ?? {}).find((id) => locks![id] === i)
        const preview = held
          ? drag?.id === held
            ? drag.t.position
            : seat.grip?.id === held
              ? seat.grip.position
              : undefined
          : undefined
        return (
          <group key={i}>
            <group
              position={[place.x, plan.height, place.z]}
              rotation-y={place.angle}
              scale={place.scale}
            >
              {trays?.[i] && (
                <group position={[0.64, 0.05, 1.4]}>
                  <DiceTray tray={trays[i]} animate={animate} />
                </group>
              )}
              <RoundedBox
                args={[1.97, 2.49, 0.39]}
                position={[0, -0.02, -0.64]}
                radius={0.18}
                smoothness={3}
              >
                <meshStandardMaterial color="#583834" />
              </RoundedBox>
              <RoundedBox
                args={[1.78, 2.23, 0.446]}
                position={[0, -0.04, -0.57]}
                radius={0.21}
                smoothness={3}
              >
                <meshStandardMaterial color={seat.animal ? seat.color : '#584966'} />
              </RoundedBox>
              <RoundedBox
                args={[1.92, 0.46, 1.66]}
                position={[0, -0.9, 0]}
                radius={0.19}
                smoothness={3}
              >
                <meshStandardMaterial color="#795044" />
              </RoundedBox>
              <mesh position-y={-1.77}>
                <cylinderGeometry args={[0.18, 0.31, 1.43, 12]} />
                <meshStandardMaterial color="#48303a" />
              </mesh>
              {seat.animal && (
                <Avatar
                  seat={seat}
                  place={place}
                  held={held}
                  preview={preview}
                  animate={animate}
                  event={event?.player === i ? event : undefined}
                />
              )}
            </group>
            {preview && (
              <mesh
                position={[preview[0], preview[1] + 0.055, preview[2]]}
                rotation-x={-Math.PI / 2}
              >
                <ringGeometry args={[0.42, 0.5, 36]} />
                <meshBasicMaterial color={seat.color} />
              </mesh>
            )}
          </group>
        )
      })}
    </>
  )
}

export function AvatarPreview({
  profile,
  angle,
  focus = 'full',
}: {
  profile: Profile
  angle: number
  focus?: 'full' | 'head' | 'body' | 'feet'
}) {
  const [zoom, center] = {
    full: [1, 0.365],
    head: [1.68, 1.98],
    body: [2.08, 0],
    feet: [2.48, -1.81],
  }[focus]
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 2]}
      camera={{ position: [0, 0.74, 10.54], fov: 36 }}
      gl={{ alpha: true, antialias: true, toneMapping: T.NoToneMapping }}
    >
      <hemisphereLight intensity={1.54} color="#ffffff" groundColor="#ffebf4" />
      <directionalLight position={[3, 5, 6]} intensity={2.12} />
      <directionalLight position={[-4, 2, -4]} color="#ccb8ff" intensity={2} />
      <directionalLight position={[-4, 4, 3]} color="#ffcaad" intensity={0.78} />
      <group rotation-y={angle} scale={zoom} position-y={0.365 - center * zoom}>
        <mesh position-y={-2.666}>
          <cylinderGeometry args={[1.48, 1.4, 0.132, 64]} />
          <meshStandardMaterial color="#332256" />
        </mesh>
        <mesh rotation-x={Math.PI / 2} position-y={-2.59}>
          <torusGeometry args={[1.447, 0.026, 8, 60]} />
          <meshBasicMaterial color="#ffca84" />
        </mesh>
        <mesh position-y={-2.56}>
          <cylinderGeometry args={[1.38, 1.45, 0.26, 48]} />
          <meshStandardMaterial color="#7252bd" />
        </mesh>
        <mesh position-y={-2.415} rotation-x={-Math.PI / 2}>
          <ringGeometry args={[1.21, 1.252, 48]} />
          <meshBasicMaterial color="#dbc8ff" />
        </mesh>
        <Avatar
          seat={{
            ...profile,
            name: '',
            slot: 0,
            badge: '',
            color: defaultLook.top,
            speaking: false,
            active: false,
          }}
          animate={!matchMedia('(prefers-reduced-motion: reduce)').matches}
          place={{ angle: 0, x: 0, z: 0, scale: 1, lateral: false }}
        />
      </group>
      <OrbitControls
        target={[0, 0.365, 0]}
        enablePan={false}
        minDistance={5}
        maxDistance={12}
        minPolarAngle={0.72}
        maxPolarAngle={1.9}
      />
    </Canvas>
  )
}
