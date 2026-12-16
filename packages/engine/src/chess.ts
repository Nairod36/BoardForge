import { offsets, type ChessPiece } from '@tableverse/game-schema'
import { value as tune } from '@tableverse/game-schema'
import { chessNames, type GameState, type Match } from '@tableverse/game-schema'
import { finish, type Option } from './editionHelpers'

const line = [
  [0, 1],
  [0, -1],
  [1, 0],
  [-1, 0],
]
const diagonal = [
  [1, 1],
  [-1, 1],
  [1, -1],
  [-1, -1],
]
const adjacent = [...line, ...diagonal]
const leaps = diagonal.flatMap(([x, y]) => [
  [x * 2, y],
  [x, y * 2],
])
const square = (i: number) => 'abcdefgh'[i % 8] + (8 - (i >> 3))
function offset(i: number, x: number, y: number) {
  const file = (i % 8) + x,
    rank = (i >> 3) + y
  return file >= 0 && file < 8 && rank >= 0 && rank < 8 ? rank * 8 + file : -1
}
function captureOffsets(piece: ChessPiece) {
  return piece.capture === 'none'
    ? []
    : piece.capture === 'orthogonal'
      ? line
      : piece.capture === 'diagonal'
        ? diagonal
        : offsets(piece.pattern)
}
export function attacked(t: number[], i: number, side: number, custom?: ChessPiece) {
  if (custom)
    for (const [x, y] of captureOffsets(custom))
      if (t[offset(i, -x * side, -y * side)] === -7 * side) return true
  for (const [x, y] of leaps) if (t[offset(i, x, y)] === -2 * side) return true
  for (const [x, y] of adjacent) {
    const straight = x * y === 0
    for (let d = 1; d < 8; d++) {
      const j = offset(i, x * d, y * d)
      if (j < 0) break
      const p = -t[j] * side
      if (!p) continue
      if (
        p === 5 ||
        p === (straight ? 4 : 3) ||
        (d === 1 && (p === 6 || (p === 1 && !straight && y === -side)))
      )
        return true
      break
    }
  }
  return false
}
export type Step = { from: number; cell: number; next: number[]; rook?: number; taken: boolean }
export function moves(t: number[], side: number, castle: number, ep?: number, custom?: ChessPiece) {
  const result: Step[] = []
  const king = t.indexOf(side * 6)
  for (let from = 0; from < 64; from++) {
    const piece = t[from] * side
    if (piece <= 0) continue
    const add = (cell: number, capture = cell, rook?: number) => {
      if (cell < 0 || t[cell] * side > 0 || t[cell] === -side * 6) return
      const next = t.slice()
      next[from] = 0
      next[capture] = 0
      next[cell] = t[from]
      if (rook !== undefined) {
        next[rook] = 0
        next[(from + cell) / 2] = side * 4
      }
      if (!attacked(next, piece === 6 ? cell : king, side, custom))
        result.push({ from, cell, next, rook, taken: !!t[capture] })
    }
    if (piece === 7 && custom) {
      for (const [dx, dy] of offsets(custom.pattern)) {
        const cell = offset(from, dx * side, dy * side)
        if (t[cell] === 0) add(cell)
      }
      for (const [dx, dy] of captureOffsets(custom)) {
        const cell = offset(from, dx * side, dy * side)
        if (t[cell] * side < 0) add(cell)
      }
      continue
    }
    if (piece === 1) {
      const ahead = offset(from, 0, -side)
      if (t[ahead] === 0) {
        add(ahead)
        const two = offset(from, 0, -side * 2)
        if (from >> 3 === (side > 0 ? 6 : 1) && t[two] === 0) add(two)
      }
      for (const dx of [-1, 1]) {
        const dest = offset(from, dx, -side)
        if (t[dest] * side < 0) add(dest)
        else if (dest === ep && t[dest + side * 8] === -side) add(dest, dest + side * 8)
      }
      continue
    }
    if (piece === 6 && from === (side === 1 ? 60 : 4) && !attacked(t, from, side, custom)) {
      for (const dir of [-1, 1]) {
        const rook = from + (dir === 1 ? 3 : -4)
        if (!(castle & castleBit(rook)) || t[rook] !== side * 4) continue
        if (t[from + dir] || t[from + 2 * dir] || (dir === -1 && t[from - 3])) continue
        if (!attacked(t, from + dir, side, custom)) add(from + dir * 2, from + dir * 2, rook)
      }
    }
    const directions = piece === 2 ? leaps : piece === 3 ? diagonal : piece === 4 ? line : adjacent
    for (const [x, y] of directions) {
      for (let d = 1; d < 8; d++) {
        const cell = offset(from, x * d, y * d)
        if (cell < 0) break
        add(cell)
        if (t[cell] || piece === 2 || piece === 6) break
      }
    }
  }
  return result
}
function castleBit(cell: number) {
  return cell === 0 ? 1 : cell === 7 ? 2 : cell === 56 ? 4 : cell === 63 ? 8 : 0
}
function insufficient(t: number[]) {
  const minor: number[] = []
  for (let i = 0; i < 64; i++) {
    const p = Math.abs(t[i])
    if (!p || p === 6) continue
    if (p !== 2 && p !== 3) return false
    minor.push(i)
  }
  return (
    minor.length <= 1 ||
    minor.every(
      (i) => Math.abs(t[i]) === 3 && (i + (i >> 3)) % 2 === (minor[0] + (minor[0] >> 3)) % 2,
    )
  )
}
function key(m: Match, seat: number) {
  return [seat, m.classic!.castle, m.classic!.ep, ...m.tiles].join(',')
}
export function chessStart(m: Match) {
  const row = [4, 2, 3, 5, 6, 3, 2, 4].map((v) => (v === Number(m.variant?.piece?.replace) ? 7 : v))
  m.tiles = [
    ...row.map((v) => -v),
    ...Array(8).fill(-1),
    ...Array(32).fill(0),
    ...Array(8).fill(1),
    ...row,
  ]
  m.classic = { castle: tune(m, 'castle', 1) ? 15 : 0, quiet: 0 }
  m.classic.positions = [key(m, 0)]
}
export function promotions(m: Match) {
  return [5, 4, 3, 2].map((v) => (v === Number(m.variant?.piece?.replace) ? 7 : v))
}

// A step and a promotion are separate player choices. Search resolves both before
// handing over the turn, using exactly the same rights and history as live play.
export function advanceChess(m: Match, a: number, { from, cell, next, taken }: Step) {
  const c = m.classic!,
    p = Math.abs(m.tiles[from])
  c.castle! &= ~(castleBit(from) | castleBit(cell) | (p === 6 ? (a === 0 ? 12 : 3) : 0))
  if (tune(m, 'ep', 1) && p === 1 && Math.abs(cell - from) === 16) c.ep = (cell + from) / 2
  else delete c.ep
  c.quiet = p === 1 || taken ? 0 : c.quiet! + 1
  if (!c.quiet) c.positions = []
  m.tiles = next
  if (p === 1 && (cell < 8 || cell >= 56)) {
    c.promote = cell
  }
}

export function continuation(m: Match, seat: number) {
  const side = seat ? -1 : 1,
    c = m.classic!,
    custom = m.variant?.piece
  const steps = moves(m.tiles, side, c.castle!, c.ep, custom)
  if (c.ep !== undefined && !steps.some((o) => o.cell === c.ep && o.taken)) delete c.ep
  c.check = attacked(m.tiles, m.tiles.indexOf(6 * side), side, custom)
  const position = key(m, seat)
  c.positions!.push(position)
  const visits = c.positions!.filter((p) => p === position).length
  const result =
    !steps.length && c.check
      ? 'mate'
      : !steps.length ||
          c.quiet! >= tune(m, 'quiet', 100) ||
          insufficient(m.tiles) ||
          visits >= tune(m, 'repeat', 3)
        ? 'draw'
        : undefined
  return { steps, result, visits }
}

export function chessMoves(s: GameState, m: Match): Option[] {
  const a = s.active,
    side = a === 0 ? 1 : -1,
    c = m.classic!
  const custom = m.variant?.piece
  const name = (role: number) => (role === 7 ? custom!.name : chessNames[role])
  function end() {
    s.active = 1 - a
    const { steps, result } = continuation(m, s.active)
    if (result === 'mate') {
      finish(s, [a])
      return ' · échec et mat'
    }
    if (result === 'draw') {
      finish(s, [0, 1])
      return !steps.length ? ' · pat' : ' · partie nulle'
    }
    if (a) m.round++
    return c.check ? ' · échec' : ''
  }
  const promotion = c.promote
  if (promotion !== undefined)
    return promotions(m).map((role) => ({
      label: name(role),
      apply() {
        m.tiles[promotion] = side * role
        delete c.promote
        return 'Promotion · ' + name(role) + end()
      },
    }))
  return moves(m.tiles, side, c.castle!, c.ep, custom).map(({ from, cell, rook, next, taken }) => {
    const p = Math.abs(m.tiles[from])
    const label =
      rook === undefined
        ? name(p) + ' ' + square(from) + (taken ? ' × ' : ' → ') + square(cell)
        : cell > from
          ? 'Petit roque'
          : 'Grand roque'
    return {
      from,
      cell,
      label,
      kind: taken ? 'push' : undefined,
      apply() {
        advanceChess(m, a, { from, cell, next, taken })
        if (c.promote !== undefined) {
          return label + ' · choisissez la promotion'
        }
        return label + end()
      },
    }
  })
}
