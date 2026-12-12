import { expect, it } from 'vitest'
import { Client, type Room } from 'colyseus.js'
import { createServer } from '../apps/multiplayer/src/server'
import { blank, entity } from '../packages/asset-library/src'
import type { RoomView } from '../packages/networking/src'

it('synchronizes two sockets, refuses impersonation and never broadcasts private cards', async () => {
  const server = createServer()
  const port = 26573,
    url = 'ws://127.0.0.1:' + port
  await server.listen(port, '127.0.0.1')
  const clients: Room[] = []
  const d = blank(),
    deck = entity('deck'),
    pawn = entity('pawn')
  const secret = entity('card')
  secret.components.Card!.data.name = 'Confidentiel'
  d.entities = [deck, pawn, secret]
  const views: RoomView[] = [],
    errors: string[] = []
  function monitor(r: Room, i: number) {
    clients.push(r)
    r.onMessage('locks', () => {})
    r.onMessage('view', (data: RoomView) => (views[i] = data))
    r.onMessage('rejected', (err: string) => errors.push(err))
  }
  try {
    const a = await new Client(url).create('table', { definition: d })
    monitor(a, 0)
    const b = await new Client(url).joinById(a.roomId)
    monitor(b, 1)
    await expect.poll(() => views[1]?.connected).toBe(2)
    expect(views[0].seat).toBe(0)
    expect(views[1].seat).toBe(1)
    b.send('intent', { revision: 0, action: { type: 'end' } })
    await expect.poll(() => errors.length).toBe(1)
    a.send('intent', { revision: 0, action: { type: 'draw', id: deck.id } })
    await expect.poll(() => views[1].game.revision).toBe(1)
    expect(views[0].game.players[0].hand[0].name).toEqual(deck.components.Deck!.cards[0].name)
    expect(JSON.stringify(views[1])).not.toContain('Confidentiel')
    expect(JSON.stringify(views[1])).not.toContain(deck.components.Deck!.cards[0].name)
    a.send('intent', { revision: 1, action: { type: 'end' } })
    await expect.poll(() => views[1].game.active).toBe(1)
    b.send('intent', { revision: 2, action: { type: 'move', id: pawn.id, position: [1, 0, 2] } })
    await expect.poll(() => views[0].game.revision).toBe(3)
    expect(views[0].game.entities[1].components.Transform.position).toEqual([1, 0, 2])
    expect(views[0].game.entities).toEqual(views[1].game.entities)
    a.send('intent', { revision: 2, action: { type: 'end' } })
    await expect.poll(() => errors.length).toBe(2)
  } finally {
    await Promise.allSettled(clients.map((r) => r.leave()))
    await server.gracefullyShutdown(false)
  }
})

import { mkdtempSync, rmSync } from 'node:fs'
import { applyPatch, type Patch } from '../packages/networking/src'
it('preserves seats across disposal, filters observers and enforces live locks', async () => {
  const dir = mkdtempSync('test-vault-')
  const server = createServer(dir)
  await server.listen(26574, '127.0.0.1')
  const url = 'ws://127.0.0.1:26574',
    client = () => new Client(url)
  const d = blank(),
    e = entity('deck'),
    p = entity('pawn')
  d.entities = [e, p]
  d.settings.turns = false
  const errors: string[] = [],
    views: RoomView[] = [],
    tokens: string[] = [],
    live = new Set<Room>()
  let deltas = 0
  function attach(r: Room, i: number) {
    live.add(r)
    r.onLeave(() => live.delete(r))
    r.onMessage('view', (v: RoomView) => {
      views[i] = v
      if (v.seatKey) tokens[i] = v.seatKey
    })
    r.onMessage('patch', (patch: Patch) => {
      deltas++
      views[i].game = applyPatch(views[i].game, patch)!
    })
    r.onMessage('rejected', (err: string) => errors.push(err))
    r.onMessage('chat', () => {})
    r.onMessage('locks', (l: Record<string, number>) => (views[i].locks = l))
    return r
  }
  try {
    const a = attach(
      await client().create('table', { definition: d, open: true, patches: true }),
      0,
    )
    const id = a.roomId
    const b = attach(await client().joinById(id, { patches: true }), 1)
    const watcher = attach(await client().joinById(id, { spectate: true, patches: true }), 2)
    await expect.poll(() => views[2]?.seat).toBe(-1)
    expect(tokens[2]).toBeUndefined()
    const list = await (await fetch('http://127.0.0.1:26574/tables')).json()
    expect(list[0].id).toBe(id)
    expect(JSON.stringify(list)).not.toContain(tokens[0])
    watcher.send('intent', { revision: 0, action: { type: 'end' } })
    await expect.poll(() => errors.length).toBe(1)
    a.send('hold', { id: p.id, release: false })
    await expect.poll(() => views[1].locks[p.id]).toBe(0)
    b.send('intent', { revision: 0, action: { type: 'move', id: p.id, position: [1, 0, 1] } })
    await expect.poll(() => errors.length).toBe(2)
    a.send('intent', { revision: 0, action: { type: 'draw', id: e.id } })
    await expect.poll(() => deltas).toBe(3)
    expect(views[2].game.players[0].hand).toHaveLength(0)
    const own = views[0].game.players[0].hand[0]
    await a.leave()
    await expect.poll(() => views[1].connected).toBe(1)
    await expect(client().joinById(id, { token: '0'.repeat(64) })).rejects.toThrow()
    await expect(client().joinById(id)).rejects.toThrow()
    const back = attach(await client().joinById(id, { token: tokens[0] }), 3)
    await expect.poll(() => views[3]?.game.players[0].hand[0]).toEqual(own)
    await Promise.all([back.leave(), b.leave(), watcher.leave()])
    await new Promise((r) => setTimeout(r, 120))
    const resumed = attach(await client().create('table', { resume: id, token: tokens[0] }), 4)
    expect(resumed.roomId).toBe(id)
    await expect.poll(() => views[4]?.game.players[0].hand[0]).toEqual(own)
    expect(views[4].game.revision).toBe(1)
  } finally {
    await Promise.allSettled([...live].map((r) => r.leave()))
    await server.gracefullyShutdown(false)
    rmSync(dir, { recursive: true, force: true })
  }
})

import ether from '../apps/web/src/examples/ether.json'
import { parseProject } from '../packages/game-schema/src'
import { cell } from '../packages/shared/src'
it('replicates a tactical turn and the same resolved pulse on two real sockets', async () => {
  const server = createServer()
  await server.listen(26575, '127.0.0.1')
  const url = 'ws://127.0.0.1:26575'
  const d = parseProject(ether)
  const views: RoomView[] = [],
    connections: Room[] = [],
    errors: string[] = []
  function attach(r: Room, index: number) {
    connections.push(r)
    r.onMessage('view', (v: RoomView) => (views[index] = v))
    r.onMessage('patch', (p: Patch) => (views[index].game = applyPatch(views[index].game, p)!))
    r.onMessage('locks', () => {})
    r.onMessage('rejected', (e: string) => errors.push(e))
  }
  try {
    const a = await new Client(url).create('table', { definition: d, patches: true })
    attach(a, 0)
    const b = await new Client(url).joinById(a.roomId, { patches: true })
    attach(b, 1)
    await expect.poll(() => views[1]?.connected).toBe(2)
    const first = d.entities[0].id,
      second = d.entities[3].id
    a.send('intent', {
      revision: 0,
      action: { type: 'move', id: first, position: cell(d.board, 4, 1) },
    })
    await expect.poll(() => views[1].game.actions?.remaining).toBe(1)
    a.send('intent', { revision: 1, action: { type: 'end' } })
    await expect.poll(() => views[1].game.active).toBe(1)
    expect(views[1].game.players[0].points).toBe(1)
    b.send('intent', {
      revision: 2,
      action: { type: 'move', id: second, position: cell(d.board, 5, 1) },
    })
    await expect.poll(() => views[0].game.revision).toBe(3)
    b.send('intent', { revision: 3, action: { type: 'pulse', id: second, target: first } })
    await expect.poll(() => views[0].game.actions?.remaining).toBe(0)
    await expect.poll(() => views[1].game.revision).toBe(4)
    expect(errors).toEqual([])
    expect(views[0].game.events[0].pulse?.target).toBe(first)
    expect(views[1].game).toEqual(views[0].game)
  } finally {
    await Promise.allSettled(connections.map((r) => r.leave()))
    await server.gracefullyShutdown(false)
  }
})
