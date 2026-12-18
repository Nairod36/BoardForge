import { assets, astraKit, miniature, refit } from '@tableverse/asset-library'
import {
  newKeywordBook,
  applyStatDefaults,
  parseProject,
  type Astra,
  type AstraProfile,
  type Entity,
  type GameDefinition,
  type Kind,
  type Vec,
} from '@tableverse/game-schema'
import { nearest, uid } from '@tableverse/shared'

export type Workspace =
  'relief' | 'layout' | 'armies' | 'rules' | 'field' | 'army' | 'keywords' | 'books'
export type BookMode = Astra['mode']

// The engine runs one ruleset per game. Never discard graphs or expose private pieces
// in order to get a document past validation.
export function bookConflicts(d: GameDefinition) {
  const s = d.settings
  const issues: {
    kind: 'rules' | 'private' | 'cards' | 'zones' | 'path' | 'units'
    names: string[]
  }[] = []
  if (
    s.duel ||
    s.edition ||
    s.campaign ||
    s.workshop ||
    s.gameMaster ||
    d.rules.nodes.length ||
    d.rules.edges.length
  )
    issues.push({ kind: 'rules', names: [] })
  if (s.path.length || Object.keys(s.bonuses).length) issues.push({ kind: 'path', names: [] })
  for (const e of d.entities) {
    const c = e.components
    const kind =
      e.hidden || (c.Visibility && c.Visibility !== 'public')
        ? 'private'
        : c.Deck || c.Card
          ? 'cards'
          : c.Zone || c.Objective
            ? 'zones'
            : c.Unit?.pattern || c.Unit?.health === 0
              ? 'units'
              : undefined
    if (!kind) continue
    const group = issues.find((i) => i.kind === kind)
    if (group) group.names.push(e.name)
    else issues.push({ kind, names: [e.name] })
  }
  return issues
}

export function modelRole(model: string): AstraProfile['role'] {
  if (model.includes(':')) {
    const key = model.split(':')[1].toLowerCase()
    if (/(^|_)(door|doorway|gate)(_|$)/.test(key)) return 'door'
    if (/^(wall|fence|barrier)(_|$)/.test(key)) return 'wall'
    if (/bridge/.test(key)) return 'bridge'
    if (/^stairs/.test(key)) return 'stairs'
    if (/^(building|basemodule|crypt|tent|watertower|shrine)/.test(key)) return 'building'
    if (/^(tree|rock|mountain|hill|bush|cactus|rubble)/.test(key)) return 'solid'
    return 'prop'
  }
  if (['Figurines', 'Créatures'].includes(assets[model as Kind]?.[2])) return 'figure'
  if (model === 'bridge') return 'bridge'
  if (['castle', 'house'].includes(model)) return 'building'
  if (['mountain', 'rock'].includes(model)) return 'solid'
  return 'prop'
}
function roleOf(c: Entity['components']): AstraProfile['role'] {
  if (c.Dice) return 'prop'
  if (c.Ownership !== undefined || c.Unit) return 'figure'
  if (c.Obstacle) return 'solid'
  return modelRole(c.Mesh.kit ?? c.Mesh.kind)
}

function locate(d: GameDefinition, e: Entity, scale: number) {
  const t = e.components.Transform,
    x = e.components.Astra!
  const { i, j, p } = nearest(d.board, t.position[0], t.position[2])
  x.at = j * d.board.cols + i
  x.layout = { scale, offset: t.position.map((v, k) => v - p[k]) as Vec }
}

function bind(d: GameDefinition, e: Entity, role: AstraProfile['role'], owner?: number) {
  const c = e.components,
    army = d.settings.astra!.army
  const model = c.Mesh.kit ?? (c.Dice ? 'cube' : c.Mesh.kind)
  const scale = Math.min(8, Math.max(0.1, c.Transform.scale[0] / d.board.cellSize))
  const stats = c.Unit
  let p = army.profiles.find(
    (v) =>
      v.role === role &&
      v.model === model &&
      v.scale === scale &&
      (!stats ||
        (v.health === stats.health &&
          v.speed === stats.steps &&
          v.gear[0]?.range === stats.range &&
          v.gear[0]?.damage === stats.power &&
          v.gear[0]?.threshold === stats.threshold)),
  )
  if (!p) {
    if (army.profiles.length >= 100) throw Error('100 profiles')
    p = miniature(uid(), e.name.slice(0, 60), model, role)
    applyStatDefaults(d.settings.astra!.rules, p)
    p.scale = scale
    if (stats && role === 'figure') {
      p.health = stats.health
      p.speed = stats.steps
      Object.assign(p.gear[0], {
        dice: 1,
        range: stats.range,
        damage: stats.power,
        threshold: stats.threshold,
      })
    }
    army.profiles.push(p)
  }
  if (role === 'figure') {
    const counts = d.players.map(() => 0)
    for (const other of d.entities) {
      const seat = other.components.Ownership
      if (seat !== undefined && other.id !== e.id) counts[seat]++
    }
    c.Ownership = owner ?? counts.indexOf(Math.min(...counts))
    c.Unit ??= {
      health: p.health,
      steps: Math.min(8, p.speed),
      range: Math.min(8, p.gear[0].range),
      power: 1,
      threshold: 4,
    }
  } else {
    delete c.Ownership
    delete c.Unit
  }
  c.Astra = {
    profile: p.id,
    at: 0,
    level: 0,
    span: 1,
    unit: '',
    squad: '',
    open: false,
    generated: false,
  }
  locate(d, e, p.scale)
}

// Build a complete candidate before replacing the draft in a single undoable edit.
export function attachBooks(source: GameDefinition, mode: BookMode, grid?: 'square' | 'hex') {
  if (source.settings.astra || bookConflicts(source).length) throw Error('Incompatible project')
  const d = structuredClone(source)
  if (d.board.grid === 'none') {
    if (!grid) throw Error('Grid required')
    d.board.grid = grid
  }
  const a = astraKit(mode).settings.astra!
  a.rules.name = 'Rule Book'
  a.rules.statistics = []
  a.rules.rules = []
  a.rules.language = newKeywordBook()
  a.rules.blockSight = d.board.blockSight ?? true
  a.army.name = 'Army Book'
  a.army.formations = []
  a.field = { name: d.metadata.name.slice(0, 60), seed: d.settings.seed, zones: [], generation: [] }
  d.settings.turns = true
  d.settings.astra = a
  for (const e of d.entities) bind(d, e, roleOf(e.components), e.components.Ownership)
  return parseProject(d)
}

// Keep tactical cells aligned with edits to 3D objects.
export function syncLayout(before: GameDefinition, d: GameDefinition) {
  const a = d.settings.astra!
  const old = new Map(before.entities.map((e) => [e.id, e]))
  let moved = false
  for (const e of d.entities) {
    const c = e.components,
      x = c.Astra,
      last = old.get(e.id)
    if (!x) {
      bind(d, e, roleOf(c), c.Ownership)
      continue
    }
    const p = a.army.profiles.find((v) => v.id === x.profile)
    if (!p) throw Error('Missing profile')
    // A board resize already remapped all cells, supports and zones together.
    if (
      before.board.grid !== d.board.grid ||
      before.board.rows !== d.board.rows ||
      before.board.cols !== d.board.cols ||
      before.board.cellSize !== d.board.cellSize
    )
      continue
    const prior = last?.components
    const shifted =
      JSON.stringify(prior?.Transform.position) !== JSON.stringify(c.Transform.position)
    if (
      shifted ||
      JSON.stringify(prior?.Transform.rotation) !== JSON.stringify(c.Transform.rotation) ||
      JSON.stringify(prior?.Transform.scale) !== JSON.stringify(c.Transform.scale) ||
      JSON.stringify(prior?.Mesh) !== JSON.stringify(c.Mesh) ||
      last?.name !== e.name ||
      last?.group !== e.group
    ) {
      x.generated = false
      if (shifted) {
        x.level = 0
        moved = true
      }
      locate(d, e, p.scale)
    }
  }
  if (moved && d.entities.some((e) => e.components.Astra?.support)) refit(d)
}

export function assignSide(d: GameDefinition, id: string, seat: number | undefined) {
  const e = d.entities.find((e) => e.id === id)!
  const c = e.components
  if (c.Dice || c.Ownership === seat) return
  if (seat !== undefined && c.Ownership !== undefined) c.Ownership = seat
  else bind(d, e, seat === undefined ? 'prop' : 'figure', seat)
}
