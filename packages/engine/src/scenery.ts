import { cell, gridDistance, nearest } from '@tableverse/shared'
import { placeAstra } from '@tableverse/asset-library'
import {
  parseProject,
  maxBytes,
  type Entity,
  type GameDefinition,
  type Vec,
  type SceneryPlan,
} from '@tableverse/game-schema'
import * as A from './astra'

export type ScatterRule = SceneryPlan['rules'][number]
export type Bounds = { min: Vec; max: Vec }
type Transform = Entity['components']['Transform']
export type Sizes = ReadonlyMap<string, Bounds>
export type Axis = 0 | 2
export const add = (a: Vec, b: Vec, factor = 1) => a.map((v, i) => v + b[i] * factor) as Vec
// Same XYZ Euler order as the rendered mesh. Anchors use the mesh's own
// bounds, including its pivot, rather than assuming one square per piece.
export function vector(t: Transform, axis: number): Vec {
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
export function copy(e: Entity, id: string, position: Vec) {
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
export function isScenery(e: Entity) {
  const c = e.components
  return (
    !e.hidden &&
    (!c.Visibility || c.Visibility === 'public') &&
    c.Ownership === undefined &&
    !c.Unit &&
    !c.Objective &&
    !c.Zone &&
    !c.Card &&
    !c.Deck &&
    !c.Dice
  )
}

function fixedObjects(d: GameDefinition, sources: Set<string>) {
  const supports = new Set(d.entities.map(parentOf))
  const referenced = new Set(
    d.settings.astra?.rules.rules.filter((r) => r.selector === 'object').map((r) => r.who),
  )
  return d.entities.filter(
    (e) =>
      e.locked ||
      sources.has(e.id) ||
      supports.has(e.id) ||
      referenced.has(e.id) ||
      !isScenery(e) ||
      !sources.has(String(e.components.CustomProperties?.bfScatter ?? '')),
  )
}

function reserved(d: GameDefinition) {
  const b = d.board
  const cells = new Set(d.settings.astra?.field.starts?.flat())
  for (const [x, , z] of d.settings.path) {
    const { i, j } = nearest(b, x, z)
    cells.add(j * b.cols + i)
  }
  return cells
}

function bytes(value: unknown) {
  return new TextEncoder().encode(JSON.stringify(value)).length
}

export function scatterObjects(
  d: GameDefinition,
  rules: ScatterRule[],
  seed: number,
  sizes: Sizes,
  limit = maxBytes,
) {
  const b = d.board
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const sources = new Set(rules.map((r) => r.id))
  const kept = fixedObjects(d, sources)
  const blocked = reserved(d)
  const a = d.settings.astra
  const ids = new Set(d.entities.map((e) => e.id))
  let remaining = limit - bytes({ ...d, entities: kept })
  let serial = 0
  const entities = kept.slice()
  const reservedCenters = Array.from(blocked, (n) => cell(b, n % b.cols, Math.floor(n / b.cols)))
  const occupied = kept.map((e) => {
    const t = e.components.Transform,
      box = sizes.get(e.id)
    return {
      cell: nearest(b, t.position[0], t.position[2]),
      shape: box ? footprint(t, box) : undefined,
      spacing: e.components.Astra?.generated
        ? Math.max(
            1,
            ...(a?.field.generation
              .filter((r) => r.profile === e.components.Astra!.profile)
              .map((r) => r.spacing) ?? []),
          )
        : 1,
    }
  })
  let missing = 0
  for (const r of rules) {
    const source = kept.find((e) => e.id === r.id),
      box = sizes.get(r.id)
    if (!source || !box) {
      missing += r.count
      continue
    }
    const profile = a && source.components.Astra && A.profile(a, source)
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
      const at = point.j * b.cols + point.i
      if (blocked.has(at)) continue
      if (
        a &&
        profile?.surfaces.length &&
        !a.field.zones.some(
          (z) => A.contains(b, z, at) && z.tags.some((t) => profile.surfaces.includes(t)),
        )
      )
        continue
      const pos = cell(b, point.i, point.j)
      if (pos[1] > r.maxHeight || random() * 100 >= r.frequency) continue
      pos[1] += lift
      const shape = footprint({ ...t, position: pos }, box)
      // A multi-cell wall must not cover a spawn even when its anchor is outside it.
      if (
        reservedCenters.some((p) =>
          [0, 2].every(
            (axis) =>
              Math.abs(p[axis] - shape.center[axis]) < shape.extent[axis] + b.cellSize * 0.4,
          ),
        )
      )
        continue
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
      if (
        a &&
        profile &&
        entities.some((other) =>
          A.collision(
            b,
            a,
            other,
            pos,
            pos,
            (Math.hypot(profile.width * A.piece(source).span, profile.depth) * profile.scale) / 2,
            profile.height * profile.scale,
          ),
        )
      )
        continue
      let id: string
      do {
        id = 'scenery-' + serial++
      } while (ids.has(id))
      const q = copy(source, id, pos)
      if (profile && q.components.Astra) {
        Object.assign(q.components.Astra, {
          at,
          level: 0,
          layout: { scale: profile.scale, offset: [0, lift, 0] },
        })
      }
      ;(q.components.CustomProperties ??= {}).bfScatter = source.id
      const cost = bytes(q) + 1
      if (cost > remaining) break
      remaining -= cost
      entities.push(q)
      occupied.push({ cell: { ...point, p: pos }, shape, spacing: r.spacing })
      left--
    }
    missing += left
  }
  return { entities, missing, added: entities.length - kept.length }
}
export function generate(input: GameDefinition, seed: number, limit = maxBytes) {
  const d = structuredClone(input),
    a = d.settings.astra!,
    b = d.board,
    report: string[] = []
  a.field.seed = seed
  const blocked = reserved(d)
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  // Preserve supports under hand-placed objects when regenerating the scene.
  const byId = new Map(d.entities.map((e) => [e.id, e]))
  for (const e of d.entities) {
    if (
      e.locked ||
      !isScenery(e) ||
      d.settings.scenery?.rules.some((r) => r.id === e.id) ||
      a.rules.rules.some((r) => r.selector === 'object' && r.who === e.id)
    )
      A.piece(e).generated = false
    if (A.piece(e).generated) continue
    let parent = A.piece(e).support
    while (parent) {
      const q = byId.get(parent)
      if (!q || !A.piece(q).generated) break
      A.piece(q).generated = false
      parent = A.piece(q).support
    }
  }
  d.entities = d.entities.filter((e) => !A.piece(e).generated)
  let remaining = limit - bytes(d)
  const reservedCenters = Array.from(blocked, (n) => A.center(b, n))
  const placed = new Map<string, number>()
  for (const rule of a.field.generation) {
    const p = a.army.profiles.find((p) => p.id === rule.profile)!
    const pool = Array.from({ length: b.rows * b.cols }, (_, n) => ({
      n,
      order: random(),
    })).sort((a, b) => a.order - b.order)
    let left = rule.count
    for (const { n } of pool) {
      if (!left || d.entities.length >= 250) break
      if (blocked.has(n) || random() * 100 >= rule.frequency) continue
      const point = A.center(b, n)
      if (
        point[1] > rule.maxHeight ||
        reservedCenters.some(
          (q) =>
            Math.abs(q[0] - point[0]) < ((p.width * p.scale) / 2 + 0.4) * b.cellSize &&
            Math.abs(q[2] - point[2]) < ((p.depth * p.scale) / 2 + 0.4) * b.cellSize,
        ) ||
        a.field.zones.some(
          (z) => z.tags.some((t) => rule.exclude.includes(t)) && A.contains(b, z, n),
        )
      )
        continue
      if (
        p.surfaces.length &&
        !a.field.zones.some(
          (z) => A.contains(b, z, n) && z.tags.some((t) => p.surfaces.includes(t)),
        )
      )
        continue
      if (
        d.entities.some(
          (e) =>
            A.count(b, n, A.piece(e).at) < Math.max(1, rule.spacing, placed.get(e.id) ?? 0) ||
            A.collision(
              b,
              a,
              e,
              point,
              point,
              (Math.hypot(p.width, p.depth) * p.scale) / 2,
              p.height * p.scale,
            ),
        )
      )
        continue
      const id = 'scatter-' + n
      if (d.entities.some((e) => e.id === id)) continue
      const e = placeAstra(d, p, n, 0, id)
      A.piece(e).generated = true
      const cost = bytes(e) + 1
      if (cost > remaining) {
        d.entities.pop()
        break
      }
      remaining -= cost
      placed.set(id, rule.spacing)
      left--
    }
    if (left) report.push(p.name + ' · ' + left + ' / ' + rule.count)
  }
  return { doc: parseProject(d), report }
}

export function variableMap(d: GameDefinition) {
  const field = d.settings.astra?.field
  return !!(d.settings.scenery || (field?.reroll && field.generation.length))
}

// Only run on a fresh parsed game. The unrolled definition remains the rematch source.
export function roll(d: GameDefinition, seed: number, limit: number) {
  const plan = d.settings.scenery
  const rules =
    plan?.rules.filter(
      (r) => plan.bounds[r.id] && d.entities.some((e) => e.id === r.id && isScenery(e)),
    ) ?? []
  if (rules.length) d.entities = fixedObjects(d, new Set(rules.map((r) => r.id)))
  const field = d.settings.astra?.field
  if (field?.reroll && field.generation.length) {
    d = generate(d, seed, limit).doc
    // The board book is public. Its preview seed must never expose the game's random state.
    d.settings.astra!.field.seed = field.seed
  }
  if (plan && rules.length) {
    const sizes = new Map(Object.entries(plan.bounds))
    d.entities = scatterObjects(d, rules, seed, sizes, limit).entities
  }
  return parseProject(d)
}
