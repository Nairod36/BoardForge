import { randomBytes, randomInt } from 'node:crypto'
import { Server, Room, ServerError, type Client } from '@colyseus/core'
import { WebSocketTransport } from '@colyseus/ws-transport'
import { Intent, type RoomView } from '@tableverse/networking'
import { parseProject, type GameDefinition, type GameState } from '@tableverse/game-schema'
import { act, project, start } from '@tableverse/engine'

class TableRoom extends Room {
  private definition!: GameDefinition
  private game!: GameState
  private seats = new Map<string, number>()
  private counts = new Map<string, { time: number; n: number }>()
  async onCreate(options: { definition: unknown }) {
    if (!options?.definition || Buffer.byteLength(JSON.stringify(options.definition)) > 256_000)
      throw new ServerError(400, 'Projet absent ou trop volumineux')
    try {
      this.definition = parseProject(options.definition)
    } catch {
      throw new ServerError(400, 'Projet invalide')
    }
    this.roomId = randomBytes(9).toString('hex')
    this.maxClients = this.definition.players.length
    this.game = start(this.definition, randomInt(1, 2147483647))
    await this.setPrivate(true)
    this.onMessage('intent', (client, data) => {
      const seat = this.seats.get(client.sessionId)
      if (seat === undefined) return
      const now = Date.now()
      let count = this.counts.get(client.sessionId)
      if (!count || now - count.time > 1000) {
        count = { time: now, n: 0 }
        this.counts.set(client.sessionId, count)
      }
      if (++count.n > 15) {
        client.send('rejected', 'Trop de requêtes')
        return
      }
      const parsed = Intent.safeParse(data)
      if (
        this.seats.size !== this.maxClients ||
        !parsed.success ||
        parsed.data.revision !== this.game.revision
      ) {
        client.send('rejected', 'Salle incomplète ou action périmée')
        return
      }
      try {
        this.game = act(this.definition, this.game, parsed.data.action, seat)
      } catch (e) {
        client.send('rejected', (e as Error).message)
        return
      }
      this.sync()
    })
  }
  onJoin(client: Client) {
    this.seats.set(client.sessionId, this.seats.size)
    this.sync()
  }
  onLeave(client: Client) {
    // A seat must never be reassigned with another guest's private hand.
    if (this.seats.delete(client.sessionId) && this.clients.length) void this.disconnect()
  }
  private sync() {
    const { board, metadata, settings } = this.definition
    for (const client of this.clients) {
      const seat = this.seats.get(client.sessionId)
      if (seat === undefined) continue
      const view: RoomView = {
        board,
        metadata,
        turns: settings.turns,
        seat,
        connected: this.seats.size,
        game: project(this.game, seat),
      }
      client.send('view', view)
    }
  }
}
export function createServer() {
  const server = new Server({
    transport: new WebSocketTransport({ maxPayload: 8192 }),
    greet: false,
    gracefullyShutdown: false,
  })
  server.define('table', TableRoom)
  return server
}
