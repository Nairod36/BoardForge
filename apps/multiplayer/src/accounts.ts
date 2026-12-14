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
