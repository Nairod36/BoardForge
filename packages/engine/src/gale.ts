import {
  face,
  allied,
  galeRank,
  galeColors,
  galeSuit,
  type GameState,
  type Match,
} from '@tableverse/game-schema'
import { type Option, finish, range, take } from './editionHelpers'

// This is a reaction, not one of the active seat's indexed card choices.
// Its target is derived from the current deal, never supplied by the client.
export function reactGale(prev: GameState, actor: number, choice: 'counter' | 'recover') {
  const target = prev.match?.classic?.exposed
  if (
    prev.winner !== null ||
    prev.match?.id !== 'gale' ||
    !Number.isInteger(actor) ||
    !prev.players[actor] ||
    target === undefined ||
    prev.match.hands[target]?.length !== 1 ||
    (choice === 'counter' && allied(prev.match, target, actor)) ||
    (choice === 'recover') !== (actor === target)
  )
    throw Error('Cette réaction est indisponible.')
  const s = structuredClone(prev),
    m = s.match!
  delete m.classic!.exposed
  let message = 'Rafale ! Annonce rattrapée'
  if (choice === 'counter') {
    const amount = Number(take(s, m, target)) + Number(take(s, m, target))
    message =
      'Contre-Rafale ! J' +
      (target + 1) +
      ' pioche ' +
      amount +
      (amount === 1 ? ' carte' : ' cartes')
  }
  s.events = [
    {
      player: actor,
      revision: ++s.revision,
      type: 'gale' as const,
      message,
      trace: [],
    },
    ...s.events.slice(0, 39),
  ]
  return s
}

export function galeMoves(s: GameState, m: Match): Option[] {
  const a = s.active,
    n = s.players.length,
    h = m.hands[a],
    c = m.classic!
  const after = (steps = 1) => (a + n * 2 + steps * c.direction!) % n
  const debt = c.debt ?? 0
  if (c.pending)
    return galeColors.map((label, i) => ({
      label,
      apply() {
        c.pending = false
        m.wind = i
        s.active = after()
        return 'Boussole · ' + label
      },
    }))
  const options: Option[] = []
  for (const [i, card] of h.entries()) {
    const rank = galeRank(card),
      color = galeSuit(card)
    const valid = debt
      ? rank === 5 || rank === 8
      : rank === 10 || color === m.wind || rank === galeRank(m.table[0])
    if (!valid) continue
    const label = face(m.id, card)
    options.push({
      card,
      label,
      apply() {
        c.waste!.push(...m.table)
        m.table = h.splice(i, 1)
        c.passes = 0
        c.drawn = false
        let message = label
        // Only a real play, draw or pass closes the previous opening. A
        // compass selection or another player's early call is not a play.
        delete c.exposed
        if (h.length === 1 && !c.called) c.exposed = a
        if (h.length === 1 && c.called) message += ' · Rafale !'
        c.called = false
        if (h.length === 0) {
          c.debt = 0
          finish(s, [a])
          return label + ' · victoire !'
        }
        if (rank === 10) {
          c.pending = true
          return message + ' · choisissez la couleur'
        }
        m.wind = color
        if (rank === 5) c.debt = debt + 2
        if (rank === 6) c.direction! *= -1
        if (rank === 8 && debt) {
          c.debt = 0
          return message + ' · rafale annulée, rejouez'
        }
        if (rank === 9) return message + ' · rejouez'
        s.active = after(rank === 7 ? 2 : 1)
        return message
      },
    })
  }
  if (options.length && h.length === 2 && !c.called)
    options.push({
      label: 'Rafale !',
      apply() {
        m.lead = a
        c.called = true
        return 'Rafale ! Dernière carte annoncée'
      },
    })
  if (debt) {
    options.push({
      label: 'Encaisser +' + debt,
      apply() {
        delete c.exposed
        let taken = 0
        while (taken < debt && take(s, m, a)) taken++
        c.debt = 0
        c.drawn = false
        c.called = false
        c.passes = 0
        s.active = after()
        return 'Rafale · pioche ' + taken + ' et passe'
      },
    })
  }
  if (options.length) return options
  if (!c.drawn && (m.deck.length || c.waste?.length)) {
    return [
      {
        label: 'Piocher',
        apply() {
          delete c.exposed
          take(s, m, a)
          c.drawn = true
          c.passes = 0
          return 'Pioche une carte'
        },
      },
    ]
  }
  return [
    {
      label: 'Passer',
      apply() {
        delete c.exposed
        c.drawn = false
        c.passes = (c.passes ?? 0) + 1
        if (c.passes >= n) {
          const min = Math.min(...m.hands.map((h) => h.length))
          finish(
            s,
            range(n).filter((i) => m.hands[i].length === min),
          )
        } else s.active = after()
        return 'Passe'
      },
    },
  ]
}
