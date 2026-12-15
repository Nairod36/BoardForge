import {
  type Astra,
  type AstraProfile,
  type FormationTemplate,
  type GameDefinition,
  type Board,
  type Entity,
  type Vec,
  parseProject,
  Board as boardSchema,
  Entity as entitySchema,
  Astra as booksSchema,
} from '@tableverse/game-schema'
import { astra as A, start } from '@tableverse/engine'
import { fit, placeAstra, refit } from '@tableverse/asset-library'
import { nearest, round } from '@tableverse/shared'

export type Book = 'rules' | 'army' | 'field'
export function extract(d: GameDefinition, kind: Book) {
  const a = d.settings.astra!
  return structuredClone({
    astra: 1,
    kind,
    name: a[kind].name,
    keywords: a.keywords,
    content: a[kind],
    ...(kind === 'field'
      ? {
          board: d.board,
          scenery: d.entities.filter((e) => e.components.Ownership === undefined),
        }
      : {}),
  })
}
export function importBook(d: GameDefinition, value: unknown) {
  const x = value as ReturnType<typeof extract>
  if (!x || x.astra !== 1 || !['army', 'field', 'rules'].includes(x.kind))
    throw Error('Invalid BoardForge book')
  const copy = structuredClone(d),
    a = copy.settings.astra!
  const next = booksSchema.shape[x.kind].parse(x.content)
  a.keywords = Array.from(new Set([...a.keywords, ...booksSchema.shape.keywords.parse(x.keywords)]))
  Object.assign(a, { [x.kind]: next })
  if (x.kind === 'field') {
    const board = boardSchema.parse(x.board)
    const scenery = entitySchema.array().max(250).parse(x.scenery)
    if (scenery.some((e) => e.components.Ownership !== undefined || !e.components.Astra))
      throw Error('Invalid Board Book')
    copy.entities = copy.entities.filter((e) => e.components.Ownership !== undefined)
    remap(copy, board, false)
    copy.entities.push(...scenery)
  }
  // Validate cross-book references before changing meshes or the open draft.
  const doc = parseProject(copy)
  refit(doc)
  return parseProject(doc)
}
// Tile numbers are row-major. Preserve column/row and the local offset of free scenery.
function remap(d: GameDefinition, board: Board, keepTerrain: boolean) {
  const old = d.board
  function index(n: number) {
    const { i, j } = A.coord(old, n)
    if (i >= board.cols || j >= board.rows)
      throw Error('Outside board · ' + (i + 1) + ', ' + (j + 1))
    return j * board.cols + i
  }
  const pieces = d.entities.map((e) => index(A.piece(e).at))
  const zones = d.settings.astra!.field.zones
  const cells = keepTerrain && zones.map((z) => z.cells.map(index))
  if (cells) {
    for (const key of Object.keys(old.terrain)) {
      const [i, j] = key.split(',').map(Number)
      if (i >= board.cols || j >= board.rows) throw Error('Outside board · terrain ' + key)
    }
    zones.forEach((z, i) => (z.cells = cells[i]))
    const field = d.settings.astra!.field
    if (field.starts) field.starts = field.starts.map((area) => area.map(index))
  }
  d.entities.forEach((e, i) => {
    const piece = A.piece(e)
    if (e.components.CustomProperties?.free && !piece.layout) {
      const a = A.center(old, piece.at),
        b = A.center(board, pieces[i])
      const p = e.components.Transform.position
      for (const k of [0, 2]) p[k] = round(p[k] + b[k] - a[k])
    }
    piece.at = pieces[i]
  })
  d.board = board
}
export function resize(
  d: GameDefinition,
  change: Partial<Pick<Board, 'grid' | 'cols' | 'rows' | 'cellSize'>>,
) {
  remap(d, boardSchema.parse({ ...d.board, ...change }), true)
  refit(d)
}
export function cells(b: Board, from: number, to: number) {
  const a = A.coord(b, from),
    c = A.coord(b, to),
    result: number[] = []
  for (let j = Math.min(a.j, c.j); j <= Math.max(a.j, c.j); j++)
    for (let i = Math.min(a.i, c.i); i <= Math.max(a.i, c.i); i++) result.push(j * b.cols + i)
  return result
}
export function terrain(
  d: GameDefinition,
  selection: number[],
  action: string,
  height: number,
  radius: number,
) {
  const b = d.board
  if (!selection.length || b.grid === 'none') return
  const offsets = new Map<string, number>()
  for (let n = 0; n < b.rows * b.cols; n++) {
    const dist = Math.min(...selection.map((k) => A.count(b, n, k)))
    if (dist && (action !== 'hill' || dist > radius)) continue
    const key = (n % b.cols) + ',' + Math.floor(n / b.cols),
      t = (b.terrain[key] ??= { height: 0, color: b.color })
    const old = t.height
    t.height = round(
      Math.min(
        3,
        Math.max(
          0,
          action === 'raise'
            ? t.height + height
            : action === 'lower'
              ? t.height - height
              : action === 'hill' && dist
                ? height * (1 - dist / radius)
                : height,
        ),
      ),
    )
    offsets.set(key, t.height - old)
  }
  if (d.settings.astra) refit(d)
  else {
    // Keep the original elevation above the ground, including hand-placed scenery.
    for (const point of [
      ...d.settings.path,
      ...d.entities.map((e) => e.components.Transform.position),
    ]) {
      const { i, j } = nearest(b, point[0], point[2])
      const delta = offsets.get(i + ',' + j)
      if (delta) point[1] = round(point[1] + delta)
    }
  }
}
export function recolor(d: GameDefinition, old: number[] = []) {
  const b = d.board
  const colors = new Map(old.map((n) => [n, b.color]))
  for (const z of d.settings.astra!.field.zones) for (const n of z.cells) colors.set(n, z.color)
  for (const [n, color] of colors) {
    const k = (n % b.cols) + ',' + Math.floor(n / b.cols)
    b.terrain[k] = { height: b.terrain[k]?.height ?? 0, color }
  }
}
export function anchors(b: Board, e: Entity, p: AstraProfile) {
  const t = e.components.Transform,
    [x, y, z] = t.position,
    theta = (t.rotation[1] * Math.PI) / 180
  return [-1, 1].map((sign) => {
    const h = (sign * b.cellSize * p.width * p.scale * A.piece(e).span) / 2
    return [x + h * Math.cos(theta), y, z - h * Math.sin(theta)] as Vec
  })
}
// Only linear pieces expose handles. A building can accept a connection at an end.
export function linear(p: AstraProfile) {
  return p.role === 'wall' || p.role === 'door'
}
function connection(d: GameDefinition, near: Vec, ignore?: string) {
  const b = d.board
  let closest: Vec | undefined
  let best = b.cellSize * 0.5
  for (const e of d.entities) {
    if (e.id === ignore || A.piece(e).support) continue
    const def = A.profile(d.settings.astra!, e)
    if (!linear(def) && def.role !== 'building') continue
    for (const point of anchors(b, e, def)) {
      const dist = Math.hypot(point[0] - near[0], point[2] - near[2])
      if (dist < best) {
        best = dist
        closest = point
      }
    }
  }
  return closest
}
export function wallLine(
  d: GameDefinition,
  p: AstraProfile,
  from: Vec,
  to: Vec,
  snap = true,
  stretch = false,
  origin?: string,
) {
  const b = d.board,
    size = p.width * p.scale * b.cellSize
  const start = (snap && !origin ? connection(d, from) : undefined) ?? from
  const target = snap && stretch ? connection(d, to, origin) : undefined
  const end =
    target && Math.hypot(target[0] - start[0], target[2] - start[2]) > 0.1 * size ? target : to
  const dx = end[0] - start[0],
    dz = end[2] - start[2],
    length = Math.hypot(dx, dz)
  const inc = b.grid === 'hex' ? Math.PI / 3 : Math.PI / 4
  let angle = Math.atan2(dz, dx)
  if (snap && end === to) angle = Math.round(angle / inc) * inc
  const span = stretch ? Math.min(48, Math.max(0.1, length / size)) : 1
  const amount = stretch ? 1 : Math.min(80, Math.max(1, Math.round(length / size)))
  const parts: Entity[] = []
  for (let i = 0; i < amount; i++) {
    const u = (i + 0.5) * span * size,
      x = start[0] + Math.cos(angle) * u,
      z = start[2] + Math.sin(angle) * u
    const q = nearest(b, x, z)
    if (Math.hypot(x - q.p[0], z - q.p[2]) > b.cellSize * 0.72) throw Error('Board edge')
    const o = placeAstra(d, p, q.i + q.j * b.cols)
    o.components.CustomProperties = { free: true }
    o.components.Transform.position = [x, q.p[1], z]
    o.components.Transform.rotation[1] = (-angle * 180) / Math.PI
    A.piece(o).span = span
    fit(d, o)
    parts.push(o)
  }
  return parts
}
// Stretch keeps the opposite endpoint and the piece ID. Repeating starts at
// the dragged end and never replaces the original or its attached scenery.
export function extendSegment(
  d: GameDefinition,
  id: string,
  end: 0 | 1,
  to: Vec,
  snap: boolean,
  stretch: boolean,
) {
  const e = d.entities.find((q) => q.id === id)
  if (!e) throw Error('Missing')
  const profile = A.profile(d.settings.astra!, e),
    x = A.piece(e)
  if (!linear(profile) || x.support) throw Error('Incompatible support')
  const ends = anchors(d.board, e, profile)
  const from = ends[stretch ? 1 - end : end]
  if (Math.hypot(to[0] - ends[end][0], to[2] - ends[end][2]) < d.board.cellSize * 0.04) return []
  const run = wallLine(d, profile, from, to, snap, stretch, id)
  if (!stretch) return run
  const target = run[0],
    next = A.piece(target)
  d.entities.pop()
  const t = e.components.Transform
  t.position = target.components.Transform.position
  t.rotation[1] = target.components.Transform.rotation[1]
  if (x.layout) {
    const center = A.center(d.board, next.at)
    t.scale[0] *= next.span / x.span
    x.layout.offset = t.position.map((v, i) => v - center[i]) as Vec
  }
  e.components.CustomProperties = { ...e.components.CustomProperties, free: true }
  x.span = next.span
  x.at = next.at
  x.generated = false
  refit(d)
  return [e]
}
// Keep authored positions as a guaranteed fallback. Ties go to the first seat.
export function startingAreas(d: GameDefinition) {
  const army = d.entities.filter((e) => e.components.Ownership !== undefined)
  const areas = d.players.map(() => [] as number[])
  for (let n = 0; n < d.board.cols * d.board.rows; n++) {
    let distance = 3,
      owner = -1
    for (const e of army) {
      const next = A.count(d.board, n, A.piece(e).at)
      if (next < distance || (next === distance && e.components.Ownership! < owner)) {
        owner = e.components.Ownership!
        distance = next
      }
    }
    if (owner >= 0) areas[owner].push(n)
  }
  return areas
}

export function deployment(d: GameDefinition) {
  return A.deploymentIssues(d.board, start(d, d.settings.seed, true))
}
export function generate(input: GameDefinition, seed: number) {
  const d = structuredClone(input),
    a = d.settings.astra!,
    b = d.board,
    report: string[] = []
  a.field.seed = seed
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  // Preserve supports under hand-placed objects when regenerating the scene.
  const byId = new Map(d.entities.map((e) => [e.id, e]))
  for (const e of d.entities) {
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
      if (random() * 100 >= rule.frequency) continue
      const point = A.center(b, n)
      if (
        point[1] > rule.maxHeight ||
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
      placed.set(id, rule.spacing)
      left--
    }
    if (left) report.push(p.name + ' · ' + left + ' / ' + rule.count)
  }
  return { doc: parseProject(d), report }
}

// Persist relative axial coordinates so an odd/even hex row change does not shear a group.
export function captureFormation(
  d: GameDefinition,
  lead: Entity,
  kind: 'unit' | 'squad',
): FormationTemplate {
  const name = A.piece(lead)[kind]
  if (!name) throw Error('Composition')
  const members = [
    lead,
    ...d.entities.filter(
      (e) =>
        e.id !== lead.id &&
        e.components.Ownership === lead.components.Ownership &&
        A.piece(e)[kind] === name,
    ),
  ]
  return formationTemplate(d, members, name)
}

export function formationTemplate(
  d: GameDefinition,
  members: Entity[],
  name: string,
): FormationTemplate {
  const lead = members[0]
  const b = d.board
  if (
    !lead ||
    b.grid === 'none' ||
    lead.components.Ownership === undefined ||
    members.some((q) => q.components.Ownership !== lead.components.Ownership)
  )
    throw Error('Composition')
  const origin = A.coord(b, A.piece(lead).at)
  const axial = (c: typeof origin) => c.i - (b.grid === 'hex' ? Math.floor(c.j / 2) : 0)
  if (members.length > d.settings.astra!.army.maxMembers) throw Error('Composition')
  return {
    name,
    grid: b.grid,
    tags: (A.piece(lead).formationTags ?? []).filter((t) =>
      members.every((e) => A.piece(e).formationTags?.includes(t)),
    ),
    members: members.map((e) => {
      const { profile, at, unit, squad, level } = A.piece(e)
      const c = A.coord(b, at)
      return {
        profile,
        unit,
        squad,
        level,
        q: axial(c) - axial(origin),
        r: c.j - origin.j,
        yaw: e.components.Transform.rotation[1] % 360,
      }
    }),
  }
}

export function formationCells(b: Board, template: FormationTemplate, at: number, turns: number) {
  if (b.grid !== template.grid) throw Error('Grid mismatch')
  const c = A.coord(b, at)
  const shift = (r: number) => (b.grid === 'hex' ? Math.floor(r / 2) : 0)
  return template.members.map((m) => {
    let { q, r } = m
    for (let i = 0; i < turns; i++) [q, r] = [-r, b.grid === 'hex' ? q + r : q]
    const j = c.j + r,
      i = c.i + q + shift(j) - shift(c.j)
    return i < 0 || i >= b.cols || j < 0 || j >= b.rows ? -1 : j * b.cols + i
  })
}

export function deployFormation(
  input: GameDefinition,
  template: FormationTemplate,
  at: number,
  seat: number,
  turns = 0,
) {
  const d = structuredClone(input)
  const army = d.settings.astra!.army
  if (
    !d.players[seat] ||
    template.members.length > army.maxMembers ||
    d.entities.length + template.members.length > 250
  )
    throw Error('Composition')
  const cells = formationCells(d.board, template, at, turns)
  if (cells.includes(-1)) throw Error('Board edge')
  // Give each subgroup an independent activation pool, even on repeated deployment.
  const unique = (kind: 'unit' | 'squad') => {
    const used = new Set(
      d.entities.filter((e) => e.components.Ownership === seat).map((e) => A.piece(e)[kind]),
    )
    const names = new Map<string, string>()
    return (name: string) => {
      if (!name) return ''
      const existing = names.get(name)
      if (existing) return existing
      let fresh = name
      for (let i = 2; used.has(fresh); i++) {
        const suffix = ' ' + i
        fresh = name.slice(0, 32 - suffix.length) + suffix
      }
      used.add(fresh)
      names.set(name, fresh)
      return fresh
    }
  }
  const unit = unique('unit'),
    squad = unique('squad')
  const ids = template.members.map((m, i) => {
    const p = army.profiles.find((p) => p.id === m.profile && p.role === 'figure')
    if (!p) throw Error('Missing · ' + m.profile)
    const e = placeAstra(d, p, cells[i], seat)
    e.components.Transform.rotation[1] = (m.yaw - turns * (d.board.grid === 'hex' ? 60 : 90)) % 360
    Object.assign(A.piece(e), {
      unit: unit(m.unit),
      squad: squad(m.squad),
      level: m.level,
      formationTags: [...template.tags],
    })
    return e.id
  })
  refit(d)
  const state = start(d, d.settings.seed, true)
  for (const e of state.entities.filter((e) => ids.includes(e.id))) {
    const reason = A.routes(d.board, state, e, 'individual', true).reason
    if (reason) throw Error(e.name + ' · ' + reason)
    if (A.count(d.board, at, A.piece(e).at) > army.cohesion) throw Error(e.name + ' · Cohesion')
  }
  return { doc: parseProject(d), ids }
}
