import {
  value as tune,
  allied,
  galeFace,
  galeSuit,
  homeCell,
  isAdventure,
  plausible,
  totals,
  type Match,
  type GameState,
} from '@tableverse/game-schema'
import { boardScore } from './boardBot'
import { duelCard } from './duel'
import { matched, pokerScore, twentyOne } from './classicCards'

/** Evaluate only visible cards or the player's own hand. */
function handScore(m: Match, seat: number, active: number) {
  const hand = m.hands[seat]
  switch (m.id) {
    case 'gale':
    case 'eight':
    case 'aurora':
    case 'president': {
      let score = 0
      for (const [i, h] of m.hands.entries()) {
        const ally = allied(m, i, seat)
        const sign = ally ? 1 : -1
        score -= sign * (h.length * 9 - (h.length === 1 ? 14 : 0))
        if (active === i) score += sign * (5 - (m.classic?.debt ?? 0) * 8)
        if (!ally) continue
        for (const card of h) {
          if (m.id === 'gale') {
            const rank = galeFace(card, m.variant).rank
            if (rank === 10 || rank === 8) score += 3
            if (galeSuit(card) === m.wind) score += 2
          } else if (m.id !== 'president' && Math.floor(card / 13) === m.wind) score += 2
        }
      }
      return score
    }
    case 'rummy': {
      // On the draw step compare the best seven cards left after discarding.
      if (hand.length === 8)
        return Math.max(...hand.map((_, i) => matched(hand.filter((_, j) => i !== j)))) * 5
      return hand.length === 7 ? matched(hand) * 5 : 0
    }
    case 'poker':
      return hand.length === 5 ? pokerScore(hand, m.variant).type * 5 : 0
    case 'tides':
      if (m.bids[seat] === -1) return 0
      return (
        -4 *
        Math.abs(
          m.bids[seat] -
            m.tricks[seat] -
            hand.reduce(
              (sum, c) => sum + (Math.floor(c / 10) === m.wind ? 0.7 : c % 10 >= 7 ? 0.5 : 0.1),
              0,
            ),
        )
      )
    case 'elixir':
      return m.step === 0 && m.table.length && seat === active
        ? m.table.reduce((v, c) => v + (c % 10), 0)
        : 0
    default:
      return 0
  }
}

function objectives(m: Match, seat: number) {
  const c = m.mission,
    mode = c?.book.mode
  const coop = mode && isAdventure(mode)
  let value = coop ? c!.cleared.length * 36 - c!.threat * 6 : 0
  if (c?.flags)
    c.flags.forEach((cell, owner) => {
      if (cell >= 0) value += allied(m, seat, owner) ? 5 : -5
    })
  if (c?.alibis) value += c.alibis.length * 8
  const distance = (i: number, j: number) =>
    Math.abs((i % m.width) - (j % m.width)) +
    Math.abs(Math.floor(i / m.width) - Math.floor(j / m.width))
  for (const [i, f] of m.figures.entries()) {
    if (f.hp <= 0) continue
    const sign = (coop ? f.owner >= 0 : allied(m, seat, f.owner)) ? 1 : -1
    value += sign * (3 + 1.6 * f.hp)
    if (f.owner < 0) continue
    let targets: number[] = []
    if (m.id === 'courier' || m.id === 'armada' || mode === 'rift') {
      if (f.cargo >= 0) {
        value += sign * (20 + (c?.shielded?.includes(i) ? 6 : 0))
        targets = [
          c ? c.book.bases[f.owner] : homeCell(m.id === 'courier' ? f.cargo : f.owner, m.width),
        ]
      } else targets = m.market.filter((v) => v >= 0)
    } else if (m.id === 'basalt') targets = [22, 24, 26]
    else if (c) {
      if (coop) {
        targets = c.book.sites.filter((_, k) => !c.cleared.includes(k))
        if (mode === 'masque' && c.cleared.length >= 2 && plausible(c).length === 1)
          targets = [c.book.throne]
        if (mode === 'briar' && !targets.length)
          targets = m.figures.filter((g) => g.role === 5).map((g) => g.cell)
      } else targets = c.book.sites
      value += sign * (c.traits[i].level * 3 + Number(c.traits[i].guard) * 2)
    }
    if (targets.length) {
      const steps = Math.min(...targets.map((t) => distance(f.cell, t)))
      value += sign * (10 - steps + (steps <= (c ? 1 : 0) ? 6 : 0))
    }
  }
  return value
}

export function positionScore(s: GameState, seat: number) {
  const m = s.match
  const scores = m ? totals(m, s.players) : s.players.map((p) => p.points)
  const value = (i: number) => {
    const p = s.players[i]
    const shield = s.duel ? duelCard(s, i, 'shield').data.power * 0.7 : 0
    return (
      scores[i] * 10 + p.progress * 3 + p.health + shield + p.gold * 0.5 + (m?.sets[i]?.length ?? 0)
    )
  }
  const opponent = s.players
    .map((_, i) => i)
    .filter((i) => i !== seat && !(m && allied(m, i, seat)))
  let score = value(seat) - (opponent.length ? Math.max(...opponent.map(value)) : 0)
  if (!m) return score
  if (m.mission && isAdventure(m.mission.book.mode)) score = scores.reduce((a, b) => a + b, 0)
  if (m.id === 'prism') {
    for (const [i, player] of m.tiles.entries()) {
      if (player < 0) continue
      const sign = allied(m, player, seat) ? 1 : -1
      const x = i % m.width
      score += sign * (4 - Math.abs(x - 3))
      for (const dx of [-1, 0, 1]) {
        const j = i + m.width + dx
        if (x + dx >= 0 && x + dx < m.width && j < m.tiles.length && allied(m, player, m.tiles[j]))
          score += sign * 5
      }
      if (x > 0 && allied(m, player, m.tiles[i - 1])) score += sign * 5
    }
  }
  if (m.id === 'draughts' || m.id === 'reversi')
    return boardScore(m, seat) + score * (m.id === 'reversi' ? 0.1 : 1)
  if (m.id === 'chess')
    return (
      score +
      m.tiles.reduce((n, t) => n + Math.sign(t) * [0, 10, 32, 33, 50, 92, 0, 32][Math.abs(t)], 0) *
        (seat ? -1 : 1)
    )
  if (m.figures.length) score += objectives(m, seat)
  if (!m.width) score += handScore(m, seat, s.active)
  return score
}

// Hit/stand and exchanges are based on the player's hand and the visible
// dealer card only, never on a simulated lucky draw.
export function cardPlan(m: Match, seat: number, hard: boolean) {
  const h = m.hands[seat]
  if (m.classic?.result || !h.length) return
  if (m.id === 'blackjack') {
    const total = twentyOne(h)
    if (total >= 21) return 0
    const dealer = twentyOne(m.table)
    const low = h.reduce((n, c) => n + (c % 13 === 12 ? 1 : Math.min(10, 2 + (c % 13))), 0)
    const stand = !hard
      ? 17
      : total > low
        ? dealer >= 9
          ? 19
          : 18
        : dealer >= 4 && dealer <= 6
          ? 12
          : dealer < 4
            ? 13
            : 17
    return Number(total >= stand)
  }
  if (m.id === 'poker' && !m.variant?.ranking && !m.variant?.combos?.length) {
    if (m.market.length >= tune(m, 'changes', 3)) return 0
    const type = pokerScore(h).type
    const change = h.filter((c) => !m.market.includes(c))
    const keep = (c: number) => h.some((v) => v !== c && v % 13 === c % 13)
    if (type >= 4) return change.length
    const discard = change.filter((c) => !keep(c))
    if (!discard.length) return change.length
    if (hard && type === 0) {
      for (let suit = 0; suit < 4; suit++)
        if (h.filter((c) => Math.floor(c / 13) === suit).length === 4) {
          const i = change.findIndex((c) => Math.floor(c / 13) !== suit)
          if (i !== -1) return i
        }
    }
    const weakest = discard.sort((a, b) => (a % 13) - (b % 13))[0]
    return weakest % 13 >= 10 ? change.length : change.indexOf(weakest)
  }
}
