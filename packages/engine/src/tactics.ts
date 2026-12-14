import { offsets, phaseAllows, type Runtime } from '@tableverse/game-schema'
import type { Board, Entity, Vec } from '@tableverse/game-schema'
import { cell, nearest, obstructed, gridDistance as distance } from '@tableverse/shared'

export function standing(e: Entity) {
  return !e.hidden && !!e.components.Unit?.health && e.components.Ownership !== undefined
}
function at(b: Board, e: Entity) {
  const [x, , z] = e.components.Transform.position
  return nearest(b, x, z)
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
export function options(b: Board, pieces: Entity[], e: Entity, runtime?: Runtime) {
  const points: Vec[] = [],
    targets: Entity[] = []
  const unit = e.components.Unit
  if (!unit || !standing(e) || e.locked) return { points, targets }
  const start = at(b, e)
  const walls = b.blockSight
    ? pieces
        .filter((o) => o.components.Obstacle && !o.hidden)
        .map((o) => o.components.Transform.position)
    : []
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
      distance(b, start, dest) <= unit.range &&
      (!walls.length ||
        !obstructed(b, e.components.Transform.position, other.components.Transform.position, walls))
    )
      targets.push(other)
  }
  if (!phaseAllows(runtime, 'pulse')) targets.length = 0
  if (e.components.Draggable && phaseAllows(runtime, 'move')) {
    if (unit.pattern) {
      for (const [dx, dy] of offsets(unit.pattern)) {
        const x = start.i + dx,
          y = start.j + dy
        if (x >= 0 && x < b.cols && y >= 0 && y < b.rows && !seen.has(x + y * b.cols))
          points.push(cell(b, x, y))
      }
      return { points, targets }
    }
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
