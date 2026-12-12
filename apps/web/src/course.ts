import { node } from '@tableverse/rules-engine'
import { entity } from '@tableverse/asset-library'
import type { GameDefinition } from '@tableverse/game-schema'
import { round } from '@tableverse/shared'

export function configureCourse(d: GameDefinition) {
  const { path } = d.settings
  if (path.length < 2) throw Error('Ajoutez au moins deux cases.')
  const [x, y, z] = path[0],
    count = d.players.length
  d.settings.turns = true
  for (const [i, player] of d.players.entries()) {
    let piece = d.entities.find(
      (e) => e.components.Ownership === i && e.components.CustomProperties?.runner,
    )
    if (!piece) {
      piece = entity('pawn')
      piece.name = ('Pion · ' + player.name).slice(0, 70)
      piece.components.Mesh.color = player.color
      piece.components.Ownership = i
      d.entities.push(piece)
    }
    const a = (i * 2 * Math.PI) / count
    const dx = round(Math.cos(a) * 0.28 * d.board.cellSize),
      dz = round(Math.sin(a) * 0.28 * d.board.cellSize)
    piece.components.CustomProperties = {
      ...piece.components.CustomProperties,
      runner: true,
      dx,
      dz,
    }
    piece.components.Transform.position = [x + dx, y, z + dz]
    const s = round(Math.max(0.1, Math.min(0.76, 2 / count) * d.board.cellSize))
    piece.components.Transform.scale = [s, s, s]
    piece.components.Draggable = false
  }
  if (
    !d.entities.some((e) => e.components.Dice && !e.hidden && e.components.Ownership === undefined)
  )
    d.entities.push(entity('die', [0, 0, 0]))
  const graph = d.rules
  if (graph.nodes.some((n) => n.kind === 'effect' && n.effect === 'advance')) {
    const goal = graph.nodes.find((n) => n.id === 'path_goal')
    if (goal) goal.value = path.length - 1
    return
  }
  const left = Math.max(0, ...graph.nodes.map((n) => n.x + 320))
  const steps = [
    node('event', 'path_roll', left, 40),
    {
      ...node('effect', 'path_move', left, 180),
      effect: 'advance' as const,
      source: 'die' as const,
    },
    {
      ...node('condition', 'path_goal', left, 320),
      source: 'progress' as const,
      value: path.length - 1,
    },
    { ...node('effect', 'path_win', left, 460), effect: 'win' as const },
  ]
  graph.nodes.push(...steps)
  for (let i = 1; i < steps.length; i++)
    graph.edges.push({ source: steps[i - 1].id, target: steps[i].id })
}
