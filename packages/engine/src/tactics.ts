import type { Board, Entity, Vec } from '@tableverse/game-schema'
import { cell, nearest } from '@tableverse/shared'

export function standing(e: Entity) {
  return !e.hidden && !!e.components.Unit?.health && e.components.Ownership !== undefined
}
function at(b: Board, e: Entity) {
  const [x, , z] = e.components.Transform.position
  return nearest(b, x, z)
}
type Coord = { i: number; j: number }
function distance(b: Board, a: Coord, c: Coord) {
  const dy = a.j - c.j
  if (b.grid !== 'hex') return Math.abs(a.i - c.i) + Math.abs(dy)
  const dx = a.i - Math.floor(a.j / 2) - c.i + Math.floor(c.j / 2)
  return Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dx + dy))
}
export function controller(board: Board, entities: Entity[], marker: Entity) {
  const objective = marker.components.Objective
  if (!objective || marker.hidden) return
  const center = at(board, marker)
  const owners = new Set(
    entities
      .filter((e) => standing(e) && distance(board, at(board, e), center) <= objective.radius)
      .map((e) => e.components.Ownership),
  )
  if (owners.size === 1) return [...owners][0]
}
// The client uses the same bounded flood fill as the server. Only pass visible entities.
export function options(b: Board, pieces: Entity[], e: Entity) {
  const points: Vec[] = [],
    targets: Entity[] = []
  const unit = e.components.Unit
  if (!unit || !standing(e) || e.locked) return { points, targets }
  const start = at(b, e)
  const seen = new Set([start.i + start.j * b.cols])
  for (const other of pieces) {
    if (other.hidden || other.id === e.id || !(other.components.Obstacle || standing(other)))
      continue
    const dest = at(b, other)
    seen.add(dest.i + dest.j * b.cols)
    if (
      standing(other) &&
      other.components.Ownership !== e.components.Ownership &&
      !other.locked &&
      distance(b, start, dest) <= unit.range
    )
      targets.push(other)
  }
  if (e.components.Draggable) {
    const queue = [{ i: start.i, j: start.j, depth: 0 }]
    for (let k = 0; k < queue.length; k++) {
      const cur = queue[k]
      if (cur.depth >= unit.steps) continue
      for (let j = Math.max(0, cur.j - 1); j <= Math.min(cur.j + 1, b.rows - 1); j++) {
        for (let i = Math.max(0, cur.i - 1); i <= Math.min(cur.i + 1, b.cols - 1); i++) {
          const key = i + b.cols * j
          if (seen.has(key) || distance(b, cur, { i, j }) !== 1) continue
          seen.add(key)
          queue.push({ i, j, depth: cur.depth + 1 })
          points.push(cell(b, i, j))
        }
      }
    }
  }
  return { points, targets }
}
