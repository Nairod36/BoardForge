import { cell, dimensions, gridDistance, nearest, uid } from '@tableverse/shared'
import type { Entity, GameDefinition, Vec } from '@tableverse/game-schema'

export type Bounds = { min: Vec; max: Vec }
type Transform = Entity['components']['Transform']
type Sizes = ReadonlyMap<string, Bounds>
export type Axis = 0 | 2
const add = (a: Vec, b: Vec, factor = 1) => a.map((v, i) => v + b[i] * factor) as Vec
// Same XYZ Euler order as the rendered mesh. Anchors use the mesh's own
// bounds, including its pivot, rather than assuming one square per piece.
function vector(t: Transform, axis: number): Vec {
  const [x, y, z] = t.rotation.map((a) => (a * Math.PI) / 180)
  const a = Math.cos(x),
    b = Math.sin(x),
    c = Math.cos(y),
    d = Math.sin(y),
    f = Math.cos(z),
    g = Math.sin(z)
  if (axis === 0) return [c * f, a * g + b * d * f, b * g - a * d * f]
  if (axis === 1) return [-c * g, a * f - b * d * g, b * f + a * d * g]
  return [d, -b * c, a * c]
}
export function footprint(t: Transform, box: Bounds) {
  let center = t.position
  const radii = box.max.map((v, i) => ((v - box.min[i]) * t.scale[i]) / 2)
  const extent = [0, 0, 0]
  for (let i = 0; i < 3; i++) {
    const u = vector(t, i)
    center = add(center, u, (box.min[i] + box.max[i]) * 0.5 * t.scale[i])
    for (let j = 0; j < 3; j++) extent[j] += Math.abs(u[j]) * radii[i]
  }
  const ends = (axis: Axis) =>
    [-1, 1].map((sign) => add(center, vector(t, axis), sign * radii[axis]))
  return { center, extent, radii, ends }
}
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
export function parentOf(e: Entity) {
  return e.components.Astra?.support ?? e.components.CustomProperties?.bfStackOn
}
export function pin(e: Entity) {
  if (e.components.CustomProperties) delete e.components.CustomProperties.bfScatter
  if (e.components.Astra) e.components.Astra.generated = false
}
export function detach(e: Entity) {
  if (e.components.Astra) delete e.components.Astra.support
  const props = e.components.CustomProperties
  if (props) {
    delete props.bfStackOn
    delete props.bfStackX
    delete props.bfStackY
    delete props.bfStackZ
  }
}
function copy(e: Entity, id: string, position: Vec) {
  // Share the immutable vertex buffer during previews. The checked document
  // is cloned on commit, so later editing a copy never mutates its source.
  const c = e.components
  const next = {
    ...e,
    id,
    locked: false,
    components: {
      ...c,
      Transform: { ...c.Transform, position },
      ...(c.Astra ? { Astra: { ...c.Astra } } : {}),
      ...(c.CustomProperties ? { CustomProperties: { ...c.CustomProperties } } : {}),
    },
  }
  detach(next)
  if (id !== e.id && next.components.CustomProperties)
    delete next.components.CustomProperties.bfGroup
  pin(next)
  return next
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
export type ScatterRule = {
  id: string
  count: number
  frequency: number
  spacing: number
  maxHeight: number
}
export function scatterObjects(
  d: GameDefinition,
  rules: ScatterRule[],
  seed: number,
  sizes: Sizes,
) {
  const b = d.board
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const sources = new Set(rules.map((r) => r.id))
  const supports = new Set(d.entities.map(parentOf))
  const kept = d.entities.filter(
    (e) =>
      e.locked ||
      sources.has(e.id) ||
      supports.has(e.id) ||
      !sources.has(String(e.components.CustomProperties?.bfScatter ?? '')),
  )
  const entities = kept.slice()
  const occupied = kept.map((e) => {
    const t = e.components.Transform,
      box = sizes.get(e.id)
    return {
      cell: nearest(b, t.position[0], t.position[2]),
      shape: box ? footprint(t, box) : undefined,
      spacing: 1,
    }
  })
  let missing = 0
  for (const r of rules) {
    const source = kept.find((e) => e.id === r.id),
      box = sizes.get(r.id)
    if (!source || !box) continue
    const points = Array.from({ length: b.cols * b.rows }, (_, n) => ({
      i: n % b.cols,
      j: Math.floor(n / b.cols),
      rank: random(),
    })).sort((a, b) => a.rank - b.rank)
    let left = r.count
    const t = source.components.Transform
    const base = footprint(t, box)
    const lift = parentOf(source)
      ? base.extent[1] - (base.center[1] - t.position[1])
      : t.position[1] - nearest(b, t.position[0], t.position[2]).p[1]
    for (const point of points) {
      if (!left || entities.length >= 250) break
      const pos = cell(b, point.i, point.j)
      if (pos[1] > r.maxHeight || random() * 100 >= r.frequency) continue
      pos[1] += lift
      const shape = footprint({ ...t, position: pos }, box)
      if (
        occupied.some(
          (o) =>
            gridDistance(b, o.cell, point) < Math.max(1, r.spacing, o.spacing) ||
            (o.shape &&
              [0, 2].every(
                (i) =>
                  Math.abs(shape.center[i] - o.shape!.center[i]) <
                  shape.extent[i] + o.shape!.extent[i] - 0.0001,
              )),
        )
      )
        continue
      const q = copy(source, previewId(d, 'scatter-preview-' + entities.length), pos)
      ;(q.components.CustomProperties ??= {}).bfScatter = source.id
      entities.push(q)
      occupied.push({ cell: { ...point, p: pos }, shape, spacing: r.spacing })
      left--
    }
    missing += left
  }
  return { entities, missing, added: entities.length - kept.length }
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
