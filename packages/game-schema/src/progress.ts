import { z } from 'zod'

// Level n → n + 1 costs 100 XP, then 50 more per level: 100, 150, 200…
export const levelCost = (level: number) => 100 + 50 * (level - 1)
export function levelOf(xp: number) {
  let level = 1,
    floor = 0
  while (level < 999 && xp >= floor + levelCost(level)) {
    floor += levelCost(level)
    level++
  }
  const cost = levelCost(level)
  return { level, into: xp - floor, cost, ratio: Math.min(1, (xp - floor) / cost) }
}

export const ProgressSettings = z.strictObject({
  enabled: z.boolean(),
  minPlayers: z.int().min(1).max(16),
  playXp: z.int().min(0).max(100000),
  winXp: z.int().min(0).max(100000),
  playPoints: z.int().min(0).max(100000),
  winPoints: z.int().min(0).max(100000),
  dailyGames: z.int().min(0).max(1000),
  /** Share of the rewards kept in games with computer players (0 = none). */
  botPercent: z.int().min(0).max(100).default(50),
})
export type ProgressSettings = z.infer<typeof ProgressSettings>
export const defaultProgress: ProgressSettings = {
  enabled: true,
  minPlayers: 2,
  playXp: 20,
  winXp: 30,
  playPoints: 5,
  winPoints: 10,
  dailyGames: 20,
  botPercent: 50,
}

export type GameLevel = {
  gameKey: string
  name: string
  xp: number
  played: number
  won: number
}
export type Progress = {
  xp: number
  games: GameLevel[]
  today: number
  settings: ProgressSettings
}

/** Sent by the game server to each rewarded account when a game ends. */
export type PlayReward =
  | { capped: true; game: string }
  | {
      capped?: undefined
      game: string
      won: boolean
      xp: number
      points: number
      totalXp: number
      gameXp: number
      beforeXp: number
      beforeGameXp: number
    }
