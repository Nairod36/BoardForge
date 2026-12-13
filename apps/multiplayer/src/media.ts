import { randomBytes } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import {
  MediaAction,
  parseScreenLink,
  queueLimit,
  type QueueEntry,
  type NowPlaying,
} from '@tableverse/networking'

const key = () => randomBytes(24).toString('hex')
const limit = 32 * 1024 * 1024
type Clip = { mime: string; bytes: Buffer }
type Ticket = { until: number; mime: string; valid: () => boolean; publish: (id: string) => void }

// Memory only, hard aggregate limit (including simultaneous uploads), one-use member tickets.
export class Screening {
  private uploads = new Map<string, Ticket>()
  private clips = new Map<string, Clip>()
  private used = 0
  ticket(t: Omit<Ticket, 'until'>) {
    for (const [id, p] of this.uploads)
      if (p.until < Date.now() || !p.valid()) this.uploads.delete(id)
    const id = key()
    this.uploads.set(id, { ...t, until: Date.now() + 90000 })
    return id
  }
  remove(id: string) {
    this.uploads.delete(id)
    const clip = this.clips.get(id)
    if (clip) {
      this.clips.delete(id)
      this.used -= clip.bytes.length
    }
  }
  async handle(id: string, req: IncomingMessage, res: ServerResponse) {
    const fail = (code: number) => {
      res.writeHead(code)
      res.end()
    }
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox")
    res.setHeader('Access-Control-Allow-Origin', '*')
    if (req.method === 'POST') {
      const ticket = this.uploads.get(id)
      this.uploads.delete(id)
      if (!ticket || ticket.until < Date.now() || !ticket.valid()) return fail(403)
      const size = Number(req.headers['content-length'])
      if (!Number.isInteger(size) || size <= 0 || size > limit || this.used + size > limit * 4)
        return fail(413)
      this.used += size
      let stored = false
      try {
        const data = Buffer.alloc(size)
        let offset = 0
        for await (const chunk of req) {
          if (!ticket.valid() || offset + chunk.length > size) return fail(400)
          chunk.copy(data, offset)
          offset += chunk.length
        }
        if (offset !== size || !ticket.valid()) return fail(409)
        const { mime } = ticket
        const matches = mime.endsWith('mp4')
          ? data.toString('ascii', 4, 8) === 'ftyp'
          : mime === 'video/webm'
            ? data.toString('hex', 0, 4) === '1a45dfa3'
            : mime === 'audio/ogg'
              ? data.toString('ascii', 0, 4) === 'OggS'
              : data.toString('ascii', 0, 3) === 'ID3' ||
                (data[0] === 255 && (data[1] & 224) === 224)
        if (!matches) return fail(415)
        const source = key()
        this.clips.set(source, { mime, bytes: data })
        stored = true
        ticket.publish(source)
        return fail(204)
      } catch {
        if (!res.headersSent) fail(400)
      } finally {
        if (!stored) this.used -= size
      }
      return
    }
    const clip = this.clips.get(id)
    if (!clip || !['GET', 'HEAD'].includes(req.method ?? '')) return fail(404)
    const { bytes, mime } = clip
    let start = 0,
      end = bytes.length - 1
    const range = req.headers.range
    if (range) {
      const m = /^bytes=(\d*)-(\d*)$/.exec(range)
      if (!m || (!m[1] && !m[2])) return fail(416)
      start = m[1] ? Number(m[1]) : Math.max(0, bytes.length - Number(m[2]))
      if (m[1] && m[2]) end = Math.min(end, Number(m[2]))
      if (start > end) return fail(416)
      res.setHeader('Content-Range', `bytes ${start}-${end}/${bytes.length}`)
    }
    res.writeHead(range ? 206 : 200, {
      'Content-Type': mime,
      'Accept-Ranges': 'bytes',
      'Content-Length': end - start + 1,
    })
    res.end(req.method === 'HEAD' ? undefined : bytes.subarray(start, end + 1))
  }
}
export type Member = {
  session: string
  by: string
  active: () => boolean
  owner: () => boolean
  screen: () => boolean
  reject: (reason: string) => void
}
type Source = Pick<NowPlaying, 'kind' | 'source' | 'label'>
type Item = QueueEntry & { source: string }
const visual = (s: Source) => ['video', 'youtube', 'link'].includes(s.kind)

export class Playback {
  private state?: NowPlaying
  private duration?: number
  private queue: Item[] = []
  private pending = new Map<string, string>()
  constructor(
    private store: Screening,
    private notify: () => void,
  ) {}
  get current() {
    if (!this.state) return null
    const s = this.state,
      now = Date.now()
    return { ...s, time: s.time + (s.playing ? (now - s.updated) / 1000 : 0), updated: now }
  }
  get upcoming(): QueueEntry[] {
    // Never send another member's session or a download ticket in the queue.
    return this.queue.map(({ id, by, label, kind }) => ({ id, by, label, kind }))
  }
  cancelUpload(session: string) {
    const ticket = this.pending.get(session)
    if (ticket) this.store.remove(ticket)
    this.pending.delete(session)
  }
  private release(item?: Source) {
    if (item && (item.kind === 'audio' || item.kind === 'video')) this.store.remove(item.source)
  }
  clear() {
    for (const session of this.pending.keys()) this.cancelUpload(session)
    this.release(this.state)
    this.state = undefined
    this.duration = undefined
    this.queue.forEach((item) => this.release(item))
    this.queue = []
  }
  hideScreen() {
    this.queue = this.queue.filter((item) => {
      if (!visual(item)) return true
      this.release(item)
      return false
    })
    if (this.state && visual(this.state)) this.start(this.queue.shift())
    this.notify()
  }
  private start(item?: Item) {
    this.release(this.state)
    this.state = undefined
    this.duration = undefined
    if (!item) return
    const { id, by, label, kind, source } = item
    this.state = { id, by, label, kind, source, playing: true, time: 0, updated: Date.now() }
    if (kind === 'music') this.duration = (source === 'cafe' ? 0.36 : 0.5) * 32
  }
  tick() {
    if (!this.duration || !this.state?.playing || !this.queue.length) return
    if (this.current!.time < this.duration) return
    this.start(this.queue.shift())
    this.notify()
  }
  control(raw: unknown, member: Member) {
    const req = MediaAction.safeParse(raw)
    if (!req.success || !member.active()) return
    const cmd = req.data
    const allowed = (video: boolean, privateVideo: boolean) =>
      member.active() && (!video || member.screen()) && (!privateVideo || member.owner())
    const space = () => this.queue.length < queueLimit
    const add = (s: Source) => {
      const item = {
        ...s,
        id: randomBytes(8).toString('hex'),
        by: member.by,
      }
      if (!this.state && !this.queue.length) this.start(item)
      else {
        // Ambiences and uploaded files loop when there is no next item.
        // A new proposal must not interrupt the current loop.
        if (
          !this.queue.length &&
          this.duration &&
          this.state &&
          !['youtube', 'link'].includes(this.state.kind)
        ) {
          const current = this.current!
          if (current.time >= this.duration)
            this.state = { ...current, time: current.time % this.duration }
        }
        this.queue.push(item)
      }
      this.notify()
    }
    if (cmd.kind === 'link' || cmd.kind === 'track' || cmd.kind === 'upload') {
      if (!space()) {
        member.reject('La file du salon est pleine.')
        return
      }
      if (cmd.kind === 'track') {
        add({
          kind: 'music',
          source: cmd.track,
          label: cmd.track === 'cafe' ? 'Café velours' : 'Clair de lune',
        })
        return
      }
      if (cmd.kind === 'link') {
        const parsed = parseScreenLink(cmd.url)
        if (!parsed || !allowed(true, parsed.kind === 'link')) return
        add({
          ...parsed,
          label:
            parsed.kind === 'youtube' ? cmd.title || 'YouTube · ' + parsed.source : parsed.label,
        })
        return
      }
      const video = cmd.mime.startsWith('video/')
      if (!allowed(video, video)) return
      this.cancelUpload(member.session)
      const ticket: string = this.store.ticket({
        mime: cmd.mime,
        valid: () =>
          this.pending.get(member.session) === ticket && allowed(video, video) && space(),
        publish: (source) => {
          this.pending.delete(member.session)
          add({
            source,
            kind: video ? 'video' : 'audio',
            label: cmd.title || (video ? 'Projection' : 'Musique'),
          })
        },
      })
      this.pending.set(member.session, ticket)
      return ticket
    }

    // Moderation and the playback clock are authoritative for this room.
    if (!member.owner()) return
    if (cmd.kind === 'duration') {
      if (this.state?.id === cmd.id && this.state.kind !== 'music') this.duration = cmd.duration
      return
    }
    if (cmd.kind === 'remove') {
      const i = this.queue.findIndex((item) => item.id === cmd.id)
      if (i < 0) return
      this.release(this.queue.splice(i, 1)[0])
    } else if (cmd.kind === 'next') {
      if (!this.queue.length || (this.state?.id ?? null) !== cmd.current) return
      this.start(this.queue.shift())
    } else if (cmd.kind === 'stop') {
      this.start()
    } else {
      const current = this.current
      if (!current) return
      if (cmd.kind === 'seek') current.time = cmd.time
      else current.playing = cmd.kind === 'play'
      this.state = current
    }
    this.notify()
  }
}
