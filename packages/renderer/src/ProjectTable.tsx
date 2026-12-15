import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useThree } from '@react-three/fiber'
import { Group, Matrix4, Plane, Raycaster, Vector2, Vector3 } from 'three'
import type { Entity, ProjectSurface, TableFit, Vec } from '@tableverse/game-schema'
import { place } from '@tableverse/shared'
import { BoardLayer, type SceneProps } from './Scene'

export type ProjectControls = Pick<
  SceneProps,
  | 'selection'
  | 'tactical'
  | 'locks'
  | 'viewer'
  | 'master'
  | 'grips'
  | 'canMove'
  | 'measure'
  | 'onMeasure'
  | 'onHold'
  | 'onPick'
  | 'onDestination'
  | 'destinations'
  | 'targets'
> & {
  readMeasure: () => SceneProps['measure']
  move: (id: string, position: Vec) => void
}
type Transform = Entity['components']['Transform']
function facingPieces({ entities, facing }: ProjectSurface) {
  return entities.map((e) => {
    const c = e.components
    const angle = c.Ownership === undefined ? 0 : facing[c.Ownership]
    if (!angle || c.CustomProperties?.claimable || c.Zone || c.Dice) return e
    const [x, y, z] = c.Transform.rotation
    const rotation: Vec = [x, y + angle, z]
    return { ...e, components: { ...c, Transform: { ...c.Transform, rotation } } }
  })
}

export function ProjectTable({
  surface,
  fit,
  scale,
  animate,
  controls,
  grips,
}: {
  surface: ProjectSurface
  fit: TableFit
  scale: number
  animate: boolean
  controls?: ProjectControls
  grips?: ProjectControls['grips']
}) {
  const { board, event, path, revision } = surface
  const root = useRef<Group>(null)
  const { camera, gl } = useThree()
  const entities = useMemo(() => facingPieces(surface), [surface.entities, surface.facing])
  const [drag, preview] = useState<{ id: string; t: Transform }>()
  const current = useRef(controls)
  useLayoutEffect(() => {
    current.current = controls
  }, [controls])
  // One interactive board per room view. Convert the camera ray into board units
  // before snapping, independently of seat, camera orbit and furniture scale.
  useLayoutEffect(() => {
    const group = root.current
    if (!group || !current.current) return
    const el = gl.domElement
    const ray = new Raycaster()
    const coords = (e: PointerEvent, y = 0) => {
      const box = el.getBoundingClientRect()
      ray.setFromCamera(
        new Vector2(
          ((e.clientX - box.left) / box.width) * 2 - 1,
          1 - ((e.clientY - box.top) / box.height) * 2,
        ),
        camera,
      )
      group.updateWorldMatrix(true, false)
      return ray.ray
        .clone()
        .applyMatrix4(new Matrix4().copy(group.matrixWorld).invert())
        .intersectPlane(new Plane(new Vector3(0, 1, 0), -y), new Vector3())
    }
    const ground = (p: Vector3) => {
      const terrain = ray.intersectObject(group!, true).find((o) => o.object.userData.terrain)
      return (terrain ? group!.worldToLocal(terrain.point.clone()) : p).toArray()
    }
    const hit = () =>
      ray.intersectObject(group!, true).find((o) => o.object.userData.id)?.object.userData.id as
        | string
        | undefined
    const measurePoint = (p: Vector3, snap: boolean) => {
      if (snap) {
        const id = hit()
        const entity = entities.find((e) => e.id === id)
        if (entity) return entity.components.Transform.position
      }
      if (current.current?.tactical) {
        const point = ground(p) as Vec
        return snap ? place(board, point[0], point[2], true) : point
      }
      return place(board, p.x, p.z, snap)
    }
    type Start = { pointer: number; x: number; y: number }
    let gesture:
      | (Start &
          (
            | { from: Vec }
            | { id: string; initial: Transform; start: Vector3; next?: Vec; sent?: number }
          ))
      | undefined
    const cancel = () => {
      const g = gesture
      if (!g) return
      gesture = undefined
      if ('id' in g && g.next) current.current?.onHold?.(g.id, true)
      if (el.hasPointerCapture(g.pointer)) el.releasePointerCapture(g.pointer)
      preview(undefined)
    }
    const down = (e: PointerEvent) => {
      if (!e.isPrimary) return cancel()
      const c = current.current
      if (!c || e.button !== 0 || e.altKey) return
      const q = coords(e)
      if (!q || !ray.intersectObject(group, true).length) return
      const id = hit() ?? ''
      const point = { pointer: e.pointerId, x: e.clientX, y: e.clientY }
      const measure = c.readMeasure()
      if (measure) {
        const pos = measurePoint(q, measure.snap)
        const start = measure.fixed ? undefined : measure.from
        gesture = { ...point, from: start ?? pos }
        c.onMeasure?.({
          ...measure,
          from: gesture.from,
          to: start ? pos : undefined,
          fixed: !!start,
        })
        el.setPointerCapture(e.pointerId)
        return
      }
      if (c.tactical) return c.tactical.select(id, ground(q), e.shiftKey)
      if (c.canMove && !c.targets?.includes(id)) {
        const dest = c.destinations?.find(
          ([x, , z]) => Math.hypot(q.x - x, q.z - z) < board.cellSize * 0.45,
        )
        if (dest) return c.onDestination?.(dest)
      }
      c.onPick(id, e.shiftKey)
      const entity = entities.find((v) => v.id === id)
      if (!entity || entity.locked || e.shiftKey || !c.canMove) return
      const { Draggable, Unit, Ownership, Transform: initial } = entity.components
      if (!c.master && (!Draggable || Unit || (Ownership !== undefined && Ownership !== c.viewer)))
        return
      if (c.locks?.[id] !== undefined && c.locks[id] !== c.viewer) return
      const start = coords(e, initial.position[1])
      if (!start) return
      gesture = { ...point, id, initial, start }
      el.setPointerCapture(e.pointerId)
    }
    const move = (e: PointerEvent) => {
      const g = gesture,
        c = current.current
      if (c?.tactical && !c.readMeasure() && !e.buttons) {
        const p = coords(e)
        if (p) c.tactical.hover(ground(p))
        return
      }
      if (!c || !g || g.pointer !== e.pointerId || Math.hypot(e.clientX - g.x, e.clientY - g.y) < 3)
        return
      const measure = c.readMeasure()
      if ('from' in g) {
        const q = coords(e)
        if (q && measure)
          c.onMeasure?.({
            ...measure,
            from: g.from,
            to: measurePoint(q, measure.snap),
            fixed: true,
          })
        return
      }
      if (!c.canMove || measure || (c.locks?.[g.id] !== undefined && c.locks[g.id] !== c.viewer))
        return cancel()
      const [x, y, z] = g.initial.position,
        q = coords(e, y)
      if (!q) return
      g.next = place(board, x + q.x - g.start.x, z + q.z - g.start.z, true)
      preview({ id: g.id, t: { ...g.initial, position: g.next } })
      if (!g.sent || performance.now() - g.sent > 90) {
        c.onHold?.(g.id, false, g.next)
        g.sent = performance.now()
      }
    }
    const up = (e: PointerEvent) => {
      const g = gesture
      if (!g || e.pointerId !== g.pointer) return
      if ('id' in g && g.next && current.current?.canMove) current.current.move(g.id, g.next)
      cancel()
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cancel()
    }
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', cancel)
    el.addEventListener('lostpointercapture', cancel)
    window.addEventListener('keydown', esc)
    el.dataset.projectReady = 'true'
    return () => {
      delete el.dataset.projectReady
      cancel()
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', cancel)
      el.removeEventListener('lostpointercapture', cancel)
      window.removeEventListener('keydown', esc)
    }
  }, [gl, camera, board, entities, revision, !!controls])
  return (
    <group
      ref={root}
      position-y={1.979 + fit.top * scale}
      scale={[fit.scale, fit.scale * scale, fit.scale]}
    >
      <BoardLayer
        wide
        drag={drag}
        props={{
          board,
          path,
          entities,
          deckSizes: surface.deckSizes,
          objectives: surface.objectives,
          animate,
          event,
          online: true,
          grid: true,
          playing: true,
          tool: 'select',
          selection: controls?.selection ?? [],
          destinations: controls?.destinations,
          targets: controls?.targets,
          measure: controls?.measure,
          tactical: controls?.tactical,
          grips: controls?.grips ?? grips,
          roll: event?.dieId ? { id: event.dieId, revision: event.revision } : undefined,
        }}
      />
    </group>
  )
}
