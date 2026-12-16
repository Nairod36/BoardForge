import type { PlayReward } from '@tableverse/game-schema'
import { digest } from './vault'

// Socket session → account. Filled only from a single-use ticket minted by the API for a
// signed-in session. Seat keys, names and invitations never identify an account.
export const accounts = new Map<string, string>()

const enabled = () => !!process.env.DATABASE_URL

export async function claimAccount(sessionId: string, ticket: unknown) {
  if (!enabled() || typeof ticket !== 'string' || !/^[a-f0-9]{64}$/.test(ticket)) return
  try {
    const { database } = await import('@tableverse/database')
    const rows = await database.$queryRaw<{ id: string | null }[]>`
      SELECT claim_play_ticket(${digest(ticket)}) AS id`
    if (rows[0]?.id) accounts.set(sessionId, rows[0].id)
  } catch (e) {
    console.error('BoardForge · ticket de jeu', (e as Error).message)
  }
}

/** Credits XP, game level and points. The database applies every rule (published game, players, bots, daily cap). */
export async function recordPlay(
  userId: string,
  releaseId: string,
  won: boolean,
  players: number,
  bots: number,
): Promise<PlayReward | undefined> {
  if (!enabled()) return
  const { database } = await import('@tableverse/database')
  const rows = await database.$queryRaw<{ reward: PlayReward | null }[]>`
    SELECT record_play(${userId}, ${releaseId}, ${won}, ${players}::int, ${bots}::int) AS reward`
  return rows[0]?.reward ?? undefined
}

// A lease comes from the authenticated socket, never from a browser-supplied room code.
// Serialise renewals with leave so a late database response cannot resurrect a room.
export class PresenceLease {
  private written = Promise.resolve()
  private key = ''
  private renewAt = 0
  constructor(
    private socket: string,
    private userId: string,
  ) {}
  update(roomId: string, name: string, listed: boolean, host: boolean) {
    const key = JSON.stringify([roomId, name, listed, host])
    if (this.key === key && Date.now() < this.renewAt) return
    this.key = key
    this.renewAt = Date.now() + 20000
    this.written = this.written
      .then(async () => {
        const { database } = await import('@tableverse/database')
        const data = { roomId, name, listed, host, expires: new Date(Date.now() + 60000) }
        const socket = this.socket
        await database.roomPresence.upsert({
          where: { socket },
          create: { ...data, socket, userId: this.userId },
          update: data,
        })
        if (Date.now() > cleanupAt) {
          cleanupAt = Date.now() + 60000
          await database.roomPresence.deleteMany({ where: { expires: { lt: new Date() } } })
        }
      })
      .catch(() => {
        this.key = ''
      })
  }
  close() {
    this.written = this.written
      .then(async () => {
        const { database } = await import('@tableverse/database')
        await database.roomPresence.deleteMany({
          where: { socket: this.socket, userId: this.userId },
        })
      })
      .catch(() => {})
    return this.written
  }
}
let cleanupAt = 0
