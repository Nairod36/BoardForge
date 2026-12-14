// Runs in a worker thread so that a computer player thinking never delays other tables.
import { parentPort } from 'node:worker_threads'
import { decide, type BotRequest } from '@tableverse/engine'

parentPort?.on('message', ({ id, request }: { id: number; request: BotRequest }) => {
  let action
  try {
    action = decide(request)
  } catch {
    action = undefined
  }
  parentPort!.postMessage({ id, action })
})
