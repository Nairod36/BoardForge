import { z } from 'zod'
import { GameAction, type GameDefinition, type GameState } from '@tableverse/game-schema'

export const Intent = z.object({ revision: z.int().nonnegative(), action: GameAction }).strict()
export type RoomView = {
  seat: number
  connected: number
  game: GameState
  turns: boolean
  board: GameDefinition['board']
  metadata: GameDefinition['metadata']
}
