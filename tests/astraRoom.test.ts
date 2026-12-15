import { expect, it } from 'vitest'
import { Client, type Room } from 'colyseus.js'
import { createServer } from '../apps/multiplayer/src/server'
import { astraKit, beaconRun, refit, zone } from '../packages/asset-library/src'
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

it('synchronizes a group power and credits both allies on a three-player objective win', async () => {
  const d = beaconRun()
  d.players[0].team = 'Sky'
  d.players.push({ ...d.players[0], name: 'Third', color: '#ffcf77' })
  d.entities[2].components.Ownership = 2
  d.settings.astra!.field.zones = [
    { ...zone('Outpost', '#7766aa', [45]), objective: { points: 1, mode: 'exclusive' } },
  ]
  d.settings.astra!.rules.goal = 1
  refit(d)
  const server = createServer()
  await server.listen(26843, '127.0.0.1')
  const rooms: Room[] = []
  const endpoint = 'ws://127.0.0.1:26843'
  try {
    const { a, b, observer, id } = await tablePlayers(endpoint, rooms, d)
    const ally = await new Client(endpoint).joinById(id, {
      profile: { name: 'Third', animal: 'fox' },
    })
    rooms.push(ally)
    let allyView: RoomView | undefined
    ally.onMessage('view', (v: RoomView) => {
      allyView = v
    })
    ally.onMessage('*', () => {})
    await until(() => a.view().connected === 3 && allyView?.seat === 2)
    const ability = {
      revision: 0,
      action: {
        type: 'astra',
        id: 'scout-0',
        kind: 'ability',
        group: 'unit',
        ability: 1,
        revision: 0,
      },
    }
    a.room.send('intent', ability)
    a.room.send('intent', ability)
    await until(() => observer.view().game.revision === 1)
    for (const id of ['scout-0', 'mystic-0'])
      expect(observer.view().game.astra!.stats[id]).toMatchObject({ individual: 1, abilities: [1] })
    for (const [i, client] of [a.room, b.room, ally].entries()) {
      await until(() => a.view().game.active === i && a.view().game.revision === i + 1)
      client.send('intent', { revision: i + 1, action: { type: 'end' } })
    }
    await until(
      () =>
        !!allyView?.result && !!observer.view().result && !!b.view().result && !!a.view().result,
    )
    for (const v of [a.view(), b.view(), observer.view(), allyView!]) {
      expect(v.result!.wins).toEqual([1, 0, 1])
      expect(v.game.players.map((p) => p.points)).toEqual([1, 0, 0])
      expect(v.game.revision).toBe(4)
    }
  } finally {
    await Promise.allSettled(rooms.filter((r) => r.connection.isOpen).map((r) => r.leave()))
    await server.gracefullyShutdown(false)
  }
}, 30000)
it('keeps the allocation private through reconnect and processes duplicated rolls only once', async () => {
  const { newKeywordBook, keywordRule } = await import('../packages/game-schema/src')
  const d = astraKit('wargame')
  d.entities = d.entities.filter((e) => e.components.Unit)
  d.entities[3].components.Astra!.at = 49
  const a = d.settings.astra!
  a.rules.language = newKeywordBook()
  for (const key of ['JET01', 'JET02'])
    a.rules.language.rules.push(
      keywordRule.parse({
        name: 'Auto',
        verb: 'EFF07',
        key,
        by: 'all',
        who: '',
        priority: 0,
        enabled: true,
        conditions: [],
        except: [],
      }),
    )
  a.army.profiles[0].gear[0].traits = { STA11: 10 }
  refit(d)
  const server = createServer(),
    rooms: Room[] = []
  const endpoint = 'ws://127.0.0.1:26844'
  await server.listen(26844, '127.0.0.1')
  try {
    const { a: first, b, observer, id } = await tablePlayers(endpoint, rooms, d)
    const intent = {
      revision: 0,
      action: {
        type: 'astra',
        id: 'scout-0',
        kind: 'attack',
        target: 'scout-1',
        revision: 0,
        group: 'individual',
      },
    }
    first.room.send('intent', intent)
    first.room.send('intent', intent)
    await until(() => [first, b, observer].every((o) => o.view().game.revision === 1))
    expect(b.view().game.astra!.allocation!.pool[0].count).toBe(2)
    for (const o of [first, observer]) expect(o.view().game.astra!.allocation).toBeUndefined()
    await b.room.leave()
    await until(() => first.view().connected === 1)
    const back = await new Client(endpoint).joinById(id, { token: b.token })
    rooms.push(back)
    let resumed: RoomView | undefined
    back.onMessage('view', (v: RoomView) => {
      resumed = v
    })
    back.onMessage('*', () => {})
    await until(() => !!resumed?.game.astra?.allocation && first.view().connected === 2)
    const answer = {
      revision: 1,
      action: { type: 'astra', id: 'mystic-1', kind: 'allocate', group: 'individual', revision: 1 },
    }
    back.send('intent', answer)
    back.send('intent', answer)
    await until(
      () =>
        [first, observer].every((c) => c.view().game.revision === 2) &&
        resumed?.game.revision === 2,
    )
    for (const view of [resumed!, first.view(), observer.view()]) {
      expect(view.game.active).toBe(0)
      expect(view.game.astra!.allocation).toBeUndefined()
      expect(view.game.events[0].rolls).toEqual(first.view().game.events[0].rolls)
      expect(view.game.entities.find((e) => e.id === 'mystic-1')!.components.Unit!.health).toBe(3)
    }
  } finally {
    await Promise.allSettled(rooms.filter((r) => r.connection.isOpen).map((r) => r.leave()))
    await server.gracefullyShutdown(false)
  }
}, 30000)

it('keeps deployment private through seat reconnection, then switches the entire table to turn one', async () => {
  const d = astraKit('skirmish')
  d.entities = d.entities.filter((e) => e.id.startsWith('scout'))
  d.settings.astra!.field.starts = [
    [45, 46],
    [52, 53],
  ]
  const server = createServer()
  await server.listen(26848, '127.0.0.1')
  const endpoint = 'ws://127.0.0.1:26848'
  const rooms: Room[] = []
  try {
    const { a, b, observer, id } = await tablePlayers(endpoint, rooms, d)
    const first = {
      revision: 0,
      action: { type: 'deployment', kind: 'place', id: 'scout-0', dest: 46, revision: 0 },
    }
    b.room.send('intent', first)
    observer.room.send('intent', first)
    a.room.send('intent', { ...first, action: { ...first.action, id: 'scout-1' } })
    a.room.send('intent', { ...first, action: { ...first.action, dest: 52 } })
    await until(
      () => b.errors.length === 1 && observer.errors.length === 1 && a.errors.length === 2,
    )
    expect(a.view().game.revision).toBe(0)
    a.room.send('intent', first)
    await until(() => [a, b, observer].every((p) => p.view().game.revision === 1))
    expect(a.view().game.entities[0].components.Astra?.at).toBe(46)
    expect(JSON.stringify(observer.view())).not.toContain('scout-0')
    expect(JSON.stringify(b.view())).not.toContain('scout-0')
    await a.room.leave()
    await until(() => b.view().connected === 1)
    const again = await new Client(endpoint).joinById(id, { token: a.token })
    rooms.push(again)
    let back: RoomView | undefined
    again.onMessage('view', (v: RoomView) => {
      back = v
    })
    again.onMessage('*', () => {})
    await until(() => back?.game.revision === 1 && b.view().connected === 2)
    expect(back!.game.entities[0].components.Astra?.at).toBe(46)
    expect(back!.game.astra?.deployment?.roster.map((e) => e.id)).toEqual(['scout-0'])
    again.send('intent', {
      revision: 1,
      action: { type: 'deployment', kind: 'ready', revision: 1 },
    })
    await until(() => b.view().game.active === 1)
    b.room.send('intent', {
      revision: 2,
      action: { type: 'deployment', kind: 'default', revision: 2 },
    })
    await until(() => b.view().game.revision === 3)
    b.room.send('intent', {
      revision: 3,
      action: { type: 'deployment', kind: 'ready', revision: 3 },
    })
    await until(
      () => back?.game.revision === 4 && [b, observer].every((p) => p.view().game.revision === 4),
    )
    for (const v of [back!, b.view(), observer.view()]) {
      expect(v.game.astra?.deployment).toBeUndefined()
      expect(v.game.entities.map((e) => e.components.Astra?.at)).toEqual([46, 53])
      expect([v.game.turn, v.game.active]).toEqual([1, 0])
    }
  } finally {
    await Promise.allSettled(rooms.filter((r) => r.connection.isOpen).map((r) => r.leave()))
    await server.gracefullyShutdown(false)
  }
}, 30000)
