import { randomBytes } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { MediaAction, parseScreenLink, type NowPlaying } from '@tableverse/networking'

const key = () => randomBytes(24).toString('hex')
const limit = 32 * 1024 * 1024
type Clip = { mime: string; bytes: Buffer }
type Ticket = { until: number; mime: string; valid: () => boolean; publish: (id: string) => void }

// Memory only, hard aggregate limit (including simultaneous uploads), one-use host tickets.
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
export class Playback {
  private state?: NowPlaying
  private pending?: string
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
  clear() {
    if (this.pending) this.store.remove(this.pending)
    if (this.state) this.store.remove(this.state.source)
    this.pending = undefined
    this.state = undefined
  }
  control(raw: unknown, authorized: () => boolean) {
    const req = MediaAction.safeParse(raw)
    if (!authorized() || !req.success) return
    const cmd = req.data
    if (cmd.kind === 'link') {
      const parsed = parseScreenLink(cmd.url)
      if (!parsed) return
      this.clear()
      this.state = { ...parsed, time: 0, updated: Date.now(), playing: true }
      this.notify()
      return
    }
    if (cmd.kind === 'upload') {
      if (this.pending) this.store.remove(this.pending)
      const kind = cmd.mime.startsWith('video') ? 'video' : 'audio'
      const ticket: string = this.store.ticket({
        mime: cmd.mime,
        valid: () => this.pending === ticket && authorized(),
        publish: (source) => {
          this.clear()
          this.state = {
            source,
            kind,
            label: kind === 'video' ? 'Projection' : 'Musique',
            time: 0,
            playing: true,
            updated: Date.now(),
          }
          this.notify()
        },
      })
      this.pending = ticket
      return ticket
    }
    if (cmd.kind === 'stop' || cmd.kind === 'track') {
      this.clear()
      if (cmd.kind === 'track')
        this.state = {
          kind: 'music',
          source: cmd.track,
          label: cmd.track === 'cafe' ? 'Café velours' : 'Clair de lune',
          time: 0,
          playing: true,
          updated: Date.now(),
        }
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
