import { pokerNames, type Variant } from '@tableverse/game-schema'
import { value as tune } from '@tableverse/game-schema'
import {
  galeSuit,
  galeRank,
  face,
  skies,
  suits,
  type Match,
  type GameState,
} from '@tableverse/game-schema'
import { openStakes, advanceStakeHand, closeStakes, doubleStake, stakeMoves } from './stakes'
import { galeMoves } from './gale'
import { finish, range, shuffle, take, type Option } from './editionHelpers'
const rank = (v: number) => (v >= 52 ? 13 : v % 13)
const suit = (v: number) => Math.floor(v / 13)
const value = (v: number) => (v >= 52 ? 13 : ((v % 13) + 12) % 13)
const descending = (a: number, b: number) => b - a
const sorted = (h: number[]) => h.sort((a, b) => a - b)

export function setupCards(s: GameState, m: Match) {
  const id = m.id,
    n = s.players.length
  m.limit =
    id === 'rummy'
      ? tune(m, 'turns', 60)
      : tune(m, 'rounds', id === 'blackjack' ? 5 : id === 'poker' ? 3 : 0)
  m.deck = shuffle(
    s,
    range(
      id === 'gale'
        ? 68
        : ['blackjack', 'poker', 'rummy'].includes(id) || !tune(m, 'jokers', 1)
          ? 52
          : 54,
    ),
  )
  m.step = 0
  m.lead = 0
  m.guard = false
  m.classic = { waste: [], direction: 1, stockTurn: 0 }
  m.hands = s.players.map(() => [])
  m.market = []
  m.table = []
  s.active = 0
  if ((id === 'poker' || id === 'blackjack') && openStakes(s, m)) return
  if (id === 'battle') {
    m.market = range(n)
    m.deck.length -= m.deck.length % n
    return
  }
  if (id === 'president') {
    m.step = 1
    m.deck.forEach((v, i) => m.hands[i % n].push(v))
    m.deck = []
    for (const hand of m.hands) hand.sort((a, b) => value(a) - value(b))
    return
  }
  const count = tune(m, 'hand', id === 'gale' ? 6 : id === 'blackjack' ? 2 : id === 'poker' ? 5 : 7)
  m.hands = m.hands.map(() => sorted(m.deck.splice(0, count)))
  if (id === 'poker') return
  if (id === 'blackjack') {
    m.table = [m.deck.pop()!]
    // The hole card is reserved at the opposite end of the server-only deck.
    return
  }
  const start = m.deck.findIndex((v) => (id === 'gale' ? galeRank(v) < 5 : v < 52))
  m.table = m.deck.splice(start, 1)
  m.wind = id === 'gale' ? galeSuit(m.table[0]) : suit(m.table[0])
}
function shedding(s: GameState, m: Match): Option[] {
  const a = s.active,
    c = m.classic!,
    h = m.hands[a],
    n = m.hands.length,
    sky = m.id === 'aurora'
  const next = () => (a + c.direction! + n) % n
  const most = () => {
    const min = Math.min(...m.hands.map((h) => h.length))
    finish(
      s,
      range(n).filter((i) => m.hands[i].length === min),
    )
  }
  if (c.pending)
    return (sky ? skies : suits).map((label, i) => ({
      label,
      apply() {
        c.pending = false
        m.wind = i
        s.active = next()
        return 'Annonce · ' + label
      },
    }))
  const top = m.table[0]
  const cards: Option[] = h.flatMap((card, i) => {
    const r = rank(card),
      wild = card >= 52 || (!sky && r === 6)
    const equal = rank(top) === r
    const eclipse = sky && tune(m, 'eclipse', 1) && top < 52 && !equal && rank(top) + r === 12
    if (!wild && !equal && !eclipse && suit(card) !== m.wind) return []
    const label = face(m.id, card)
    return [
      {
        card,
        label,
        apply() {
          c.waste!.push(top)
          m.table = h.splice(i, 1)
          m.wind = suit(card)
          c.drawn = false
          c.passes = 0
          if (!h.length) {
            finish(s, [a])
            return label + ' · dernière carte'
          }
          if (wild) {
            c.pending = true
            return label + ' · annoncez la couleur'
          }
          if (eclipse || (!sky && r === 12 && tune(m, 'reverse', 1))) c.direction! *= -1
          if (eclipse) return label + ' · éclipse, rejouez'
          const neighbor = next()
          s.active = neighbor
          if (sky && equal) for (let k = 0; k < tune(m, 'draw', 1); k++) take(s, m, neighbor)
          if (!sky && ((r === 0 && tune(m, 'draw', 2)) || (r === 9 && tune(m, 'barrier', 1)))) {
            if (r === 0) {
              for (let k = 0; k < tune(m, 'draw', 2); k++) take(s, m, neighbor)
            }
            s.active = (neighbor + c.direction! + n) % n
          }
          return label
        },
      },
    ]
  })
  if (cards.length) return cards
  if (!c.drawn && (m.deck.length || c.waste!.length))
    return [
      {
        label: 'Piocher',
        apply() {
          take(s, m, a)
          c.drawn = true
          c.passes = 0
          return 'Pioche une carte'
        },
      },
    ]
  return [
    {
      label: 'Passer',
      apply() {
        s.active = next()
        c.drawn = false
        c.passes = (c.passes ?? 0) + 1
        if (c.passes >= n) most()
        return 'Passe'
      },
    },
  ]
}
function president(s: GameState, m: Match): Option[] {
  const a = s.active,
    h = m.hands[a],
    n = m.hands.length
  const size = (v: number) => h.filter((u) => value(u) === value(v)).length
  const options: Option[] = h.flatMap((card) => {
    if ((m.table.length && value(card) <= value(m.table[0])) || size(card) < m.step) return []
    return [
      {
        card,
        label: face(m.id, card),
        apply() {
          const bundle = [
            card,
            ...h.filter((v) => v !== card && value(v) === value(card)).slice(0, m.step - 1),
          ]
          m.table = bundle
          m.hands[a] = h.filter((v) => !bundle.includes(v))
          m.lead = a
          if (!m.hands[a].length) finish(s, [a])
          else s.active = (a + 1) % n
          return bundle.map((v) => face(m.id, v)).join(' ')
        },
      },
    ]
  })
  if (!m.table.length) {
    const max = Math.min(tune(m, 'group', 4), Math.max(...h.map(size)))
    for (let count = 1; count <= max; count++)
      if (count !== m.step)
        options.push({
          label: ['', 'Simple', 'Paire', 'Brelan', 'Carré'][count],
          apply() {
            m.step = count
            return 'Ouvre avec ' + count + ' carte(s)'
          },
        })
  } else
    options.push({
      label: 'Passer',
      apply() {
        s.active = (a + 1) % n
        if (s.active === m.lead) {
          m.table = []
          m.step = 1
          return 'Passe · nouvelle ouverture'
        }
        return 'Passe'
      },
    })
  return options
}
function battle(s: GameState, m: Match): Option[] {
  return [
    {
      label: 'Retourner',
      apply() {
        if (m.step === 0) {
          m.table = []
          if (!m.guard) m.market = range(s.players.length).slice(0, m.deck.length)
        }
        const card = m.deck.pop()!
        m.table.push(card)
        m.lead++
        let note = face(m.id, card)
        m.step++
        if (m.step < m.market.length) s.active = m.market[m.step]
        else {
          const high = Math.max(...m.table.map(rank))
          const winners = m.market.filter((_, i) => rank(m.table[i]) === high)
          m.step = 0
          if (tune(m, 'duels', 1) && winners.length > 1 && m.deck.length >= winners.length) {
            m.guard = true
            m.market = winners
            if (tune(m, 'hidden', 1) && m.deck.length >= 2 * winners.length) {
              m.deck.splice(0, winners.length)
              m.lead += winners.length
            }
            s.active = winners[0]
            return note + ' · bataille !'
          }
          for (const i of winners) s.players[i].points += m.lead / winners.length
          note += ' · pli de ' + m.lead + ' pour ' + winners.map((i) => 'J' + (i + 1)).join(', ')
          m.guard = false
          m.lead = 0
          s.active = 0
          if (!m.deck.length) finish(s)
          else m.round++
        }
        return note
      },
    },
  ]
}
export function twentyOne(h: number[]) {
  let v = 0,
    aces = 0
  for (const c of h) {
    const r = rank(c)
    v += r === 12 ? 1 : Math.min(r + 2, 10)
    if (r === 12) aces++
  }
  return v <= 11 && aces ? v + 10 : v
}
function blackjack(s: GameState, m: Match): Option[] {
  const h = m.hands[s.active],
    c = m.classic!
  const advance = () => {
    if (m.stakes) {
      if (advanceStakeHand(s, m)) return ''
    } else if (s.active + 1 < s.players.length) {
      s.active++
      return ''
    }
    m.table.push(m.deck.shift()!)
    while (m.deck.length && twentyOne(m.table) < tune(m, 'dealer', 17)) m.table.push(m.deck.pop()!)
    const bank = twentyOne(m.table),
      natural = bank === 21 && m.table.length === 2
    m.hands.forEach((hand, i) => {
      const v = twentyOne(hand),
        bj = hand.length === 2 && v === 21
      const gain =
        v > 21
          ? 0
          : natural
            ? bj
              ? 1
              : 0
            : bj
              ? tune(m, 'natural', 3)
              : bank > 21 || v > bank
                ? tune(m, 'reward', 2)
                : v === bank
                  ? 1
                  : 0
      if (m.stakes) {
        const payout =
          v > 21
            ? 0
            : natural
              ? Number(bj)
              : bj
                ? 2.5
                : bank > 21 || v > bank
                  ? 2
                  : Number(v === bank)
        s.players[i].points += m.stakes.paid[i] * payout
        m.sets[i] = hand.slice()
      } else s.players[i].points += gain
      m.tricks[i] = v
    })
    c.result = 'Banque ' + bank + ' · ' + m.tricks.join(' / ')
    if (m.stakes) closeStakes(s, m, c.result)
    else if (m.round === m.limit) finish(s)
    else c.pending = true
    return ' · ' + c.result
  }
  const options: Option[] = []
  if (twentyOne(h) < 21)
    options.push({
      label: 'Piocher',
      apply() {
        h.push(m.deck.pop()!)
        return 'Tire une carte' + (twentyOne(h) >= 21 ? advance() : '')
      },
    })
  options.push({
    label: 'Rester',
    apply() {
      return 'Reste' + advance()
    },
  })
  if (
    m.stakes &&
    h.length === 2 &&
    twentyOne(h) < 21 &&
    s.players[s.active].points >= m.stakes.paid[s.active]
  ) {
    options.push({
      label: 'Doubler',
      apply() {
        doubleStake(s, m)
        h.push(m.deck.pop()!)
        return 'Double la mise' + advance()
      },
    })
  }
  return options
}
export function pokerScore(h: number[], variant?: Variant) {
  const ranks = h.map(rank).sort(descending)
  const groups = [...new Set(ranks)]
    .map((v) => ({ v, n: ranks.filter((j) => j === v).length }))
    .sort((x, y) => y.n - x.n || y.v - x.v)
  const low = ranks.join(',') === '12,3,2,1,0'
  const straight = groups.length === 5 && (low || ranks[0] - ranks[4] === 4)
  const flush = h.every((v) => suit(v) === suit(h[0]))
  const n = groups[0].n,
    pair = groups[1].n === 2
  const type =
    straight && flush
      ? 8
      : n === 4
        ? 7
        : n === 3 && pair
          ? 6
          : flush
            ? 5
            : straight
              ? 4
              : n === 3
                ? 3
                : n === 2 && pair
                  ? 2
                  : n === 2
                    ? 1
                    : 0
  const kickers = straight ? [low ? 3 : ranks[0]] : groups.map((g) => g.v)
  // Resolve overlapping custom combinations by priority, then by the actual hand.
  let priority = (variant?.ranking?.indexOf(type) ?? type) * 10,
    name = pokerNames[type]
  let run = 1
  const unique = new Set(ranks)
  if (unique.has(12)) unique.add(-1)
  for (const v of unique) {
    let length = 1
    while (unique.has(v + length)) length++
    run = Math.max(run, length)
  }
  const families = h.map(suit)
  const values = {
    rank: n,
    suit: Math.max(...families.map((f) => families.filter((t) => t === f).length)),
    run,
    pairs: groups.filter((g) => g.n >= 2).length,
    sum: ranks.reduce((s, r) => s + r + 2, 0),
    aces: ranks.filter((r) => r === 12).length,
    distinct: new Set(families).size,
  }
  for (const combo of variant?.combos ?? []) {
    if (combo.priority <= priority) continue
    if (
      combo.kind === 'sum' ? values.sum === combo.threshold : values[combo.kind] >= combo.threshold
    ) {
      name = combo.name
      priority = combo.priority
    }
  }
  const score = range(5).reduce(
    (v, i) => v * 14 + (kickers[i] ?? 0),
    variant?.combos?.length ? priority : priority / 10,
  )
  return { type, score, name }
}
export function pokerHand(h: number[], v?: Variant) {
  return pokerScore(h, v).name
}
function poker(s: GameState, m: Match): Option[] {
  const a = s.active,
    c = m.classic!
  const options: Option[] =
    m.market.length >= tune(m, 'changes', 3)
      ? []
      : m.hands[a].flatMap((card, i) =>
          m.market.includes(card)
            ? []
            : [
                {
                  card,
                  label: 'Changer ' + face(m.id, card),
                  apply() {
                    const next = m.deck.pop()!
                    m.market.push(next)
                    m.hands[a][i] = next
                    m.step++
                    return 'Échange une carte'
                  },
                },
              ],
        )
  options.push({
    label: 'Valider',
    apply() {
      m.market = []
      m.step = 0
      if (m.stakes) {
        advanceStakeHand(s, m)
        return 'Garde sa main'
      }
      if (a < s.players.length - 1) {
        s.active++
        return 'Garde sa main'
      }
      const scores = m.hands.map((h) => pokerScore(h, m.variant).score)
      const best = Math.max(...scores)
      const winners = range(scores.length).filter((i) => scores[i] === best)
      for (const i of winners) s.players[i].points += tune(m, 'reward', 1)
      m.sets = m.hands.map((h) => h.slice())
      m.table = m.hands[winners[0]].slice()
      c.result =
        pokerHand(m.table, m.variant) + ' · ' + winners.map((i) => 'J' + (i + 1)).join(', ')
      if (m.round === m.limit) finish(s)
      else c.pending = true
      return c.result
    },
  })
  return options
}
function meld(h: number[]) {
  if (h.length < 3) return false
  if (h.every((v) => rank(v) === rank(h[0]))) return true
  if (!h.every((v) => suit(v) === suit(h[0]))) return false
  const r = sorted(h.map(rank))
  return r.at(-1)! - r[0] === r.length - 1 || (r.at(-1) === 12 && r[r.length - 2] === r.length - 2)
}
export function matched(h: number[]) {
  let best = 0
  for (let mask = 1; mask < 1 << h.length; mask++) {
    const chosen = h.filter((_, i) => mask & (1 << i))
    if (chosen.length <= best - 3 || !meld(chosen)) continue
    const other = h.filter((_, i) => !(mask & (1 << i)))
    if (!other.length || meld(other)) return h.length
    best = Math.max(best, chosen.length)
  }
  return best
}
function rummy(s: GameState, m: Match): Option[] {
  const a = s.active,
    c = m.classic!
  if (!c.drawn)
    return [
      {
        label: 'Piocher',
        apply() {
          take(s, m, a)
          c.drawn = true
          return 'Pioche une carte'
        },
      },
      {
        label: 'Prendre la défausse',
        apply() {
          m.hands[a].push(m.table.pop()!)
          sorted(m.hands[a])
          c.drawn = true
          return 'Prend la défausse'
        },
      },
    ]
  return m.hands[a].map((card, i) => ({
    card,
    label: face(m.id, card),
    apply() {
      c.waste!.push(...m.table)
      m.table = m.hands[a].splice(i, 1)
      c.drawn = false
      if (matched(m.hands[a]) >= tune(m, 'meld', 7) || m.round >= m.limit) {
        s.players.forEach((p, i) => (p.points = matched(m.hands[i]) + (m.rulePoints?.[i] ?? 0)))
        finish(s)
      } else {
        m.round++
        s.active = (a + 1) % s.players.length
      }
      return 'Défausse ' + face(m.id, card)
    },
  }))
}
export function classicCardMoves(s: GameState, m: Match): Option[] {
  if (m.classic!.result)
    return [
      {
        label: 'Manche suivante',
        apply() {
          m.round++
          m.sets = s.players.map(() => [])
          setupCards(s, m)
          return 'Nouvelle distribution'
        },
      },
    ]
  if (m.stakes && m.stakes.phase !== 'draw')
    return stakeMoves(s, m, (h) => pokerScore(h, m.variant))
  switch (m.id) {
    case 'gale':
      return galeMoves(s, m)
    case 'battle':
      return battle(s, m)
    case 'president':
      return president(s, m)
    case 'blackjack':
      return blackjack(s, m)
    case 'poker':
      return poker(s, m)
    case 'rummy':
      return rummy(s, m)
    default:
      return shedding(s, m)
  }
}
