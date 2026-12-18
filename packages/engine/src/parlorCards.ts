import { parlorFace, type Match, type GameState } from '@tableverse/game-schema'
import { finish, range, shuffle, type Option } from './editionHelpers'
const rank = (c: number) => (c % 10) + 1
const suit = (c: number) => Math.floor(c / 14)
const bout = (c: number) => [56, 76, 77].includes(c)
const king = (c: number) => c < 56 && c % 14 === 13
const value = (c: number) => (bout(c) ? 4.5 : c >= 56 ? 0.5 : Math.max(0.5, (c % 14) - 8.5))
export function dealCards(s: GameState, m: Match) {
  if (m.id === 'scopa') {
    do {
      m.deck = shuffle(s, range(40))
      m.market = m.deck.splice(0, 4)
    } while (m.market.filter((c) => rank(c) === 10).length >= 3)
    for (const h of m.hands) h.push(...m.deck.splice(0, 3))
    m.parlor!.sweeps = [0, 0]
    m.parlor!.phase = 'Jouer une carte'
  } else {
    do {
      m.deck = shuffle(s, range(78))
      for (const h of m.hands)
        h.splice(0, h.length, ...m.deck.splice(0, 72 / m.hands.length).sort((a, b) => a - b))
    } while (m.hands.some((h) => h.includes(56) && h.filter((c) => c >= 56).length === 1))
    m.parlor!.phase = 'Enchères'
  }
}
export function captures(table: number[], target: number) {
  const exact = table.filter((c) => rank(c) === target)
  if (exact.length) return exact.map((c) => [c])
  const sets: number[][] = []
  function collect(start: number, left: number, cards: number[]) {
    if (!left) {
      sets.push(cards)
      return
    }
    for (let i = start; i < table.length; i++)
      if (rank(table[i]) <= left) collect(i + 1, left - rank(table[i]), [...cards, table[i]])
  }
  collect(0, target, [])
  return sets.length ? sets : [[]]
}
function primiera(cards: number[]) {
  const best = range(4).map((i) =>
    Math.max(
      0,
      ...cards
        .filter((c) => Math.floor(c / 10) === i)
        .map((c) => [16, 12, 13, 14, 15, 18, 21, 10, 10, 10][c % 10]),
    ),
  )
  return best.includes(0) ? 0 : best.reduce((a, b) => a + b, 0)
}
export function scopa(s: GameState, m: Match): Option[] {
  const a = s.active,
    p = m.parlor!,
    f = (c: number) => parlorFace(m.id, c)
  return m.hands[a].flatMap((c, i) =>
    captures(m.market, rank(c)).map((cards) => {
      const label = f(c) + (cards.length ? ' prend ' + cards.map(f).join(' + ') : ' sur le tapis')
      return {
        label,
        card: c,
        amount: cards.length + (cards.includes(36) ? 5 : 0),
        apply() {
          m.hands[a].splice(i, 1)
          p.note = ''
          let report = label
          if (cards.length) {
            m.market = m.market.filter((x) => !cards.includes(x))
            m.sets[a].push(c, ...cards)
            p.lastCapture = a
            if (!m.market.length && (m.deck.length || m.hands.some((h) => h.length))) {
              s.players[a].points++
              p.sweeps ??= [0, 0]
              p.sweeps[a]++
              report += ' · Scopa !'
            }
          } else m.market.push(c)
          if (!m.hands.some((h) => h.length)) {
            if (m.deck.length) for (const h of m.hands) h.push(...m.deck.splice(0, 3))
            else {
              m.sets[p.lastCapture ?? a].push(...m.market.splice(0))
              const metrics = m.sets.map((h) => [
                h.length,
                h.filter((x) => x >= 30).length,
                Number(h.includes(36)),
                primiera(h),
              ])
              p.note =
                ['Cartes', 'Deniers', '7♦', 'Primiera']
                  .map((name, i) => {
                    const diff = metrics[0][i] - metrics[1][i]
                    if (diff) s.players[diff > 0 ? 0 : 1].points++
                    return name + ' ' + metrics[0][i] + ' / ' + metrics[1][i]
                  })
                  .join(' · ') +
                ' · Scopas ' +
                (p.sweeps ?? [0, 0]).join(' / ')
              if (
                Math.max(...s.players.map((x) => x.points)) >= 11 &&
                s.players[0].points !== s.players[1].points
              )
                finish(s)
              else {
                m.round++
                m.sets = [[], []]
                delete p.lastCapture
                dealCards(s, m)
                m.lead = 1 - m.lead
                s.active = m.lead
                return p.note
              }
            }
          }
          s.active = 1 - a
          return report
        },
      }
    }),
  )
}
const contracts = ['Passer', 'Prise', 'Garde', 'Garde sans', 'Garde contre']
const trump = (c: number) => c >= 56 && c !== 77
export function playable(hand: number[], table: number[]) {
  const first = table.find((c) => c !== 77)
  if (first === undefined) return hand
  const follows = hand.filter((c) => c !== 77 && suit(c) === suit(first))
  if (!trump(first) && follows.length) return [...follows, ...hand.filter((c) => c === 77)]
  const atouts = hand.filter(trump)
  if (!atouts.length) return hand
  const highest = Math.max(-1, ...table.filter(trump))
  const higher = atouts.filter((c) => c > highest)
  return [...(higher.length ? higher : atouts), ...hand.filter((c) => c === 77)]
}
function tally(s: GameState, m: Match) {
  const p = m.parlor!,
    t = p.taker!,
    won = m.sets[t]
  const goal = [56, 51, 41, 36][won.filter(bout).length]
  const points = won.reduce((v, c) => v + value(c), p.compensation ?? 0)
  const success = points >= goal
  const last = m.history.includes(56) || p.lastPetit ? (m.lead === t ? 10 : -10) : 0
  const slam =
    (m.tricks[t] === 72 / m.hands.length ? (p.slam ? 400 : 200) : p.slam ? -200 : 0) -
    (m.tricks[t] === 0 ? 200 : 0)
  const score =
    ((success ? 1 : -1) * (25 + Math.abs(points - goal)) + last) * [0, 1, 2, 4, 6][p.contract!] +
    slam +
    (success ? 1 : -1) * (p.bonus ?? 0)
  const winners = range(m.hands.length).filter((i) => (i === t) === success)
  s.players.forEach((player, i) => (player.points = score * (i === t ? m.hands.length - 1 : -1)))
  p.note =
    'J' +
    (t + 1) +
    ' · ' +
    contracts[p.contract!] +
    ' · ' +
    points +
    ' / ' +
    goal +
    ' · ' +
    (success ? 'Contrat rempli' : 'Chute') +
    (slam ? ' · Chelem ' + slam : '')
  finish(s, winners)
}
export function tarot(s: GameState, m: Match): Option[] {
  const a = s.active,
    p = m.parlor!,
    hand = m.hands[a],
    n = m.hands.length,
    f = (c: number) => parlorFace('tarot', c)
  if (p.phase === 'Enchères')
    return contracts.flatMap((label, i) =>
      i && i <= (p.contract ?? 0)
        ? []
        : [
            {
              label,
              apply() {
                m.bids[a] = i
                if (i) {
                  p.taker = a
                  p.contract = i
                }
                s.active = (a + 1) % n
                if (s.active === m.lead || i === 4) {
                  if (p.taker === undefined || !p.contract) {
                    m.hands.forEach((h) => (h.length = 0))
                    m.bids.fill(-1)
                    m.lead = s.active = (m.lead + 1) % n
                    m.round++
                    dealCards(s, m)
                    p.note = 'Tous passent · Nouvelle donne'
                    return p.note
                  }
                  p.note = 'J' + (p.taker + 1) + ' · ' + contracts[p.contract]
                  if (p.contract <= 2) {
                    p.phase = 'Écarter six cartes'
                    s.active = p.taker
                    m.market = m.deck.splice(0)
                    m.hands[s.active].push(...m.market)
                    m.hands[s.active].sort((x, y) => x - y)
                  } else {
                    p.phase = 'Annonce du chelem'
                    m.sets[p.contract === 3 ? p.taker : (p.taker + 1) % n].push(...m.deck.splice(0))
                    s.active = p.taker!
                  }
                }
                return label
              },
            },
          ],
    )
  if (p.phase === 'Écarter six cartes') {
    const ordinary = hand.filter((c) => c < 56 && !king(c))
    return (ordinary.length ? ordinary : hand.filter((c) => trump(c) && !bout(c))).map((c) => ({
      card: c,
      label: f(c),
      apply() {
        hand.splice(hand.indexOf(c), 1)
        m.sets[a].push(c)
        if (trump(c)) p.note += ' · ' + f(c) + ' écarté'
        if (m.sets[a].length === 6) {
          m.market = []
          p.phase = 'Annonce du chelem'
          s.active = p.taker!
        }
        return 'Écart · ' + m.sets[a].length + ' / 6'
      },
    }))
  }
  if (p.phase === 'Annonce du chelem')
    return [false, true].map((slam) => ({
      label: slam ? 'Annoncer le chelem' : 'Sans annonce',
      amount: slam ? -1 : 1,
      apply() {
        p.slam = slam
        if (slam) m.lead = a
        s.active = m.lead
        p.phase = 'Jouer le pli'
        return (p.note = slam ? 'Chelem annoncé · J' + (a + 1) : 'Entame · J' + (m.lead + 1))
      },
    }))
  const declarations: Option[] = []
  if (hand.length === 72 / n && m.bids[a] !== -2 && n >= 3) {
    const atouts = hand.filter((x) => trump(x) || x === 77)
    const thresholds = n === 4 ? [10, 13, 15] : [13, 15, 18]
    thresholds.forEach((count, i) => {
      if (atouts.length < count) return
      const label = ['Poignée', 'Double poignée', 'Triple poignée'][i]
      declarations.push({
        label,
        apply() {
          m.bids[a] = -2
          p.bonus = (p.bonus ?? 0) + 20 + i * 10
          p.note = label + ' · ' + atouts.slice(0, count).map(f).join(', ')
          return p.note
        },
      })
    })
  }
  return [
    ...declarations,
    ...playable(hand, m.market).map((c) => ({
      card: c,
      label: f(c),
      apply() {
        hand.splice(hand.indexOf(c), 1)
        m.market.push(c)
        s.active = (a + 1) % n
        if (m.market.length < n) return f(c)
        const lead = suit(m.market.find((x) => x !== 77)!)
        const best = Math.max(...m.market.filter((x) => x !== 77 && (trump(x) || suit(x) === lead)))
        const taker = p.taker!
        const excuse = m.market.indexOf(77)
        const finalExcuse =
          !hand.length &&
          excuse >= 0 &&
          (m.lead + excuse) % n === taker &&
          m.tricks[taker] === 72 / n - 1
        const winner = finalExcuse ? taker : (m.lead + m.market.indexOf(best)) % n
        p.lastPetit = finalExcuse && m.history.includes(56)
        m.history = m.market.splice(0)
        for (const [i, x] of m.history.entries()) {
          const owner = (m.lead + i) % n
          if (x === 77 && hand.length) {
            m.sets[owner].push(x)
            p.compensation =
              (p.compensation ?? 0) + 0.5 * (Number(winner === p.taker) - Number(owner === p.taker))
          } else m.sets[winner].push(x)
        }
        m.tricks[winner]++
        m.lead = s.active = winner
        if (!hand.length) tally(s, m)
        return f(c) + ' · Pli pour J' + (winner + 1)
      },
    })),
  ]
}
