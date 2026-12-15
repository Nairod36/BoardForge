import {
  address,
  face,
  value,
  type GameState,
  type Match,
  type SocialState,
} from '@tableverse/game-schema'
import { finish, range, shuffle, type Option } from './editionHelpers'

function deal(s: GameState, m: Match) {
  m.deck = shuffle(s, range(52))
  m.step = 0
  m.table = []
  s.active = m.lead = (m.round - 1) % m.hands.length
  m.hands = m.hands.map(() => m.deck.splice(0, value(m, 'hand', 5)))
}
export function setupSocial(s: GameState, m: Match) {
  if (m.id === 'thirteen') return deal(s, m)
  if (m.id === 'atolls') {
    m.width = 6
    m.tiles = range(36).map(() => 0)
    m.owners = m.tiles.map(() => -1)
    for (const i of shuffle(s, range(36)).slice(0, value(m, 'pearls', 6))) m.tiles[i] = 1
    m.limit = 36 / s.players.length
    return
  }
  m.deck = shuffle(s, range(52))
  const pyramid = m.id === 'pyramid'
  m.social = { phase: pyramid ? 'memory' : 'draw', target: -1, pile: [] }
  if (pyramid) {
    m.limit = value(m, 'rows', 5)
    m.hands = m.hands.map(() => m.deck.splice(0, 4))
  } else {
    m.limit = value(m, 'rounds', 4)
    m.market = range(4)
  }
}
function islands(s: GameState, m: Match): Option[] {
  const a = s.active
  const adj = (i: number) =>
    [i - 6, i + 6, i % 6 ? i - 1 : -1, i % 6 < 5 ? i + 1 : -1].filter((j) => j >= 0 && j < 36)
  // Label components once per decision, not once per possible move.
  function groups() {
    const roots = m.owners.map(() => -1)
    const sizes = m.owners.map(() => 0)
    m.owners.forEach((owner, i) => {
      if (owner < 0 || roots[i] !== -1) return
      const todo = [i]
      roots[i] = i
      for (const j of todo)
        for (const k of adj(j))
          if (m.owners[k] === owner && roots[k] < 0) {
            roots[k] = i
            todo.push(k)
          }
      sizes[i] = todo.length
    })
    return { roots, sizes }
  }
  const { roots } = groups()
  return m.owners.flatMap((owner, cell) => {
    if (owner >= 0) return []
    const neighbors = adj(cell).filter((i) => m.owners[i] === a)
    const links = Math.max(0, new Set(neighbors.map((i) => roots[i])).size - 1)
    const points = 1 + neighbors.length * 2 + links * value(m, 'bridge', 4) + m.tiles[cell] * 3
    return [
      {
        label: address(cell, 6),
        cell,
        kind: 'drop' as const,
        detail: '+' + points,
        apply() {
          m.owners[cell] = a
          s.players[a].points += points
          if (!m.owners.includes(-1)) {
            const { sizes } = groups()
            const bonus = s.players.map(
              (p, i) => 2 * Math.max(...sizes.map((n, k) => (m.owners[k] === i ? n : 0))),
            )
            s.players.forEach((p, i) => (p.points += bonus[i]))
            finish(s)
            return 'Archipel · +' + points + ' · Bonus · ' + bonus.join(' / ')
          }
          s.active = (a + 1) % s.players.length
          if (!s.active) m.round++
          return address(cell, 6) + ' · +' + points
        },
      },
    ]
  })
}

function thirteen(s: GameState, m: Match): Option[] {
  const a = s.active
  return m.hands[a].map((card, i) => {
    const total = m.step + (card % 13 === 12 ? 1 : (card % 13) + 2)
    const last = m.table.at(-1)
    const bonus = last !== undefined && Math.floor(last / 13) === Math.floor(card / 13) ? 2 : 1
    const points = total === 13 ? 4 * bonus : total > 13 ? 2 * bonus : 0
    const recipient = total > 13 ? (a + m.hands.length - 1) % m.hands.length : a
    const gain = points ? ' · J' + (recipient + 1) + ' +' + points : ''
    return {
      card,
      label: face(m.id, card),
      detail: '→ ' + (total % 13) + gain,
      apply() {
        m.hands[a].splice(i, 1)
        m.step = total % 13
        m.table.push(card)
        if (m.table.length > 5) m.table.shift()
        s.players[recipient].points += points
        s.active = (a + 1) % m.hands.length
        if (!m.hands[s.active].length) {
          if (m.round >= m.limit) finish(s)
          else {
            m.round++
            deal(s, m)
          }
        }
        return face(m.id, card) + gain
      },
    }
  })
}
function pyramid(s: GameState, m: Match): Option[] {
  const p = m.social!,
    n = m.hands.length,
    a = s.active
  function reveal() {
    if (m.table.length === (m.limit * (m.limit + 1)) / 2) {
      finish(s)
      return
    }
    s.active = m.lead = m.table.length % n
    m.table.push(m.deck.pop()!)
    p.target = -1
    p.phase = 'claim'
    if (m.table.length > ((m.limit * 2 - m.round + 1) * m.round) / 2) m.round++
  }
  switch (p.phase) {
    case 'memory':
      return [
        {
          label: 'Cartes mémorisées',
          apply() {
            if (a + 1 === n) reveal()
            else s.active++
            return 'Main cachée'
          },
        },
      ]
    case 'refresh':
      return [
        {
          label: 'Carte mémorisée',
          apply() {
            reveal()
            return 'Main cachée'
          },
        },
      ]
    case 'claim':
      return [
        ...range(n)
          .filter((i) => i !== a)
          .map((i) => ({
            label: 'Défier J' + (i + 1),
            apply() {
              s.active = p.target = i
              p.phase = 'answer'
              return 'Défier J' + (i + 1)
            },
          })),
        {
          label: 'Passer',
          apply() {
            reveal()
            return 'Passe'
          },
        },
      ]
    case 'answer':
      return [
        {
          label: 'Accepter',
          apply() {
            const points = m.round
            s.players[m.lead].points += points
            const note = 'J' + (m.lead + 1) + ' +' + points
            reveal()
            return note
          },
        },
        {
          label: 'Contester',
          apply() {
            s.active = m.lead
            p.phase = 'proof'
            return 'Preuve demandée'
          },
        },
      ]
    default:
      return range(4).map((i) => ({
        label: 'Carte ' + (i + 1),
        apply() {
          const card = m.hands[a][i]
          const win = card % 13 === m.table.at(-1)! % 13 ? a : p.target
          const points = m.round * 2
          s.players[win].points += points
          // Future pyramid cards are always at the far end. Recycle only public proofs.
          m.hands[a][i] = m.deck.shift()!
          m.deck.unshift(card)
          const spare = m.deck.length - ((m.limit * (m.limit + 1)) / 2 - m.table.length)
          m.deck.splice(0, spare, ...shuffle(s, m.deck.slice(0, spare)))
          m.step = i
          p.phase = 'refresh'
          return face(m.id, card) + ' · J' + (win + 1) + ' +' + points
        },
      }))
  }
}

const directions = ['←', '↑', '→', '↓']
// The weight above each contact must rest inside both overlapping cards.
// All cards have equal mass. Positions are integer hundredths of a table unit.
function balanced(pile: SocialState['pile']) {
  let x = 0,
    z = 0
  for (let i = pile.length - 1; i >= 0; i--) {
    const card = pile[i],
      under = pile[i - 1],
      count = pile.length - i
    x += card.x
    z += card.z
    const supported = (c: typeof card) => {
      const dx = Math.abs(x - c.x * count),
        dz = Math.abs(z - c.z * count)
      return c.direction % 2
        ? dx <= 38 * count && dz <= 53 * count
        : dx <= 53 * count && dz <= 38 * count
    }
    if (!supported(card) || (under ? !supported(under) : x * x + z * z > 26 * 26 * count * count))
      return false
  }
  return true
}
function palm(s: GameState, m: Match): Option[] {
  const p = m.social!,
    a = s.active
  if (p.phase === 'draw')
    return directions.map((arrow, k) => ({
      label: arrow,
      apply() {
        m.table = [m.deck.splice(Math.floor((k * m.deck.length) / 4), 1)[0]]
        p.phase = 'task'
        return face(m.id, m.table[0])
      },
    }))
  if (p.phase === 'task')
    return ['Défi relevé', 'Passer le défi'].map((label) => ({
      label,
      apply() {
        p.phase = 'balance'
        return 'Posez la carte'
      },
    }))
  const top = p.pile.at(-1)
  return [10, 24].flatMap((distance) =>
    directions.map((arrow, direction) => {
      const x = (top?.x ?? 0) + distance * [-1, 0, 1, 0][direction]
      const z = (top?.z ?? 0) + distance * [0, -1, 0, 1][direction]
      const reward = distance === 24 ? 3 : 1
      return {
        label: arrow + ' +' + reward,
        apply() {
          p.pile.push({ card: m.table[0], x, z, direction })
          m.table = []
          const ok = balanced(p.pile)
          if (ok) s.players[a].points += reward
          else p.pile = []
          p.phase = 'draw'
          s.active = (a + 1) % m.hands.length
          if (!s.active) {
            if (m.round >= m.limit) finish(s)
            else m.round++
          }
          return ok ? arrow + ' +' + reward : 'Le palmier tombe !'
        },
      }
    }),
  )
}
export function socialMoves(s: GameState, m: Match) {
  if (m.id === 'atolls') return islands(s, m)
  if (m.id === 'thirteen') return thirteen(s, m)
  return m.id === 'pyramid' ? pyramid(s, m) : palm(s, m)
}
