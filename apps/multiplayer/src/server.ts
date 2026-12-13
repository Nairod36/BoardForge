import { randomBytes, randomInt } from 'node:crypto'
import { createServer as createHttpServer } from 'node:http'
import { Server, Room, ServerError, type Client } from '@colyseus/core'
import { WebSocketTransport } from '@colyseus/ws-transport'
import {
  Intent,
  Chat,
  chatLimit,
  spectatorLimit,
  type ChatChannel,
  Hold,
  animals,
  Profile,
  Voice,
  frameSamples,
  type Presence,
  difference,
  type RoomView,
  type RoomListing,
  type Line,
} from '@tableverse/networking'
import { Emote, emoteDuration, parseProject, type GameState } from '@tableverse/game-schema'
import { act, project, start, visible, master, onBoard } from '@tableverse/engine'
import { Vault, lookup, digest, type Checkpoint } from './vault'

type Options = {
  definition?: unknown
  open?: boolean
  spectate?: boolean
  token?: string
  resume?: string
  patches?: boolean
  profile?: unknown
  versionId?: string
}
type Services = {
  vault: Vault
  rooms: Map<string, RoomListing>
  loadVersion?: (id: string, listed: boolean) => Promise<unknown>
}
class TableRoom extends Room {
  private data!: Checkpoint
  private services!: Services
  private seats = new Map<string, number>()
  private counts = new Map<string, { time: number; n: number }>()
  private views = new Map<string, GameState>()
  private patches = new Set<string>()
  private lastEmote = new Map<string, number>()
  private chats: Record<ChatChannel, Line[]> = { chat: [], spectatorChat: [] }
  private profiles: Record<number, Presence> = {}
  private audioCounts = new Map<string, { time: number; n: number }>()
  private locks = new Map<string, { seat: number; until: number }>()
  private get online() {
    return Array.from(this.seats.values())
      .filter((i) => i >= 0)
      .sort((a, b) => a - b)
  }
  private get full() {
    return this.online.length === this.data.game.players.length
  }
  async onCreate(options: Options & { services: Services }) {
    this.services = options.services
    const { vault, loadVersion } = this.services
    if (vault.active.size >= 100) throw new ServerError(429, 'Capacité atteinte')
    if (options.resume) {
      try {
        this.data = vault.read(options.resume, options.token)
        this.roomId = options.resume
      } catch {
        throw new ServerError(403, 'Reprise indisponible')
      }
    } else {
      const versionId = options.versionId
      const raw = versionId
        ? await loadVersion?.(versionId, options.open === true)
        : options.definition
      if (!raw || Buffer.byteLength(JSON.stringify(raw)) > 256000)
        throw new ServerError(400, 'Projet absent ou trop volumineux')
      try {
        const definition = parseProject(raw)
        this.roomId = randomBytes(9).toString('hex')
        this.data = {
          format: 1,
          definition,
          game: start(definition, randomInt(1, 2147483647)),
          keys: [],
          open: options.open === true,
          versionId,
        }
      } catch {
        throw new ServerError(400, 'Projet invalide')
      }
    }
    vault.active.add(this.roomId)
    this.maxClients = this.data.game.players.length + spectatorLimit
    await this.setPrivate(true) // only the curated directory below is public
    this.clock.setInterval(() => this.releaseExpired(), 1000)
    this.onMessage('resync', (client) => {
      if (this.rate(client)) this.sync(true, client)
    })
    this.onMessage('emote', (client, raw) => {
      const id = client.sessionId
      const seat = this.seats.get(id)
      if (seat === undefined || !this.rate(client)) return
      const now = Date.now()
      if (now - (this.lastEmote.get(id) ?? 0) < emoteDuration) return
      const emote = Emote.safeParse(raw)
      if (!emote.success) return
      this.lastEmote.set(id, now)
      this.broadcast('emote', { seat, kind: emote.data })
    })
    for (const channel of ['chat', 'spectatorChat'] as const) {
      this.onMessage(channel, (client, raw) => {
        const seat = this.seats.get(client.sessionId)
        if (seat === undefined || (channel === 'chat' && seat < 0) || !this.rate(client)) return
        const text = Chat.safeParse(raw)
        if (!text.success) return
        const history = this.chats[channel]
        const serial = (history.at(-1)?.serial ?? 0) + 1
        const line = { seat, serial, name: this.profiles[seat].name, text: text.data }
        history.push(line)
        if (history.length > chatLimit) history.shift()
        for (const recipient of this.clients) {
          const viewer = this.seats.get(recipient.sessionId)
          if (viewer !== undefined && (channel === 'spectatorChat' || viewer >= 0))
            recipient.send(channel, line)
        }
      })
    }
    this.onMessage('profile', (client, raw) => {
      const seat = this.seats.get(client.sessionId)
      const profile = Profile.safeParse(raw)
      if (seat === undefined || !profile.success || !this.rate(client)) return
      Object.assign(this.profiles[seat], profile.data)
      this.broadcast('presence', this.profiles)
    })
    this.onMessage('voice', (client, raw) => {
      const seat = this.seats.get(client.sessionId)
      const mode = Voice.safeParse(raw)
      if (seat === undefined || seat < 0 || !mode.success) return
      const previous = this.profiles[seat].voice
      if (previous === mode.data) return
      // Stopping audio must work even during a burst of game messages.
      if (!this.rate(client) && mode.data !== 'off' && previous !== 'speak') return
      this.profiles[seat].voice = mode.data
      this.broadcast('presence', this.profiles)
    })
    // Only a seated, opted-in speaker can send audio. No client-supplied sender ID.
    this.onMessage('audio', (client, bytes) => {
      const seat = this.seats.get(client.sessionId)
      if (
        !this.rate(client, this.audioCounts, 32) ||
        seat === undefined ||
        seat < 0 ||
        this.profiles[seat]?.voice !== 'speak' ||
        !(bytes instanceof Uint8Array) ||
        bytes.byteLength !== frameSamples
      )
        return
      const frame = new Uint8Array(frameSamples + 1)
      frame[0] = seat
      frame.set(bytes, 1)
      for (const other of this.clients) {
        const to = this.seats.get(other.sessionId)
        // Drop late speech instead of adding latency to game updates.
        const socket = other.ref as { bufferedAmount?: number }
        if (
          other !== client &&
          to !== undefined &&
          to >= 0 &&
          this.profiles[to]?.voice !== 'off' &&
          (socket.bufferedAmount ?? 0) < 32768
        )
          other.sendBytes('audio', frame)
      }
    })
    this.onMessage('hold', (client, raw) => {
      const seat = this.seats.get(client.sessionId),
        req = Hold.safeParse(raw)
      if (seat === undefined || seat < 0 || !req.success || !this.rate(client)) return
      if (!req.data.release && (!this.full || this.data.game.winner !== null)) return
      const { game, definition } = this.data
      const { id, release, position } = req.data
      const e = game.entities.find((item) => item.id === id)
      const lock = this.locks.get(id)
      if (!e || !visible(game, e, seat) || e.locked || (lock && lock.seat !== seat)) return
      if (release) {
        if (!lock) return
        this.locks.delete(id)
      } else {
        if (
          !master(game, seat) &&
          (!e.components.Draggable ||
            !!e.components.Unit ||
            (definition.settings.turns && game.active !== seat) ||
            (e.components.Ownership !== undefined && e.components.Ownership !== seat))
        )
          return
        this.free(seat)
        this.locks.set(id, { seat, until: Date.now() + 8000 })
      }
      if (!lock || release) this.sendLocks()
      if (!release && position && !e.components.Zone) {
        if (!onBoard(definition.board, position)) return
        // A preview never mutates the game or bypasses a private zone at either end.
        const preview = {
          ...e,
          components: { ...e.components, Transform: { ...e.components.Transform, position } },
        }
        for (const other of this.clients) {
          const viewer = this.seats.get(other.sessionId)
          if (
            other !== client &&
            viewer !== undefined &&
            visible(game, e, viewer) &&
            visible(game, preview, viewer)
          )
            other.send('grip', { seat, id, position })
        }
      }
    })
    this.onMessage('intent', (client, raw) => {
      const seat = this.seats.get(client.sessionId)
      if (seat === undefined || !this.rate(client)) return
      const parsed = Intent.safeParse(raw)
      if (
        seat < 0 ||
        !this.full ||
        !parsed.success ||
        parsed.data.revision !== this.data.game.revision
      ) {
        client.send('rejected', 'Action non autorisée, périmée ou salle en attente')
        return
      }
      const { action } = parsed.data
      const lock = 'id' in action ? this.locks.get(action.id) : undefined
      const targetLock = action.type === 'pulse' ? this.locks.get(action.target) : undefined
      if ([lock, targetLock].some((l) => l && l.seat !== seat && l.until > Date.now())) {
        client.send('rejected', 'Objet déjà manipulé')
        return
      }
      let game: GameState
      try {
        game = act(this.data.definition, this.data.game, action, seat)
      } catch (e) {
        client.send('rejected', (e as Error).message)
        return
      }
      const next = { ...this.data, game }
      try {
        vault.write(this.roomId, next)
      } catch {
        client.send('rejected', 'Sauvegarde impossible, action annulée')
        return
      }
      this.data = next
      if (action.type === 'end' || game.winner !== null) this.locks.clear()
      else this.free(seat)
      this.sync(false)
      this.sendLocks()
    })
  }
  private rate(client: Client, counts = this.counts, limit = 20) {
    const now = Date.now()
    let count = counts.get(client.sessionId)
    if (!count || now - count.time > 1000) {
      count = { time: now, n: 0 }
      counts.set(client.sessionId, count)
    }
    if (++count.n > limit) {
      if (count.n > 60) client.leave(4008)
      return false
    }
    return true
  }
  onJoin(client: Client, opts: Options) {
    let seat = -1,
      token: string | undefined
    const { game, keys } = this.data
    if (opts.spectate === true) {
      // Negative slots are temporary, unique and independent of reserved player seats.
      while (this.profiles[seat]) seat--
      if (seat < -spectatorLimit) throw new ServerError(403, 'Tribune complète')
    } else if (opts.token !== undefined) {
      seat = lookup(keys, opts.token)
      if (seat < 0 || this.online.includes(seat)) throw new ServerError(403, 'Siège indisponible')
    } else {
      seat = keys.length
      if (seat >= game.players.length) throw new ServerError(403, 'Aucune place libre')
      token = randomBytes(32).toString('hex')
      const next = { ...this.data, keys: [...keys, digest(token)] }
      this.services.vault.write(this.roomId, next)
      this.data = next
    }
    const profile = Profile.safeParse(opts.profile)
    const index = seat < 0 ? game.players.length - seat - 1 : seat
    this.profiles[seat] = {
      ...(profile.success ? profile.data : { animal: animals[index % animals.length], name: '' }),
      voice: 'off',
    }
    this.seats.set(client.sessionId, seat)
    if (opts.patches === true) this.patches.add(client.sessionId)
    this.sync(true, undefined, client, token)
  }
  onLeave(client: Client) {
    const id = client.sessionId,
      seat = this.seats.get(id)
    if (seat === undefined) return
    this.free(seat)
    this.seats.delete(id)
    this.views.delete(id)
    this.counts.delete(id)
    this.audioCounts.delete(id)
    this.lastEmote.delete(id)
    delete this.profiles[seat]
    this.patches.delete(id)
    this.sync(true)
  }
  onDispose() {
    this.services?.vault.active.delete(this.roomId)
    this.services?.rooms.delete(this.roomId)
  }
  private free(seat: number) {
    for (const [id, lock] of this.locks) if (lock.seat === seat) this.locks.delete(id)
  }
  private releaseExpired() {
    const old = this.locks.size
    for (const [id, lock] of this.locks) if (lock.until <= Date.now()) this.locks.delete(id)
    if (this.locks.size !== old) this.sendLocks()
  }
  private locksFor(seat: number) {
    return Object.fromEntries(
      this.data.game.entities
        .filter((e) => this.locks.has(e.id) && visible(this.data.game, e, seat))
        .map((e) => [e.id, this.locks.get(e.id)!.seat]),
    )
  }
  private sendLocks() {
    for (const client of this.clients) {
      const seat = this.seats.get(client.sessionId)
      if (seat !== undefined) client.send('locks', this.locksFor(seat))
    }
  }
  private sync(full: boolean, only?: Client, joining?: Client, token?: string) {
    const {
      definition: { board, metadata, settings },
      game,
      keys,
      open,
      versionId,
    } = this.data
    const online = this.online,
      connected = online.length,
      capacity = game.players.length
    if (open && connected)
      this.services.rooms.set(this.roomId, {
        id: this.roomId,
        name: metadata.name,
        connected,
        capacity,
        available: capacity - keys.length,
        spectators: this.seats.size - connected,
      })
    else this.services.rooms.delete(this.roomId)
    for (const client of this.clients) {
      if (only && only !== client) continue
      const id = client.sessionId,
        seat = this.seats.get(id)
      if (seat === undefined) continue
      // The game engine uses a single public audience (-1) for all observers.
      const filtered = project(game, Math.max(-1, seat))
      const previous = this.views.get(id)
      if (!full && previous && this.patches.has(id)) {
        client.send('patch', difference(previous, filtered))
      } else {
        const view: RoomView = {
          seat,
          game: filtered,
          board,
          path: settings.path,
          metadata,
          turns: settings.turns,
          connected,
          online,
          presence: this.profiles,
          open,
          spectators: this.seats.size - connected,
          chat: seat >= 0 ? this.chats.chat : [],
          spectatorChat: this.chats.spectatorChat,
          locks: this.locksFor(seat),
          versionId,
          ...(joining === client && token ? { seatKey: token } : {}),
        }
        client.send('view', view)
      }
      this.views.set(id, filtered)
    }
  }
}
export function createServer(dir?: string, loadVersion?: Services['loadVersion']) {
  const services: Services = { vault: new Vault(dir), rooms: new Map(), loadVersion }
  const http = createHttpServer((req, res) => {
    if (req.url !== '/tables' || req.method !== 'GET') {
      res.writeHead(404).end()
      return
    }
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-store',
    })
    res.end(JSON.stringify(Array.from(services.rooms.values())))
  })
  const server = new Server({
    transport: new WebSocketTransport({ server: http, maxPayload: 8192 }),
    greet: false,
    gracefullyShutdown: false,
  })
  server.define('table', TableRoom, { services })
  return server
}
