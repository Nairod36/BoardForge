import { playSeries, setupSeries } from './series'
export * as series from './series'
import { roll, variableMap } from './scenery'
export * as scenery from './scenery'
import { setup, playAstra, deploymentIssues } from './astra'
export * as astra from './astra'
import {
  advanceWorkshop,
  checkStage,
  configureCard,
  context,
  prepareRuntime,
  projectRuntime,
  useCraft,
} from './mechanics'
export { skillChoices } from './mechanics'
import { dealEdition, playEdition, filterEdition } from './collection'
import { reactGale } from './gale'
export { matched, pokerHand, twentyOne } from './classicCards'
export { goScore } from './classicBoard'
import { dealDuel, playDuel } from './duel'
export { canRecharge, duelCard } from './duel'
import { master, visible, audience } from './visibility'
export { master, visible } from './visibility'
import {
  maxBytes,
  maxCards,
  GameAction,
  GameDefinition,
  type GameState,
  type Entity,
} from '@tableverse/game-schema'
import { run } from '@tableverse/rules-engine'
import { options, controller, standing } from './tactics'
export { options, controller, standing } from './tactics'
export { decide, legalMoves, botLevels, type BotLevel, type BotRequest } from './bots'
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
function sceneryLayout(game: GameState) {
  return JSON.stringify(
    game.entities
      .flatMap((e) => {
        const c = e.components
        const source =
          c.CustomProperties?.bfScatter ?? (c.Astra?.generated ? c.Astra.profile : undefined)
        return source ? [JSON.stringify([source, c.Transform.position])] : []
      })
      .sort(),
  )
}

// Keep the winning seed so replaying a turn never triggers another roll.
// A constrained board may only admit one layout, so retries are bounded.
export function startMatch(
  d: GameDefinition,
  draw: () => number,
  previous?: GameState,
  limit = maxBytes,
) {
  const last = previous && variableMap(d) ? sceneryLayout(previous) : undefined
  for (let attempt = 0; ; attempt++) {
    const seed = draw()
    const game = start(d, seed, false, limit)
    if (last === undefined || attempt === 3 || sceneryLayout(game) !== last) return { seed, game }
  }
}
export function start(
  raw: GameDefinition,
  seed = raw.settings.seed,
  draft = false,
  limit = maxBytes,
): GameState {
  const original = GameDefinition.parse(raw)
  const d = !draft && variableMap(original) ? roll(original, seed, limit) : original
  const state: GameState = {
    ...(d.settings.series ? { series: d.settings.series } : {}),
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
    ...(d.settings.actions
      ? { actions: { limit: d.settings.actions, remaining: d.settings.actions } }
      : {}),
    used: [],
  }
  // Advertise unconditional denials to clients without exposing the rule graph.
  // The server still evaluates the graph for every submitted intention.
  const denied = new Set(
    d.rules.nodes.filter((n) => n.kind === 'effect' && n.effect === 'reject').map((n) => n.id),
  )
  const blocked = d.rules.nodes
    .filter(
      (n) =>
        n.kind === 'event' && d.rules.edges.some((e) => e.source === n.id && denied.has(e.target)),
    )
    .map((n) => n.trigger)
  if (blocked.length) state.blockedActions = blocked
  for (const entity of state.entities) {
    const c = entity.components
    if (!c.Deck) continue
    const count = c.Deck.opening ?? (c.Ownership === undefined ? 0 : d.settings.startingHand)
    if (c.Deck.shuffleOnStart ?? count > 0) shuffle(c.Deck.cards, state)
    const recipients =
      c.Ownership === undefined
        ? state.players.filter((_, seat) => visible(state, entity, seat))
        : [state.players[c.Ownership]]
    if (!recipients.length) continue
    // Deal complete rounds only. A short pack must not favour the first seat.
    for (let n = 0; n < count; n++) {
      if (
        c.Deck.cards.length < recipients.length ||
        recipients.some((p) => p.hand.length >= maxCards)
      )
        break
      for (const p of recipients) p.hand.push(c.Deck.cards.shift()!)
    }
  }
  if (state.series) setupSeries(d, state)
  if (d.settings.edition)
    dealEdition(
      state,
      d.settings.edition,
      d.settings.campaign,
      d.settings.teams,
      d.settings.variant,
    )
  if (d.settings.duel) dealDuel(state, d.settings.variant)
  for (const {
    components: { Unit },
  } of state.entities)
    if (Unit) Unit.maxHealth = Unit.health
  if (d.settings.astra) {
    setup(state, d)
    if (!draft) {
      const issues = deploymentIssues(d.board, state)
      if (issues.length) throw Error(issues.slice(0, 4).join(' · '))
      if (d.settings.astra.field.starts) {
        state.astra!.deployment = { roster: state.entities.filter((e) => e.components.Unit) }
        state.entities = state.entities.filter((e) => !e.components.Unit)
      }
    }
  }
  if (d.settings.workshop) prepareRuntime(state, d.settings.workshop)
  return state
}

export function onBoard(board: GameDefinition['board'], [x, y, z]: [number, number, number]) {
  const [width, depth] = dimensions(board)
  return Math.abs(x) <= width / 2 && Math.abs(z) <= depth / 2 && y >= 0 && y <= 20
}

export function act(d: GameDefinition, prev: GameState, raw: GameAction, actor = prev.active) {
  const a = GameAction.parse(raw)
  if (prev.series) return playSeries(d, prev, a, actor, random)
  if (prev.astra) return playAstra(d.board, prev, a, actor)
  if (a.type === 'astra' || a.type === 'deployment') throw Error('Missing wargame rules')
  const w = d.settings.workshop
  if (a.type === 'craft' && (!w || !prev.runtime)) throw Error('Mécanique indisponible')
  if (!w || !prev.runtime) return base(d, prev, a, actor)
  if (!Number.isInteger(actor) || !prev.players[actor]) throw Error('Siège invalide')
  checkStage(prev, w, a, actor)
  const result = a.type === 'craft' ? useCraft(d, prev, actor, a) : base(d, prev, a, actor)
  const move =
    (w.laws.length || w.riposte) && a.type === 'choose'
      ? project(prev, actor).match?.choices[a.index]
      : undefined
  return advanceWorkshop(d, prev, result, actor, a, context(a, prev, actor, move))
}
function base(d: GameDefinition, prev: GameState, a: GameAction, actor: number): GameState {
  if (a.type === 'astra' || a.type === 'deployment') throw Error('Missing wargame rules')
  if (a.type === 'gale') {
    if (d.settings.edition !== 'gale') throw Error('Réaction réservée à Rafale')
    return reactGale(prev, actor, a.choice)
  }
  if (prev.match || a.type === 'choose') {
    if (!prev.match || a.type !== 'choose' || prev.match.id !== d.settings.edition)
      throw Error('Choix indisponible')
    return playEdition(prev, actor, a.index, a.input)
  }
  if (d.settings.duel) return playDuel(prev, actor, a, () => start(d, prev.seed))
  if (a.type === 'duel') throw Error('Action réservée au duel')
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
  let pulse: GameState['events'][number]['pulse']
  let recipient: Entity | undefined
  const shown = () => s.entities.filter((o) => visible(s, o, actor))
  if (c?.Unit && (a.type === 'move' || a.type === 'pulse') && !gm) {
    if (!e || !standing(e)) throw Error('Unité inactive')
    if (s.actions && s.actions.remaining-- <= 0) throw Error('Terminez votre tour')
  }
  let matches = 1
  let message = '',
    die = 0
  if (a.type === 'pulse' && e && c?.Unit) {
    const target = options(d.board, shown(), e).targets.find((t) => t.id === a.target)
    if (!target?.components.Unit) throw Error('Cible hors de portée')
    recipient = target
    const other = target.components.Unit
    die = 1 + Math.floor(random(s) * 6)
    const damage =
      die >= c.Unit.threshold ? Math.min(other.health, c.Unit.power + (die === 6 ? 1 : 0)) : 0
    other.health -= damage
    pulse = {
      from: c.Transform.position,
      to: target.components.Transform.position,
      damage,
      target: target.id,
    }
    message =
      'D6 → ' +
      die +
      ' · ' +
      target.name +
      ' · ' +
      (!damage ? 'Esquive' : !other.health ? 'Hors jeu' : '−' + damage + ' PV')
  } else if (a.type === 'phase') {
    if (s.phase + 1 >= s.phases.length) throw Error('Dernière phase du tour')
    message = s.phases[++s.phase]
  } else if (a.type === 'reveal' && gm && c) {
    c.Visibility = 'public'
    message = 'Révélation'
  } else if (a.type === 'discard') {
    if (!p.hand.splice(a.index, 1).length) throw Error('Carte absente')
    message = 'Défausse une carte'
  } else if (a.type === 'deal' && c?.Deck) {
    if (c.Deck.cards.length < s.players.length || s.players.some((x) => x.hand.length >= maxCards))
      throw Error('Distribution impossible')
    for (const player of s.players) player.hand.push(c.Deck.cards.shift()!)
    message = 'Distribution à tous les joueurs'
  } else if (a.type === 'move' && c && (c.Draggable || gm)) {
    const [x, , z] = a.position
    if (!onBoard(d.board, a.position)) throw Error('Position hors plateau')
    if (c.Unit && e && !gm) {
      const dest = place(d.board, x, z, true)
      const legal = options(d.board, shown(), e).points.find(
        ([cx, , cz]) => cx === dest[0] && cz === dest[2],
      )
      if (!legal) throw Error('Choisissez une case libre en surbrillance')
      c.Transform.position = legal
    } else c.Transform.position = place(d.board, x, z, false)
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
    if (p.hand.length >= maxCards) throw Error('Main pleine')
    const card = c.Deck.cards.shift()
    if (!card) throw Error('Paquet vide')
    p.hand.push(card)
    message = 'Pioche une carte'
  } else if (a.type === 'play') {
    const card = p.hand[a.index]
    if (!card || card.cost > p.gold) throw Error('Carte indisponible ou ressources insuffisantes')
    p.gold -= card.cost
    p.hand.splice(a.index, 1)
    if (!d.settings.workshop && card.effect === 'damage') enemy.health -= card.power
    if (card.effect === 'heal') p.health += card.power
    if (card.effect === 'gain') p.gold += card.power
    if (card.effect === 'none' || card.ability) {
      const top = s.played?.[0]
      if (
        top?.family &&
        card.family &&
        top.family !== card.family &&
        (!card.rank || top.rank !== card.rank)
      )
        matches = 0
      if (d.settings.workshop) configureCard(s, actor, card, matches, d.settings.workshop)
      if (card.ability?.kind === 'wild') matches = 1
      const { name, family, rank } = card
      s.played = [
        { player: actor, name, ...(family ? { family } : {}), ...(rank ? { rank } : {}) },
        ...(s.played ?? []).slice(0, 11),
      ]
      for (const piece of s.entities) {
        const face = piece.components.Card
        if (face?.showPlayed) {
          face.data = { ...card }
          face.faceUp = true
        }
      }
    }
    if (d.settings.workshop && !card.ability && card.effect !== 'none')
      configureCard(s, actor, card, matches, d.settings.workshop)
    message = 'Joue ' + card.name + (card.effect === 'none' ? '' : ' · ' + card.power)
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
  const tactical = d.rules.nodes.some((n) => n.source === 'control' || n.source === 'rivals')
    ? shown()
    : []
  const stock = d.rules.nodes.some((n) => n.source === 'stock')
    ? shown().reduce((sum, e) => {
        const c = e.components
        return (
          sum +
          (!e.locked && (c.Ownership === undefined || c.Ownership === actor)
            ? (c.Deck?.cards.length ?? 0)
            : 0)
        )
      }, 0)
    : 0
  const control = tactical.filter(
    (o) => o.components.Objective && controller(d.board, tactical, o) === actor,
  ).length
  const rivals = tactical.filter((o) => standing(o) && o.components.Ownership !== actor).length
  const trace = run(
    d.rules,
    a.type,
    (n) =>
      ({
        control,
        rivals,
        phase: s.phase + 1,
        turn: s.turn,
        handSize: p.hand.length,
        stock,
        cardUsed: s.used.some((t) => t === 'play' || t === 'draw') ? 1 : 0,
        matches,
        repeated: s.used.includes(a.type) ? 1 : 0,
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
        case 'reject':
          throw Error(n.text || 'Action refusée par les règles')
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
          if (!deck || p.hand.length >= maxCards) throw Error('Pioche impossible')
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
    if (s.actions) s.actions.remaining = s.actions.limit
  }
  const sourceAudience = e && audience(prev, s, e)
  const targetAudience = recipient && audience(prev, s, recipient)
  const viewers =
    sourceAudience && targetAudience
      ? sourceAudience.filter((i) => targetAudience.includes(i))
      : (sourceAudience ?? targetAudience)
  s.events = [
    {
      ...(a.type === 'roll' ? { dieId: a.id } : {}),
      ...(die
        ? {
            dice: [
              {
                seat: actor,
                sides: pulse ? 6 : (c?.Dice?.sides ?? 6),
                values: [die],
                ...(pulse && c?.Unit
                  ? { threshold: c.Unit.threshold, kind: 'attack' as const }
                  : {}),
              },
            ],
          }
        : {}),
      ...(e ? { pieceId: e.id } : {}),
      ...(viewers ? { audience: viewers } : {}),
      ...(pulse ? { pulse } : {}),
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
  if (result.match) filterEdition(result, viewer)
  projectRuntime(result, viewer)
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
  if (result.astra) {
    if (result.astra.allocation) {
      if (viewer !== s.active) delete result.astra.allocation
      else {
        // Only the defender receives the remaining saves. Never expose an unseen source.
        const shown = new Set(result.entities.map((e) => e.id))
        for (const v of [result.astra.allocation, ...result.astra.allocation.pool])
          if (!shown.has(v.source)) v.source = ''
      }
    }
    const shown = new Set(result.entities.map((e) => e.id))
    if (result.astra.deployment) {
      const draft = result.astra.deployment
      draft.roster = draft.roster.filter((e) => e.components.Ownership === viewer)
      for (const e of draft.roster) shown.add(e.id)
    }
    for (const id of Object.keys(result.astra.stats))
      if (!shown.has(id)) delete result.astra.stats[id]
    result.events = result.events.filter(
      (ev) => !ev.participants || ev.participants.every((id) => shown.has(id)),
    )
  }
  return result
}
