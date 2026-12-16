import type { Board, Desk, Entity, GameEvent, Match, Vec } from './index'

// Dimensions are in felt units. Local +Z is the near edge for seat zero.
// The lens stays relative to a seat. Game moves always use canonical board coordinates.
export type ProjectSurface = {
  board: Board
  entities: Entity[]
  deckSizes?: Record<string, number>
  path: Vec[]
  revision: number
  facing: number[]
  duel?: boolean
  objectives?: { point: Vec; color: string; points: number }[]
  event?: Pick<GameEvent, 'revision' | 'pulse' | 'dieId' | 'routes'>
}
export type TableFit = { width: number; depth: number; scale: number; top: number }
export function dimensions(b: Board) {
  const hex = b.grid === 'hex'
  return [
    (b.cols + (hex ? 0.5 : 0)) * b.cellSize,
    (hex ? ((b.rows - 1) * Math.sqrt(3)) / 2 + 2 / Math.sqrt(3) : b.rows) * b.cellSize,
  ]
}
export function fitTable(match?: Match, board?: Board): TableFit {
  if (board) {
    const [w, d] = dimensions(board)
    const scale = Math.min(7.24 / (w + 0.38), 3.9 / (d + 0.38))
    return {
      width: Math.max(4.25, (w + 0.38) * scale + 0.44),
      depth: Math.max(2.85, (d + 0.38) * scale + 0.24),
      scale,
      top: (board.thickness + 0.385) * scale,
    }
  }
  if (match?.width) {
    const square = ['chess', 'mills', 'boxes', 'go', 'noughts', 'reversi', 'draughts'].includes(
      match.id,
    )
    return { width: square ? 4.24 : 6.94, depth: 4.15, scale: 1, top: 0.11 }
  }
  return { width: 7.73, depth: 4.15, scale: 1, top: 0.05 }
}
// Only public starting pieces enter this calculation. Moving a unit mid-game
// cannot switch a player's side or expose the position of a concealed piece.
export function seatAngles(count: number, match?: Match, opening: Entity[] = []): number[] {
  if (match?.mission && !['briar', 'masque'].includes(match.id))
    return [-45, 135, -135, 45].slice(0, count)
  if (match && ['basalt', 'armada', 'courier'].includes(match.id))
    return [-135, 45, 135, -45].slice(0, count)
  if (count === 2 && opening.length) {
    const groups = [0, 1].map((i) => opening.filter((e) => e.components.Ownership === i))
    if (groups.every((g) => g.length)) {
      const centers = groups.map((g) =>
        g.reduce(
          ([x, z], e) => {
            const p = e.components.Transform.position
            return [x + p[0] / g.length, z + p[2] / g.length]
          },
          [0, 0],
        ),
      )
      const [[x, z], [otherX, otherZ]] = centers
      if (
        !opening.some((e) => e.components.Card || e.components.Deck) &&
        x * otherX < 0 &&
        Math.abs(x - otherX) > Math.abs(z - otherZ)
      )
        return x < 0 ? [-90, 90] : [90, -90]
      if (z < 0 && otherZ > 0) return [180, 0]
    }
  }
  return Array.from({ length: count }, (_, i) => (i % 2 ? 180 : 0))
}
// Alternating seats on opposite rails. Keeping each hand in its own section
// also makes card backs line up for observers and users at other tables.
export function rail(seat: number, count: number) {
  const n = Math.ceil((count - (seat % 2)) / 2)
  const span = 7.45 / n
  return { span, x: (Math.floor(seat / 2) - (n - 1) / 2) * span, sign: seat % 2 ? -1 : 1 }
}
export function gameChair(desk: Desk, seat: number, facing: number[], fit: TableFit) {
  const a = facing[seat] ?? 0
  const lateral = Math.max(desk.xEdge + 0.1, (fit.width / 2 + 0.34) * desk.scale + 0.92)
  const far = Math.max(desk.zEdge + 0.1, (fit.depth / 2 + 0.31) * desk.scale + 0.94)
  if (seat < 0) {
    const slot = -seat - 1
    // The ends of both rails are free at a two-player table. Stand beside the
    // players there, so one observer doesn't force a phone to frame an empty aisle.
    if (slot < 4 && facing.length === 2 && facing.every((a) => a % 180 === 0)) {
      const spread = Math.min(3.65, fit.width * desk.scale * 0.4)
      return {
        x: desk.x + (slot % 2 ? 1 : -1) * spread,
        z: desk.z + (slot < 2 ? -1 : 1) * (far + 0.25),
      }
    }
    return {
      x: desk.x + (slot % 2 ? 1 : -1) * (lateral + 1.25),
      z: desk.z + (Math.floor(slot / 2) - 1.5) * 1.52,
    }
  }
  if (Math.abs(a) === 90) return { x: desk.x + Math.sign(a) * lateral, z: desk.z }
  if (Math.abs(a) % 90 !== 0)
    return {
      x: desk.x + Math.sign(a) * (lateral - 1.4),
      z: desk.z + (Math.abs(a) > 90 ? -far : far),
    }
  const lane = rail(seat, facing.length)
  return {
    x: desk.x + ((lane.x * fit.width) / 7.73) * desk.scale,
    z: desk.z + (a === 180 ? -far : far),
  }
}

export type PublicRoll = { seat: number; sides: number; values: number[] }
export type PlayerTray = {
  color: string
  revision: number
  dice: { sides: number; value: number }[]
}
// Always pass a projected state. A roll tied to a hidden figure or private event never reaches a bystander.
export function diceTrays(game: import('./index').GameState): PlayerTray[] | undefined {
  if (
    !game.astra &&
    !game.match?.mission &&
    !game.entities.some((e) => e.components.Dice || e.components.Unit)
  )
    return
  return game.players.map((p, seat) => {
    for (const event of game.events) {
      const groups = event.dice?.filter((r) => r.seat === seat) ?? []
      for (const roll of event.rolls ?? [])
        if ((roll.seat ?? event.player) === seat)
          groups.push({ seat, sides: roll.sides, values: roll.values })
      if (groups.length)
        return {
          color: p.color,
          revision: event.revision,
          dice: groups.flatMap((r) => r.values.map((value) => ({ sides: r.sides, value }))),
        }
    }
    return { color: p.color, revision: 0, dice: [] }
  })
}
