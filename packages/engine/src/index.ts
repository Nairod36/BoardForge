import { master, visible, audience } from './visibility'
export { master, visible } from './visibility'
import { GameAction, GameDefinition, type GameState, type Entity } from '@tableverse/game-schema'
import { run } from '@tableverse/rules-engine'
import { place, dimensions } from '@tableverse/shared'

function random(state: GameState) {
  state.seed = (Math.imul(1664525, state.seed) + 1013904223) >>> 0
  return state.seed / 4294967296
}
function shuffle<T>(cards: T[], s: GameState) {
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(random(s) * (i + 1))
    ;[cards[i], cards[j]] = [cards[j], cards[i]]
  }
}
export function start(raw: GameDefinition, seed = raw.settings.seed): GameState {
  const d = GameDefinition.parse(raw)
  const state: GameState = {
    entities: d.entities,
    players: d.players.map((p) => ({ ...p, hand: [], points: 0, progress: 0 })),
    variables: d.variables,
    gameMaster: d.settings.gameMaster ?? false,
    phase: 0,
    phases: d.settings.phases ?? ['Action'],
    turn: 1,
    active: 0,
    revision: 0,
    seed,
    winner: null,
    events: [],
    used: [],
  }
  for (const { components: c } of state.entities) {
    if (c.Deck && c.Ownership !== undefined && d.settings.startingHand) {
      shuffle(c.Deck.cards, state)
      state.players[c.Ownership].hand.push(...c.Deck.cards.splice(0, d.settings.startingHand))
    }
  }
  return state
}

export function act(d: GameDefinition, prev: GameState, raw: GameAction, actor = prev.active) {
  const a = GameAction.parse(raw)
  const gm = master(prev, actor) && (a.type === 'move' || a.type === 'reveal')
  if (prev.winner !== null) throw Error('Partie terminée')
  if (
    !Number.isInteger(actor) ||
    !prev.players[actor] ||
    (d.settings.turns && prev.active !== actor && !gm)
  )
    throw Error('Ce n’est pas votre tour')
  const s = structuredClone(prev),
    p = s.players[actor],
    enemy = s.players[(actor + 1) % s.players.length]
  const e = 'id' in a ? s.entities.find((e) => e.id === a.id) : undefined,
    c = e?.components
  if (
    'id' in a &&
    (!e ||
      !visible(s, e, actor) ||
      e.locked ||
      (!gm && c?.Ownership !== undefined && c.Ownership !== actor))
  )
    throw Error('Objet inaccessible')
  let message = '',
    die = 0
  if (a.type === 'phase') {
    if (s.phase + 1 >= s.phases.length) throw Error('Dernière phase du tour')
    message = s.phases[++s.phase]
  } else if (a.type === 'reveal' && gm && c) {
    c.Visibility = 'public'
    message = 'Révélation'
  } else if (a.type === 'discard') {
    if (!p.hand.splice(a.index, 1).length) throw Error('Carte absente')
    message = 'Défausse une carte'
  } else if (a.type === 'deal' && c?.Deck) {
    if (c.Deck.cards.length < s.players.length || s.players.some((x) => x.hand.length >= 100))
      throw Error('Distribution impossible')
    for (const player of s.players) player.hand.push(c.Deck.cards.shift()!)
    message = 'Distribution à tous les joueurs'
  } else if (a.type === 'move' && c && (c.Draggable || gm)) {
    const [x, y, z] = a.position,
      [w, h] = dimensions(d.board)
    if (Math.abs(x) > w / 2 || Math.abs(z) > h / 2 || y < 0 || y > 20)
      throw Error('Position hors plateau')
    c.Transform.position = place(d.board, x, z, false)
    message = 'Déplacement · ' + (c.Card && !c.Card.faceUp ? 'Carte' : e?.name)
  } else if (a.type === 'roll' && c?.Dice) {
    if (d.settings.path.length && s.used.includes('roll')) throw Error('Déjà lancé ce tour')
    die = c.Dice.value = 1 + Math.floor(random(s) * c.Dice.sides)
    message = 'D' + c.Dice.sides + ' → ' + die
  } else if (a.type === 'flip' && c?.Card) {
    c.Card.faceUp = !c.Card.faceUp
    message = c.Card.faceUp ? c.Card.data.name : 'Carte retournée'
  } else if (a.type === 'shuffle' && c?.Deck) {
    shuffle(c.Deck.cards, s)
    message = 'Paquet mélangé'
  } else if (a.type === 'draw' && c?.Deck) {
    if (p.hand.length >= 100) throw Error('Main pleine')
    const card = c.Deck.cards.shift()
    if (!card) throw Error('Paquet vide')
    p.hand.push(card)
    message = 'Pioche une carte'
  } else if (a.type === 'play') {
    const card = p.hand[a.index]
    if (!card || card.cost > p.gold) throw Error('Carte indisponible ou ressources insuffisantes')
    p.gold -= card.cost
    p.hand.splice(a.index, 1)
    if (card.effect === 'damage') enemy.health -= card.power
    if (card.effect === 'heal') p.health += card.power
    if (card.effect === 'gain') p.gold += card.power
    message = 'Joue ' + card.name + ' · ' + card.power
  } else if (
    a.type === 'claim' &&
    c &&
    c.Ownership === undefined &&
    c.CustomProperties?.claimable === true
  ) {
    if (p.gold < d.settings.claimCost || s.used.includes('claim'))
      throw Error('Conquête indisponible ce tour')
    p.gold -= d.settings.claimCost
    c.Ownership = actor
    c.Mesh.color = p.color
    message = 'Territoire conquis'
  } else if (a.type === 'end') message = 'Fin du tour'
  else throw Error('Action incompatible avec cet objet')
  const trace = run(
    d.rules,
    a.type,
    (n) =>
      ({
        phase: s.phase + 1,
        turn: s.turn,
        handSize: p.hand.length,
        constant: n.value,
        die,
        gold: p.gold,
        points: p.points,
        progress: p.progress,
        health: p.health,
        enemyHealth: enemy.health,
        territories: s.entities.filter(
          (x) => x.components.Ownership === actor && x.components.CustomProperties?.claimable,
        ).length,
        variable: s.variables[n.key] ?? 0,
      })[n.source],
    (n, v) => {
      switch (n.effect) {
        case 'set':
          s.variables[n.key] = v
          break
        case 'multiply':
          s.variables[n.key] = (s.variables[n.key] ?? 0) * v
          break
        case 'nextPhase':
          s.phase = Math.min(s.phase + 1, s.phases.length - 1)
          break
        case 'drawCard': {
          const deck = s.entities.find(
            (x) =>
              x.components.Deck?.cards.length &&
              !x.locked &&
              visible(s, x, actor) &&
              (x.components.Ownership === undefined || x.components.Ownership === actor),
          )?.components.Deck
          if (!deck || p.hand.length >= 100) throw Error('Pioche impossible')
          p.hand.push(deck.cards.shift()!)
          break
        }
        case 'add':
          s.variables[n.key] = (s.variables[n.key] ?? 0) + v
          break
        case 'score':
          p.points += v
          break
        case 'gain':
          p.gold += v
          break
        case 'heal':
          p.health += v
          break
        case 'damage':
          enemy.health -= v
          break
        case 'advance': {
          const path = d.settings.path
          const piece = s.entities.find(
            (x) => x.components.Ownership === actor && x.components.CustomProperties?.runner,
          )
          if (!path.length || !piece) throw Error('Parcours ou pion absent')
          p.progress = Math.max(0, Math.min(path.length - 1, Math.floor(p.progress + v)))
          const [x, y, z] = path[p.progress]
          const { dx, dz } = piece.components.CustomProperties ?? {}
          piece.components.Transform.position = [
            x + (typeof dx === 'number' ? dx : 0),
            y,
            z + (typeof dz === 'number' ? dz : 0),
          ]
          p.points += d.settings.bonuses[p.progress] ?? 0
          break
        }
        case 'win':
          s.winner = actor
          break
        case 'message':
          message += ' · ' + n.text
          break
      }
    },
  )
  if (
    [...Object.values(s.variables), p.gold, p.health, p.points, enemy.health].some(
      (v) => !Number.isFinite(v) || Math.abs(v) > 1e12,
    )
  )
    throw Error('Valeur hors limites')
  if (!s.used.includes(a.type)) s.used.push(a.type)
  if (a.type === 'end') {
    s.active = (actor + 1) % s.players.length
    s.turn++
    s.phase = 0
    s.used = []
  }
  s.events = [
    {
      ...(a.type === 'roll' ? { dieId: a.id } : {}),
      ...(e ? { audience: audience(prev, s, e) } : {}),
      player: actor,
      type: a.type,
      revision: ++s.revision,
      message,
      trace,
    },
    ...s.events.slice(0, 49),
  ]
  return s
}

// Explicitly project secrets before serialization. Do not send the definition.
export function project(s: GameState, viewer: number): GameState {
  const result = structuredClone(s)
  result.seed = 0
  result.players.forEach((p, i) => {
    if (i !== viewer) p.hand = []
  })
  result.events = result.events
    .filter((ev) => !ev.audience || ev.audience.includes(viewer))
    .map(({ audience, ...ev }) => ev)
  result.entities = s.entities
    .filter((e) => visible(s, e, viewer))
    .map((e) => structuredClone(e))
    .map((e: Entity) => {
      const c = e.components
      if (c.Deck)
        c.Deck.cards = c.Deck.cards.map(() => ({ name: '?', effect: 'gain', power: 0, cost: 0 }))
      if (c.Card && !c.Card.faceUp) {
        e.name = 'Carte'
        c.Card.data = { name: '?', effect: 'gain', power: 0, cost: 0 }
        delete c.CustomProperties
      }
      return e
    })
  return result
}
