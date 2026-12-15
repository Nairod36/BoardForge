import { expect, it } from 'vitest'
import { Client, type Room } from 'colyseus.js'
import { createServer } from '../apps/multiplayer/src/server'
import { astraKit, refit, zone } from '../packages/asset-library/src'
import type { RoomView } from '../packages/networking/src'
import { tablePlayers, until } from './tablePlayers'

it('redacts a concealed miniature on the wire for a rival, spectator and returning seat', async () => {
  const d = astraKit('skirmish')
  d.settings.astra!.field.zones.push({
    ...zone('Fog', '#336644', [46]),
    tags: ['Forest'],
  })
  const server = createServer()
  await server.listen(26841, '127.0.0.1')
  const rooms: Room[] = [],
    views: RoomView[] = [],
    tokens: string[] = []
  async function join(i: number) {
    const client = new Client('ws://127.0.0.1:26841')
    const room = rooms.length
      ? await client.joinById(rooms[0].roomId, {
          spectate: i === 2,
          token: tokens[i],
        })
      : await client.create('table', { salon: 'Astra', definition: d })
    rooms[i] = room
    room.onMessage('view', (view: RoomView) => {
      views[i] = view
      if (view.seatKey) tokens[i] = view.seatKey
    })
    room.onMessage('*', () => {})
  }
  try {
    for (let i = 0; i < 3; i++) await join(i)
    await expect.poll(() => views[0]?.spectators).toBe(1)
    const revision = views[0].game.revision
    const intent = {
      revision,
      action: {
        type: 'astra',
        kind: 'move',
        revision,
        id: 'scout-0',
        group: 'individual',
        dest: 46,
      },
    }
    rooms[0].send('intent', intent)
    rooms[0].send('intent', intent)
    await expect.poll(() => views[2]?.game.revision).toBe(revision + 1)
    expect(views[0].game.astra!.stats['scout-0'].individual).toBe(1)
    expect(views[0].game.astra!.stats['scout-0'].status[0].kind).toBe('hide')
    expect(JSON.stringify(views[1])).not.toContain('scout-0')
    expect(JSON.stringify(views[2])).not.toContain('scout-0')
    await rooms[1].leave()
    await expect.poll(() => views[0].connected).toBe(1)
    await join(1)
    await expect.poll(() => views[0].connected).toBe(2)
    expect(JSON.stringify(views[1])).not.toContain('scout-0')
    const spent = views[0].game.astra!.stats['scout-0']
    await rooms[0].leave()
    await expect.poll(() => views[1].connected).toBe(1)
    delete views[0]
    await join(0)
    await expect.poll(() => views[0]?.game.astra?.stats['scout-0']).toEqual(spent)
    expect(views[0].game.entities.find((e) => e.id === 'scout-0')?.components.Astra?.at).toBe(46)
  } finally {
    await Promise.allSettled(rooms.map((r) => r.leave()))
    await server.gracefullyShutdown(false)
  }
}, 30000)

it('charges and rolls once for duplicate requests and restores the roll after reconnect', async () => {
  const d = astraKit('wargame')
  d.entities = d.entities.filter((e) => e.components.Unit)
  d.entities[3].components.Astra!.at = 49
  refit(d)
  const server = createServer()
  await server.listen(26842, '127.0.0.1')
  const endpoint = 'ws://127.0.0.1:26842'
  const rooms: Room[] = []
  try {
    const { a, b, observer, id } = await tablePlayers(endpoint, rooms, d)
    const revision = a.view().game.revision
    const intent = {
      revision,
      action: {
        type: 'astra',
        kind: 'attack',
        group: 'squad',
        id: 'scout-0',
        target: 'scout-1',
        revision,
      },
    }
    a.room.send('intent', intent)
    a.room.send('intent', intent)
    await until(() => [a, b, observer].every((p) => p.view().game.revision === revision + 1))
    const result = a.view().game
    expect(result.events[0].rolls?.map((r) => r.sides)).toEqual([6, 8])
    for (const p of [b, observer]) expect(p.view().game.events).toEqual(result.events)
    expect(result.astra!.stats['scout-0'].individual).toBe(1)
    expect(result.astra!.stats['titan-0'].individual).toBe(0)
    await a.room.leave()
    await until(() => b.view().connected === 1)
    const resumed = await new Client(endpoint).joinById(id, { token: a.token })
    rooms.push(resumed)
    let view: RoomView | undefined
    resumed.onMessage('view', (v: RoomView) => {
      view = v
    })
    resumed.onMessage('*', () => {})
    await until(() => !!view)
    expect(view!.game.revision).toBe(revision + 1)
    expect(view!.game.events).toEqual(result.events)
    expect(view!.game.astra!.stats).toEqual(result.astra!.stats)
  } finally {
    await Promise.allSettled(rooms.filter((r) => r.connection.isOpen).map((r) => r.leave()))
    await server.gracefullyShutdown(false)
  }
}, 30000)
