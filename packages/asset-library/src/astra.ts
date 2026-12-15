import type {
  Astra,
  AstraProfile,
  AstraZone,
  GameDefinition,
  Kind,
  Entity,
} from '@tableverse/game-schema'
import { newKeywordBook } from '@tableverse/game-schema'
import { cell, uid } from '@tableverse/shared'
import { blank, entity } from './index'

export function zone(name = 'Sector', color = '#8566c5', cells: number[] = []): AstraZone {
  return {
    name,
    color,
    cells,
    radius: 0,
    tags: [],
    cost: 1,
    cover: 0,
    seat: -1,
    phase: -1,
    keyword: '',
    profile: '',
    deny: [],
  }
}
export function miniature(
  id: string,
  name: string,
  model: string,
  role: AstraProfile['role'] = 'figure',
): AstraProfile {
  return {
    id,
    name,
    role,
    model,
    folder: role === 'figure' ? 'Vanguard' : 'Landscape',
    tags: [],
    scale: 1,
    base: 0.82,
    height: 1.15,
    width: role === 'wall' ? 1 : 0.88,
    depth: 0.88,
    health: 5,
    speed: 6,
    gear:
      role === 'figure'
        ? [
            {
              name: 'Prism',
              sides: 6,
              dice: 2,
              threshold: 4,
              damage: 1,
              range: 5,
              bonus: 0,
              color: '#c4b5fd',
            },
          ]
        : [],
    support: false,
    clear: role === 'stairs' ? 1 : role === 'bridge' ? 0.18 : 0,
    stop: true,
    under: false,
    access: 'all',
    surfaces: [],
  }
}
export function placeAstra(
  d: GameDefinition,
  p: AstraProfile,
  at: number,
  seat = 0,
  id: string = uid(),
) {
  const e = entity('cube')
  e.id = id
  e.components.Astra = {
    profile: p.id,
    at,
    unit: '',
    squad: '',
    level: 0,
    span: 1,
    open: false,
    generated: false,
  }
  if (p.role === 'figure') e.components.Ownership = seat
  d.entities.push(e)
  fit(d, e)
  return e
}
export function fit(d: GameDefinition, e: Entity) {
  const b = d.board,
    c = e.components,
    x = c.Astra!,
    p = d.settings.astra!.army.profiles.find((t) => t.id === x.profile)
  if (!p) return
  const layout = x.layout
  if (layout && (c.Mesh.kit ?? (c.Dice ? 'cube' : c.Mesh.kind)) === p.model) {
    const center = cell(b, x.at % b.cols, Math.floor(x.at / b.cols))
    const t = c.Transform
    t.position = center.map(
      (v, i) => Math.round((v + layout.offset[i]) * 1e9) / 1e9,
    ) as typeof t.position
    if (layout.scale !== p.scale) {
      t.scale = t.scale.map((v) => v * (p.scale / layout.scale)) as typeof t.scale
      layout.scale = p.scale
    }
    applyUnit(e, p)
    return
  }
  delete x.layout
  const size = b.cellSize * p.scale
  e.name = p.name
  e.group = p.folder
  c.Draggable = false
  const kit = p.model.includes(':')
  c.Mesh = {
    kind: kit ? 'cube' : (p.model as Kind),
    ...(kit ? { kit: p.model } : {}),
    color:
      p.role === 'figure'
        ? d.players[c.Ownership!]?.color
        : kit
          ? '#ffffff'
          : p.role === 'bridge'
            ? '#d7a675'
            : p.role === 'prop'
              ? '#3eac86'
              : '#879cb2',
    material: 'satin',
    opacity: 1,
  }
  const pos = cell(b, x.at % b.cols, Math.floor(x.at / b.cols))
  const t = c.Transform
  if (
    !['wall', 'prop', 'building', 'solid', 'door'].includes(p.role) ||
    !t.position ||
    !c.CustomProperties?.free
  )
    t.position = pos
  else t.position[1] = pos[1]
  t.scale = [size * x.span, size, size]
  if (p.role === 'bridge') {
    t.position[1] += Math.max(0, p.clear * size - (p.model === 'bridge' ? 0.16 : 0.1) * size)
    t.scale =
      p.model === 'bridge'
        ? [size * 0.48, size * 0.5, p.width * size * 1.25]
        : [size * 1.02, 0.1 * size, p.width * size]
  }
  if (p.model === 'dungeon:wall')
    t.scale = [size * p.width * x.span, size * p.height, (size * p.depth) / 0.25]
  if (p.role === 'stairs') t.scale = [size, p.clear * size, size]
  if (p.model === 'cube' && p.role !== 'bridge')
    t.scale = [size * p.width * x.span, size * p.height, size * p.depth]
  if (p.model === 'cube') t.scale = t.scale.map((v) => v / 0.8) as typeof t.scale
  applyUnit(e, p)
  if (p.role === 'figure' && !x.level) {
    const steps = d.entities.find(
      (o) =>
        o.components.Astra?.at === x.at &&
        d.settings.astra!.army.profiles.find((q) => q.id === o.components.Astra?.profile)?.role ===
          'stairs',
    )
    const step =
      steps && d.settings.astra!.army.profiles.find((q) => q.id === steps.components.Astra!.profile)
    if (step) t.position[1] += (step.clear * step.scale * b.cellSize) / 2
  }
  if (x.level) {
    const top = d.entities.find(
      (o) =>
        o.components.Astra?.at === x.at &&
        d.settings.astra!.army.profiles.find((q) => q.id === o.components.Astra?.profile)?.role ===
          'bridge',
    )
    const bridge =
      top && d.settings.astra!.army.profiles.find((q) => q.id === top.components.Astra!.profile)
    if (bridge) t.position[1] += bridge.clear * bridge.scale * b.cellSize
  }
}
function applyUnit(e: Entity, p: AstraProfile) {
  const c = e.components
  if (p.role === 'figure') {
    c.Unit = {
      ...c.Unit,
      health: p.health,
      steps: Math.min(p.speed, 8),
      threshold: c.Astra?.layout ? Math.min(p.gear[0]?.threshold ?? 4, 6) : 4,
      power: c.Astra?.layout ? Math.min(p.gear[0]?.damage ?? 1, 10) : 1,
      range: Math.min(p.gear[0]?.range ?? 1, 8),
    }
  } else delete c.Unit
}
export function refit(d: GameDefinition) {
  for (const e of d.entities) fit(d, e)
  const done = new Set<string>()
  function placeOn(e: Entity, chain = new Set<string>()) {
    if (done.has(e.id)) return
    if (chain.has(e.id)) throw Error('Support cycle')
    chain.add(e.id)
    const support = d.entities.find((o) => o.id === e.components.Astra?.support)
    if (!support) return
    placeOn(support, chain)
    const p = d.settings.astra!.army.profiles.find(
      (q) => q.id === support.components.Astra!.profile,
    )
    if (p) {
      const [x, y, z] = support.components.Transform.position
      // A measured mesh can have an off-centre pivot and a different height
      // from its profile. Keep the contact point chosen in the 3D inspector.
      const props = e.components.CustomProperties
      const dx = props?.bfStackX,
        dy = props?.bfStackY,
        dz = props?.bfStackZ
      e.components.Transform.position =
        typeof dx === 'number' && typeof dy === 'number' && typeof dz === 'number'
          ? [x + dx, y + dy, z + dz]
          : [x, y + p.height * p.scale * d.board.cellSize, z]
      e.components.Astra!.at = support.components.Astra!.at
    }
    done.add(e.id)
  }
  for (const e of d.entities) placeOn(e)
}
export function astraKit(mode: Astra['mode']): GameDefinition {
  const d = blank(),
    war = mode === 'wargame'
  d.metadata = {
    name: war ? 'Twin banners' : 'Mist crossing',
    description:
      'Control the crossing. Eliminate the opposing force or lead on points at the end of round 8. Each elimination scores one point.',
  }
  d.board = {
    ...d.board,
    cols: 11,
    rows: 9,
    color: '#46756c',
    cmPerCell: 3,
    cellSize: 1.2,
  }
  d.players[0].color = '#63d5fe'
  d.players[1].color = '#fc8374'
  const scout = miniature('scout', 'Scout', 'wizard'),
    titan = miniature('titan', 'Guardian', 'knight'),
    mystic = miniature('mystic', 'Oracle', 'seer')
  scout.tags = ['Scout']
  scout.gear.push({
    ...scout.gear[0],
    name: 'Halo',
    range: 2,
    dice: 3,
    threshold: 3,
    color: '#6cd7ee',
  })
  Object.assign(titan, { scale: 1.5, health: 8, speed: 4, tags: ['Heavy'] })
  titan.gear[0].range = 2
  titan.gear[0].damage = 2
  mystic.gear = [
    {
      ...mystic.gear[0],
      name: 'Moonstone',
      dice: 1,
      sides: 8,
      range: 6,
      damage: 2,
      color: '#ffb980',
    },
  ]
  const wall = miniature('wall', 'Rampart', 'dungeon:wall', 'wall'),
    barrier = miniature('barrier', 'Dungeon · Barrier', 'dungeon:barrier', 'wall'),
    bridge = miniature('bridge', 'Crossing', 'bridge', 'bridge'),
    door = miniature('gate', 'Gate', 'dungeon:wall_doorway_door', 'door'),
    stairs = miniature('stairs', 'Steps', 'dungeon:stairs', 'stairs')
  Object.assign(wall, { width: 1, depth: 0.42, height: 1.2 })
  Object.assign(barrier, { width: 1, depth: 0.126, height: 0.275 })
  Object.assign(bridge, {
    width: 1.05,
    stop: false,
    clear: 0.18,
    access: 'axis',
    tags: ['Bridge'],
  })
  Object.assign(stairs, { clear: 1, access: 'axis' })
  door.depth = 0.25
  const wood = {
    ...zone('Grove', '#1c5147', [26, 27, 37]),
    tags: ['Forest'],
    cover: 1,
  }
  const mud = {
    ...zone('Shale', '#ae8059', [58, 59, 60, 70]),
    tags: ['Rough'],
    cost: 2,
  }
  const phase = {
    name: 'Maneuver',
    individual: 2,
    unit: 2,
    squad: 2,
    reset: 'phase' as const,
    payEach: true,
    capSingles: false,
    move: 1,
    attack: 1,
    open: 1,
  }
  d.settings.astra = {
    mode,
    keywords: ['Scout', 'Heavy', 'Forest', 'Bridge', 'Rough', 'Mist'],
    rules: {
      name: 'Crossing rules',
      phases: [phase],
      rules: [
        {
          name: 'Camouflage',
          when: 'enter',
          where: 'Forest',
          selector: 'tag',
          who: 'Scout',
          effect: 'hide',
          duration: 0,
          amount: 1,
          stack: false,
          priority: 10,
        },
      ],
      step: 0.25,
      tolerance: 0.02,
      reveal: 1,
      allies: true,
      spectators: 'public',
      goal: 0,
      rounds: 8,
      blockSight: true,
      distance: 'cells',
    },
    army: {
      name: 'Wardens',
      profiles: [
        scout,
        mystic,
        titan,
        wall,
        barrier,
        door,
        bridge,
        stairs,
        miniature('tree', 'Pine', 'tree', 'prop'),
        miniature('rock', 'Boulder', 'rock', 'solid'),
      ],
      activation: war ? 'choice' : 'individual',
      cohesion: 4,
      maxMembers: 6,
      ...(war
        ? {
            formations: [
              {
                name: 'Vanguard',
                grid: 'hex' as const,
                tags: [],
                members: [
                  { profile: 'scout', q: 0, r: 0, yaw: 0, level: 0, unit: 'A', squad: 'I' },
                  { profile: 'mystic', q: 1, r: -2, yaw: 0, level: 0, unit: 'A', squad: 'I' },
                ],
              },
            ],
          }
        : {}),
    },
    field: {
      name: 'Shrouded pass',
      seed: 217,
      zones: [wood, mud],
      generation: [
        {
          profile: 'rock',
          count: 3,
          spacing: 3,
          frequency: 100,
          maxHeight: 0,
          exclude: ['Rough', 'Forest', 'Bridge'],
        },
      ],
    },
  }
  for (const z of [wood, mud])
    for (const k of z.cells)
      d.board.terrain[(k % 11) + ',' + Math.floor(k / 11)] = {
        color: z.color,
        height: 0,
      }
  const tree = d.settings.astra.army.profiles.find((x) => x.id === 'tree')!
  tree.scale = 0.52
  d.board.terrain['5,4'] = { height: 0, color: '#3886af' }
  for (const side of [0, 1]) {
    const at = (n: number) => (side ? 98 - n : n)
    const band = war ? [scout, mystic, titan] : [scout, titan]
    band.forEach((p, i) => {
      const e = placeAstra(d, p, at([45, 23, 68][war ? i : i * 2]), side, p.id + '-' + side)
      if (war) {
        e.components.Astra!.unit = i === 2 ? 'B' : 'A'
        e.components.Astra!.squad = 'I'
      }
    })
  }
  for (const [p, n] of [
    [wall, 38],
    [wall, 60],
    [bridge, 49],
    [door, 71],
    [barrier, 16],
  ] as const)
    placeAstra(d, p, n, 0, p.id + n)
  for (const k of [26, 27, 37]) {
    const pine = placeAstra(d, tree, k, 0, 'pine' + k)
    pine.components.CustomProperties = { free: true }
    pine.components.Transform.position[2] -= 0.36
    pine.components.Transform.position[0] += 0.27
  }
  return d
}

// An editable objective scenario. The two introductory kits keep their original scoring.
export function beaconRun() {
  const d = astraKit('wargame')
  d.metadata = {
    name: 'Beacon run',
    description:
      'Control the beacons. A lone side holds a flank for one point. The southern relay awards two for numerical superiority. First to five, or lead after six rounds.',
  }
  const { rules, field } = d.settings.astra!
  rules.name = 'Signal race'
  rules.rounds = 6
  rules.goal = 5
  rules.eliminationPoints = 0
  rules.fromBases = true
  rules.rules.push({
    when: 'ability',
    name: 'Resonance',
    selector: 'tag',
    who: '',
    where: '',
    effect: 'inspire',
    amount: 1,
    duration: 1,
    stack: false,
    priority: 1,
  })
  field.name = 'Three beacons'
  for (const [name, color, cells, points] of [
    ['West', '#7664b2', [47], 1],
    ['East', '#7664b2', [51], 1],
    ['Relay', '#b98840', [82, 81, 83], 2],
  ] as const) {
    field.zones.push({
      ...zone(name, color, [...cells]),
      objective: { points, mode: points === 1 ? 'exclusive' : 'majority' },
    })
    for (const n of cells)
      d.board.terrain[(n % d.board.cols) + ',' + Math.floor(n / d.board.cols)] = {
        height: 0,
        color,
      }
  }
  return d
}

// A separate scenario keeps classic kits and existing saves on their original dice rules.
export function firstLight() {
  const d = beaconRun(),
    a = d.settings.astra!
  d.metadata = {
    name: 'First light',
    description:
      'Move your scouts before the first round. Use the grove to hide, protect your leader and hold the relay. Reach five points or lead after six rounds.',
  }
  a.rules.name = 'First light'
  a.rules.language = newKeywordBook()
  a.rules.rules = a.rules.rules.filter((r) => r.name !== 'Camouflage')
  a.rules.language.rules.push(
    {
      name: 'Grove veil',
      verb: 'EFF01',
      key: 'CAP02',
      at: 'DCL05',
      to: 'self',
      lifetime: 'zone',
      value: 1,
      by: 'tag',
      who: 'Scout',
      priority: 10,
      enabled: true,
      conditions: [[{ key: 'area@Forest', on: 'self', op: 'yes', value: 1 }]],
      except: [],
    },
    {
      name: 'Heavy stride',
      verb: 'EFF06',
      key: 'ACT02',
      by: 'tag',
      who: 'Heavy',
      priority: 10,
      enabled: true,
      conditions: [],
      except: [[{ on: 'self', key: 'PRO04', op: 'yes', value: 1 }]],
    },
  )
  const [scout, oracle, guardian] = a.army.profiles
  scout.traits = { PRO01: 1, CAP01: 2, STA02: 3, STA03: 5 }
  scout.gear[0].traits = { STA10: 4, ARM02: 1, ARM01: 1 }
  oracle.traits = { PRO01: 1, ENT11: 1, STA03: 4 }
  oracle.gear[0].traits = { ARM03: 1, STA10: 5, STA11: 1 }
  oracle.gear[0].sides = 6
  guardian.traits = { PRO03: 1, PRO06: 2, STA02: 5, STA03: 3, STA06: 2 }
  guardian.gear[0].traits = { STA10: 6, STA11: 2 }
  a.field.zones[0].traits = { TER11: 1, TER12: 1 }
  a.field.zones.push({ ...zone('Narrows', '#449988', [49]), traits: { TER07: 1, TER06: 1 } })
  return d
}
