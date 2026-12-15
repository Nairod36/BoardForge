import { value, type GameState, type Match } from '@tableverse/game-schema'
import { finish, range, type Option } from './editionHelpers'

const multiple = (amount: number, step: number) => Math.floor(amount / step) * step
const eligible = (s: GameState, poker: boolean) =>
  range(s.players.length).filter((i) => s.players[i].points >= (poker ? 10 : 2))

function pay(s: GameState, m: Match, seat: number, amount: number) {
  if (!Number.isSafeInteger(amount) || amount < 0 || amount > s.players[seat].points)
    throw Error('Mise impossible')
  m.stakes!.paid[seat] += amount
  s.players[seat].points -= amount
}

export function openStakes(s: GameState, m: Match) {
  const buyIn = value(m, 'buyIn', 0)
  if (!buyIn) return false
  const poker = m.id === 'poker'
  if (m.round === 1) for (const p of s.players) p.points = buyIn
  const seats = eligible(s, poker)
  const opening = s.players.map((p) => p.points)
  const first = (m.round - 1) % seats.length
  const queue = seats.slice(first).concat(seats.slice(0, first))
  m.stakes = {
    opening,
    paid: opening.map(() => 0),
    folded: opening.map((_, i) => !seats.includes(i)),
    queue,
    phase: poker ? 'draw' : 'wager',
    raises: 0,
    ceiling: multiple(Math.min(200, ...seats.map((i) => opening[i])), 5),
  }
  m.tricks.fill(0)
  s.active = m.lead = queue[0]
  if (poker)
    for (const seat of queue) {
      pay(s, m, seat, 10)
      m.hands[seat] = m.deck.splice(0, 5).sort((a, b) => a - b)
    }
  return true
}

export function closeStakes(s: GameState, m: Match, result: string) {
  const b = m.stakes!
  b.phase = 'settled'
  b.queue = []
  b.net = s.players.map((p, i) => p.points - b.opening[i])
  m.classic!.result = result
  if (m.round >= m.limit || eligible(s, m.id === 'poker').length < (m.id === 'poker' ? 2 : 1))
    finish(s)
  else m.classic!.pending = true
  return result
}

function rotate(m: Match, seat: number) {
  const n = m.hands.length
  return range(n)
    .map((i) => (i + seat) % n)
    .filter((i) => !m.stakes!.folded[i])
}

export function advanceStakeHand(s: GameState, m: Match) {
  const b = m.stakes!
  b.queue.shift()
  if (!b.queue.length) {
    if (m.id === 'blackjack') return false
    b.queue = rotate(m, m.lead)
    b.phase = 'bet'
  }
  s.active = b.queue[0]
  return true
}

// Each choice carries a server-computed amount. Clients can only submit its index.
// Cap the entire betting round at the smallest starting stack, so no side pots arise.
export function stakeMoves(
  s: GameState,
  m: Match,
  score: (cards: number[]) => { score: number; name: string },
): Option[] {
  const b = m.stakes!,
    a = s.active
  if (b.phase === 'wager') {
    return range(Math.floor(Math.min(200, s.players[a].points) / 2)).map((i) => {
      const amount = 2 + i * 2
      return {
        label: 'Miser',
        amount,
        apply() {
          pay(s, m, a, amount)
          b.queue.shift()
          if (!b.queue.length) {
            b.queue = rotate(m, m.lead)
            b.phase = 'draw'
            for (const i of b.queue) m.hands[i] = m.deck.splice(0, 2)
            m.table = [m.deck.pop()!]
          }
          s.active = b.queue[0]
          return 'Mise · ' + amount
        },
      }
    })
  }
  const target = Math.max(...b.paid)
  const due = target - b.paid[a]
  function play(total: number, fold = false) {
    if (fold) b.folded[a] = true
    else pay(s, m, a, total - b.paid[a])
    if (total > target) {
      b.raises++
      b.queue = rotate(m, a)
    }
    b.queue.shift()
    const live = rotate(m, m.lead)
    const note = fold
      ? 'Se couche'
      : total > target
        ? 'Mise · ' + total
        : due
          ? 'Suit · ' + due
          : 'Parole'
    if (b.queue.length && live.length > 1) {
      s.active = b.queue[0]
      return note
    }
    // A fold never reveals anyone's cards, even on the final deal.
    let winners = live,
      result = 'Sans abattage'
    if (live.length > 1) {
      const ranks = live.map((i) => score(m.hands[i]))
      const best = Math.max(...ranks.map((r) => r.score))
      winners = live.filter((_, k) => ranks[k].score === best)
      result = ranks.find((r) => r.score === best)!.name
      for (const i of live) m.sets[i] = m.hands[i].slice()
      m.table = m.hands[winners[0]].slice()
    }
    const pot = b.paid.reduce((x, y) => x + y, 0)
    winners.forEach((i, k) => {
      s.players[i].points += Math.floor(pot / winners.length) + Number(k < pot % winners.length)
    })
    return (
      note +
      ' · ' +
      closeStakes(
        s,
        m,
        result + ' · ' + winners.map((i) => 'J' + (i + 1)).join(' / ') + ' · Pot · ' + pot,
      )
    )
  }
  const choices: Option[] = [{ label: due ? 'Suivre' : 'Parole', apply: () => play(target) }]
  if (due) choices.push({ label: 'Se coucher', apply: () => play(0, true) })
  if (b.raises < 3)
    for (let total = target + 5; total <= b.ceiling; total += 5)
      choices.push({
        label: b.raises ? 'Relancer à' : 'Miser au total',
        amount: total,
        apply: () => play(total),
      })
  return choices
}

export function doubleStake(s: GameState, m: Match) {
  pay(s, m, s.active, m.stakes!.paid[s.active])
}
