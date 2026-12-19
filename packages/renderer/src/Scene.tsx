import { TerrainBody } from './TerrainBody'
import { DiceRails } from './DiceRails'
import { bindBoardZoom } from './boardZoom'
import { kitGeometry, useModel } from './kits'
import { Suspense } from 'react'
import { Lounge, layout, type Seat, type Spectator } from './Lounge'
import { CardFace } from './CardFace'
import { MeasureOverlay } from './MeasureOverlay'
import type { Measure } from '@tableverse/shared'
import { Pulse, UnitMark } from './Effects'
import type { GameEvent } from '@tableverse/game-schema'
import { Canvas, useThree } from '@react-three/fiber'
import { Grid, Line, Html } from '@react-three/drei'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Board, Entity, Kind, Vec } from '@tableverse/game-schema'
import { cell, dimensions, place, round, gradient, rise, surfaceParts } from '@tableverse/shared'
import { DieRoll } from './DieRoll'
import { meshFromTriangles, mappedUV, pixelTexture } from './imports'
import { model } from './models'

function isHistoryShortcut(e: KeyboardEvent) {
  return (e.ctrlKey || e.metaKey) && ['z', 'y'].includes(e.key.toLowerCase())
}
export type Tool = 'select' | 'move' | 'rotate' | 'scale' | 'paint' | 'path'
type Transform = Entity['components']['Transform']
type Badge = { text: string; icons: string }
export type SceneProps = {
  moveTogether?: (id: string, t: Transform) => Map<string, Transform>
  onBounds?: (id: string, bounds: { min: Vec; max: Vec }) => void
  align?: (id: string, t: Transform) => Transform
  handles?: {
    point: Vec
    name: string
    drag: (p: Vec, done: boolean) => void
    cancel: () => void
  }[]

  tactical?: {
    hover: (p: Vec) => void
    select: (id: string, p: Vec, multi: boolean) => void
    drag?: (from: Vec, to: Vec, done: boolean) => void
    cancel?: () => void
    terrainEdit?: {
      tracks: NonNullable<Board['tracks']>
      selected: number
      pick?: (index: number) => void
      translate?: (index: number, dx: number, dz: number, done: boolean) => void
    }
    handles?: {
      point: Vec
      name: string
      label?: string
      vertical?: boolean
      drag: (p: Vec, done: boolean) => void
    }[]
    paths?: Vec[][]
    objectives?: { point: Vec; color: string; name: string; points: number }[]
    badges?: Record<string, Badge>
    marble?: { point: Vec; radius: number }
    cells?: Vec[]
    terrainSelection?: number[]
    cellColors?: string[]
    volume?: { point: Vec; size: Vec; yaw: number; round: boolean }
  }
  tray?: number
  measure?: Measure
  onMeasure?: (v?: Measure) => void
  animate?: boolean
  event?: GameEvent
  destinations?: Vec[]
  targets?: string[]
  onDestination?: (p: Vec) => void
  roll?: { id: string; revision: number }
  board: Board
  entities: Entity[]
  selection: string[]
  tool: Tool
  snap: boolean
  grid: boolean
  onBox: (ids: string[]) => void
  orthographic: boolean
  path: Vec[]
  onPick: (id: string, shift: boolean) => void
  onTransform: (id: string, t: Transform) => void
  onDrop: (kind: Kind, p: Vec) => void
  onPaint: (p: Vec) => void
  onMenu: (x: number, y: number, id: string) => void
  onView: (angle: number, zoom: number) => void
  command: { name: string }
  playing: boolean
  grips?: Record<number, { id: string; position: Vec }>
  trays?: import('@tableverse/game-schema').PlayerTray[]
  seats?: Seat[]
  spectators?: Spectator[]
  onHold?: (id: string, release: boolean, position?: Vec) => void
  locks?: Record<string, number>
  viewer?: number
  master?: boolean
  online?: boolean
  canMove: boolean
}
function TerrainSelection({ board, indices }: { board: Board; indices: number[] }) {
  const positions = useMemo(() => {
    const vertices: number[] = []
    for (const n of indices) {
      const i = n % board.cols,
        j = Math.floor(n / board.cols)
      const [x, y, z] = cell(board, i, j)
      for (const face of surfaceParts(board, gradient(board, i, j), 0.9)) {
        for (let k = 1; k + 1 < face.length; k++) {
          for (const [u, h, v] of [face[0], face[k], face[k + 1]])
            vertices.push(x + u, y + h + 0.009, z + v)
        }
      }
    }
    return new Float32Array(vertices)
  }, [board, indices])
  return (
    <mesh raycast={() => {}}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <meshBasicMaterial color="#fac96e" transparent opacity={0.5} depthWrite={false} />
    </mesh>
  )
}

function terrain(b: Board, grid: boolean) {
  const tiles: T.BufferGeometry[] = []
  const decorated = Object.keys(b.terrain).length > 0
  const hex = b.grid === 'hex',
    r = b.cellSize,
    s = grid ? 0.978 : 1.001
  function add(g: T.BufferGeometry, color: string, p: Vec) {
    const geom = g.index ? g.toNonIndexed() : g
    if (g !== geom) g.dispose()
    geom.translate(...p)
    geom.deleteAttribute('uv')
    const data = new Float32Array(geom.attributes.position.count * 3)
    const tint = new T.Color(color)
    for (let i = 0; i < data.length; i += 3) tint.toArray(data, i)
    geom.setAttribute('color', new T.BufferAttribute(data, 3))
    tiles.push(geom)
  }
  for (let i = 0; i < b.cols; i++)
    for (let j = 0; j < b.rows; j++) {
      const [x, h, z] = cell(b, i, j),
        c = b.terrain[i + ',' + j]?.color ?? b.color
      const slope = gradient(b, i, j)
      const layer = (y: number, height: number, scale: number, color: string, solid = false) => {
        if (slope.split) {
          const positions: number[] = []
          const faces = surfaceParts(b, slope, s * scale)
          for (const face of faces) {
            const top = face.map(([u, h, v]) => [u, h, v])
            const bottom = face.map(([u, h, v]) => [u, (solid ? 0 : h) - height, v])
            for (let k = 1; k + 1 < face.length; k++) {
              positions.push(
                ...top[0],
                ...top[k],
                ...top[k + 1],
                ...bottom[0],
                ...bottom[k + 1],
                ...bottom[k],
              )
            }
            const onFold = ([u, , v]: Vec) =>
              Math.abs(u * slope.x + v * slope.z - slope.fold) < 1e-9
            for (let k = 0; k < face.length; k++) {
              const next = (k + 1) % face.length
              if (faces.length === 2 && onFold(face[k]) && onFold(face[next])) continue
              positions.push(
                ...top[k],
                ...bottom[k],
                ...bottom[next],
                ...top[k],
                ...bottom[next],
                ...top[next],
              )
            }
          }
          const mesh = new T.BufferGeometry()
          mesh.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
          mesh.computeVertexNormals()
          add(mesh, color, [x, y, z])
          return
        }
        const size = r * s * scale,
          rad = size / Math.sqrt(3)
        const g = hex
          ? new T.CylinderGeometry(rad, rad, height, 6)
          : new T.BoxGeometry(size, height, size)
        if (slope.x || slope.z) {
          const a = g.attributes.position
          for (let n = 0; n < a.count; n++) {
            if (solid && a.getY(n) < 0) continue
            a.setY(n, a.getY(n) + a.getX(n) * slope.x + a.getZ(n) * slope.z)
          }
          g.computeVertexNormals()
        }
        add(g, color, [x, y - height / 2, z])
      }
      layer(h - 0.065, b.thickness + h - 0.065, 1, '#775442', true)
      layer(h - 0.038, 0.084, 1, new T.Color(c).multiplyScalar(0.6).getStyle())
      layer(h, 0.044, grid ? 0.994 : 1, c)
      if (decorated && b.grid === 'hex') {
        const water = new T.Color(c).b > new T.Color(c).g
        for (let n = 0; n < 3; n++) {
          const a = 7 * i + j * 4 + n * 2.1
          const pos: Vec = [x + Math.sin(a) * 0.31 * r, h + 0.005, z + Math.cos(a) * 0.31 * r]
          pos[1] += rise(slope, pos[0] - x, pos[2] - z)
          if (water) add(new T.BoxGeometry(0.093 * r, 0.011, 0.022 * r), '#96dddf', pos)
          else if (h > 0.12)
            add(new T.ConeGeometry(0.031 * r, 0.083 * r, 4), n === 2 ? '#d1db78' : '#669554', pos)
        }
      }
    }
  const g = mergeGeometries(tiles)
  tiles.forEach((t) => t.dispose())
  return g
}
function Table({ b, grid, wide }: { b: Board; grid: boolean; wide: boolean }) {
  const [w, d] = dimensions(b),
    t = b.thickness
  const surface = useMemo(() => terrain(b, grid && b.grid !== 'none'), [b, grid])
  const plinth = useMemo(() => new RoundedBoxGeometry(w + 0.38, 0.27, d + 0.38, 3, 0.103), [w, d])
  useEffect(() => () => surface.dispose(), [surface])
  useEffect(() => () => plinth.dispose(), [plinth])
  return (
    <>
      {!wide && (
        <Grid
          position={[0, -t - 0.51, 0]}
          args={[200, 200]}
          cellSize={1}
          sectionSize={5}
          cellThickness={0.65}
          sectionThickness={0.86}
          fadeDistance={55}
          fadeStrength={1.45}
          cellColor="#404153"
          sectionColor="#49495f"
          infiniteGrid
        />
      )}
      {[-1, 1].flatMap((a) =>
        [-1, 1].map((c) => (
          <group key={a + ',' + c} position={[a * (w / 2 - 0.07), -t + 0.013, c * (d / 2 - 0.065)]}>
            <mesh>
              <cylinderGeometry args={[0.12, 0.143, 0.075, 8]} />
              <meshStandardMaterial color="#d2a063" metalness={0.31} />
            </mesh>
            <mesh position={[0, 0.04, 0]}>
              <cylinderGeometry args={[0.04, 0.045, 0.02, 6]} />
              <meshStandardMaterial color="#644231" />
            </mesh>
          </group>
        )),
      )}
      <mesh geometry={plinth} position={[0, -t - 0.241, 0]} receiveShadow>
        <meshStandardMaterial color="#543833" />
      </mesh>
      <mesh position={[0, -t - 0.127, 0]}>
        <boxGeometry args={[w + 0.29, 0.05, d + 0.29]} />
        <meshStandardMaterial color="#d69752" metalness={0.5} />
      </mesh>
      <mesh position={[0, -t - 0.058, 0]} receiveShadow>
        <boxGeometry args={[w + 0.24, 0.116, d + 0.24]} />
        <meshStandardMaterial color="#52392c" />
      </mesh>
      <mesh userData={{ terrain: true }} geometry={surface} castShadow receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.88} />
      </mesh>
    </>
  )
}
function Axis({ color, rot, axis }: { color: string; rot: Vec; axis: string }) {
  return (
    <group rotation={rot}>
      <mesh position={[0, 0.58, 0]} renderOrder={10} userData={{ axis }}>
        <cylinderGeometry args={[0.019, 0.019, 1.16, 10]} />
        <meshBasicMaterial color={color} transparent depthTest={false} />
      </mesh>
      <mesh position={[0, 1.22, 0]} renderOrder={11} userData={{ axis }}>
        <coneGeometry args={[0.077, 0.213, 12]} />
        <meshBasicMaterial color={color} transparent depthTest={false} />
      </mesh>
    </group>
  )
}
function Axes() {
  return (
    <group position={[0, 0.29, 0]}>
      <Axis color="#ff526b" axis="x" rot={[0, 0, -Math.PI / 2]} />
      <Axis color="#61dc95" axis="y" rot={[0, 0, 0]} />
      <Axis color="#5096ff" axis="z" rot={[Math.PI / 2, 0, 0]} />
    </group>
  )
}

const shadeData = new Uint8Array(64 * 64 * 4)
for (let i = 0; i < 64 * 64; i++) {
  const distance = Math.hypot((i % 64) - 31.5, Math.floor(i / 64) - 31.5) / 32
  shadeData[4 * i + 3] = Math.round(170 * Math.max(0, 1 - distance ** 1.38) ** 2)
}
const shadow = new T.DataTexture(shadeData, 64, 64)
shadow.magFilter = T.LinearFilter
shadow.needsUpdate = true
// Reuse one outline for all members. Its parent mesh supplies the actual
// rotation and scale, including for off-centre imported models.
const outline = new T.EdgesGeometry(new T.BoxGeometry())
function Piece({
  e,
  onBounds,
  deckSize = e.components.Deck?.cards.length,
  selected,
  multiple,
  tool,
  preview,
  grip,
  roll,
  interpolate,
  playing,
  animate,
  target,
  hit,
  path,
  route,
  badge,
}: {
  onBounds?: SceneProps['onBounds']
  route?: Vec[]
  badge?: Badge
  playing: boolean
  animate: boolean
  target: boolean
  hit?: number
  deckSize?: number
  path: Vec[]
  e: Entity
  selected: boolean
  multiple: boolean
  tool: Tool
  grip?: Vec
  preview?: Transform
  interpolate?: boolean
  roll?: number
}) {
  const moving = useRef<T.Group>(null)
  const invalidate = useThree((state) => state.invalidate)
  const { Mesh: m, Dice: d, Card: c } = e.components
  const t =
    preview ?? (grip ? { ...e.components.Transform, position: grip } : e.components.Transform)
  const root = useRef<T.Group>(null)
  const [x, y, z] = t.position
  const previousFace = useRef(c?.faceUp)
  const previousCards = useRef(deckSize)
  const pulseGroup = useRef<T.Group>(null)
  useLayoutEffect(() => {
    const group = pulseGroup.current!
    const flip = !!c && c.faceUp !== previousFace.current
    const draw = deckSize !== undefined && (previousCards.current ?? 0) > deckSize
    previousFace.current = c?.faceUp
    previousCards.current = deckSize
    if (!animate || !(flip || draw || hit)) return
    let frame = 0
    const start = performance.now()
    const step = (now: number) => {
      const u = Math.max(0, Math.min(1, (now - start - (hit ? 340 : 0)) / 440))
      const arc = 4 * u * (1 - u)
      if (flip) {
        group.rotation.z = (1 - u) * Math.PI * 2
        group.position.y = 0.51 * arc
      } else if (draw) {
        group.position.y = 0.16 * arc
        group.rotation.y = 0.38 * Math.sin(2 * u * Math.PI)
      } else {
        group.rotation.z = Math.sin(5 * u * Math.PI) * 0.185 * (1 - u)
        group.position.y = 0.128 * arc
      }
      invalidate()
      if (u < 1) frame = requestAnimationFrame(step)
    }
    step(start)
    return () => {
      cancelAnimationFrame(frame)
      group.position.set(0, 0, 0)
      group.rotation.set(0, 0, 0)
    }
  }, [c?.faceUp, deckSize, animate, hit, invalidate])
  const last = useRef<Vec>([x, y, z])
  useLayoutEffect(() => {
    const group = root.current!
    let frame = 0
    const from = last.current
    const start = performance.now()
    const waypoints: Vec[] = [from]
    if (animate && !grip && e.components.CustomProperties?.runner && path.length) {
      const idx = ([a, , b]: Vec) => path.findIndex(([i, , j]) => Math.hypot(a - i, b - j) < 0.38)
      const before = idx(from),
        after = idx([x, y, z])
      if (before >= 0 && after >= 0) {
        const dir = Math.sign(after - before)
        for (let j = before + dir; j !== after; j += dir) {
          const [wx, wy, wz] = path[j]
          waypoints.push([wx + x - path[after][0], wy, wz + z - path[after][2]])
        }
      }
    }
    if (route && animate && route.at(-1)?.every((v, i) => v === t.position[i]))
      waypoints.push(...route.slice(1, -1))
    waypoints.push([x, y, z])
    const count = waypoints.length - 1
    function motion(now: number) {
      // RAF timestamps refer to the start of the frame, which can predate this layout effect.
      const progress = Math.min(
        1,
        Math.max(0, now - start) / (grip ? 105 : animate ? Math.min(1650, 260 * count + 95) : 145),
      )
      const segment = Math.min(count - 1, Math.floor(progress * count))
      const u = progress * count - segment,
        a = waypoints[segment],
        b = waypoints[segment + 1]
      const t = animate && !grip ? u * u * (3 - 2 * u) : 1 - (1 - u) ** 3
      group.position.set(
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t,
        a[2] + (b[2] - a[2]) * t,
      )
      if (animate && !grip && !route) moving.current!.position.y = 0.27 * 4 * u * (1 - u)
      last.current = group.position.toArray()
      invalidate()
      if (progress < 1) frame = requestAnimationFrame(motion)
    }
    if ((animate || interpolate) && !preview && from.some((v, i) => v !== t.position[i]))
      motion(start)
    else {
      group.position.set(x, y, z)
      last.current = [x, y, z]
      invalidate()
    }
    const piece = moving.current!
    return () => {
      cancelAnimationFrame(frame)
      piece.position.y = 0
    }
  }, [animate, interpolate, x, y, z, !!preview, !!grip, invalidate])
  const texture = useMemo(() => (m.texture ? pixelTexture(m.texture) : undefined), [m.texture])
  useEffect(() => () => texture?.dispose(), [texture])
  const packed = useModel(m.kit)
  const geo = useMemo(() => {
    const geometry = packed
      ? kitGeometry(packed, m.color)
      : m.triangles
        ? meshFromTriangles(m.triangles, m.color)
        : model(m.kind, m.color, d?.value, d?.sides, c?.faceUp)
    return texture ? mappedUV(geometry) : geometry
  }, [packed, m.kind, m.color, m.triangles, d?.value, d?.sides, c?.faceUp, texture])
  useLayoutEffect(() => {
    if (!onBounds) return
    if (!geo.boundingBox) geo.computeBoundingBox()
    const bounds = geo.boundingBox!
    onBounds(e.id, { min: bounds.min.toArray(), max: bounds.max.toArray() })
  }, [geo, onBounds, e.id])
  useEffect(() => () => geo.dispose(), [geo])
  const frame =
    selected && multiple
      ? (geo.boundingBox ?? (geo.computeBoundingBox(), geo.boundingBox!))
      : undefined
  const mesh = (
    <mesh
      rotation={
        d && playing
          ? [0, T.MathUtils.degToRad(t.rotation[1]), 0]
          : (t.rotation.map(T.MathUtils.degToRad) as Vec)
      }
      scale={t.scale}
      name={'piece:' + e.id}
      userData={{ id: e.id }}
      castShadow
      receiveShadow
      geometry={geo}
    >
      <meshStandardMaterial
        vertexColors
        emissive={frame ? '#35214c' : '#000000'}
        map={texture ?? null}
        side={m.triangles ? T.DoubleSide : T.FrontSide}
        alphaTest={texture ? 0.1 : 0}
        roughness={m.material === 'matte' ? 0.97 : 0.46}
        metalness={m.material === 'metal' ? 0.6 : 0.06}
        transparent={m.opacity < 1}
        opacity={m.opacity}
      />
      {frame && (
        <lineSegments
          geometry={outline}
          position={frame.getCenter(new T.Vector3())}
          scale={frame.getSize(new T.Vector3()).multiplyScalar(1.015)}
          renderOrder={4}
        >
          <lineBasicMaterial color="#c8a5ff" transparent opacity={0.96} depthWrite={false} />
        </lineSegments>
      )}
      {c?.faceUp && <CardFace card={c.data} role={c.role} />}
    </mesh>
  )
  const size = Math.max(t.scale[0], t.scale[2])
  return (
    <group ref={root}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.014, 0]}>
        <planeGeometry args={[1.63 * size, 1.63 * size]} />
        <meshBasicMaterial map={shadow} transparent depthWrite={false} opacity={0.8} />
      </mesh>
      {playing && e.components.Unit && (
        <UnitMark
          unit={e.components.Unit}
          target={target}
          color={m.color}
          height={
            (geo.boundingBox ?? (geo.computeBoundingBox(), geo.boundingBox!)).max.y * t.scale[1]
          }
        />
      )}
      {badge && (
        <Html
          center
          position={[
            0,
            (geo.boundingBox ?? (geo.computeBoundingBox(), geo.boundingBox!)).max.y * t.scale[1] +
              0.49,
            0,
          ]}
          zIndexRange={[6, 2]}
        >
          <span className="as-badge" title={badge.text} role="img" aria-label={badge.text}>
            {badge.icons}
          </span>
        </Html>
      )}
      <group ref={moving}>
        <group ref={pulseGroup}>
          {d && playing ? (
            <DieRoll dice={d} transform={t} geometry={geo} roll={roll} animate={animate}>
              {mesh}
            </DieRoll>
          ) : (
            mesh
          )}
        </group>
      </group>
      {selected && !multiple && (
        <>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.036, 0]}>
            <ringGeometry args={[0.47 * size, 0.53 * size, 64]} />
            <meshBasicMaterial color="#eee0ff" side={T.DoubleSide} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
            <ringGeometry args={[0.413 * size, 0.585 * size, 64]} />
            <meshBasicMaterial color="#9e5cff" transparent opacity={0.85} />
          </mesh>
          {tool === 'move' && !e.locked && <Axes />}
        </>
      )}
    </group>
  )
}
function World({ props, latest }: { props: SceneProps; latest: { current: SceneProps } }) {
  const { camera, gl, size, invalidate, scene } = useThree()
  const controls = useMemo(() => new OrbitControls(camera, gl.domElement), [camera, gl])
  const [insertion, setInsertion] = useState<Vec>()
  const [drag, setDrag] = useState<{ id: string; t: Transform }>()
  const [boardWidth, boardDepth] = dimensions(props.board)
  const width = boardWidth
  const depth = boardDepth + (!props.seats && props.trays?.length ? 1.8 : 0)
  const distance = useRef(15)
  const baseZoom = useRef(1)
  const command = props.command
  const count = props.seats?.length ?? 0
  const audience = !!props.spectators?.length
  const cards = props.entities.some((e) => e.components.Card?.role)
  const height = props.board.thickness
  const lastWide = useRef(false)
  const lastAudience = useRef({ audience, command })
  useLayoutEffect(() => {
    const orthographic = camera instanceof T.OrthographicCamera
    const aspect = size.width / size.height
    const iso = command.name === 'iso'
    const top = command.name === 'top'
    const plan = layout(props.board, count)
    const fit = count
      ? Math.max(
          (plan.width + (audience ? 16 : 4.9) * plan.unit) / aspect,
          (plan.depth + (audience || count >= 7 ? 3.8 : count >= 3 ? 2.5 : 0) * plan.unit) * 0.65 +
            5.55 * plan.unit,
        )
      : top
        ? Math.max((width + 0.5) / aspect, depth + 0.5)
        : iso
          ? Math.max(((width + depth) * 0.71) / aspect, (width + depth) * 0.42 + 1.2)
          : Math.max(
              (width * 0.94 + depth * 0.39 + 0.8) / aspect,
              (width * 0.36 + depth * 0.94) * 0.84 + 1.42,
            )
    const previousDistance = distance.current
    const previousZoom = baseZoom.current
    distance.current = (fit / (2 * Math.tan((32 * Math.PI) / 360))) * 1.13
    baseZoom.current = size.height / (fit * 1.13)
    controls.minZoom = baseZoom.current * 0.16
    controls.maxZoom = baseZoom.current * 12
    const name = command.name
    controls.minDistance = Math.min(2, distance.current / 2)
    controls.maxDistance = distance.current * 6.25
    camera.far = Math.max(400, controls.maxDistance * 1.6)
    camera.updateProjectionMatrix()
    const transition = lastWide.current !== !!count && latest.current.animate && !orthographic
    lastWide.current = !!count
    const previous = lastAudience.current
    lastAudience.current = { audience, command }
    if (count && previous.audience !== audience && previous.command === command) {
      // Keep the current orbit and pan. Only reframe a camera still at its default zoom.
      if (orthographic) {
        if (Math.abs(camera.zoom - previousZoom) < 0.001) camera.zoom = baseZoom.current
        camera.updateProjectionMatrix()
      } else if (Math.abs(controls.getDistance() - previousDistance) < 0.001) {
        camera.position.sub(controls.target).setLength(distance.current).add(controls.target)
      }
    } else if (['zoomIn', 'zoomOut'].includes(name)) {
      if (orthographic) {
        camera.zoom = T.MathUtils.clamp(
          camera.zoom * (name === 'zoomIn' ? 1.22 : 0.82),
          controls.minZoom,
          controls.maxZoom,
        )
        camera.updateProjectionMatrix()
      } else
        camera.position
          .sub(controls.target)
          .multiplyScalar(name === 'zoomIn' ? 0.82 : 1.22)
          .add(controls.target)
    } else if (name === 'focus') {
      // Frame the entire selection, including scaled or off-centre imports.
      const ids = new Set(latest.current.selection)
      const bounds = new T.Box3()
      scene.traverse((node) => {
        if (node instanceof T.Mesh && ids.has(node.userData.id)) {
          node.updateWorldMatrix(true, false)
          if (!node.geometry.boundingBox) node.geometry.computeBoundingBox()
          bounds.union(node.geometry.boundingBox.clone().applyMatrix4(node.matrixWorld))
        }
      })
      if (!bounds.isEmpty()) {
        const { center, radius } = bounds.getBoundingSphere(new T.Sphere())
        const span = Math.max(0.5, 2.6 * radius) / Math.min(1, aspect)
        camera.position.sub(controls.target)
        controls.target.copy(center)
        if (orthographic) {
          camera.zoom = T.MathUtils.clamp(size.height / span, controls.minZoom, controls.maxZoom)
          camera.updateProjectionMatrix()
        } else camera.position.setLength(span / (2 * Math.tan((16 * Math.PI) / 180)))
        camera.position.add(center)
      }
    } else {
      if (orthographic) {
        camera.zoom = baseZoom.current
        camera.updateProjectionMatrix()
      }
      const before = camera.position.clone(),
        priorTarget = controls.target.clone()
      controls.target.set(0, count ? plan.height - 0.17 * plan.unit : -0.05, 0)
      const dir = count
        ? [0.12, 0.83, 1]
        : name === 'top'
          ? [0, 1, 0.001]
          : name === 'iso'
            ? [1, 1, 1]
            : cards
              ? [0, 2.6, 1]
              : [0.39, 1.03, 1]
      camera.position
        .set(...(dir as Vec))
        .normalize()
        .multiplyScalar(distance.current)
        .add(controls.target)
      controls.saveState()
      if (transition) {
        const goal = camera.position.clone(),
          target = controls.target.clone()
        const start = performance.now()
        let frame = 0
        const step = (now: number) => {
          const t = T.MathUtils.smoothstep(now - start, 0, 440)
          camera.position.lerpVectors(before, goal, t)
          controls.target.lerpVectors(priorTarget, target, t)
          controls.update()
          invalidate()
          if (t < 1) frame = requestAnimationFrame(step)
        }
        const stop = () => cancelAnimationFrame(frame)
        controls.addEventListener('start', stop)
        step(start)
        return () => {
          stop()
          controls.removeEventListener('start', stop)
        }
      }
    }
    controls.update()
    invalidate()
    latest.current.onView(
      controls.getAzimuthalAngle(),
      Math.round(
        camera instanceof T.OrthographicCamera
          ? (100 * camera.zoom) / baseZoom.current
          : (100 * distance.current) / controls.getDistance(),
      ),
    )
  }, [
    command,
    count,
    audience,
    cards,
    height,
    width,
    depth,
    size.width,
    size.height,
    controls,
    camera,
    invalidate,
  ])
  useEffect(() => {
    controls.mouseButtons = { LEFT: null, MIDDLE: T.MOUSE.PAN, RIGHT: T.MOUSE.ROTATE }
    controls.touches = { ONE: null, TWO: T.TOUCH.DOLLY_ROTATE }
    controls.maxPolarAngle = 1.475
    const update = () => {
      invalidate()
      latest.current.onView(
        controls.getAzimuthalAngle(),
        Math.round(
          camera instanceof T.OrthographicCamera
            ? (100 * camera.zoom) / baseZoom.current
            : (100 * distance.current) / controls.getDistance(),
        ),
      )
    }
    controls.addEventListener('change', update)
    const el = gl.domElement,
      ray = new T.Raycaster()
    const releaseZoom = bindBoardZoom(
      el,
      (factor) => {
        controls.dispatchEvent({ type: 'start' })
        if (camera instanceof T.OrthographicCamera) {
          camera.zoom = T.MathUtils.clamp(camera.zoom * factor, controls.minZoom, controls.maxZoom)
          camera.updateProjectionMatrix()
        } else
          camera.position
            .sub(controls.target)
            .multiplyScalar(1 / factor)
            .add(controls.target)
        controls.update()
        update()
      },
      () => {
        controls.dispatchEvent({ type: 'start' })
        controls.reset()
        update()
      },
    )
    function coords(ev: { clientX: number; clientY: number }) {
      const rect = el.getBoundingClientRect()
      ray.setFromCamera(
        new T.Vector2(
          ((ev.clientX - rect.left) / rect.width) * 2 - 1,
          1 - ((ev.clientY - rect.top) / rect.height) * 2,
        ),
        camera,
      )
    }
    function plane(y = 0) {
      return (
        ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -y), new T.Vector3()) ??
        new T.Vector3()
      )
    }
    const box = document.createElement('div')
    box.className = 'marquee'
    box.style.cssText =
      'pointer-events:none;position:fixed;z-index:5;background:#946cfa26;border:1px solid #bb9dff;display:none'
    document.body.append(box)
    let gesture:
      | {
          x: number
          y: number
          id: string
          pickOnRelease?: boolean
          extend?: string[]
          axis?: string
          start: T.Vector3
          initial?: Transform
          next?: Transform
          previewAt?: number
          button: number
        }
      | undefined
    let measuring: { x: number; y: number; first: Vec; second: boolean } | undefined
    function measurePoint(ev: PointerEvent): Vec | undefined {
      coords(ev)
      const p = latest.current
      const hit = ray
        .intersectObjects(scene.children, true)
        .find(
          (h) =>
            (h.object.userData.terrain &&
              !(
                p.tactical?.terrainEdit &&
                !p.tactical.terrainEdit.pick &&
                h.object.userData.track === p.tactical.terrainEdit.selected
              )) ||
            (p.measure?.snap && h.object.userData.id),
        )
      if (!hit) return
      if (hit.object.userData.id)
        return p.entities.find((e) => e.id === hit.object.userData.id)?.components.Transform
          .position
      const { x, y, z } = hit.point
      return p.measure?.snap && p.board.grid !== 'none' ? place(p.board, x, z, true) : [x, y, z]
    }
    let tap: (() => void) | undefined
    let movingTerrain: { id: number; origin: T.Vector3; x: number; y: number } | undefined
    function moveTerrain(ev: PointerEvent, done: boolean) {
      const drag = movingTerrain
      if (!drag) return
      if (done) movingTerrain = undefined
      if (Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) < 3) {
        if (done) latest.current.tactical?.cancel?.()
        return
      }
      coords(ev)
      const pos = plane(drag.origin.y)
      latest.current.tactical?.terrainEdit?.translate?.(
        drag.id,
        pos.x - drag.origin.x,
        pos.z - drag.origin.z,
        done,
      )
    }
    let brush: Vec | undefined
    function down(ev: PointerEvent) {
      if (ev.button === 1) return
      if (!ev.isPrimary) {
        cancel()
        return
      }
      // A second finger switches the interaction to navigation. Do not paint,
      // stack, place or play a piece on the first finger of a pinch.
      const act = (fn: () => void) => {
        if (ev.pointerType === 'touch') tap = fn
        else fn()
      }
      const state = latest.current.measure
      if (state && ev.button === 0) {
        const pos = measurePoint(ev)
        if (!pos) return
        el.setPointerCapture(ev.pointerId)
        const first = state.from && !state.fixed ? state.from : undefined
        measuring = { x: ev.clientX, y: ev.clientY, first: first ?? pos, second: !!first }
        latest.current.onMeasure?.({
          ...state,
          from: first ?? pos,
          to: first ? pos : undefined,
          fixed: !!first,
        })
        return
      }
      coords(ev)
      const p = latest.current,
        hit = ray
          .intersectObjects(scene.children, true)
          .find((h) => h.object.userData.axis || h.object.userData.id)
      if (ev.button === 0 && p.tactical) {
        const edit = p.tactical.terrainEdit
        if (edit?.pick) {
          const hit = ray
            .intersectObjects(scene.children, true)
            .find((h) => h.object.userData.terrain)
          const id = hit?.object.userData.track
          if (hit && typeof id === 'number') {
            edit.pick(id)
            el.setPointerCapture(ev.pointerId)
            movingTerrain = { id, origin: hit.point.clone(), x: ev.clientX, y: ev.clientY }
            return
          }
        }
        const at = measurePoint(ev)
        const id = hit?.object.userData.id ?? ''
        const point = at ?? p.entities.find((e) => e.id === id)?.components.Transform.position
        if (!point) return
        if (p.tactical.drag) {
          brush = point
          el.setPointerCapture(ev.pointerId)
          p.tactical.drag(point, point, false)
        } else act(() => p.tactical?.select(id, point, ev.shiftKey))
        return
      }
      if (ev.button === 0 && p.playing && p.canMove && p.destinations?.length) {
        if (hit && p.targets?.includes(hit.object.userData.id)) {
          act(() => p.onPick(hit.object.userData.id, false))
          return
        }
        const q = plane(),
          dest = p.destinations.find(
            ([x, , z]) => Math.hypot(x - q.x, z - q.z) < p.board.cellSize * 0.45,
          )
        if (dest) {
          act(() => p.onDestination?.(dest))
          return
        }
      }
      const axis = hit?.object.userData.axis
      const id = axis ? p.selection[0] : (hit?.object.userData.id ?? '')
      const e = p.entities.find((e) => e.id === id),
        initial = e?.components.Transform
      gesture = {
        x: ev.clientX,
        y: ev.clientY,
        id,
        axis,
        start: plane(initial?.position[1]),
        initial,
        button: ev.button,
      }
      if (ev.button !== 0) return
      el.setPointerCapture(ev.pointerId)
      if (p.tool === 'paint' || p.tool === 'path') {
        const q = plane()
        act(() => p.onPaint([q.x, 0, q.z]))
        gesture = undefined
        return
      }
      if (!id && !p.playing) {
        gesture.extend = ev.shiftKey ? p.selection : []
        return
      }
      if (!axis) {
        if (p.moveTogether && !ev.shiftKey && p.selection.length > 1 && p.selection.includes(id))
          gesture.pickOnRelease = true
        else p.onPick(id, ev.shiftKey)
      }
      if (
        !e ||
        e.locked ||
        ev.shiftKey ||
        !p.canMove ||
        (p.playing && !p.master && (!e.components.Draggable || !!e.components.Unit)) ||
        (p.locks?.[id] !== undefined && p.locks[id] !== p.viewer)
      )
        gesture = undefined
    }
    function move(ev: PointerEvent) {
      if (movingTerrain) return moveTerrain(ev, false)
      const g = gesture,
        p = latest.current
      if (!p.measure && p.tactical && ev.isPrimary) {
        const point = measurePoint(ev)
        if (point && brush) p.tactical.drag?.(brush, point, false)
        else if (point && !ev.buttons) p.tactical.hover(point)
        return
      }
      if (p.measure && !g && (ev.buttons === 0 || ev.buttons === 1) && ev.isPrimary) {
        const m = p.measure
        const first = measuring?.first ?? (m.fixed ? undefined : m.from)
        if (
          first &&
          (!measuring || Math.hypot(ev.clientX - measuring.x, ev.clientY - measuring.y) > 3)
        ) {
          const pos = measurePoint(ev)
          if (pos) p.onMeasure?.({ ...m, from: first, to: pos, fixed: false })
        }
        return
      }
      if (g?.extend) {
        const x = Math.min(g.x, ev.clientX),
          y = Math.min(g.y, ev.clientY)
        Object.assign(box.style, {
          display: 'block',
          left: x + 'px',
          top: y + 'px',
          width: Math.abs(ev.clientX - g.x) + 'px',
          height: Math.abs(ev.clientY - g.y) + 'px',
        })
        return
      }
      if (!g || !g.initial || g.button !== 0) return
      const dx = ev.clientX - g.x,
        dy = ev.clientY - g.y
      if (Math.hypot(dx, dy) < 3 && !g.next) return
      coords(ev)
      const t = structuredClone(g.initial)
      if (p.tool === 'rotate') t.rotation[1] = round(t.rotation[1] + dx * 1.15)
      else if (p.tool === 'scale')
        t.scale = t.scale.map((x) =>
          round(T.MathUtils.clamp(x * Math.exp((dx - dy) / 150), 0.1, 8)),
        ) as Vec
      else if (g.axis === 'y')
        t.position[1] = round(
          T.MathUtils.clamp(t.position[1] - (dy * controls.getDistance()) / el.clientHeight, 0, 20),
        )
      else {
        const delta = plane(t.position[1]).sub(g.start)
        const [x, , z] = t.position
        t.position = place(
          p.board,
          x + (g.axis === 'z' ? 0 : delta.x),
          z + (g.axis === 'x' ? 0 : delta.z),
          p.snap,
        )
        if (p.align) Object.assign(t, p.align(g.id, t))
      }
      if (!g.next || performance.now() - (g.previewAt ?? 0) >= 80) {
        g.previewAt = performance.now()
        p.onHold?.(g.id, false, t.position)
      }
      g.next = t
      setDrag({ id: g.id, t })
    }
    function cancel() {
      tap = undefined
      if (movingTerrain || brush) latest.current.tactical?.cancel?.()
      movingTerrain = undefined
      brush = undefined
      measuring = undefined
      box.style.display = 'none'
      if (gesture?.next) latest.current.onHold?.(gesture.id, true)
      gesture = undefined
      setDrag(undefined)
    }
    function key(e: KeyboardEvent) {
      if (
        (movingTerrain || brush) &&
        latest.current.tactical?.terrainEdit &&
        isHistoryShortcut(e)
      ) {
        e.preventDefault()
        cancel()
        return
      }
      if (e.key === 'Escape') cancel()
    }
    function up(ev: PointerEvent) {
      if (movingTerrain) return moveTerrain(ev, true)
      if (tap) {
        const fn = tap
        tap = undefined
        fn()
      }
      if (brush) {
        const start = brush
        brush = undefined
        latest.current.tactical?.drag?.(start, measurePoint(ev) ?? start, true)
        return
      }
      if (measuring && ev.button === 0) {
        const p = latest.current
        if (
          p.measure &&
          (measuring.second || Math.hypot(measuring.x - ev.clientX, measuring.y - ev.clientY) > 3)
        ) {
          const to = measurePoint(ev) ?? p.measure.to
          if (to) p.onMeasure?.({ ...p.measure, from: measuring.first, to, fixed: true })
        }
        measuring = undefined
        return
      }
      const g = gesture
      if (g?.extend) {
        const rect = el.getBoundingClientRect(),
          ids = new Set(g.extend)
        for (const e of latest.current.entities) {
          if (e.hidden) continue
          const point = new T.Vector3(...e.components.Transform.position).project(camera)
          const x = rect.left + (rect.width * (point.x + 1)) / 2,
            y = rect.top + (rect.height * (1 - point.y)) / 2
          if (
            Math.abs(point.z) <= 1 &&
            (x - g.x) * (x - ev.clientX) <= 0 &&
            (y - g.y) * (y - ev.clientY) <= 0
          )
            ids.add(e.id)
        }
        latest.current.onBox([...ids])
      }
      if (
        !latest.current.measure &&
        g?.button === 2 &&
        Math.hypot(ev.clientX - g.x, ev.clientY - g.y) < 5
      )
        latest.current.onMenu(ev.clientX, ev.clientY, g.id)
      if (g?.next) latest.current.onTransform(g.id, g.next)
      else if (g?.pickOnRelease) latest.current.onPick(g.id, false)
      cancel()
    }
    function leave() {
      setInsertion(undefined)
    }
    function over(e: DragEvent) {
      e.preventDefault()
      if (latest.current.playing || !e.dataTransfer?.types.includes('application/tableverse'))
        return
      coords(e)
      const q = plane(),
        p = latest.current
      setInsertion(place(p.board, q.x, q.z, p.snap))
    }
    function drop(e: DragEvent) {
      leave()
      e.preventDefault()
      coords(e)
      const q =
          ray.intersectObjects(scene.children, true).find((h) => h.object.userData.terrain)
            ?.point ?? plane(),
        p = latest.current,
        kind = e.dataTransfer?.getData('application/tableverse')
      if (kind && !p.playing) p.onDrop(kind as Kind, place(p.board, q.x, q.z, p.snap))
    }
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', cancel)
    el.addEventListener('dragover', over)
    el.addEventListener('dragleave', leave)
    window.addEventListener('dragend', leave)
    el.addEventListener('drop', drop)
    window.addEventListener('keydown', key, true)
    el.dataset.sceneReady = camera instanceof T.OrthographicCamera ? 'top' : 'perspective'
    return () => {
      releaseZoom()
      delete el.dataset.sceneReady
      box.remove()
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', cancel)
      el.removeEventListener('dragover', over)
      el.removeEventListener('dragleave', leave)
      window.removeEventListener('dragend', leave)
      el.removeEventListener('drop', drop)
      window.removeEventListener('keydown', key, true)
      controls.removeEventListener('change', update)
      controls.dispose()
    }
  }, [controls, gl, camera, scene, invalidate])
  const span = Math.max(8, width, depth)
  return (
    <>
      <hemisphereLight args={['#fffaff', '#d4c2ec', 1.38]} />
      <directionalLight
        position={[-span * 0.44, span * 1.26, span * 0.53]}
        intensity={2.31}
        color="#fff1d7"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.00032}
        shadow-normalBias={0.018}
        shadow-camera-left={-span * 0.76}
        shadow-camera-right={span * 0.76}
        shadow-camera-top={span * 0.76}
        shadow-camera-bottom={-span * 0.76}
        shadow-camera-far={span * 4}
      />
      <directionalLight position={[3, 4, -5]} intensity={0.73} color="#c6d5ff" />
      {insertion && (
        <mesh
          position={[insertion[0], insertion[1] + 0.025, insertion[2]]}
          rotation={[-Math.PI / 2, 0, 0]}
          renderOrder={14}
        >
          <ringGeometry args={[0.32 * props.board.cellSize, 0.45 * props.board.cellSize, 40]} />
          <meshBasicMaterial color="#d6b6ff" transparent depthTest={false} />
        </mesh>
      )}
      {!props.seats && props.trays && (
        <group position-y={-1.93}>
          <DiceRails
            trays={props.trays}
            animate={!!props.animate}
            facing={props.trays.map((_, i) => (i % 2 ? 180 : 0))}
            fit={{ width: Math.max(3, boardWidth), depth: boardDepth, scale: 1, top: 0 }}
          />
        </group>
      )}
      {props.seats && (
        <Lounge
          board={props.board}
          seats={props.seats}
          trays={props.trays}
          spectators={props.spectators}
          locks={props.locks}
          event={props.event}
          drag={drag}
          animate={!!props.animate}
        />
      )}
      <BoardLayer props={props} drag={drag} wide={!!props.seats} />
    </>
  )
}

type LayerProps = Pick<
  SceneProps,
  | 'board'
  | 'onBounds'
  | 'moveTogether'
  | 'handles'
  | 'tactical'
  | 'tray'
  | 'grid'
  | 'measure'
  | 'animate'
  | 'destinations'
  | 'path'
  | 'playing'
  | 'entities'
  | 'grips'
  | 'online'
  | 'selection'
  | 'roll'
  | 'tool'
  | 'targets'
> &
  Pick<import('@tableverse/game-schema').ProjectSurface, 'event' | 'deckSizes' | 'objectives'>
// Project a captured pointer onto the horizontal plane through the handle.
// Measuring deltas from pointer-down prevents a jump when grabbing its edge.
function SegmentHandle({
  point,
  name,
  label,
  vertical,
  drag,
  cancel,
}: {
  point: Vec
  name: string
  label?: string
  vertical?: boolean
  drag: (p: Vec, done: boolean) => void
  cancel?: () => void
}) {
  const { camera, gl } = useThree()
  const active = useRef<
    { id: number; start: T.Vector3; node: HTMLButtonElement; origin: Vec } | undefined
  >(undefined)
  function projected(ev: React.PointerEvent<HTMLButtonElement>, y: number) {
    const rect = gl.domElement.getBoundingClientRect()
    const ray = new T.Raycaster()
    ray.setFromCamera(
      new T.Vector2(
        ((ev.clientX - rect.left) * 2) / rect.width - 1,
        1 - ((ev.clientY - rect.top) * 2) / rect.height,
      ),
      camera,
    )
    if (vertical) {
      const origin = active.current?.origin ?? point
      const normal = camera.getWorldDirection(new T.Vector3())
      normal.y = 0
      if (normal.lengthSq() < 1e-5) return null
      return ray.ray.intersectPlane(
        new T.Plane().setFromNormalAndCoplanarPoint(normal.normalize(), new T.Vector3(...origin)),
        new T.Vector3(),
      )
    }
    return ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -y), new T.Vector3())
  }
  function reset() {
    const ref = active.current
    active.current = undefined
    if (!ref) return
    if (ref.node.hasPointerCapture(ref.id)) ref.node.releasePointerCapture(ref.id)
    cancel?.()
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (active.current && label && isHistoryShortcut(e)) {
        e.preventDefault()
        reset()
        return
      }
      if (e.key === 'Escape') reset()
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [cancel, label])
  function move(ev: React.PointerEvent<HTMLButtonElement>, done: boolean) {
    const ref = active.current
    if (!ref || ref.id !== ev.pointerId) return
    const [x, y, z] = ref.origin
    const v = projected(ev, y)
    if (!v) {
      if (done) reset()
      return
    }
    if (done) active.current = undefined
    drag(
      vertical ? [x, y + v.y - ref.start.y, z] : [x + v.x - ref.start.x, y, z + v.z - ref.start.z],
      done,
    )
  }
  return (
    <Html center position={[point[0], point[1] + 0.08, point[2]]} zIndexRange={[7, 6]}>
      <button
        type="button"
        className="segment-handle"
        data-grip={label}
        aria-label={name}
        title={name}
        onPointerDown={(e) => {
          if (e.button !== 0 || !e.isPrimary) return
          e.stopPropagation()
          const start = projected(e, point[1])
          if (!start) return
          e.currentTarget.setPointerCapture(e.pointerId)
          active.current = { id: e.pointerId, start, node: e.currentTarget, origin: point }
        }}
        onPointerMove={(e) => move(e, false)}
        onPointerUp={(e) => move(e, true)}
        onLostPointerCapture={reset}
        onPointerCancel={reset}
      >
        {label ?? '↔'}
      </button>
    </Html>
  )
}
export function BoardLayer({
  props,
  drag,
  wide,
}: {
  props: LayerProps
  drag?: { id: string; t: Transform }
  wide: boolean
}) {
  const moving = drag && props.moveTogether?.(drag.id, drag.t)
  const members =
    props.moveTogether && props.selection.length > 1
      ? props.entities.filter((q) => props.selection.includes(q.id))
      : []
  const center =
    members.length > 1 && props.tool === 'move' && !members.some((e) => e.locked || e.hidden)
      ? ([0, 1, 2].map(
          (i) =>
            members.reduce(
              (sum, e) => sum + (moving?.get(e.id) ?? e.components.Transform).position[i],
              0,
            ) / members.length,
        ) as Vec)
      : undefined
  return (
    <>
      <Table b={props.board} grid={props.grid} wide={wide} />
      {(props.tactical?.terrainEdit?.tracks ?? props.board.tracks)?.map((track, i) => (
        <TerrainBody
          key={i}
          track={track}
          index={i}
          selected={props.tactical?.terrainEdit?.selected === i}
        />
      ))}
      {center && (
        <group position={center}>
          <Axes />
        </group>
      )}
      {(props.tactical?.objectives ?? props.objectives)?.map(({ point: [x, y, z], color }, i) => (
        <mesh key={'objective-' + i} position={[x, y + 0.06, z]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[props.board.cellSize * 0.395, props.board.cellSize * 0.46, 32]} />
          <meshBasicMaterial color={color} transparent opacity={0.9} depthWrite={false} />
        </mesh>
      ))}
      {props.tactical?.objectives?.map(({ point: [x, y, z], name, points, color }, i) => (
        <group key={i} position={[x, y + 0.06, z]}>
          <Html
            center
            position={[0, 0.16, -props.board.cellSize * 0.39]}
            style={{ pointerEvents: 'none' }}
            zIndexRange={[5, 1]}
          >
            <span className="as-marker" style={{ color }} aria-label={name}>
              ⚑ +{points}
            </span>
          </Html>
        </group>
      ))}
      {props.tactical?.paths?.map(
        (path, i) =>
          path.length > 1 && (
            <Line
              key={i}
              points={path.map(([x, y, z]) => new T.Vector3(x, y + 0.16, z))}
              color={i ? '#9de9ff' : '#fff09c'}
              lineWidth={3}
            />
          ),
      )}
      {props.tactical?.marble && (
        <mesh position={props.tactical.marble.point} castShadow>
          <sphereGeometry args={[props.tactical.marble.radius, 24, 16]} />
          <meshStandardMaterial color="#ffa523" metalness={0.3} roughness={0.22} />
        </mesh>
      )}
      {!!props.tactical?.terrainSelection?.length && (
        <TerrainSelection board={props.board} indices={props.tactical.terrainSelection} />
      )}
      {props.tactical?.cells?.map(([x, y, z], i) => (
        <mesh key={i} position={[x, y + 0.047, z]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry
            args={[props.board.cellSize * 0.46, props.board.grid === 'hex' ? 6 : 32]}
          />
          <meshBasicMaterial
            color={props.tactical?.cellColors?.[i] ?? '#fac96e'}
            transparent
            opacity={0.5}
            depthWrite={false}
          />
        </mesh>
      ))}
      {props.handles?.map((v, i) => (
        <SegmentHandle key={'object-' + i} {...v} />
      ))}
      {props.tactical?.handles?.map((v, i) => (
        <SegmentHandle key={i} {...v} cancel={props.tactical?.cancel} />
      ))}
      {props.tactical?.volume && <Volume {...props.tactical.volume} />}
      {props.measure && <MeasureOverlay measure={props.measure} scale={props.board.cellSize} />}
      {props.animate && props.event?.pulse && (
        <Pulse hit={props.event.pulse} key={props.event.revision} />
      )}
      {props.destinations?.map(([x, y, z]) => (
        <group key={x + ',' + z} position={[x, y + 0.13, z]} rotation={[-Math.PI / 2, 0, 0]}>
          <mesh>
            <circleGeometry args={[props.board.cellSize * 0.31, 28]} />
            <meshBasicMaterial color="#64f4d2" transparent opacity={0.29} depthWrite={false} />
          </mesh>
          <mesh>
            <ringGeometry args={[props.board.cellSize * 0.256, props.board.cellSize * 0.308, 28]} />
            <meshBasicMaterial color="#8bfce6" />
          </mesh>
        </group>
      ))}
      {props.path.length > 1 && (
        <Line
          points={props.path.map(([x, y, z]) => new T.Vector3(x, y + 0.045, z))}
          color="#ffe9b1"
          lineWidth={3}
        />
      )}
      {props.path.map(([x, y, z], i) => (
        <mesh key={i} position={[x, y + 0.055, z]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.13 * props.board.cellSize, 0.21 * props.board.cellSize, 24]} />
          <meshBasicMaterial
            color={i === 0 ? '#6fffd6' : i === props.path.length - 1 ? '#fa658c' : '#ffe9b1'}
          />
        </mesh>
      ))}
      {!props.playing &&
        props.entities.map(({ components: c, id, hidden }) => {
          const zone = c.Zone
          if (!zone || hidden) return null
          const [x, y, z] = c.Transform.position,
            w = zone.width / 2,
            h = zone.depth / 2
          return (
            <Line
              key={id}
              points={[
                [x - w, y + 0.05, z - h],
                [x + w, y + 0.05, z - h],
                [x + w, y + 0.05, z + h],
                [x - w, y + 0.05, z + h],
                [x - w, y + 0.05, z - h],
              ]}
              color="#c8a1ff"
              dashed
              dashSize={0.18}
              gapSize={0.1}
              lineWidth={2}
            />
          )
        })}
      {props.entities
        .filter((e) => !e.hidden && !(props.playing && e.components.Unit?.health === 0))
        .map((e) => (
          <Suspense key={e.id} fallback={null}>
            <Piece
              e={e}
              route={props.event?.routes?.[e.id]}
              badge={props.tactical?.badges?.[e.id]}
              deckSize={props.deckSizes?.[e.id]}
              grip={props.grips && Object.values(props.grips).find((g) => g.id === e.id)?.position}
              interpolate={props.online && props.animate}
              path={props.path}
              target={props.targets?.includes(e.id) ?? false}
              playing={props.playing}
              animate={!!props.animate}
              hit={
                props.event?.pulse?.target === e.id && props.event.pulse.damage
                  ? props.event.revision
                  : undefined
              }
              roll={props.tray ?? (props.roll?.id === e.id ? props.roll.revision : undefined)}
              onBounds={props.onBounds}
              selected={props.selection.includes(e.id)}
              multiple={members.length > 1}
              tool={members.length > 1 ? 'select' : props.tool}
              preview={moving?.get(e.id) ?? (drag?.id === e.id ? drag.t : undefined)}
            />
          </Suspense>
        ))}
    </>
  )
}
export function Scene(props: SceneProps) {
  // Native pointer handlers must follow the DOM toolbar even while Fiber is rendering a frame.
  const latest = useRef(props)
  useLayoutEffect(() => {
    latest.current = props
  }, [props])
  return (
    <Canvas
      key={props.orthographic ? 'ortho' : 'perspective'}
      orthographic={props.orthographic}
      frameloop="demand"
      shadows="percentage"
      dpr={[1, 2]}
      camera={{ ...(props.orthographic ? {} : { fov: 32 }), near: 0.05, far: 400 }}
      gl={{ antialias: true, toneMapping: T.NoToneMapping, alpha: true }}
      fallback={<p>WebGL 2 indisponible. Activez l’accélération graphique.</p>}
    >
      <World props={props} latest={latest} />
    </Canvas>
  )
}

function Volume({
  point,
  size,
  yaw,
  round,
}: NonNullable<NonNullable<SceneProps['tactical']>['volume']>) {
  return (
    <mesh
      position={[point[0], point[1] + size[1] / 2, point[2]]}
      rotation={[0, (yaw * Math.PI) / 180, 0]}
    >
      {round ? (
        <cylinderGeometry args={[size[0] / 2, size[0] / 2, size[1], 28]} />
      ) : (
        <boxGeometry args={size} />
      )}
      <meshBasicMaterial color="#9beaff" transparent opacity={0.21} depthWrite={false} />
    </mesh>
  )
}
export function DiceTray(props: { entities: Entity[]; revision: number }) {
  return (
    <Canvas
      orthographic
      frameloop="demand"
      dpr={[1, 1.5]}
      camera={{ position: [0, 10, 0.01], zoom: 41, near: 0.1, far: 25 }}
    >
      <hemisphereLight intensity={1.7} />
      <directionalLight position={[3, 6, 4]} intensity={2} />
      <TrayLayer {...props} />
    </Canvas>
  )
}
// Start the throw only after Fiber has mounted the die meshes.
function TrayLayer({ entities, revision }: { entities: Entity[]; revision: number }) {
  const [roll, set] = useState<number>()
  useEffect(() => {
    const t = requestAnimationFrame(() => set(revision))
    return () => cancelAnimationFrame(t)
  }, [revision])
  const rows = Math.ceil(entities.length / 5),
    cols = Math.min(5, entities.length)
  const board: Board = {
    cols: Math.max(2, cols),
    rows: Math.max(rows, 2),
    grid: 'none',
    color: '#214b46',
    thickness: 0.24,
    cellSize: 1.2,
    terrain: {},
  }
  return (
    <BoardLayer
      wide
      props={{
        board,
        entities,
        selection: [],
        tool: 'select',
        path: [],
        grid: false,
        animate: true,
        playing: true,
        tray: roll,
      }}
    />
  )
}
