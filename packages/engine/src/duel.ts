import { applyExtras } from './extraRules'
import {
  type Variant,
  type DuelRole,
  type GameAction,
  type GameEvent,
  type GameState,
} from '@tableverse/game-schema'

export function duelCard(s: GameState, seat: number, role: DuelRole) {
  const e = s.entities.find((e) => e.id === role + '-' + seat)
  if (
    e?.components.Ownership !== seat ||
    e.components.Card?.role !== role ||
    !e.components.Card.faceUp
  )
    throw Error('Carte de duel manquante')
  return e.components.Card
}

function value(rank?: string, v?: Variant) {
  if (rank === 'A') return v?.values.ace ?? 11
  if (rank === 'J' || rank === 'Q' || rank === 'K') return v?.values.face ?? 10
  if (rank && /^(?:[2-9]|10)$/.test(rank)) return Number(rank)
  throw Error('Valeur de carte incorrecte')
}

function draw(s: GameState, seat: number) {
  const card = s.entities.find((e) => e.id === 'draw')?.components.Deck?.cards.shift()
  if (!card) throw Error('Pioche vide')
  duelCard(s, seat, 'attack').data = { ...card, power: value(card.rank, s.duelVariant) }
}

export function dealDuel(s: GameState, variant?: Variant) {
  s.duel = true
  if (variant) s.duelVariant = variant
  for (const [seat, p] of s.players.entries()) {
    p.recharges = variant?.values.recharges ?? 2
    p.health = duelCard(s, seat, 'life').data.power = variant?.values.life ?? 20
    duelCard(s, seat, 'shield').data.power = variant?.values.shield ?? 6
    draw(s, seat)
  }
}

export function canRecharge(s: GameState, seat: number) {
  return (
    (s.players[seat]?.recharges ?? 0) > 0 &&
    duelCard(s, seat, 'attack').data.power > duelCard(s, seat, 'shield').data.power
  )
}

// All six cards are public. Only the engine draws from the unprojected pack.
export function playDuel(
  prev: GameState,
  actor: number,
  action: GameAction,
  restart: () => GameState,
) {
  if (action.type !== 'duel' || !Number.isInteger(actor) || !prev.players[actor])
    throw Error('Action de duel invalide')
  const again = action.choice === 'again'
  if (again !== (prev.winner !== null)) throw Error('Revanche impossible ou partie terminée')
  if (!again && prev.active !== actor) throw Error('Ce n’est pas votre tour')
  const s = again ? restart() : structuredClone(prev)
  let message = 'Revanche',
    pieceId: string | undefined,
    pulse: GameEvent['pulse']
  if (again) {
    s.active = 1 - prev.winner!
  } else {
    const enemy = 1 - actor
    const attack = duelCard(s, actor, 'attack').data
    let damage = 0
    if (action.choice === 'guard') {
      if (!canRecharge(s, actor)) throw Error('Recharge impossible')
      duelCard(s, actor, 'shield').data = attack
      s.players[actor].recharges = s.players[actor].recharges! - 1
      message = attack.name + ' · Bouclier à ' + attack.power
      pieceId = 'shield-' + actor
    } else {
      const role = duelCard(s, enemy, 'shield').data.power > 0 ? 'shield' : 'life'
      const target = duelCard(s, enemy, role).data
      damage = Math.min(attack.power, target.power)
      target.power -= damage
      pieceId = role + '-' + enemy
      if (role === 'life') {
        s.players[enemy].health = target.power
        if (!target.power) s.winner = actor
      }
      message =
        attack.name +
        ' · ' +
        (role === 'life'
          ? '−' + damage + ' PV'
          : target.power
            ? 'Bouclier −' + damage
            : 'Bouclier brisé')
    }
    const position = (id: string) =>
      s.entities.find((e) => e.id === id)!.components.Transform.position
    pulse = { from: position('attack-' + actor), to: position(pieceId), target: pieceId, damage }
    if (s.winner === null) {
      draw(s, actor)
      s.active = enemy
      s.turn++
      message += applyExtras(
        prev,
        s,
        { label: action.choice },
        action.choice === 'guard' ? 'guard' : 'strike',
      )
    }
  }
  s.revision = prev.revision + 1
  s.events = [
    { type: 'duel', player: actor, revision: s.revision, message, pieceId, pulse, trace: [] },
    ...s.events.slice(0, 49),
  ]
  return s
}
