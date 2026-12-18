import { isParlor } from '@tableverse/game-schema'
import { setupParlor, parlorMoves } from './parlor'
import { socialMoves, setupSocial } from './socialGames'
import { isSocialGame } from '@tableverse/game-schema'
import { applyExtras } from './extraRules'
import { value as optionValue } from '@tableverse/game-schema'
import { prepare, missionMoves, redactMission } from './expedition'
import type { Campaign } from '@tableverse/game-schema'
import { setupTraditional, traditionalMoves } from './traditional'
import { isTraditional, isClassic, allied, totals } from '@tableverse/game-schema'
import { setupBoard, classicBoardMoves } from './classicBoard'
import { setupCards, classicCardMoves } from './classicCards'
import { type GameState, type Title, type Match, face } from '@tableverse/game-schema'
import { boardMoves, buildBoard } from './maps'

import { range, shuffle, finish, type Option } from './editionHelpers'
const deck = (s: GameState, families: number, ranks: number) =>
  shuffle(
    s,
    range(families).flatMap((f) => range(ranks).map((i) => 10 * f + i + 1)),
  )
function dealRound(s: GameState, m: Match) {
  m.step = 0
  m.lead = (m.round - 1) % s.players.length
  s.active = m.lead
  m.bids.fill(-1)
  m.tricks.fill(0)
  m.sealed.fill(-1)
  m.table = []
  m.sets = s.players.map(() => [])
  if (m.id === 'tides') {
    m.deck = deck(s, 4, 9)
    m.wind = (m.wind + 1) % 4
  } else if (m.id === 'fireflies')
    m.deck = shuffle(
      s,
      range(36).map((i) => i % 4),
    )
  for (const hand of m.hands)
    hand.splice(
      0,
      hand.length,
      ...m.deck.splice(0, optionValue(m, 'hand', 5)).sort((a, b) => a - b),
    )
}
export function dealEdition(
  s: GameState,
  id: Title,
  book?: Campaign,
  teams?: Match['teams'],
  variant?: Match['variant'],
) {
  const all = s.players.map(() => 0)
  const m: Match = {
    id,
    ...(teams ? { teams } : {}),
    ...(variant ? { variant } : {}),
    round: 1,
    limit: variant?.values.rounds ?? 3,
    lead: 0,
    step: 0,
    table: [],
    history: [],
    bids: all.map(() => -1),
    tricks: all.slice(),
    sets: all.map(() => []),
    tokens: all.map(() => variant?.values.tokens ?? 2),
    guard: false,
    hands: all.map(() => []),
    handSizes: [],
    deck: [],
    stock: 0,
    sealed: all.map(() => -1),
    choices: [],
    width: 0,
    tiles: [],
    owners: [],
    winning: [],
    victors: [],
    figures: [],
    market: [],
    wind: s.seed % 4,
  }
  s.match = m
  if (isParlor(id)) return setupParlor(s, m)
  if (isSocialGame(id)) return setupSocial(s, m)
  if (book) return prepare(s, m, book)
  if (isClassic(id)) {
    m.limit = 0
    m.classic = {}
    if (isTraditional(id)) return setupTraditional(s, m)
    if (!setupBoard(s, m)) setupCards(s, m)
    return
  }
  switch (id) {
    case 'tides':
    case 'fireflies':
      dealRound(s, m)
      break
    case 'masks':
      m.limit = 7
      m.hands = all.map(() => range(7).map((i) => i + 1))
      m.deck = shuffle(
        s,
        [...shuffle(s, [0, 1, 2]), ...shuffle(s, [0, 1, 2]), s.seed % 3].map(
          (f, i) => 10 * f + i + 2,
        ),
      )
      m.table = [m.deck.pop()!]
      break
    case 'elixir':
      m.limit = 0
      m.deck = deck(s, 6, 4)
      break
    default:
      buildBoard(s, m)
  }
}

function draftPoints(m: Match, seat: number) {
  const [moons, stars, flowers, lights] = range(4).map(
    (v) => m.sets[seat].filter((c) => c === v).length,
  )
  const majority =
    lights > 0 && m.sets.every((set, i) => i === seat || lights > set.filter((c) => c === 3).length)
  return (
    Math.floor(moons / 2) * optionValue(m, 'pair', 6) +
    Math.floor(stars / 3) * optionValue(m, 'triple', 12) +
    (flowers * (flowers + 1)) / 2 +
    lights * optionValue(m, 'light', 2) +
    (majority ? optionValue(m, 'majority', 3) : 0)
  )
}
function cardMoves(s: GameState, m: Match): Option[] {
  const a = s.active,
    n = s.players.length,
    hand = m.hands[a],
    p = s.players[a]
  const next = () => {
    s.active = (a + 1) % n
  }
  const roundEnd = () => {
    if (m.round === m.limit) return finish(s)
    m.round++
    dealRound(s, m)
  }
  if (m.id === 'tides') {
    if (m.bids[a] < 0)
      return range(optionValue(m, 'hand', 5) + 1).map((v) => ({
        label: v + ' pli' + (v > 1 ? 's' : ''),
        apply() {
          m.bids[a] = v
          next()
          return 'Annonce ' + v
        },
      }))
    const suit = Math.floor(m.table[0] / 10)
    const follows = optionValue(m, 'follow', 1) && hand.some((c) => Math.floor(c / 10) === suit)
    return hand.flatMap((card, i) =>
      follows && Math.floor(card / 10) !== suit
        ? []
        : [
            {
              label: face(m.id, card),
              card,
              apply() {
                m.table.push(hand.splice(i, 1)[0])
                next()
                if (m.table.length !== n) return 'Joue ' + face(m.id, card)
                const value = (c: number) =>
                  (c % 10) +
                  (Math.floor(c / 10) === m.wind
                    ? 20
                    : Math.floor(c / 10) === Math.floor(m.table[0] / 10)
                      ? 10
                      : 0)
                const best = m.table.reduce((x, y) => (value(x) > value(y) ? x : y))
                s.active = (m.lead + m.table.indexOf(best)) % n
                m.lead = s.active
                m.tricks[s.active]++
                const msg = 'Pli pour J' + (s.active + 1) + ' · ' + face(m.id, best)
                m.history = m.table
                m.table = []
                if (!hand.length) {
                  s.players.forEach((player, j) => {
                    const missed = Math.abs(m.bids[j] - m.tricks[j])
                    player.points +=
                      m.tricks[j] + (missed === 0 ? optionValue(m, 'exact', 5) : -missed)
                  })
                  roundEnd()
                }
                return msg
              },
            },
          ],
    )
  }
  if (m.id === 'masks' || m.id === 'fireflies') {
    return hand.map((card, i) => ({
      label: m.id === 'masks' ? 'Mise ' + card : face(m.id, card),
      card,
      apply() {
        m.sealed[a] = hand.splice(i, 1)[0]
        next()
        if (m.sealed.includes(-1)) return 'Choix scellé'
        m.history = m.sealed.slice()
        m.sealed.fill(-1)
        if (m.id === 'masks') {
          const best = Math.max(
            ...m.history.filter(
              (c) =>
                !optionValue(m, 'unique', 1) || m.history.indexOf(c) === m.history.lastIndexOf(c),
            ),
          )
          const who = m.history.indexOf(best)
          let reward = 0
          if (who !== -1) {
            for (const c of m.table) {
              const pairs = m.sets[who].filter(
                (v) => Math.floor(v / 10) === Math.floor(c / 10),
              ).length
              reward += (c % 10) + (pairs % 2 ? optionValue(m, 'pair', 4) : 0)
              m.sets[who].push(c)
            }
            s.players[who].points += reward
            m.table = []
          }
          if (!m.deck.length) finish(s)
          else {
            m.table.push(m.deck.pop()!)
            m.round++
            s.active = m.lead = (m.lead + 1) % n
          }
          return who < 0
            ? 'Toutes les mises s’annulent'
            : 'Lot pour J' + (who + 1) + ' · +' + reward
        }
        m.history.forEach((c, seat) => m.sets[seat].push(c))
        m.step++
        if (!hand.length) {
          const earned = s.players.map((p, i) => draftPoints(m, i))
          s.players.forEach((p, i) => (p.points += earned[i]))
          roundEnd()
          return 'Récolte · ' + earned.map((x) => '+' + x).join(' / ')
        }
        if (m.round % 2) m.hands.unshift(m.hands.pop()!)
        else m.hands.push(m.hands.shift()!)
        return 'Cartes révélées · les mains tournent'
      },
    }))
  }
  const options: Option[] = []
  const end = () => {
    m.guard = false
    m.table = []
    next()
    if (s.active === 0) {
      if (totals(m, s.players).some((v) => v >= optionValue(m, 'target', 30))) finish(s)
      else m.round++
    }
  }
  const total =
    m.table.reduce((sum, c) => sum + (c % 10), 0) +
    (m.table.length >= 4 ? optionValue(m, 'bonus', 5) : 0)
  if (m.table.length < 6)
    options.push({
      label: 'Piocher',
      detail: 'Risquer le mélange',
      apply() {
        if (!m.deck.length) m.deck = deck(s, 6, 4)
        const c = m.deck.pop()!
        if (m.table.some((v) => Math.floor(v / 10) === Math.floor(c / 10))) {
          if (m.guard) {
            m.guard = false
            return face(m.id, c) + ' · antidote utilisé'
          }
          end()
          return face(m.id, c) + ' · explosion !'
        }
        m.table.push(c)
        return 'Pioche ' + face(m.id, c)
      },
    })
  if (m.table.length) {
    options.push({
      label: 'Distiller',
      detail: '+' + total + ' pts',
      apply() {
        p.points += total
        end()
        return 'Distillation · +' + total
      },
    })
    if (m.table.length < 6 && m.tokens[a] && !m.guard)
      options.push({
        label: 'Antidote',
        detail: m.tokens[a] + ' restants',
        apply() {
          m.tokens[a]--
          m.guard = true
          return 'Antidote prêt'
        },
      })
  }
  return options
}

function legal(s: GameState, m: Match, input?: string) {
  if (m.parlor) return parlorMoves(s, m, input)
  if (isSocialGame(m.id)) return socialMoves(s, m)
  if (m.mission) return missionMoves(s, m)
  if (isTraditional(m.id)) return traditionalMoves(s, m)
  if (m.classic) return m.width ? classicBoardMoves(s, m) : classicCardMoves(s, m)
  return m.width ? boardMoves(s, m) : cardMoves(s, m)
}
/** Number of moves the active player may choose from. Read-only: works on a copy. */
export function editionChoiceCount(s: GameState) {
  if (!s.match || s.winner !== null) return 0
  const copy = structuredClone(s)
  return legal(copy, copy.match!).length
}
export function playEdition(prev: GameState, actor: number, index: number, input?: string) {
  if (
    prev.winner !== null ||
    !Number.isInteger(actor) ||
    actor !== prev.active ||
    !prev.players[actor]
  )
    throw Error('Hors tour')
  const s = structuredClone(prev)
  if (
    input !== undefined &&
    (typeof input !== 'string' ||
      input.length > 80 ||
      index !== 0 ||
      !(
        (s.match!.id === 'quays' && s.match!.parlor?.phase === 'Enchères du port') ||
        s.match!.id === 'lexicon' ||
        (s.match!.id === 'visions' && !s.match!.parlor?.clue)
      ))
  )
    throw Error('Saisie impossible')
  const option = legal(s, s.match!, input)[index]
  if (!option) throw Error('Choix impossible')
  if (option.cell !== undefined) s.match!.lastCell = option.cell
  const message = option.apply() + applyExtras(prev, s, option)
  const cast = s.match?.parlor?.cast
  const dice = cast ? [{ seat: actor, sides: 6, values: cast }] : s.match?.mission?.dice
  if (s.match?.parlor) delete s.match.parlor.cast
  const enemies = s.match?.mission?.enemies
  if (s.match?.mission) {
    delete s.match.mission.dice
    delete s.match.mission.enemies
  }
  s.turn++
  s.events = [
    {
      player: actor,
      revision: ++s.revision,
      type: 'choose' as const,
      message,
      trace: [],
      ...(dice ? { dice } : {}),
      ...(enemies ? { enemies } : {}),
    },
    ...s.events.slice(0, 39),
  ]
  return s
}
export function filterEdition(result: GameState, viewer: number) {
  const m = result.match!
  // Only the active player receives choices. Bid values and passing hands
  // are never exposed in the public log, including for a reconnect.
  if (viewer === result.active && result.winner === null)
    m.choices = legal(result, m).map(({ apply, ...choice }) => choice)
  if (m.parlor) {
    delete m.parlor.secret
    delete m.parlor.votes
    delete m.parlor.extra
    if (m.parlor.shown) m.parlor.shown = m.parlor.shown.map((v, i) => (i === viewer ? v : -1))
    if (m.parlor.notes) m.parlor.notes = m.parlor.notes.map((row, i) => (i === viewer ? row : []))
    if (m.id === 'battlecards') m.table = []
    if (m.id === 'scopa' && result.winner === null) m.sets = m.sets.map((h) => h.map(() => -1))
    if (m.id === 'tarot') m.sets = m.sets.map(() => [])
  }
  if (m.classic) {
    if (m.classic.outgoing)
      m.classic.outgoing = m.classic.outgoing.map((h, i) => (i === viewer ? h : []))
    delete m.classic.positions
    delete m.classic.waste
    if (m.id === 'poker') m.market = []
  }
  if (m.mission) redactMission(m, viewer)
  m.stock = m.deck.length
  m.deck = []
  m.handSizes = m.hands.map((h) => h.length)
  m.hands = m.hands.map((h, i) =>
    m.id !== 'battlecards' && viewer >= 0 && (m.parlor ? i === viewer : allied(m, i, viewer))
      ? h
      : [],
  )
  if (
    m.id === 'pyramid' &&
    (viewer !== result.active || !['memory', 'refresh'].includes(m.social!.phase))
  )
    m.hands = m.hands.map(() => [])
  if (m.id === 'pyramid' && m.social?.phase === 'refresh' && viewer === result.active)
    m.hands[viewer] = [m.hands[viewer][m.step]]
  m.sealed = m.sealed.map((v, i) => (i === viewer ? v : v < 0 ? -1 : -2))
}
