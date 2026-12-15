import type { Card, GameDefinition } from '@tableverse/game-schema'
import { cell } from '@tableverse/shared'
import { astraKit, beaconRun, firstLight, placeAstra, zone } from './astra'

// The shelf uses the workshop's boards, without changing the tutorial graphs or existing saves.
const pitches = {
  path: 'Bank your roll or risk it all on another throw. Land on violet tiles to fuel a sprint to the flag.',
  kingdom:
    'Connect provinces to your castle. Fortify the mines or raid the three-point crown before winter.',
  arcane:
    'Mark your rival, break their ward and chain spells. Keep mana in reserve for a stronger next turn.',
  ether:
    'Lead three specialists. The double relay moves each round. Fight for it or lock down both flanks.',
  banners:
    'Split your formation to hold both banners, or break through the pass. Each elimination also scores.',
  beacon:
    'Race for three signals. The central relay pays double, but you need more presence than your rival.',
  light:
    'Send scouts ahead at dawn. Slip through the woods to score twice as much in the enemy sanctuary as at the relay.',
}

const spells: Card[] = [
  { name: 'Étincelle', family: 'mark', effect: 'damage', power: 1, cost: 1 },
  { name: 'Comète', family: 'burst', effect: 'damage', power: 3, cost: 3 },
  { name: 'Égide', family: 'ward', effect: 'none', power: 4, cost: 2 },
  { name: 'Siphon', family: 'drain', effect: 'damage', power: 2, cost: 2 },
  { name: 'Éclair', family: 'echo', effect: 'damage', power: 1, cost: 1 },
  { name: 'Fracture', family: 'pierce', effect: 'damage', power: 2, cost: 2 },
]

export function tableGame(
  id: NonNullable<GameDefinition['settings']['series']>,
  source: GameDefinition,
) {
  const d = structuredClone(source)
  d.metadata.description = pitches[id]
  d.settings.series = id
  d.rules = { nodes: [], edges: [] }
  d.variables = {}
  if (id === 'path') {
    d.players.forEach((p) => (p.gold = 1))
    for (const k of Object.keys(d.settings.bonuses)) d.settings.bonuses[k] = 1
  }
  if (id === 'arcane') {
    d.players.forEach((p) => {
      p.gold = 3
      p.health = 16
    })
    d.settings.startingHand = 3
    for (const { components: c } of d.entities)
      if (c.Deck) {
        c.Deck.cards = Array.from({ length: 24 }, (_, i) => ({ ...spells[i % spells.length] }))
        c.Deck.shuffleOnStart = true
      }
    d.board.color = '#374266'
    for (const { components: c } of d.entities) c.Draggable = false
    for (let seat = 0; seat < 2; seat++) {
      const color = d.players[seat].color
      // A public spell slot. Its back contains no hand or draw-pile data.
      d.entities.push({
        id: 'spell-' + seat,
        name: '✦',
        group: 'Arcane',
        locked: false,
        hidden: false,
        components: {
          Mesh: { kind: 'card', color, material: 'satin', opacity: 1 },
          Transform: {
            position: [seat ? 0.68 : -0.68, 0, 0],
            rotation: [0, 0, 0],
            scale: [1.65, 1, 1.65],
          },
          Card: { faceUp: false, data: { name: '✦', power: 0, cost: 0, effect: 'none' } },
          Draggable: false,
          CustomProperties: { spellSlot: seat },
        },
      })
    }
  }
  if (id === 'kingdom') {
    d.players.forEach((p) => (p.gold = 2))
    // The odd rows are inset by half a hex at each end. Both capitals have identical approaches.
    const tokens = d.entities.filter((e) => e.components.Mesh.kind === 'token')
    d.board.terrain = {}
    let n = 0
    for (let j = 1; j <= 3; j++)
      for (let i = 0; i < 6; i++) {
        if (j === 2 && i === 0) continue
        const e = tokens[n++],
          c = e.components
        const crown = i === 3 && j === 2,
          mine = (i === 1 || i === 4) && j !== 2
        d.board.terrain[i + ',' + j] = {
          height: crown ? 0.25 : 0.12,
          color: crown ? '#aa74cc' : mine ? '#d09239' : '#98b878',
        }
        c.Transform.position = cell(d.board, i, j)
        c.CustomProperties = { claimable: true, crown, mine }
        c.Mesh.color = crown ? '#cd9aff' : mine ? '#ffd363' : '#f8e7be'
      }
    for (const i of [0, 6]) d.board.terrain[i + ',2'] = { color: '#8aa463', height: 0.12 }
  }
  if (id === 'ether') {
    d.board.blockSight = true
    for (const e of d.entities) {
      const c = e.components
      if (c.Unit) {
        c.Unit.threshold = 1
        if (c.Unit.range === 3) c.Unit.power = 1
        c.CustomProperties = { maxHp: c.Unit.health }
      }
    }
  }
  return d
}

export function battlefield(id: 'banners' | 'beacon' | 'light') {
  const d = id === 'light' ? firstLight() : id === 'beacon' ? beaconRun() : astraKit('wargame')
  d.metadata.description = pitches[id]
  const { field, rules, army, keywords } = d.settings.astra!
  const [wood, mud] = field.zones
  d.entities = d.entities.filter((e) => e.components.Unit)
  d.board.terrain = {}
  field.zones = []
  field.reroll = true
  keywords.push('Signal')
  field.generation[0].exclude.push('Signal')
  field.generation[0].count = 2
  rules.rounds = 6
  const objective = (
    name: string,
    color: string,
    cells: number[],
    points: number,
    majority = false,
  ) => {
    field.zones.push({
      ...zone(name, color, cells),
      tags: ['Signal'],
      objective: { points, mode: majority ? 'majority' : 'exclusive' },
    })
  }
  const terrain = (model: string, ...cells: number[]) => {
    for (const k of cells)
      placeAstra(d, army.profiles.find((p) => p.id === model)!, k, 0, model + k)
  }
  if (id === 'banners') {
    rules.goal = 6
    rules.eliminationPoints = 1
    d.board.color = '#506876'
    objective('North', '#cd9954', [15, 16, 17], 1)
    objective('South', '#cd9954', [81, 82, 83], 1)
    wood.cells = [35, 36, 62, 63]
    mud.cells = [47, 51]
    field.zones.push(wood, mud)
    terrain('wall', 38, 60)
    terrain('bridge', 49)
    terrain('barrier', 27, 71)
  } else if (id === 'beacon') {
    rules.goal = 7
    d.board.color = '#8e684e'
    objective('North', '#4ca2a5', [15, 16, 17], 1)
    objective('South', '#4ca2a5', [81, 82, 83], 1)
    objective('Relay', '#db9c45', [48, 49, 50], 2, true)
    mud.cells = [26, 28, 70, 72]
    field.zones.push(mud)
    terrain('wall', 36, 62, 40, 58)
  } else {
    d.board.color = '#385c50'
    rules.goal = 4
    rules.rounds = 5
    wood.cells = [25, 26, 27, 28, 29, 69, 70, 71, 72, 73]
    field.zones.push(wood, { ...zone('Narrows', '#449988', [49]), traits: { TER07: 1, TER06: 1 } })
    terrain('tree', 26, 28, 70, 72)
    terrain('barrier', 38, 60)
    // The scout can rush a sanctuary, the other figures can follow through if the scout falls.
    objective('Relay', '#d9ac55', [48, 50], 1)

    for (const seat of [0, 1]) {
      objective(
        seat ? 'West' : 'East',
        d.players[seat].color,
        seat ? [35, 46, 57] : [41, 52, 63],
        2,
      )
      field.zones.at(-1)!.seat = seat
    }
  }
  for (const z of field.zones)
    for (const k of z.cells)
      d.board.terrain[(k % 11) + ',' + Math.floor(k / 11)] = { height: 0, color: z.color }
  return d
}
