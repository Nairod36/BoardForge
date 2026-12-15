import type { Board, Entity, GameAction, GameState } from '@tableverse/game-schema'
import { beginBattle } from './effects'
import { geometry, loc, piece } from './geometry'
import { routes } from './routes'

type Deployment = Extract<GameAction, { type: 'deployment' }>

// Keep a legal fallback for every following side, even with oversized bases near a border.
function layout(s: GameState, figures: Entity[]) {
  const future = s.astra!.deployment!.roster.filter((e) => e.components.Ownership! > s.active)
  return { ...s, entities: [...figures, ...future] }
}

// Used both for the local preview and on the authoritative state. No movement or entry effects here.
export function deploymentSpot(b: Board, s: GameState, model: Entity, dest: number) {
  const books = s.astra!.books
  const at = loc(b, dest)
  if (!books.field.starts?.[s.active]?.includes(at)) return { reason: 'Outside starting area' }
  const surface = geometry(b, books, s.entities)(dest)
  if (!surface || dest >= b.cols * b.rows * 2) return { reason: 'No surface' }
  // A painted area can span the whole board. Share the mesh when checking each cell.
  const figure: Entity = {
    ...model,
    components: {
      ...model.components,
      Astra: { ...piece(model), at, level: Number(surface.deck) },
      Transform: { ...model.components.Transform, position: surface.point },
    },
  }
  const figures = s.entities.filter((e) => e.id !== figure.id)
  figures.push(figure)
  const reason = routes(b, layout(s, figures), figure, 'individual', true).reason
  return { reason, figure }
}

export function deploy(b: Board, prev: GameState, action: Deployment): GameState {
  if (action.revision !== prev.revision) throw Error('Stale action')
  const s = structuredClone(prev)
  const actor = s.active
  const roster = s.astra!.deployment!.roster
  const own = roster.filter((e) => e.components.Ownership === actor)
  const placed = () => s.entities.filter((e) => e.components.Ownership === actor)
  if (action.kind === 'ready') {
    if (placed().length !== own.length) throw Error('Incomplete army')
    // Check the final layout as a whole before locking it, including conditional terrain rules.
    const view = layout(s, s.entities)
    for (const figure of placed()) {
      const reason = routes(b, view, figure, 'individual', true).reason
      if (reason) throw Error(reason)
    }
    if (++s.active === s.players.length) {
      delete s.astra!.deployment
      s.active = 0
      beginBattle(s, b)
    }
  } else if (action.kind === 'default') {
    s.entities = s.entities.filter((e) => e.components.Ownership !== actor)
    s.entities.push(...structuredClone(own))
  } else {
    const figure = own.find((e) => e.id === action.id)
    if (!figure) throw Error('Not your miniature')
    if (action.kind === 'reserve') {
      if (!placed().some((e) => e.id === figure.id)) throw Error('Not placed')
      s.entities = s.entities.filter((e) => e.id !== figure.id)
    } else {
      if (action.dest === undefined) throw Error('No surface')
      const spot = deploymentSpot(b, s, figure, action.dest)
      if (spot.reason || !spot.figure) throw Error(spot.reason)
      s.entities = s.entities.filter((e) => e.id !== figure.id)
      s.entities.push(spot.figure)
    }
  }
  s.revision++
  if (action.kind === 'ready') {
    s.events.unshift({
      type: 'deployment',
      player: actor,
      revision: s.revision,
      message: 'Army ready',
      trace: [],
    })
    s.events.length = Math.min(s.events.length, 30)
  }
  return s
}
