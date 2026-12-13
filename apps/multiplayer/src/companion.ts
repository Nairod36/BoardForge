import { randomBytes } from 'node:crypto'
import { Room, ServerError, type Client } from '@colyseus/core'
import { MediaDuration, type NowPlaying } from '@tableverse/networking'

type Mode = 'mic' | 'tv'
type Permissions = {
  valid: () => boolean
  media: () => NowPlaying | null
  duration: (report: unknown) => void
  microphone: (active: boolean) => boolean
  samples: (bytes: unknown) => void
}
type Grant = Permissions & {
  kind: Mode
  owner: Client
  expires: number
  key: string
  socket?: Client
  active?: boolean
}

// One short-lived grant, one person, one purpose. No seat, private room
// state, authentication token or game authority passes to this connection.
export class Companions {
  private pending = new Map<string, Grant>()
  private grants = new Map<Client, Map<Mode, Grant>>()
  issue(owner: Client, kind: Mode, permissions: Permissions) {
    this.close(owner, kind)
    const key = randomBytes(24).toString('hex')
    const grant: Grant = { owner, kind, key, expires: Date.now() + 90000, ...permissions }
    const slots = this.grants.get(owner) ?? new Map<Mode, Grant>()
    slots.set(kind, grant)
    this.grants.set(owner, slots)
    this.pending.set(key, grant)
    owner.send('companion', { kind, key })
  }
  claim(key: unknown) {
    if (typeof key !== 'string') return
    const grant = this.pending.get(key)
    if (!grant || Date.now() >= grant.expires || !grant.valid()) return
    this.pending.delete(key)
    return grant
  }
  tick(owner: Client) {
    this.grants.get(owner)?.forEach((g) => {
      if (!g.valid() || (!g.socket && g.expires <= Date.now())) this.close(owner, g.kind)
    })
  }
  close(owner: Client, kind?: Mode, notify = true) {
    const slots = this.grants.get(owner)
    if (!slots) return
    for (const [mode, g] of slots) {
      if (kind && mode !== kind) continue
      this.pending.delete(g.key)
      slots.delete(mode)
      if (notify && g.active) g.microphone(false)
      if (notify) owner.send('companion', { kind: mode, closed: true })
      const socket = g.socket
      g.socket = undefined
      socket?.leave()
    }
    if (!slots.size) this.grants.delete(owner)
  }
}

export class CompanionRoom extends Room {
  private link?: Grant
  private access!: Companions
  async onCreate(opts: { access: Companions; key?: string }) {
    this.access = opts.access
    const grant = this.access.claim(opts.key)
    if (!grant) throw new ServerError(403, 'Lien expiré')
    this.link = grant
    this.maxClients = 1
    await this.setPrivate(true)
    if (grant.kind === 'tv') {
      this.onMessage('duration', (socket, raw) => {
        if (socket !== grant.socket || !grant.valid()) return
        const result = MediaDuration.safeParse(raw)
        if (result.success && result.data.id === grant.media()?.id) grant.duration(result.data)
      })
    }
    if (grant.kind === 'mic') {
      this.onMessage('voice', (socket, mode) => {
        if (socket !== grant.socket || !grant.valid()) return
        if (mode === 'speak' && !grant.active) {
          if (!grant.microphone(true)) {
            this.access.close(grant.owner, 'mic')
            return
          }
          grant.active = true
        } else if (grant.active && (mode === 'off' || mode === 'listen'))
          this.access.close(grant.owner, 'mic')
      })
      this.onMessage('audio', (socket, bytes) => {
        if (socket === grant.socket && grant.active && grant.valid()) grant.samples(bytes)
      })
    }
  }
  onJoin(socket: Client, opts: { key?: string }) {
    const g = this.link!
    if (g.key !== opts.key || Date.now() >= g.expires || g.socket || !g.valid())
      throw new ServerError(403, 'Lien expiré')
    g.socket = socket
    socket.send('ready', g.kind)
    if (g.kind === 'tv') {
      const publish = () => {
        if (g.socket && g.valid()) g.socket.send('media', g.media())
      }
      publish()
      this.clock.setInterval(publish, 500)
    }
  }
  onLeave(socket: Client) {
    const g = this.link
    if (g?.socket === socket) {
      g.socket = undefined
      this.access.close(g.owner, g.kind)
    }
  }
}
