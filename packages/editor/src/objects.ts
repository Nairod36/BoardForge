import { dimensions, uid } from '@tableverse/shared'
import type { Entity, GameDefinition, Vec } from '@tableverse/game-schema'

import { scenery } from '@tableverse/engine'
const { add, vector, copy } = scenery
export const { footprint, parentOf, detach, pin, scatterObjects, isScenery } = scenery
export type Bounds = scenery.Bounds
export type Axis = scenery.Axis
export type ScatterRule = scenery.ScatterRule
type Sizes = scenery.Sizes
type Transform = Entity['components']['Transform']
export function align(d: GameDefinition, e: Entity, t: Transform, sizes: Sizes) {
  const box = sizes.get(e.id)
  if (!box) return t
  const source = footprint(t, box)
  const ends = [...source.ends(0), ...source.ends(2)]
  let best = d.board.cellSize * 0.35
  let position = t.position
  for (const q of d.entities) {
    const bounds = sizes.get(q.id)
    if (q === e || q.id === e.id || q.hidden || !bounds || parentOf(q) === e.id) continue
    const target = footprint(q.components.Transform, bounds)
    for (const v of [...target.ends(0), ...target.ends(2)])
      for (const u of ends) {
        const gap = Math.hypot(v[0] - u[0], v[2] - u[2])
        if (gap < best) {
          best = gap
          position = [t.position[0] + v[0] - u[0], t.position[1], t.position[2] + v[2] - u[2]]
        }
      }
  }
  return { ...t, position }
}
function inside(d: GameDefinition, p: Vec) {
  const [w, h] = dimensions(d.board)
  return Math.abs(p[0]) <= w / 2 && Math.abs(p[2]) <= h / 2
}
export function extendObject(
  d: GameDefinition,
  e: Entity,
  box: Bounds,
  axis: Axis,
  end: number,
  to: Vec,
  stretch: boolean,
) {
  const t = e.components.Transform
  const f = footprint(t, box)
  const edge = f.ends(axis)[end]
  const u = vector(t, axis),
    sign = end === 0 ? -1 : 1
  const h = u[0] ** 2 + u[2] ** 2
  const length = f.radii[axis] * 2
  if (h < 0.01 || length < 0.001 || e.locked) return d.entities
  const delta = (sign * ((to[0] - edge[0]) * u[0] + (to[2] - edge[2]) * u[2])) / h
  if (Math.abs(delta) < 0.001) return d.entities
  if (stretch) {
    const old = t.scale[axis]
    const scale = Math.min(
      Math.max(8, old),
      Math.max(Math.min(0.1, old), old * (1 + delta / length)),
    )
    const anchor = end === 0 ? box.max[axis] : box.min[axis]
    const position = add(t.position, u, anchor * (old - scale))
    if (!inside(d, position)) return d.entities
    const next = copy(e, e.id, position)
    next.components.Transform.scale = t.scale.map((v, i) => (i === axis ? scale : v)) as Vec
    const x = next.components.Astra
    if (x && axis === 0) x.span = Math.max(0.1, Math.min(48, (x.span * scale) / old))
    return d.entities.map((q) => (q.id === e.id ? next : q))
  }
  const result = d.entities.slice()
  const amount = Math.min(250 - result.length, Math.round(delta / length))
  for (let i = 1; i <= amount; i++) {
    const position = add(t.position, u, sign * length * i)
    if (!inside(d, position)) break
    result.push(copy(e, previewId(d, 'repeat-' + i), position))
  }
  return result.length === d.entities.length ? d.entities : result
}
export function isSupport(d: GameDefinition, e: Entity) {
  const x = e.components.Astra
  return x
    ? !!d.settings.astra?.army.profiles.find((p) => p.id === x.profile)?.support
    : e.components.CustomProperties?.bfCanStack === true
}
export function setSupport(d: GameDefinition, e: Entity, on: boolean) {
  const x = e.components.Astra
  if (x && d.settings.astra)
    d.settings.astra.army.profiles.find((p) => p.id === x.profile)!.support = on
  else (e.components.CustomProperties ??= {}).bfCanStack = on
}
export function stackObject(d: GameDefinition, e: Entity, base: Entity, sizes: Sizes) {
  const bounds = sizes.get(e.id),
    under = sizes.get(base.id)
  if (
    e.locked ||
    !under ||
    !bounds ||
    !isSupport(d, base) ||
    (e.components.Astra && e.components.Ownership !== undefined)
  )
    return false
  const seen = new Set([e.id])
  let q: Entity | undefined = base
  while (q) {
    if (seen.has(q.id)) return false
    seen.add(q.id)
    const id = parentOf(q)
    q = d.entities.find((o) => o.id === id)
  }
  const top = footprint(base.components.Transform, under),
    item = footprint(e.components.Transform, bounds)
  const t = e.components.Transform
  t.position = add(t.position, add(top.center, item.center, -1))
  t.position[1] += top.extent[1] + item.extent[1]
  if (e.components.Astra) {
    e.components.Astra.support = base.id
    const props = (e.components.CustomProperties ??= {})
    const [x, y, z] = add(t.position, base.components.Transform.position, -1)
    Object.assign(props, { bfStackX: x, bfStackY: y, bfStackZ: z })
  } else (e.components.CustomProperties ??= {}).bfStackOn = base.id
  pin(e)
  return true
}
// Manual edits pin generated pieces. Moving a child independently detaches it.
// Book-backed boards refit attached children after locating the new cells.
export function syncObjects(before: GameDefinition, d: GameDefinition) {
  const old = new Map(before.entities.map((q) => [q.id, q]))
  const current = new Map(d.entities.map((q) => [q.id, q]))
  const seen = new Set<string>()
  function visit(q: Entity) {
    if (seen.has(q.id)) return
    seen.add(q.id)
    const last = old.get(q.id)
    const t = q.components.Transform
    const parent = parentOf(q)
    const moved = last && last.components.Transform.position.some((v, i) => v !== t.position[i])
    if (
      last &&
      q.components.CustomProperties?.bfScatter &&
      JSON.stringify(last) !== JSON.stringify(q)
    )
      pin(q)
    if (!parent || typeof parent !== 'string') return
    const base = current.get(parent)
    if (!base || !isSupport(d, base)) {
      detach(q)
      return
    }
    if (!last || parent !== parentOf(last)) return
    if (moved) {
      const prior = old.get(parent)
      if (
        !prior ||
        t.position.some(
          (v, i) =>
            Math.abs(
              v -
                last.components.Transform.position[i] -
                (base.components.Transform.position[i] - prior.components.Transform.position[i]),
            ) > 0.00001,
        )
      )
        detach(q)
      return
    }
    if (q.components.Astra?.support) return
    visit(base)
    const prior = old.get(parent)
    if (prior)
      t.position = add(
        t.position,
        add(base.components.Transform.position, prior.components.Transform.position, -1),
      )
  }
  for (const q of d.entities) visit(q)
}
function previewId(d: GameDefinition, key: string) {
  return d.entities.some((e) => e.id === key) ? uid() : key
}
export function commitObjects(d: GameDefinition, entities: Entity[]) {
  const originals = new Set(d.entities.map((o) => o.id))
  // Clone each preview independently. Cloning the whole array at once
  // would preserve shared rotation, scale and mesh references across copies.
  d.entities = entities.map((e) => structuredClone(originals.has(e.id) ? e : { ...e, id: uid() }))
}

export function groupOf(e: Entity) {
  const key = e.components.CustomProperties?.bfGroup
  return typeof key === 'string' ? key : undefined
}
export function expandSelection(d: GameDefinition, ids: string[]) {
  const selected = new Set(ids)
  const groups = new Set(
    d.entities
      .filter((e) => selected.has(e.id))
      .map(groupOf)
      .filter(Boolean),
  )
  for (const e of d.entities) if (groups.has(groupOf(e))) selected.add(e.id)
  return [...selected]
}
export function groupSelection(d: GameDefinition, ids: string[], link: boolean) {
  const members = new Set(expandSelection(d, ids))
  if (members.size < 2) return
  const group = uid()
  for (const e of d.entities)
    if (members.has(e.id)) {
      if (link) (e.components.CustomProperties ??= {}).bfGroup = group
      else if (e.components.CustomProperties) delete e.components.CustomProperties.bfGroup
    }
}
// Use one bounded translation for preview and commit. Snapping each member
// independently changes the spacing of imported models, especially on hex grids.
export function centerOf(members: Entity[]): Vec {
  return [0, 1, 2].map(
    (i) => members.reduce((sum, e) => sum + e.components.Transform.position[i], 0) / members.length,
  ) as Vec
}
export function moveTogether(d: GameDefinition, ids: string[], id: string, next: Transform) {
  const result = new Map<string, Transform>()
  const all = expandSelection(d, ids)
  if (all.length < 2 || !all.includes(id)) return result
  const selected = d.entities.filter((e) => all.includes(e.id))
  const origin = selected.find((e) => e.id === id)!.components.Transform
  if (selected.some((e) => e.locked || e.hidden)) {
    result.set(id, origin)
    return result
  }
  const angle = next.rotation[1] - origin.rotation[1]
  const ratio = next.scale[0] / origin.scale[0]
  if (angle || ratio !== 1) {
    const center = centerOf(selected)
    const theta = (angle * Math.PI) / 180
    const cos = Math.cos(theta),
      sin = Math.sin(theta)
    const scales = selected.flatMap((e) => e.components.Transform.scale)
    const factor = Math.max(
      Math.min(1, 0.1 / Math.min(...scales)),
      Math.min(Math.max(1, 8 / Math.max(...scales)), ratio),
    )
    for (const e of selected) {
      const t = e.components.Transform
      const [x, y, z] = add(t.position, center, -1)
      const position = add(center, [x * cos + z * sin, y, z * cos - x * sin], factor)
      if (!inside(d, position)) return new Map([[id, origin]])
      result.set(e.id, {
        position,
        rotation: [t.rotation[0], t.rotation[1] + angle, t.rotation[2]],
        scale: t.scale.map((v) => v * factor) as Vec,
      })
    }
    return result
  }
  const delta = add(next.position, origin.position, -1)
  const [w, h] = dimensions(d.board)
  for (const i of [0, 2]) {
    const half = (i === 0 ? w : h) / 2
    const values = selected.map((e) => e.components.Transform.position[i])
    const lo = Math.min(0, -half - Math.min(...values)),
      hi = Math.max(0, half - Math.max(...values))
    delta[i] = Math.max(lo, Math.min(hi, delta[i]))
  }
  for (const e of selected) {
    const t = e.components.Transform
    result.set(e.id, { ...t, position: add(t.position, delta) })
  }
  return result
}
