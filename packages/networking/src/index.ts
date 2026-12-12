import { z } from 'zod'
import {
  GameAction,
  type GameDefinition,
  type GameState,
  type Entity,
} from '@tableverse/game-schema'
export const Intent = z.object({ revision: z.int().nonnegative(), action: GameAction }).strict()
export const Chat = z.string().trim().min(1).max(400)
export const Hold = z.object({ id: z.string().min(1).max(64), release: z.boolean() }).strict()
export type RoomListing = {
  id: string
  name: string
  connected: number
  capacity: number
  available: number
}
export type Line = { seat: number; text: string }
export type RoomView = {
  seat: number
  connected: number
  online: number[]
  spectators: number
  open: boolean
  game: GameState
  turns: boolean
  board: GameDefinition['board']
  path: GameDefinition['settings']['path']
  metadata: GameDefinition['metadata']
  seatKey?: string
  chat: Line[]
  locks: Record<string, number>
  versionId?: string
}
export type Patch = {
  base: number
  revision: number
  changed: Entity[]
  removed: string[]
  order?: string[]
  players: Array<[number, GameState['players'][number]]>
  state: Pick<GameState, 'played' | 'actions' | 'active' | 'turn' | 'phase' | 'used' | 'winner'>
  variables?: GameState['variables']
  event?: GameState['events'][number]
  oldest: number
}
const differs = (a: unknown, b: unknown) => JSON.stringify(a) !== JSON.stringify(b)
// Compare two already filtered views, never the unredacted state.
export function difference(previous: GameState, s: GameState): Patch {
  const old = new Map(previous.entities.map((e) => [e.id, e]))
  const order = s.entities.map((e) => e.id)
  const removed = Array.from(old.keys()).filter((id) => !order.includes(id))
  const { active, turn, phase, used, winner } = s
  return {
    base: previous.revision,
    revision: s.revision,
    changed: s.entities.filter((e) => differs(old.get(e.id), e)),
    removed,
    ...(differs(order, Array.from(old.keys())) ? { order } : {}),
    players: s.players.flatMap((p, i) =>
      differs(p, previous.players[i]) ? [[i, p] as [number, typeof p]] : [],
    ),
    state: {
      active,
      turn,
      phase,
      used,
      winner,
      ...(differs(s.played, previous.played) ? { played: s.played } : {}),
      ...(s.actions ? { actions: s.actions } : {}),
    },
    ...(differs(s.variables, previous.variables) ? { variables: s.variables } : {}),
    ...(s.events[0]?.revision === s.revision ? { event: s.events[0] } : {}),
    oldest: s.events.at(-1)?.revision ?? s.revision + 1,
  }
}
export function applyPatch(previous: GameState, p: Patch): GameState | undefined {
  if (previous.revision !== p.base || p.revision !== p.base + 1) return
  const pieces = new Map(previous.entities.map((e) => [e.id, e]))
  for (const id of p.removed) pieces.delete(id)
  for (const e of p.changed) pieces.set(e.id, e)
  const players = previous.players.slice()
  for (const [i, player] of p.players) players[i] = player
  const events = previous.events.filter((e) => e.revision >= p.oldest)
  if (p.event) events.unshift(p.event)
  return {
    ...previous,
    ...p.state,
    revision: p.revision,
    variables: p.variables ?? previous.variables,
    players,
    events,
    entities: p.order ? p.order.map((id) => pieces.get(id)!) : Array.from(pieces.values()),
  }
}
