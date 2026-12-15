import { pack } from './packs'
import { scenario } from './scenario'
import { isCampaign, duelRoles, collection, type Title } from '@tableverse/game-schema'
import { atelier } from './atelier'
import type { Entity, GameDefinition, Kind, Vec, Board, Card } from '@tableverse/game-schema'
import { cell, uid } from '@tableverse/shared'

export const palette = [
  '#538aff',
  '#9664f5',
  '#e44b50',
  '#ef9951',
  '#f1cc57',
  '#48bf91',
  '#4ec6dd',
  '#d7dbe6',
]
export const assets: Record<Kind, [string, string, string]> = {
  wizard: ['Mage', '#4877ed', 'Figurines'],
  knight: ['Chevalier', '#dc4450', 'Figurines'],
  pawn: ['Pion', '#9b67ea', 'Figurines'],
  die: ['Dé', '#f0e9d6', 'Accessoires'],
  deck: ['Paquet', '#7158b7', 'Accessoires'],
  card: ['Carte', '#378694', 'Accessoires'],
  tree: ['Sapin', '#378264', 'Décors'],
  castle: ['Château', '#6492d9', 'Décors'],
  mountain: ['Montagne', '#8795a5', 'Décors'],
  crystal: ['Cristal', '#9363e5', 'Décors'],
  chest: ['Coffre', '#a75d2d', 'Accessoires'],
  bridge: ['Pont', '#ad7446', 'Décors'],
  token: ['Jeton', '#e7ab3c', 'Accessoires'],
  house: ['Maison', '#c35037', 'Décors'],
  rock: ['Rocher', '#939395', 'Décors'],
  flag: ['Drapeau', '#d34653', 'Décors'],
  ...atelier,
  cube: ['Cube', '#7f96d5', 'Formes'],
  sphere: ['Sphère', '#d25b8f', 'Formes'],
  cylinder: ['Cylindre', '#44b5af', 'Formes'],
}
export const cards: Card[] = [
  { name: 'Éclat solaire', power: 3, cost: 1, effect: 'damage' },
  { name: 'Source', power: 2, cost: 1, effect: 'heal' },
  { name: 'Trésor', power: 3, cost: 0, effect: 'gain' },
  { name: 'Tempête', power: 5, cost: 2, effect: 'damage' },
  { name: 'Étincelle', power: 2, cost: 0, effect: 'damage' },
  { name: 'Éclipse', power: 4, cost: 1, effect: 'damage' },
]
export function entity(kind: Kind, position: Vec = [0, 0, 0]): Entity {
  const [name, color, group] = assets[kind]
  return {
    id: uid(),
    name,
    group,
    hidden: false,
    locked: false,
    components: {
      Transform: { position, rotation: [0, 0, 0], scale: [1, 1, 1] },
      Mesh: { kind, color, material: 'satin', opacity: 1 },
      Draggable: !['Décors', 'Bâtiments'].includes(group),
      ...(kind === 'die' ? { Dice: { sides: 6, value: 5 } } : {}),
      ...(kind === 'deck' ? { Deck: { cards: structuredClone(cards) } } : {}),
      ...(kind === 'card' ? { Card: { data: structuredClone(cards[0]), faceUp: false } } : {}),
    },
  }
}
export function emptyBoard(): Board {
  return {
    cols: 10,
    rows: 8,
    grid: 'hex',
    color: '#83aa78',
    thickness: 0.36,
    cellSize: 1,
    terrain: {},
  }
}
export function blank(): GameDefinition {
  return {
    schemaVersion: 1,
    metadata: { name: 'Nouveau plateau', description: '' },
    board: emptyBoard(),
    entities: [],
    players: [
      { name: 'Joueur 1', color: palette[0], health: 20, gold: 3 },
      { name: 'Joueur 2', color: palette[2], health: 20, gold: 3 },
    ],
    variables: {},
    rules: { nodes: [], edges: [] },
    settings: { turns: true, seed: 42, path: [], bonuses: {}, claimCost: 0, startingHand: 0 },
  }
}
export function duel(): GameDefinition {
  const d = blank()
  d.metadata = {
    name: 'Duel des remparts',
    description: 'Brisez le bouclier adverse, puis réduisez les points de vie à zéro.',
  }
  d.settings.duel = true
  Object.assign(d.board, { grid: 'none', cols: 3, rows: 2, cellSize: 3, color: '#165951' })
  const cards = pack('classic')
  const take = (name: string) =>
    cards.splice(
      cards.findIndex((c) => c.name === name),
      1,
    )[0]
  for (const [seat, player] of d.players.entries()) {
    player.gold = 0
    player.color = seat ? '#fbac67' : '#65c9fc'
    const shield = take(seat ? '6♣' : '6♠')
    const life = take(seat ? 'K♦' : 'K♥')
    duelRoles.forEach((role, i) => {
      const e = entity('card', [[-3.1, -0.82, 1.46][i], 0, seat ? -1.4 : 1.4])
      e.id = role + '-' + seat
      e.name = ['Attaque', 'Bouclier', 'Vie'][i]
      e.locked = true
      const c = e.components
      c.Ownership = seat
      c.Draggable = false
      c.Mesh.color = player.color
      c.Transform.scale = [2, 1, 2]
      if (role === 'shield') c.Transform.rotation[1] = 90
      // Attack slots are filled from the shuffled pack when the game starts.
      c.Card = {
        role,
        faceUp: true,
        data:
          role === 'attack'
            ? { name: '?', power: 0, effect: 'none', cost: 0 }
            : role === 'shield'
              ? { ...shield, power: 6 }
              : { ...life, power: player.health },
      }
      d.entities.push(e)
    })
  }
  const draw = entity('deck', [3.42, 0, 0])
  draw.id = 'draw'
  draw.name = 'Pioche'
  draw.locked = true
  draw.components.Draggable = false
  draw.components.Mesh.color = '#39295e'
  draw.components.Transform.scale = [1.6, 1, 1.6]
  draw.components.Deck = { cards, shuffleOnStart: true, opening: 0 }
  d.entities.push(draw)
  return d
}
export function island() {
  const d = blank(),
    b = d.board
  d.metadata.name = 'Les Îles d’Astral'
  const water = [
    '0000110000',
    '0000110000',
    '0000011000',
    '0000110000',
    '0000110000',
    '0001100000',
    '0001100000',
    '0011000000',
  ]
  const greens = ['#8cb969', '#9ec775', '#80b675', '#92bf72', '#a6c970', '#95bb63']
  const trail = [
    '0,5',
    '1,5',
    '2,4',
    '3,4',
    '4,4',
    '5,4',
    '6,4',
    '6,3',
    '7,2',
    '8,2',
    '8,1',
    '2,3',
    '2,2',
    '2,1',
    '1,1',
    '6,5',
    '7,6',
    '8,6',
    '9,6',
  ]
  for (let j = 0; j < b.rows; j++)
    for (let i = 0; i < b.cols; i++) {
      const k = i + ',' + j,
        wet = water[j][i] === '1',
        path = trail.includes(k)
      b.terrain[k] = {
        color: wet
          ? ['#459eba', '#54b6ce', '#48abc7'][(i + j) % 3]
          : path
            ? '#e4c28a'
            : greens[(i * 7 + j * 3 + i * j * 5) % 6],
        height: wet ? 0 : path ? 0.12 : [0.14, 0.16, 0.19, 0.23][(i * 5 + j * 3) % 4],
      }
    }
  function add(
    kind: Kind,
    i: number,
    j: number,
    name: string,
    s = 1,
    rotation = 0,
    color?: string,
  ) {
    const e = entity(kind, cell(b, i, j))
    e.name = name
    e.components.Transform.scale = [s, s, s]
    e.components.Transform.rotation[1] = rotation
    if (color) e.components.Mesh.color = color
    d.entities.push(e)
    return e
  }
  add('wizard', 2, 4, 'Mage azur', 1.12, 27)
  add('knight', 7, 5, 'Chevalier rubis', 1.04, -24)
  add('pawn', 2, 1, 'Pion améthyste', 1, 0, '#ad51cf')
  add('castle', 7, 1, 'Fort d’Astral', 1.38, 11, '#5274cf')
  add('bridge', 4, 4, 'Pont de bois', 1).components.Transform.position[0] += 0.5
  add('mountain', 1, 0, 'Pic du nord', 1.3, 8)
  add('mountain', 2, 0, 'Crête enneigée', 1.05, -12)
  add('mountain', 9, 3, 'Pic de l’est', 1.24, 38)
  add('crystal', 0, 4, 'Géode', 0.94)
  add('crystal', 8, 0, 'Cristaux', 0.72)
  add('crystal', 5, 7, 'Améthyste', 0.8)
  add('chest', 8, 6, 'Coffre doré', 0.9, -20)
  add('die', 2, 6, 'Dé à 6 faces', 0.92, -13)
  add('flag', 9, 6, 'Étendard', 0.95, 0, '#dc4940')
  ;[
    [0, 1, 1],
    [0, 2, 0.76],
    [1, 2, 0.72],
    [3, 0, 0.74],
    [3, 2, 0.69],
    [0, 6, 0.9],
    [1, 6, 0.68],
    [1, 7, 1.05],
    [5, 6, 0.82],
    [6, 7, 0.72],
    [9, 1, 0.91],
    [8, 3, 0.8],
    [9, 4, 0.85],
    [6, 0, 0.85],
  ].forEach(([i, j, s], n) =>
    add('tree', i, j, 'Sapin ' + (n + 1), s, n * 45, n % 2 ? '#257457' : '#327e52'),
  )
  return d
}
export { modelTriangles, triangles, readTexture, imageSize } from './imports'
export { deckFile } from './deck'
export { packs, pack, type Pack } from './packs'

export function edition(id: Title, seats: number): GameDefinition {
  const d = blank()
  const { name, summary, max } = collection[id]
  if (!Number.isInteger(seats) || seats < 2 || seats > max)
    throw Error('Nombre de joueurs invalide')
  d.metadata = { name, description: summary }
  d.settings.edition = id
  if (isCampaign(id)) {
    d.settings.campaign = scenario(id)
    Object.assign(d.board, { rows: 9, cols: 9, grid: 'square' })
  }
  d.players = Array.from({ length: seats }, (_, i) => ({
    name: 'Joueur ' + (i + 1),
    color: ['#64d9fa', '#ff9477', '#c6a0ff', '#93e595', '#f8cf65', '#f193cb'][i],
    health: 20,
    gold: 0,
  }))
  return d
}
export * from './astra'
export { tableGame, battlefield } from './tables'
