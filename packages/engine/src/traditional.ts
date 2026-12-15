import {
  millLines,
  millRings,
  standardFace,
  value,
  type Match,
  type GameState,
  type Move,
} from '@tableverse/game-schema'
import { range, finish, shuffle, type Option } from './editionHelpers'

const byRank = (a: number, b: number) => (a % 13) - (b % 13) || a - b
const suit = (c: number) => Math.floor(c / 13)
const penalty = (c: number) => (c === 10 ? 13 : suit(c) === 1 ? 1 : 0)
const seats = (m: Match) => range(m.hands.length)
function openTricks(s: GameState, m: Match) {
  const state = m.classic!
  const outgoing = state.outgoing
  if (outgoing) {
    outgoing.forEach((cards, i) => m.hands[(i + state.direction!) % m.hands.length].push(...cards))
    delete state.outgoing
  }
  for (const h of m.hands) h.sort((a, b) => a - b)
  s.active = m.lead = m.hands.findIndex((h) => h.includes(26))
}
function heartsDeal(s: GameState, m: Match) {
  const n = m.hands.length
  m.limit = value(m, 'rounds', 4)
  m.hands = seats(m).map(() => [])
  m.tricks.fill(0)
  m.table = []
  m.history = []
  m.step = 0
  shuffle(
    s,
    range(52).filter((c) => n !== 3 || c !== 39),
  ).forEach((c, i) => m.hands[i % n].push(c))
  const direction = value(m, 'exchange', 1)
    ? [1, n - 1, n === 4 ? 2 : n === 2 ? 1 : 0, 0][(m.round - 1) % 4]
    : 0
  m.classic = { direction, broken: false }
  if (!direction) return openTricks(s, m)
  m.classic.outgoing = seats(m).map(() => [])
  for (const h of m.hands) h.sort((a, b) => a - b)
  s.active = 0
}
function trickWinner(table: number[]) {
  return table.reduce(
    (win, card, i) => (suit(card) === suit(table[0]) && card > table[win] ? i : win),
    0,
  )
}
function heartsMoves(s: GameState, m: Match): Option[] {
  const a = s.active,
    h = m.hands[a],
    n = m.hands.length,
    c = m.classic!
  if (c.result)
    return [
      {
        label: 'Manche suivante',
        apply() {
          m.round++
          heartsDeal(s, m)
          return 'Nouvelle donne'
        },
      },
    ]
  const outgoing = c.outgoing
  if (outgoing)
    return h.map((card, i) => ({
      label: 'Transmettre',
      card,
      apply() {
        outgoing[a].push(h.splice(i, 1)[0])
        if (outgoing[a].length === 3 && ++s.active === n) openTricks(s, m)
        return 'Carte transmise face cachée'
      },
    }))
  const follow = (f: (card: number) => boolean) => (h.some(f) ? h.filter(f) : h)
  let cards =
    !m.step && !m.table.length
      ? [26]
      : m.table.length
        ? follow((x) => suit(x) === suit(m.table[0]))
        : c.broken
          ? h
          : follow((x) => suit(x) !== 1)
  if (!m.step && cards.some((x) => !penalty(x))) cards = cards.filter((x) => !penalty(x))
  return cards.map((card) => ({
    card,
    label: 'Jouer',
    apply() {
      const face = standardFace(m.id, card)
      h.splice(h.indexOf(card), 1)
      m.table.push(card)
      if (suit(card) === 1) c.broken = true
      s.active = (a + 1) % n
      if (m.table.length < n) return face
      s.active = m.lead = (m.lead + trickWinner(m.table)) % n
      const cost = m.table.reduce((v, x) => v + penalty(x), 0)
      m.tricks[s.active] += cost
      m.history = m.table.splice(0)
      m.step++
      if (!h.length) {
        const moon = m.tricks.indexOf(26)
        c.result = moon < 0 ? 'Fin de la donne' : 'Grand chelem · J' + (moon + 1)
        s.players.forEach((p, i) => (p.points += moon < 0 ? m.tricks[i] : moon === i ? 0 : 26))
        if (m.round === m.limit) {
          const low = Math.min(...s.players.map((p) => p.points))
          finish(
            s,
            seats(m).filter((i) => s.players[i].points === low),
          )
        }
      }
      return face + ' · Pli remporté · J' + (s.active + 1) + ' · +' + cost
    },
  }))
}

function pair(h: number[], card: number) {
  const other = h.findIndex((c) => c % 13 === card % 13 && suit(c) % 2 === suit(card) % 2)
  if (other < 0) {
    h.push(card)
    return []
  }
  return [h.splice(other, 1)[0], card]
}
function nextHand(m: Match, i: number) {
  for (let k = 1; k <= m.hands.length; k++) {
    const next = (i + k) % m.hands.length
    if (m.hands[next].length) return next
  }
  throw Error('Main introuvable')
}
function checkMaid(s: GameState, m: Match) {
  const out = seats(m).filter((i) => !m.hands[i].length)
  if (out.length && (value(m, 'first', 0) || out.length === m.hands.length - 1))
    return finish(s, out)
  if (!m.hands[s.active].length) s.active = nextHand(m, s.active)
  m.classic!.target = nextHand(m, s.active)
}
function maidMoves(s: GameState, m: Match): Option[] {
  const a = s.active,
    h = m.hands[a],
    next = m.classic!.target!
  return range(m.hands[next].length).map((slot) => ({
    label: 'Carte · ' + (slot + 1),
    slot,
    apply() {
      const card = m.hands[next].splice(slot, 1)[0]
      m.table = pair(h, card)
      shuffle(s, h)
      s.active = next
      m.step++
      checkMaid(s, m)
      return m.table.length
        ? 'Paire · ' + m.table.map((x) => standardFace(m.id, x)).join(' ')
        : 'Carte tirée face cachée'
    },
  }))
}
function books(s: GameState, m: Match, a: number) {
  const h = m.hands[a]
  h.sort(byRank)
  for (let i = h.length - 4; i >= 0; i--)
    if (h[i] % 13 === h[i + 3] % 13) {
      m.table = h.splice(i, 4)
      m.sets[a].push(m.table[0] % 13)
      s.players[a].points++
    }
}
function fishMoves(s: GameState, m: Match): Option[] {
  const a = s.active,
    h = m.hands[a],
    state = m.classic!
  const target = state.target
  if (target === undefined)
    return seats(m)
      .filter((i) => i !== a)
      .map((i) => ({
        label: 'J' + (i + 1),
        slot: i,
        apply() {
          state.target = i
          return 'Demande · J' + (i + 1)
        },
      }))
  return h.map((card) => ({
    label: 'Demander',
    card,
    apply() {
      m.table = []
      const matches = (x: number) => x % 13 === card % 13
      const received = m.hands[target].filter(matches)
      m.hands[target] = m.hands[target].filter((x) => !matches(x))
      if (!received.length) received.push(m.deck.pop()!)
      h.push(...received)
      const hit = matches(received[0])
      books(s, m, a)
      if (!hit) s.active = (a + 1) % m.hands.length
      if (m.hands.length > 2) delete state.target
      else state.target = 1 - s.active
      if (m.hands.some((hand) => !hand.length) || !m.deck.length) finish(s)
      return (
        'Demande · ' +
        standardFace(m.id, card).slice(0, -1) +
        ' · J' +
        (target + 1) +
        ' · ' +
        (hit ? 'Bonne pêche' : 'Pioche')
      )
    },
  }))
}
export function setupTraditional(s: GameState, m: Match) {
  const n = m.hands.length
  switch (m.id) {
    case 'hearts':
      return heartsDeal(s, m)
    case 'oldmaid':
      shuffle(
        s,
        range(52).filter((x) => x !== 35),
      ).forEach((c, i) => pair(m.hands[i % n], c))
      for (const h of m.hands) shuffle(s, h)
      return checkMaid(s, m)
    case 'gofish':
      m.deck = shuffle(s, range(52))
      for (const i of seats(m)) {
        m.hands[i] = m.deck.splice(0, value(m, 'hand', 5))
        books(s, m, i)
      }
      if (n === 2) m.classic!.target = 1
      return
    case 'mills':
      m.width = 7
      m.tiles = Array(49).fill(-1)
      m.tokens.fill(9)
      m.classic = { positions: [], quiet: 0 }
      return
    case 'kalah':
      m.width = 8
      m.tiles = range(14).map((i) => (i % 7 === 6 ? 0 : value(m, 'seeds', 4)))
      return
    case 'boxes':
      m.width = 2 * value(m, 'side', 4) + 1
      m.owners = Array(m.width ** 2).fill(-1)
      m.tiles = m.owners.slice()
  }
}
const nodes = millRings.flat()
const neighbors = nodes.map((p) =>
  millLines.flatMap((line) =>
    line.filter((q) => line.includes(p) && Math.abs(line.indexOf(q) - line.indexOf(p)) === 1),
  ),
)
function aligned(t: number[], i: number) {
  return millLines.some((line) => line.includes(i) && line.every((k) => t[k] === t[i]))
}
function millSteps(m: Match, a: number): Move[] {
  const open = nodes.filter((i) => m.tiles[i] === -1)
  if (m.tokens[a]) return open.map((cell) => ({ cell, label: 'Poser' }))
  const fly = value(m, 'fly', 1) && m.tiles.filter((x) => x === a).length === 3
  return nodes.flatMap((from, k) =>
    m.tiles[from] !== a
      ? []
      : (fly ? open : neighbors[k].filter((i) => m.tiles[i] === -1)).map((cell) => ({
          from,
          cell,
          label: 'Déplacer',
        })),
  )
}
function millsMoves(s: GameState, m: Match): Option[] {
  const a = s.active,
    b = 1 - a,
    t = m.tiles,
    c = m.classic!
  const enemies = nodes.filter((x) => t[x] === b)
  const exposed = enemies.filter((x) => !aligned(t, x))
  const moves: Move[] = c.pending
    ? (exposed.length ? exposed : enemies).map((cell) => ({
        cell,
        kind: 'remove',
        label: 'Prendre',
      }))
    : millSteps(m, a)
  return moves.map((move) => ({
    ...move,
    apply() {
      const i = move.cell!
      if (c.pending) {
        t[i] = -1
        c.pending = false
        c.quiet = 0
        c.positions = []
      } else {
        if (move.from !== undefined) {
          t[move.from] = -1
          c.quiet!++
        } else m.tokens[a]--
        t[i] = a
        if (aligned(t, i) && enemies.length) {
          c.pending = true
          return 'Moulin formé'
        }
      }
      s.active = b
      if (!m.tokens[b] && (t.filter((x) => x === b).length < 3 || !millSteps(m, b).length))
        finish(s, [a])
      else if (!m.tokens.some(Boolean)) {
        const key = b + ':' + nodes.map((i) => t[i] + 1).join('')
        c.positions!.push(key)
        if (c.quiet! >= 60 || c.positions!.filter((k) => k === key).length >= 3) finish(s, [0, 1])
      }
      return move.label
    },
  }))
}

const row = (a: number) => range(6).map((i) => i + a * 7)
function sow(tiles: number[], i: number, a: number) {
  const store = a * 7 + 6
  let n = tiles[i]
  tiles[i] = 0
  while (n) {
    i = (i + 1) % 14
    if (i === 19 - store) continue
    tiles[i]++
    n--
  }
  const capture = row(a).includes(i) && tiles[i] === 1 && tiles[12 - i] > 0
  if (capture) {
    tiles[store] += tiles[12 - i] + 1
    tiles[i] = tiles[12 - i] = 0
  }
  const over = [0, 1].some((side) => row(side).every((p) => !tiles[p]))
  if (over)
    for (const side of [0, 1])
      for (const p of row(side)) {
        tiles[side * 7 + 6] += tiles[p]
        tiles[p] = 0
      }
  return { end: i, capture, over, again: i === store && !over }
}
function kalahMoves(s: GameState, m: Match): Option[] {
  const a = s.active
  return row(a)
    .filter((cell) => m.tiles[cell] > 0)
    .map((cell) => ({
      cell,
      label: 'Semer',
      detail: String(m.tiles[cell]),
      apply() {
        const r = sow(m.tiles, cell, a)
        m.lastCell = r.end
        s.players.forEach((p, i) => (p.points = m.tiles[i * 7 + 6] + (m.rulePoints?.[i] ?? 0)))
        if (r.over) finish(s)
        else if (r.again && value(m, 'replay', 1)) return 'Grenier · Rejouez'
        else s.active = 1 - a
        return r.capture ? 'Capture' : 'Semer'
      },
    }))
}
function adjacentBoxes(m: Match, edge: number) {
  const w = m.width,
    x = edge % w
  return (x % 2 ? [edge - w, edge + w] : [edge - 1, edge + 1]).filter(
    (i) => i > 0 && i < m.tiles.length && (i % w) % 2 === 1,
  )
}
function sides(m: Match, i: number) {
  return [i - 1, i + 1, i - m.width, i + m.width].filter((x) => m.owners[x] !== -1).length
}
function boxesMoves(s: GameState, m: Match): Option[] {
  const a = s.active
  return range(m.tiles.length)
    .filter((i) => i % 2 === 1 && m.owners[i] === -1)
    .map((cell) => ({
      cell,
      label: 'Tracer',
      apply() {
        m.owners[cell] = a
        const closed = adjacentBoxes(m, cell).filter((x) => sides(m, x) === 4)
        for (const box of closed) m.owners[box] = a
        s.players[a].points += closed.length
        if (++m.step === (m.width * m.width - 1) / 2) finish(s)
        else if (!closed.length) s.active = (a + 1) % m.hands.length
        return closed.length === 2 ? 'Deux carrés' : closed.length ? 'Carré fermé' : 'Tracer'
      },
    }))
}
export function traditionalMoves(s: GameState, m: Match): Option[] {
  switch (m.id) {
    case 'hearts':
      return heartsMoves(s, m)
    case 'oldmaid':
      return maidMoves(s, m)
    case 'gofish':
      return fishMoves(s, m)
    case 'mills':
      return millsMoves(s, m)
    case 'boxes':
      return boxesMoves(s, m)
    case 'kalah':
      return kalahMoves(s, m)
    default:
      throw Error('Jeu inconnu')
  }
}

// Decisions are scored from a projected view, never from opponents’ cards.
export function traditionalBot(m: Match, a: number, level: string, rng: () => number) {
  const score = (o: Move) => {
    if (level === 'easy') return 0
    const i = o.cell!,
      card = o.card!,
      strong = level === 'hard'
    switch (m.id) {
      case 'mills': {
        const t = m.tiles.slice()
        if (o.from !== undefined) t[o.from] = -1
        const lines = millLines.filter((line) => line.includes(i))
        const near = (side: number) =>
          lines.filter((line) => line.filter((x) => t[x] === side).length === 2).length
        if (o.kind === 'remove') return near(1 - a)
        return near(a) * 12 + near(1 - a) * (strong ? 8 : 3) + lines.length
      }
      case 'kalah': {
        const t = m.tiles.slice(),
          r = sow(t, i, a),
          store = a * 7 + 6
        const replay = r.again && value(m, 'replay', 1)
        const risk =
          strong && !replay && !r.over
            ? Math.max(
                0,
                ...row(1 - a)
                  .filter((p) => t[p])
                  .map((p) => {
                    const reply = t.slice()
                    sow(reply, p, 1 - a)
                    return reply[19 - store] - t[19 - store]
                  }),
              )
            : 0
        return t[store] - t[19 - store] + (replay ? 3 : 0) - risk
      }
      case 'boxes': {
        const n = adjacentBoxes(m, i).map((x) => sides(m, x))
        return n.filter((x) => x === 3).length * 10 - (strong ? n.filter((x) => x === 2).length : 0)
      }
      case 'hearts': {
        if (card === undefined) return 0
        const danger = penalty(card) * 3 + (card % 13)
        if (m.classic!.outgoing) return danger
        const losing = m.table.length && trickWinner([...m.table, card]) !== m.table.length
        if (losing) return 100 + danger
        if (
          strong &&
          m.table.length === m.hands.length - 1 &&
          !m.table.some(penalty) &&
          !penalty(card)
        )
          return card % 13
        return -danger
      }
      case 'gofish':
        return o.slot !== undefined
          ? m.handSizes[o.slot]
          : m.hands[a].filter((x) => x % 13 === card % 13).length
      default:
        return 0
    }
  }
  const scores = m.choices.map((o) => score(o) + rng())
  return scores.indexOf(Math.max(...scores))
}
