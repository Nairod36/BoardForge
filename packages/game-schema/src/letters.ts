// Rack 26 is a blank. Once placed it stores 26 + represented letter.
export const blankTile = 26
export const letterCost = (c: number) =>
  c >= blankTile
    ? 0
    : [1, 3, 3, 2, 1, 4, 2, 4, 1, 8, 10, 1, 2, 1, 1, 3, 8, 1, 1, 1, 1, 4, 10, 10, 10, 10][c]
export const glyph = (c: number) => String.fromCharCode(65 + (c % 26))
export const premium = (i: number) => {
  const u = Math.abs((i % 11) - 5),
    v = Math.abs(Math.floor(i / 11) - 5)
  if (u === v) return u === 5 ? 'M3' : u % 2 === 0 ? 'M2' : ''
  if (u + v === 5) return Math.min(u, v) === 2 ? 'L3' : 'L2'
  return ''
}
export function placement(
  board: number[],
  rack: number[],
  start: number,
  step: number,
  word: string,
) {
  if (
    !/^[A-Za-z]{2,11}$/.test(word) ||
    !Number.isInteger(start) ||
    start < 0 ||
    start >= 121 ||
    ![1, 11].includes(step)
  )
    return
  function along(i: number, d: number, k: number) {
    const j = i + d * k
    return j >= 0 && j < 121 && (d === 11 || Math.floor(i / 11) === Math.floor(j / 11)) ? j : -1
  }
  if (board[along(start, step, -1)] >= 0 || board[along(start, step, word.length)] >= 0) return
  const tiles = board.slice(),
    hand = rack.slice(),
    placed: number[] = [],
    cross: string[] = []
  let sum = 0,
    mult = 1,
    extra = 0,
    connected = false
  for (let k = 0; k < word.length; k++) {
    const i = along(start, step, k),
      c = word[k].toUpperCase().charCodeAt(0) - 65
    if (i < 0) return
    const blank = word[k] !== word[k].toUpperCase()
    if (board[i] >= 0) {
      if (board[i] % 26 !== c || blank) return
      connected = true
      sum += letterCost(board[i])
      continue
    }
    const h = hand.indexOf(blank ? blankTile : c)
    if (h < 0) return
    hand.splice(h, 1)
    placed.push(i)
    tiles[i] = blank ? blankTile + c : c
    const b = premium(i),
      value = letterCost(tiles[i]) * (b.startsWith('L') ? Number(b[1]) : 1),
      factor = b.startsWith('M') ? Number(b[1]) : 1
    mult *= factor
    sum += value
    let other = value,
      side = glyph(c)
    for (const sign of [-1, 1]) {
      for (let j = 1; ; j++) {
        const x = board[along(i, 12 - step, sign * j)]
        if (!(x >= 0)) break
        other += letterCost(x)
        side = sign < 0 ? glyph(x) + side : side + glyph(x)
      }
    }
    if (side.length > 1) {
      extra += other * factor
      cross.push(side)
      connected = true
    }
  }
  if (!placed.length || (!connected && (board.some((x) => x >= 0) || !placed.includes(60)))) return
  return { tiles, hand, placed, cross, score: sum * mult + extra + (placed.length === 7 ? 50 : 0) }
}

// Click the first new square or any letter of the existing run. Follow the
// board through occupied squares without spending tiles from the rack.
export function draftWord(board: number[], origin: number, step: number, typed: string) {
  const inside = (i: number) =>
    i >= 0 && i < 121 && (step === 11 || Math.floor(i / 11) === Math.floor(origin / 11))
  let start = origin
  while (inside(start - step) && board[start - step] >= 0) start -= step
  let pos = start,
    word = ''
  const placed: number[] = []
  function follow() {
    while (inside(pos) && board[pos] >= 0) {
      word += glyph(board[pos])
      pos += step
    }
  }
  follow()
  for (const ch of typed) {
    if (!inside(pos)) return
    placed.push(pos)
    word += ch
    pos += step
    follow()
  }
  return { start, word, placed, next: inside(pos) ? pos : undefined }
}
