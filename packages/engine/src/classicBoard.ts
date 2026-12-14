import { goSizes } from '@tableverse/game-schema'
import { value as tune } from '@tableverse/game-schema'
import { address, type GameState, type Match } from '@tableverse/game-schema'
import { range, finish, type Option } from './editionHelpers'
import { chessMoves, chessStart } from './chess'

export function setupBoard(s: GameState, m: Match) {
  const w = (
    {
      go: goSizes[tune(m, 'size', 2)],
      chess: 8,
      draughts: 8,
      reversi: 8,
      four: 7,
      noughts: 3,
    } as Record<string, number>
  )[m.id]
  if (!w) return false
  m.width = w
  m.tiles = Array(m.id === 'four' ? 42 : w * w).fill(-1)
  if (m.id === 'chess') chessStart(m)
  if (m.id === 'draughts') {
    m.tiles = range(64).map((i) => ((i + (i >> 3)) % 2 ? (i < 24 ? -1 : i >= 40 ? 1 : 0) : 0))
    m.classic = { positions: ['0,' + m.tiles.join(',')], quiet: 0 }
  }
  if (m.id === 'reversi') {
    m.tiles[27] = m.tiles[36] = 1
    m.tiles[28] = m.tiles[35] = 0
  }
  if (m.id === 'go') m.classic = { positions: [m.tiles.join('')], passes: 0 }
  return true
}
const line = [
  [1, 0],
  [0, 1],
  [1, 1],
  [1, -1],
]
function ray(i: number, x: number, y: number, w: number, total: number) {
  const j = i + x + y * w
  return j >= 0 && j < total && j % w === (i % w) + x ? j : -1
}
// The engine and the bot use the same winning segments, including custom
// line lengths and the workshop option to disable diagonals.
export function winningLines(m: Match) {
  const k = tune(m, 'line', m.id === 'four' ? 4 : 3)
  const segments: number[][] = []
  for (let i = 0; i < m.tiles.length; i++)
    for (const [dx, dy] of line) {
      if (dx && dy && !tune(m, 'diagonal', 1)) continue
      const cells = range(k).map((n) => ray(i, n * dx, n * dy, m.width, m.tiles.length))
      if (!cells.includes(-1)) segments.push(cells)
    }
  return segments
}
function lines(s: GameState, m: Match): Option[] {
  const a = s.active,
    four = m.id === 'four'
  return m.tiles.flatMap((v, cell) =>
    v !== -1 || (four && m.tiles[cell + 7] === -1)
      ? []
      : [
          {
            cell,
            kind: 'drop' as const,
            label: four ? 'Colonne ' + ((cell % 7) + 1) : address(cell, 3),
            apply() {
              m.tiles[cell] = a
              m.winning = winningLines(m).find((line) => line.every((i) => m.tiles[i] === a)) ?? []
              if (m.winning.length) finish(s, [a])
              else if (!m.tiles.includes(-1)) finish(s, [0, 1])
              else s.active = 1 - a
              return 'Jeton · ' + address(cell, m.width)
            },
          },
        ],
  )
}
function flips(t: number[], a: number, i: number) {
  if (t[i] !== -1) return []
  const result: number[] = []
  for (const [dx, dy] of line)
    for (const d of [-1, 1]) {
      let j = ray(i, dx * d, dy * d, 8, 64)
      const run: number[] = []
      while (t[j] === 1 - a) {
        run.push(j)
        j = ray(j, dx * d, dy * d, 8, 64)
      }
      if (t[j] === a) result.push(...run)
    }
  return result
}
function reversi(s: GameState, m: Match): Option[] {
  const a = s.active,
    t = m.tiles
  return t.flatMap((_, cell) => {
    const run = flips(t, a, cell)
    if (!run.length) return []
    return [
      {
        kind: 'drop' as const,
        cell,
        label: 'Retourner ' + run.length,
        apply() {
          for (const i of [...run, cell]) t[i] = a
          s.players.forEach(
            (p, i) =>
              (p.points =
                (m.rulePoints?.[i] ?? 0) +
                t.filter((v) => v === i).length +
                tune(m, 'corners', 0) * [0, 7, 56, 63].filter((j) => t[j] === i).length),
          )
          if (tune(m, 'target', 0) && t.filter((v) => v === a).length >= tune(m, 'target', 0)) {
            finish(s, [a])
            return 'Objectif de disques atteint'
          }
          if (t.some((_, i) => flips(t, 1 - a, i).length)) s.active = 1 - a
          else if (!t.some((_, i) => flips(t, a, i).length)) finish(s)
          return (
            address(cell, 8) +
            ' · ' +
            run.length +
            ' retourné(s)' +
            (s.active === a && s.winner === null ? ' · rejouez' : '')
          )
        },
      },
    ]
  })
}

const neighbors = new Map<number, number[][]>()
export function adjacentCells(n: number) {
  const w = Math.sqrt(n)
  let links = neighbors.get(w)
  if (!links) {
    links = range(n).map((i) =>
      [i - w, i + w, i % w ? i - 1 : -1, i % w !== w - 1 ? i + 1 : -1].filter(
        (j) => j >= 0 && j < n,
      ),
    )
    if (goSizes.includes(w)) neighbors.set(w, links)
  }
  return links
}
export function group(t: number[], start: number) {
  const near = adjacentCells(t.length)
  const members = new Set([start]),
    border = new Set<number>()
  for (const i of members)
    for (const j of near[i]) {
      if (t[j] === t[start]) members.add(j)
      else border.add(t[j])
    }
  return { members, border }
}
export function goScore(tiles: number[], komi = 6.5, mode = 0, captured: number[] = [0, 0]) {
  const score = mode === 1 ? [captured[0], komi + captured[1]] : [0, komi],
    counted = new Set<number>()
  for (const [i, v] of tiles.entries()) {
    if (v !== -1) {
      if (mode !== 1) score[v]++
      continue
    }
    if (mode === 2 || counted.has(i)) continue
    const { members, border } = group(tiles, i)
    for (const j of members) counted.add(j)
    if (border.size === 1) score[[...border][0]] += members.size
  }
  return score
}
export function goPlacements(m: Match, a: number) {
  const c = m.classic!
  const near = adjacentCells(m.tiles.length),
    capture = tune(m, 'capture', 0)
  const seen = new Set(c.positions)
  const result: { cell: number; next: number[]; captures: number; key: string }[] = []
  m.tiles.forEach((value, cell) => {
    if (value !== -1) return
    const next = m.tiles.slice()
    next[cell] = a
    let captures = 0
    for (const n of near[cell])
      if (next[n] === 1 - a) {
        const g = group(next, n)
        if (!g.border.has(-1))
          for (const member of g.members) {
            next[member] = -1
            captures++
          }
      }
    if (captures && capture === 1) return
    const key = next.join('')
    if (!group(next, cell).border.has(-1) || seen.has(key)) return
    result.push({ cell, next, captures, key })
  })
  return result
}
function go(s: GameState, m: Match): Option[] {
  const c = m.classic!,
    a = s.active,
    capture = tune(m, 'capture', 0)
  const result: Option[] = goPlacements(m, a).map(({ cell, next, captures, key }) => ({
    cell,
    label: address(cell, m.width),
    kind: 'drop',
    apply() {
      c.positions!.push(key)
      c.passes = 0
      m.tiles = next
      m.tricks[a] += captures
      if (captures && capture === 2) finish(s, [a])
      s.active = 1 - a
      return address(cell, m.width) + (captures ? ' · ' + captures + ' prise(s)' : '')
    },
  }))
  result.push({
    label: 'Passer',
    apply() {
      s.active = 1 - a
      if (++c.passes! < tune(m, 'passes', 2)) return 'Passe'
      const score = goScore(m.tiles, tune(m, 'komi', 6.5), tune(m, 'scoring', 0), m.tricks)
      s.players.forEach((p, i) => (p.points = score[i] + (m.rulePoints?.[i] ?? 0)))
      finish(s)
      return 'Décompte · ' + score.join(' – ')
    },
  })
  return result
}
function draughtsSteps(m: Match, a: number, forced?: number) {
  type Step = { from: number; cell: number; capture?: number }
  const jumps: Step[] = [],
    single: Step[] = [],
    sign = a ? -1 : 1
  m.tiles.forEach((v, from) => {
    if (v * sign < 1 || (forced !== undefined && forced !== from)) return
    for (const y of Math.abs(v) === 2 ? [-1, 1] : [-sign])
      for (const x of [-1, 1]) {
        const i = ray(from, x, y, 8, 64)
        if (m.tiles[i] === 0 && forced === undefined) single.push({ from, cell: i })
        else if (m.tiles[i] * sign < 0) {
          const cell = ray(i, x, y, 8, 64)
          if (m.tiles[cell] === 0) jumps.push({ from, cell, capture: i })
        }
      }
  })
  return jumps.length ? (tune(m, 'forced', 1) ? jumps : [...jumps, ...single]) : single
}
function draughts(s: GameState, m: Match): Option[] {
  const a = s.active,
    c = m.classic!,
    t = m.tiles
  return draughtsSteps(m, a, c.chain).map(({ from, cell, capture }) => ({
    from,
    cell,
    label: capture === undefined ? 'Avancer' : 'Prendre',
    kind: capture === undefined ? undefined : 'push',
    apply() {
      const man = Math.abs(t[from]) === 1,
        crown = man && (a ? cell >= 56 : cell < 8)
      t[cell] = t[from] * (crown ? 2 : 1)
      t[from] = 0
      if (capture !== undefined) t[capture] = 0
      const move = address(from, 8) + ' → ' + address(cell, 8)
      c.quiet = man || capture !== undefined ? 0 : c.quiet! + 1
      if (!c.quiet) c.positions = []
      if (
        tune(m, 'chain', 1) &&
        capture !== undefined &&
        !crown &&
        draughtsSteps(m, a, cell).length
      ) {
        c.chain = cell
        return move + ' · continuez la rafle'
      }
      delete c.chain
      s.active = 1 - a
      const key = [s.active, ...t].join(',')
      c.positions!.push(key)
      if (!draughtsSteps(m, s.active).length) finish(s, [a])
      else if (
        c.quiet >= tune(m, 'quiet', 80) ||
        c.positions!.filter((p) => p === key).length >= tune(m, 'repeat', 3)
      )
        finish(s, [0, 1])
      return move + (crown ? ' · dame' : '')
    },
  }))
}
export function classicBoardMoves(s: GameState, m: Match) {
  switch (m.id) {
    case 'go':
      return go(s, m)
    case 'chess':
      return chessMoves(s, m)
    case 'draughts':
      return draughts(s, m)
    case 'reversi':
      return reversi(s, m)
    default:
      return lines(s, m)
  }
}
