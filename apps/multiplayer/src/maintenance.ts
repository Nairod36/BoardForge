import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { UpdateNotice } from '@tableverse/networking'
type Floor = { active: () => number; notify: (state: UpdateNotice) => void }

// Owned only by the game process. No player-facing endpoint or admin message.
export class Maintenance {
  readonly floors = new Set<Floor>()
  state: UpdateNotice = null
  private began = 0
  private lease = 0
  constructor(private grace = 30_000) {}
  private send(state: UpdateNotice) {
    if (JSON.stringify(state) === JSON.stringify(this.state)) return
    this.state = state
    for (const f of this.floors) f.notify(state)
  }
  cancel() {
    this.lease = 0
    this.send(null)
  }
  tick(now = Date.now()) {
    if (!this.lease) return 'idle'
    if (now >= this.lease) {
      this.cancel()
      return 'expired'
    }
    if (this.state?.stage === 'switching') return 'ready'
    const count = Array.from(this.floors).reduce((total, f) => total + f.active(), 0)
    if (count) {
      this.send({ stage: 'playing', count })
      return 'busy'
    }
    // A full warning follows the last game, even after a long wait.
    if (this.state?.stage !== 'countdown') {
      this.began = now
      this.send({ stage: 'countdown', seconds: Math.ceil(this.grace / 1000) })
    }
    const remaining = this.began + this.grace - now
    if (remaining > 0) {
      this.send({ stage: 'countdown', seconds: Math.ceil(remaining / 1000) })
      return 'busy'
    }
    this.send({ stage: 'switching' })
    return 'ready'
  }
  request(now = Date.now()) {
    this.lease = now + 30_000
    const status = this.tick(now)
    if (status === 'ready') this.lease = now + 46 * 60_000
    return status
  }
}

// Only the updater running inside the container has access to this directory.
// Atomic renames and one request ID per exchange keep stale responses from
// authorising a later deployment after a crash or container restart.
export function control(gate: Maintenance, dir: string) {
  mkdirSync(dir, { mode: 0o700, recursive: true })
  const request = join(dir, 'request')
  const temp = join(dir, 'reply.tmp')
  const timer = setInterval(() => {
    gate.tick()
    if (!existsSync(request)) return
    try {
      const raw = readFileSync(request, 'utf8')
      rmSync(request)
      const { id, cmd, deadline } = JSON.parse(raw)
      if (typeof id !== 'string' || !(deadline > Date.now())) return
      let status: string
      if (cmd === 'cancel') {
        gate.cancel()
        status = 'cancelled'
      } else if (cmd === 'check') status = gate.tick()
      else if (cmd === 'poll') status = gate.request()
      else return
      writeFileSync(temp, JSON.stringify({ id, status }), { mode: 0o600 })
      renameSync(temp, join(dir, 'reply'))
    } catch {
      // A failed handshake aborts the updater. Keep gameplay available.
      gate.cancel()
      console.error('Échange de maintenance impossible')
    }
  }, 250)
  timer.unref()
  return timer
}
