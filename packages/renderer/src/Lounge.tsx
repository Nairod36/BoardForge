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
  color: string
  name: string
  animal?: string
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

function Ball({ at, size, color, tilt = 0 }: { at: Vec; size: Vec; color: string; tilt?: number }) {
  return (
    <mesh position={at} scale={size} rotation-z={tilt}>
      <sphereGeometry args={[1, 22, 16]} />
      <meshStandardMaterial color={color} roughness={0.65} />
    </mesh>
  )
}
const ink = '#282535',
  cream = '#fff4d9'
const fur: Record<string, string> = {
  fox: '#ed823c',
  panda: '#faf4e9',
  rabbit: '#ffe5eb',
  cat: '#ffbd54',
  bear: '#bf7443',
  koala: '#a9b6cc',
}

function Face({ animal }: { animal: string }) {
  const panda = animal === 'panda',
    long = animal === 'rabbit',
    koala = animal === 'koala'
  const pointed = animal === 'cat' || animal === 'fox'
  const coat = fur[animal]
  return (
    <>
      {[-1, 1].map((s) => (
        <group
          key={s}
          position={[s * (koala ? 0.74 : long ? 0.38 : 0.61), long ? 0.85 : 0.55, 0]}
          rotation-z={-s * (long ? 0.16 : 0.44)}
        >
          {pointed ? (
            <>
              <mesh>
                <coneGeometry args={[0.394, 0.9, 12]} />
                <meshStandardMaterial color={coat} />
              </mesh>
              <mesh position={[0, 0.005, 0.14]}>
                <coneGeometry args={[0.23, 0.56, 10]} />
                <meshStandardMaterial color="#ffb39c" />
              </mesh>
            </>
          ) : (
            <>
              <Ball
                at={[0, 0, 0]}
                size={long ? [0.23, 0.65, 0.19] : koala ? [0.42, 0.42, 0.26] : [0.316, 0.32, 0.219]}
                color={panda ? ink : coat}
              />
              <Ball
                at={[0, 0, 0.105]}
                size={long ? [0.135, 0.53, 0.115] : [0.22, 0.22, 0.14]}
                color={panda ? '#524453' : koala ? cream : '#ffa9ad'}
              />
            </>
          )}
        </group>
      ))}
      <Ball at={[0, 0, 0]} size={[0.91, 0.791, 0.78]} color={coat} />
      {[-1, 1].map((s) => (
        <group key={s}>
          {panda && (
            <Ball
              at={[0.374 * s, 0.062, 0.64]}
              size={[0.238, 0.28, 0.115]}
              tilt={s * 0.48}
              color={ink}
            />
          )}
          <Ball at={[0.336 * s, 0.084, 0.718]} size={[0.089, 0.121, 0.063]} color="#171626" />
          <Ball
            at={[0.336 * s - 0.019, 0.133, 0.773]}
            size={[0.032, 0.033, 0.019]}
            color="#ffffff"
          />
          <Ball at={[0.532 * s, -0.104, 0.621]} size={[0.123, 0.062, 0.035]} color="#fb9994" />
          <Ball at={[0.134 * s, -0.172, 0.695]} size={[0.234, 0.18, 0.159]} color={cream} />
        </group>
      ))}
      <Ball
        at={[0, -0.063, 0.837]}
        size={koala ? [0.15, 0.188, 0.084] : [0.106, 0.073, 0.061]}
        color={ink}
      />
    </>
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

function Arm({ arm, color }: { arm: Limb; color: string }) {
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
        <Ball at={[0, 0, 0]} size={[0.235, 0.213, 0.265]} color={cream} />
        <Ball at={[-sign * 0.183, -0.016, 0.075]} size={[0.11, 0.13, 0.15]} color={cream} />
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

function Avatar({
  seat,
  place,
  held,
  preview,
  event,
  animate,
}: {
  seat: Seat | Spectator
  place: Layout['places'][number]
  held?: string
  preview?: Vec
  event?: GameEvent
  animate: boolean
}) {
  const body = useRef<T.Group>(null),
    head = useRef<T.Group>(null)
  const initial = useRef(event?.revision)
  const action = useRef<{ until: number; id?: string }>({ until: 0 })
  const { angle } = place
  const sign = angle > 0 ? -1 : 1
  const standing = 'slot' in seat
  const lead = useArm(sign, standing)
  const other = useArm(-sign, standing)
  const { rest } = lead
  const motion = useRef({ extension: 0, target: rest.clone() })
  const animal = seat.animal!
  useLayoutEffect(() => {
    if (!animate) action.current = { until: 0 }
    if (!event || event.revision === initial.current) return
    initial.current = event.revision
    if (animate)
      action.current = {
        until: performance.now() + (event.type === 'roll' ? 1050 : 715),
        id: event.pieceId,
      }
  }, [event, animate])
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
      const goal = new T.Vector3(0.73 * sign, 1.61, 1.13)
      if (obj) {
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
    paw.rotation.x = -0.65 * smooth
    const second = other.hand.current!
    second.position.copy(other.rest)
    second.rotation.x = 0
    const face = head.current!
    face.position.y = 1.48 + (seat.speaking && animate ? 0.041 * Math.sin(now * 0.018) : 0)
    face.position.z = 0.26 * smooth
    const gaze = Math.abs(angle) === Math.PI / 2 ? sign * 0.77 : 0
    face.rotation.set(0.025 + 0.28 * smooth, gaze * (1 - 0.81 * smooth), 0)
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
  return (
    <group ref={body}>
      <Ball at={[0, 0.052, 0]} size={[0.78, 0.974, 0.617]} color={seat.color} />
      <Ball at={[0, 0.597, 0]} size={[0.84, 0.24, 0.721]} color={seat.color} />
      <Ball at={[0, 0.55, 0.707]} size={[0.118, 0.116, 0.043]} color="#ffd282" />
      <group ref={head} position-y={1.48}>
        <Face animal={animal} />
      </group>
      <Arm arm={lead} color={seat.color} />
      <Arm arm={other} color={seat.color} />
      <Html
        center
        zIndexRange={[1, 1]}
        style={{ pointerEvents: 'none' }}
        position={
          standing
            ? [0, 1.45, 0]
            : place.lateral
              ? [0, 1.65, -1.8]
              : [0, animal === 'rabbit' ? 3.38 : 2.92, 0]
        }
      >
        <div
          className="name-tag"
          data-spectator={standing}
          data-side={standing ? (place.x < 0 ? 'left' : 'right') : undefined}
          data-emote={seat.emote?.kind}
          data-lateral={place.lateral}
          data-speaking={seat.speaking}
          data-active={seat.active}
          data-holding={!!held}
        >
          {standing ? (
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
          {seat.emote && (
            <b className="avatar-emote" role="img" aria-label={seat.emote.label}>
              {seat.emote.icon}
            </b>
          )}
        </div>
      </Html>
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
      {[-1, 1].map((side) => (
        <group key={side} position-x={side * 0.32}>
          <mesh position-y={-1.43}>
            <cylinderGeometry args={[0.27, 0.22, 1.55, 12]} />
            <meshStandardMaterial color="#414055" />
          </mesh>
          <Ball at={[0, -2.22, 0.12]} size={[0.31, 0.24, 0.45]} color={cream} />
        </group>
      ))}
      <Avatar seat={person} place={place} animate={animate} />
    </group>
  )
}

export function Lounge({
  board,
  seats,
  spectators,
  locks,
  event,
  drag,
  animate,
}: {
  board: Board
  seats: Seat[]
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
