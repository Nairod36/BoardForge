import { z } from 'zod'
import {
  GameAction,
  TableTeams,
  titles,
  type GameDefinition,
  type GameState,
  type Emote,
  type Positions,
  type Decor,
  type Entity,
  type Vec,
} from '@tableverse/game-schema'
export const Intent = z.object({ revision: z.int().nonnegative(), action: GameAction }).strict()
export const Rematch = z.strictObject({ revision: z.int().nonnegative(), ready: z.boolean() })
export type Series = { round: number; wins: number[] }
export const spectatorLimit = 8
export const chatLimit = 40
export type ChatChannel = 'chat' | 'spectatorChat' | 'teamChat'
export const Chat = z.string().trim().min(1).max(400)
export const Hold = z.strictObject({
  id: z.string().min(1).max(64),
  release: z.boolean(),
  position: z.tuple([z.number(), z.number().min(0).max(20), z.number()]).optional(),
})
export type Reaction = { seat: number; kind: Emote }
export type Grip = { id: string; seat: number; position: Vec }
export { animals, Profile } from '@tableverse/game-schema'
import type { Profile } from '@tableverse/game-schema'
export const Voice = z.enum(['off', 'listen', 'speak'])
export type Voice = z.infer<typeof Voice>
export const LobbyVote = z.strictObject({
  revision: z.int().nonnegative(),
  ready: z.boolean(),
  choice: z
    .enum([
      ...titles,
      'duel',
      'path',
      'path3',
      'path4',
      'kingdom',
      'arcane',
      'ether',
      'astraMist',
      'astraBanners',
      'astraBeacon',
      'astraLight',
      'again',
    ])
    .nullable(),
})
export type Presence = Profile & {
  voice: Voice
  peer?: string
  vote?: z.infer<typeof LobbyVote>
  /** Set for computer players: their level. */
  bot?: 'easy' | 'medium' | 'hard'
}
export const audioRate = 16000
export const frameSamples = 640 // 40 ms, one μ-law byte per sample

export const SalonName = z
  .string()
  .trim()
  .min(1)
  .max(48)
  .regex(/^[^\p{C}]*$/u)
export const tableLimit = 16
export const tableBytes = 256000
const Formation = z.strictObject({
  teams: TableTeams,
  members: z
    .array(z.string().regex(/^[a-f0-9]{16}$/))
    .min(1)
    .max(6),
})
export const TableRequest = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('again'), revision: z.int().nonnegative() }),
  z.strictObject({ kind: z.literal('return'), revision: z.int().nonnegative() }),
  z.strictObject({
    kind: z.literal('project'),
    formation: Formation.optional(),
    revision: z.int().nonnegative(),
    definition: z.unknown(),
  }),
  z.strictObject({
    kind: z.literal('release'),
    seats: z.int().min(2).max(6).optional(),
    formation: Formation.optional(),
    revision: z.int().nonnegative(),
    versionId: z.string().uuid(),
  }),
])
export type TableRequest = z.infer<typeof TableRequest>
export type Salon = { personal?: boolean; name: string; waiting: boolean; decor?: Decor }
export const Preview = z.strictObject({
  revision: z.int().nonnegative(),
  lift: z
    .strictObject({
      kind: z.enum(['card', 'deck', 'unit', 'tile', 'jewel']),
      source: z.int().min(0).max(360).optional(),
      x: z.number().min(-3.9).max(3.9),
      z: z.number().min(-2.1).max(2.1),
    })
    .nullable(),
})
export type HallView = {
  host: number | null
  decor?: Decor
  presence: Record<number, Presence>
  slots: Record<number, number>
  tables: TableStatus[]
}
export type TableStatus = {
  trays?: import('@tableverse/game-schema').PlayerTray[]
  project?: import('@tableverse/game-schema').ProjectSurface
  surface?: import('@tableverse/game-schema').TableSurface
  slots?: Record<number, number>

  action?: { seat: number; revision: number }
  players: number[]
  watchers: number[]
  host: number | null
  game?: string
  capacity: number
  turn?: number
  round?: number
  winner?: number | null
  last?: { name: string; players: number; teams?: boolean }
}
export const TableVisit = z.strictObject({
  table: z.int().min(0).max(2),
  watch: z.boolean().optional(),
})
// Never fetch arbitrary URLs from the server. Only canonical YouTube IDs travel
// over the wire. Other video links require an explicit viewer opt-in.
export function parseScreenLink(text: string) {
  if (!text || text.length > 1600 || /[\u0000-\u001f]/.test(text)) return
  try {
    const u = new URL(text.trim())
    if (u.protocol !== 'https:' || u.username || u.password || u.port) return
    const host = u.hostname.toLowerCase()
    let id: string | null | undefined
    if (host === 'youtu.be') id = /^\/([\w-]{11})\/?$/.exec(u.pathname)?.[1]
    else if (
      [
        'www.youtube.com',
        'youtube.com',
        'm.youtube.com',
        'music.youtube.com',
        'www.youtube-nocookie.com',
        'youtube-nocookie.com',
      ].includes(host)
    )
      id =
        u.pathname === '/watch'
          ? u.searchParams.get('v')
          : /^\/(?:shorts|live|embed)\/([\w-]{11})\/?$/.exec(u.pathname)?.[1]
    else {
      if (
        !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(host) ||
        /(?:^|\.)(?:local|localhost|invalid|internal|lan|home)$/.test(host) ||
        !/[.]((mp4)|(webm))$/i.test(u.pathname)
      )
        return
      u.hash = ''
      return { kind: 'link' as const, source: u.href, label: host }
    }
    if (id && /^[\w-]{11}$/.test(id))
      return { kind: 'youtube' as const, source: id, label: 'YouTube' }
  } catch {
    return
  }
}
export const queueLimit = 24
export type QueueEntry = {
  id: string
  by: string
  label: string
  kind: NowPlaying['kind']
}
export type NowPlaying = {
  id: string
  by: string
  kind: 'music' | 'video' | 'audio' | 'link' | 'youtube'
  source: string
  label: string
  playing: boolean
  time: number
  updated: number
}
const mediaTitle = z
  .string()
  .trim()
  .max(80)
  .regex(/^[^\p{C}]*$/u)
  .optional()
const entryId = z.string().regex(/^[0-9a-f]{16}$/)
export const MediaDuration = z.strictObject({
  kind: z.literal('duration'),
  id: entryId,
  duration: z.number().positive().max(86400),
})
export const MediaAction = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('link'), url: z.string().min(1).max(1600), title: mediaTitle }),
  z.strictObject({ kind: z.literal('track'), track: z.enum(['cafe', 'dusk']) }),
  z.strictObject({
    kind: z.literal('upload'),
    title: mediaTitle,
    mime: z.enum(['audio/mpeg', 'audio/ogg', 'audio/mp4', 'video/mp4', 'video/webm']),
  }),
  MediaDuration,
  z.strictObject({ kind: z.literal('remove'), id: entryId }),
  z.strictObject({ kind: z.literal('next'), current: entryId.nullable() }),
  z.strictObject({ kind: z.literal('seek'), time: z.number().min(0).max(86400) }),
  z.strictObject({ kind: z.literal('play') }),
  z.strictObject({ kind: z.literal('pause') }),
  z.strictObject({ kind: z.literal('stop') }),
])
export type RoomListing = {
  salon?: Salon
  id: string
  name: string
  connected: number
  capacity: number
  available: number
  spectators: number
}
export type Line = { seat: number; text: string; name?: string; serial: number }
export type RoomView = {
  undoCount?: number
  facing?: number[]
  result?: Series & { ready: number[]; players: Record<number, Profile> }
  hall?: HallView
  tables?: TableStatus[]
  playingAt?: number
  positions?: Positions
  salon?: Salon & {
    canDecorate?: boolean
    host: number | null
    last?: { name: string; players: number; teams?: boolean }
  }
  seat: number
  connected: number
  /** Open seats, excluding disconnected players with a rejoin token. */
  vacancies?: number
  online: number[]
  presence: Record<number, Presence>
  spectators: number
  open: boolean
  game: GameState
  turns: boolean
  board: GameDefinition['board']
  path: GameDefinition['settings']['path']
  metadata: GameDefinition['metadata']
  seatKey?: string
  chat: Line[] // Player-only. Always empty for spectators.
  spectatorChat: Line[]
  teamChat: Line[]
  locks: Record<string, number>
  versionId?: string
}
export type Patch = {
  undoCount?: number
  base: number
  revision: number
  deployment?: NonNullable<GameState['astra']>['deployment'] | null
  scouting?: boolean
  allocation?: NonNullable<GameState['astra']>['allocation'] | null
  stats?: NonNullable<GameState['astra']>['stats']
  history?: GameState['events']
  changed: Entity[]
  removed: string[]
  order?: string[]
  players: Array<[number, GameState['players'][number]]>
  state: Pick<
    GameState,
    'match' | 'played' | 'actions' | 'active' | 'turn' | 'phase' | 'used' | 'winner'
  >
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
  const changedOrder = differs(order, Array.from(old.keys()))
  return {
    base: previous.revision,
    revision: s.revision,
    ...(s.astra && !!s.astra.deployment !== !!previous.astra?.deployment
      ? { deployment: s.astra.deployment ?? null }
      : {}),
    ...(s.astra && s.astra.scouting !== previous.astra?.scouting
      ? { scouting: !!s.astra.scouting }
      : {}),
    ...(s.astra && differs(s.astra.allocation, previous.astra?.allocation)
      ? { allocation: s.astra.allocation ?? null }
      : {}),
    ...(s.astra && differs(s.astra.stats, previous.astra?.stats) ? { stats: s.astra.stats } : {}),
    // Concealment can also remove earlier events from this viewer's log.
    ...(s.astra && changedOrder ? { history: s.events } : {}),
    changed: s.entities.filter((e) => differs(old.get(e.id), e)),
    removed,
    ...(changedOrder ? { order } : {}),
    players: s.players.flatMap((p, i) =>
      differs(p, previous.players[i]) ? [[i, p] as [number, typeof p]] : [],
    ),
    state: {
      active,
      turn,
      phase,
      used,
      winner,
      ...(s.match ? { match: s.match } : {}),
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
    ...((p.stats ||
      p.deployment !== undefined ||
      p.allocation !== undefined ||
      p.scouting !== undefined) &&
    previous.astra
      ? {
          astra: {
            ...previous.astra,
            ...(p.scouting !== undefined ? { scouting: p.scouting || undefined } : {}),
            ...(p.deployment !== undefined ? { deployment: p.deployment ?? undefined } : {}),
            stats: p.stats ?? previous.astra.stats,
            ...(p.allocation !== undefined ? { allocation: p.allocation ?? undefined } : {}),
          },
        }
      : {}),
    events: p.history ?? events,
    entities: p.order ? p.order.map((id) => pieces.get(id)!) : Array.from(pieces.values()),
  }
}

export type UpdateNotice =
  | null
  | { stage: 'playing'; count: number }
  | { stage: 'countdown'; seconds: number }
  | { stage: 'switching' }
