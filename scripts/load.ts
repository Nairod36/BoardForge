import { Client, type Room } from 'colyseus.js'
import { createServer } from '../apps/multiplayer/src/server'
import { island } from '../packages/asset-library/src'
import { applyPatch, type RoomView, type Patch } from '../packages/networking/src'
import { setTimeout as delay } from 'node:timers/promises'
import assert from 'node:assert/strict'

const d = island(),
  server = createServer(),
  clients: Room[] = [],
  views: RoomView[] = [],
  samples: number[] = []
const port = 26674
await server.listen(port, '127.0.0.1')
const client = () => new Client('ws://127.0.0.1:' + port)
let patchBytes = 0,
  fullBytes = 0,
  broken = false
async function waitFor(test: () => boolean) {
  const until = performance.now() + 10000
  while (!test()) {
    if (broken || performance.now() > until) throw Error('Divergence ou expiration')
    await delay(2)
  }
}
try {
  while (d.players.length < 16)
    d.players.push({ ...d.players[1], name: 'Joueur ' + (d.players.length + 1) })
  for (let i = 0; i < 16; i++) {
    const r =
      i === 0
        ? await client().create('table', { definition: d, patches: true })
        : await client().joinById(clients[0].roomId, { patches: true })
    clients.push(r)
    r.onMessage('view', (view: RoomView) => {
      views[i] = view
    })
    r.onMessage('locks', () => {})
    r.onMessage('rejected', () => {
      broken = true
    })
    r.onMessage('patch', (patch: Patch) => {
      const next = applyPatch(views[i].game, patch)
      if (!next) {
        broken = true
        return
      }
      patchBytes += Buffer.byteLength(JSON.stringify(patch))
      fullBytes += Buffer.byteLength(JSON.stringify(next))
      views[i].game = next
    })
  }
  await waitFor(() => views.filter((v) => v.connected === 16).length === 16)
  for (let j = 0; j < 96; j++) {
    const time = performance.now()
    clients[j % 16].send('intent', { revision: j, action: { type: 'end' } })
    await waitFor(() => views.every((v) => v.game.revision === j + 1))
    samples.push(performance.now() - time)
  }
  samples.sort((a, b) => a - b)
  assert(views.every((v) => v.game.turn === 97 && v.game.active === 0))
  console.log(
    JSON.stringify({
      clients: 16,
      actions: 96,
      p50: samples[47],
      p95: samples[91],
      max: samples[95],
      patchBytes,
      fullBytes,
    }),
  )
} finally {
  await Promise.allSettled(clients.map((c) => c.leave()))
  await server.gracefullyShutdown(false)
}
