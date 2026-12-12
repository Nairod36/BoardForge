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
