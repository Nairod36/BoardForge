import { writeFileSync } from 'node:fs'
import { blank, cards, entity, palette } from '../packages/asset-library/src'
import { cell } from '../packages/shared/src'
import { node } from '../packages/rules-engine/src'
import {
  parseProject,
  type GameDefinition,
  type RuleNode,
  type Kind,
} from '../packages/game-schema/src'

function chain(d: GameDefinition, trigger: RuleNode['trigger'], ...steps: Partial<RuleNode>[]) {
  const x = 60 + 260 * d.rules.nodes.filter((n) => n.kind === 'event').length
  let parent = ''
  const root: Partial<RuleNode> = { kind: 'event', trigger }
  ;[root, ...steps].forEach((step, i) => {
    const id = 'rule' + d.rules.nodes.length
    d.rules.nodes.push({ ...node(step.kind ?? 'effect', id, x, 50 + i * 130), ...step })
    if (parent) d.rules.edges.push({ source: parent, target: id })
    parent = id
  })
}
function piece(d: GameDefinition, k: Kind, x: number, z: number, owner?: number) {
  const e = entity(k, cell(d.board, x, z))
  e.id = k + '-' + d.entities.length
  e.components.Draggable = false
  if (owner !== undefined) {
    e.components.Ownership = owner
    e.components.Mesh.color = d.players[owner].color
  }
  d.entities.push(e)
  return e
}
function save(file: string, d: GameDefinition) {
  writeFileSync(
    'apps/web/src/examples/' + file + '.json',
    JSON.stringify(parseProject(d), null, 2) + '\n',
  )
}
function race(players: number) {
  const d = blank(),
    b = d.board
  d.metadata = {
    name: 'Crystal Path',
    description:
      'Lancez le dé une fois, puis terminez votre tour. Les cases violettes rapportent 3 points. Le premier pion qui rejoint le drapeau gagne.',
  }
  b.grid = 'square'
  b.cols = 9
  b.rows = 7
  b.color = '#449f99'
  for (let i = 2; i < players; i++)
    d.players.push({ name: 'Joueur ' + (i + 1), color: palette[i + 2], health: 20, gold: 3 })
  for (let j = 0; j < 3; j++) {
    for (let i = 0; i < 7; i++) {
      const x = j % 2 ? 7 - i : i + 1,
        y = 5 - j * 2
      const bonus = (i + j * 3) % 4 === 2
      if (bonus) d.settings.bonuses[d.settings.path.length] = 3
      b.terrain[x + ',' + y] = { height: 0.11, color: bonus ? '#b990e0' : '#f4d498' }
      d.settings.path.push(cell(b, x, y))
    }
    if (j < 2) {
      const x = j === 0 ? 7 : 1,
        y = 4 - j * 2
      b.terrain[x + ',' + y] = { height: 0.11, color: '#f4d498' }
      d.settings.path.push(cell(b, x, y))
    }
  }
  for (let i = 0; i < players; i++) {
    const pawn = piece(d, 'pawn', 1, 5, i),
      c = pawn.components
    c.Transform.scale = [0.55, 0.55, 0.55]
    const dx = i % 2 ? 0.235 : -0.235,
      dz = i > 1 ? 0.235 : -0.235
    c.CustomProperties = { runner: true, dx, dz }
    c.Transform.position[0] += dx
    c.Transform.position[2] += dz
  }
  piece(d, 'die', 4, 4)
  piece(d, 'flag', 7, 1)
  for (const [x, z] of [
    [0, 0],
    [2, 2],
    [6, 4],
    [8, 6],
    [4, 0],
  ])
    piece(d, 'crystal', x, z)
  for (const [x, z] of [
    [0, 1],
    [1, 0],
    [5, 2],
    [8, 0],
    [8, 3],
    [0, 6],
  ])
    piece(d, 'tree', x, z)
  chain(
    d,
    'roll',
    { effect: 'advance', source: 'die' },
    { kind: 'condition', source: 'progress', value: d.settings.path.length - 1 },
    { effect: 'win' },
  )
  save('crystal-' + players, d)
}
for (const n of [2, 3, 4]) race(n)
{
  const d = blank(),
    b = d.board
  b.cols = 7
  b.rows = 5
  b.color = '#94b968'
  d.metadata = {
    name: 'Kingdom Tiles',
    description:
      'Sélectionnez un jeton neutre, puis choisissez Conquérir. Chaque région produit 1 or en fin de tour. Une conquête par tour, pour 2 or. Contrôlez 6 territoires pour gagner.',
  }
  d.settings.claimCost = 2
  for (let j = 0; j < b.rows; j++)
    for (let i = 0; i < b.cols; i++) {
      const start = i === 0 && j === 2 ? 0 : i === 6 && j === 2 ? 1 : undefined
      if (j === 0 || j === 4) {
        piece(d, i % 3 ? 'tree' : 'mountain', i, j)
        continue
      }
      if (j !== 2 && i === 3) {
        b.terrain[i + ',' + j] = { color: '#58a9c8', height: 0 }
        continue
      }
      b.terrain[i + ',' + j] = { color: (i + j) % 2 ? '#b5c77a' : '#a1bc6d', height: 0.12 }
      const marker = piece(d, start === undefined ? 'token' : 'castle', i, j, start)
      marker.components.CustomProperties = { claimable: true }
      if (start === undefined) {
        marker.components.Mesh.color = '#ffe2ab'
        marker.components.Transform.scale = [0.69, 0.69, 0.69]
      }
    }
  chain(d, 'end', { effect: 'gain', source: 'territories' })
  chain(d, 'claim', { kind: 'condition', source: 'territories', value: 6 }, { effect: 'win' })
  save('kingdom', d)
}
{
  const d = blank(),
    b = d.board
  b.grid = 'none'
  b.cols = 8
  b.rows = 5
  b.color = '#394464'
  d.metadata = {
    name: 'Arcane Deck',
    description:
      'Piochez dans votre paquet et jouez des cartes en payant leur coût en or. Chaque fin de tour rapporte 2 or. Ramenez la vie adverse à zéro.',
  }
  d.settings.startingHand = 3
  for (let i = 0; i < 2; i++) {
    d.players[i].health = 12
    const deck = piece(d, 'deck', i ? 6 : 1, i ? 1 : 3, i)
    deck.name = 'Grimoire ' + (i + 1)
    deck.components.Deck!.cards = [...cards, ...cards]
    deck.components.Transform.scale = [1.45, 1.45, 1.45]
    piece(d, i ? 'knight' : 'wizard', i ? 5 : 2, i ? 1 : 3, i)
  }
  piece(d, 'crystal', 0, 0)
  piece(d, 'crystal', 7, 4)
  chain(d, 'end', { effect: 'gain', value: 2 })
  chain(
    d,
    'play',
    { kind: 'condition', source: 'enemyHealth', op: '<=', value: 0 },
    { effect: 'win' },
  )
  save('arcane', d)
}
{
  const d = blank(),
    b = d.board
  d.metadata = {
    name: 'Les Veilleurs d’Éther',
    description:
      'Deux actions par tour. Déplacez vos unités ou lancez une impulsion. Chaque relais occupé sans rival à une case rapporte 1 point en fin de tour. Atteignez 5 points ou éliminez les trois unités adverses.',
  }
  d.settings.actions = 2
  d.players[0] = { name: 'Aurore', color: '#559afa', health: 10, gold: 0 }
  d.players[1] = { name: 'Braise', color: '#ff6b4e', health: 10, gold: 0 }
  b.grid = 'square'
  b.cols = 9
  b.rows = 7
  b.cellSize = 1.21
  b.color = '#596682'
  for (let j = 0; j < 7; j++)
    for (let i = 0; i < 9; i++) {
      const plaza = i === 4 && j % 2
      const color = plaza
        ? '#cf9860'
        : i === 0
          ? '#506ca1'
          : i === 8
            ? '#a15555'
            : ['#67728b', '#5d6985', '#626e88', '#718096'][(i + 2 * j + i * j) % 4]
      b.terrain[i + ',' + j] = { color, height: plaza ? 0.105 : 0.068 }
    }
  for (const owner of [0, 1]) {
    const roster: Kind[] = owner ? ['lynx', 'ember', 'sun'] : ['swift', 'warden', 'seer']
    roster.forEach((kind, i) => {
      const unit = piece(d, kind, owner ? 7 : 1, 1 + 2 * i, owner)
      const [health, steps, range, power, threshold] = [
        [3, 3, 2, 1, 3],
        [5, 2, 1, 2, 2],
        [3, 2, 3, 2, 4],
      ][i]
      unit.components.Unit = { health, steps, range, power, threshold }
      unit.components.Draggable = true
      unit.components.Transform.rotation[1] = owner ? -48 : 48
      unit.components.Transform.scale = [1.05, 1.05, 1.05]
    })
  }
  for (const j of [1, 3, 5]) {
    const marker = piece(d, 'rune', 4, j)
    marker.components.Objective = { radius: 1 }
    marker.name = 'Relais ' + (j === 1 ? 'nord' : j === 3 ? 'central' : 'sud')
  }
  for (const x of [0, 8]) {
    for (const z of [0, 6]) piece(d, 'pillar', x, z).components.Obstacle = true
    const gate = piece(d, 'gate', x, 3)
    gate.components.Obstacle = true
    gate.components.Mesh.color = d.players[x ? 1 : 0].color
  }
  for (const x of [2, 6]) {
    for (const z of [2, 4]) {
      const r = piece(d, x + z === 6 ? 'geode' : 'ruin', x, z)
      r.components.Obstacle = true
      r.components.Transform.rotation[1] = x === 2 ? 30 : -30
      r.components.Transform.scale = [0.85, 0.85, 0.85]
    }
  }
  for (const z of [0, 6])
    for (const x of [3, 5]) {
      const r = piece(d, 'campfire', x, z)
      r.components.Transform.scale = [0.64, 0.64, 0.64]
      r.components.Obstacle = true
    }
  chain(
    d,
    'end',
    { effect: 'score', source: 'control' },
    { kind: 'condition', source: 'points', value: 5 },
    { effect: 'win' },
  )
  chain(d, 'pulse', { kind: 'condition', source: 'rivals', op: '=', value: 0 }, { effect: 'win' })
  save('ether', d)
}
