import { Worker } from 'node:worker_threads'
import { botLevels, decide, type BotLevel, type BotRequest } from '@tableverse/engine'
import type { GameAction } from '@tableverse/game-schema'

export { botLevels, type BotLevel }
export const botKey = (level: BotLevel) => 'bot:' + level
export const botLevelOf = (key: string | undefined): BotLevel | undefined => {
  const level = key?.startsWith('bot:') ? key.slice(4) : undefined
  return (botLevels as readonly string[]).includes(level ?? '') ? (level as BotLevel) : undefined
}
export const botSession = (seat: number) => 'bot:' + seat

// Neutral names read the same in every language.
const names: Record<BotLevel, string> = { easy: 'Bot ★', medium: 'Bot ★★', hard: 'Bot ★★★' }
const animals = ['raccoon', 'koala', 'deer', 'bear', 'panda', 'cat'] as const
export const botProfile = (level: BotLevel, seat: number) => ({
  name: names[level],
  animal: animals[seat % animals.length],
  bot: level,
})
// Thinking time per move: enough to feel natural, and the budget of the hard level.
export const botBudget: Record<BotLevel, number> = { easy: 0, medium: 250, hard: 1200 }
export const botPause: Record<BotLevel, number> = { easy: 700, medium: 800, hard: 600 }

let worker: Worker | undefined
let broken = false
let next = 0
const waiting = new Map<number, (action: GameAction | undefined) => void>()

function thread() {
  if (broken) return undefined
  if (worker) return worker
  try {
    // botWorker.mjs enables the TypeScript loader inside the thread.
    worker = new Worker(new URL('./botWorker.mjs', import.meta.url))
    worker.unref()
    worker.on('message', ({ id, action }: { id: number; action?: GameAction }) => {
      waiting.get(id)?.(action)
      waiting.delete(id)
    })
    const fail = () => {
      broken = true
      worker = undefined
      for (const done of waiting.values()) done(undefined)
      waiting.clear()
    }
    worker.on('error', fail)
    worker.on('exit', fail)
    return worker
  } catch {
    broken = true
    return undefined
  }
}

/** Asks the bot thread for a move. Falls back to a quick decision in-process. */
export function think(request: BotRequest): Promise<GameAction | undefined> {
  const w = thread()
  const quick = () =>
    decide({
      ...request,
      level: request.level === 'hard' ? 'medium' : request.level,
      budgetMs: 100,
    })
  if (!w) return Promise.resolve(quick())
  return new Promise((resolve) => {
    const id = ++next
    const timer = setTimeout(
      () => {
        waiting.delete(id)
        resolve(quick())
      },
      (request.budgetMs ?? 1000) * 3 + 3000,
    )
    waiting.set(id, (action) => {
      clearTimeout(timer)
      resolve(action ?? quick())
    })
    w.postMessage({ id, request })
  })
}
