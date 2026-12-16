import { expect, it } from 'vitest'
import { Client, type Room } from 'colyseus.js'
import { createServer } from '../apps/multiplayer/src/server'
import { astraKit, duel, edition, blank, entity } from '../packages/asset-library/src'
import { tableLimit, type RoomView } from '../packages/networking/src'
import { inviteLink, readInvite } from '../apps/web/src/invites'

it('round trips a numbered table link without forwarding a token or arbitrary options', () => {
  const link = inviteLink('https://example.org/other?token=secret#anything', 'room-1', 1)
  expect(link).toBe('https://example.org/?room=room-1&table=2')
  expect(readInvite(link + '&token=secret&spectate=true')).toEqual({ id: 'room-1', inviteTable: 1 })
  expect(readInvite('  room-1 ').id).toBe('room-1')
  expect(readInvite(link.replace('=2', '=0')).inviteTable).toBeUndefined()
})

const port = 26721
const client = () => new Client('ws://127.0.0.1:' + port)
function follow(room: Room) {
  let view: RoomView,
    token = ''
  const errors: string[] = []
  room.onMessage('view', (v: RoomView) => {
    view = v
    if (v.seatKey) token = v.seatKey
  })
  room.onMessage('rejected', (s: string) => errors.push(s))
  room.onMessage('*', () => {})
  return {
    room,
    errors,
    view: () => view,
    token: () => token,
    table: (kind: 'project' | 'return') =>
      room.sendBytes(
        'table',
        new TextEncoder().encode(
          JSON.stringify({
            kind,
            revision: view.game.revision,
            ...(kind === 'project' ? { definition: duel() } : {}),
          }),
        ),
      ),
    end: () => room.send('intent', { revision: view.game.revision, action: { type: 'end' } }),
  }
}

it('plays Twin banners with a bot and isolates the other seats in rooms and Discord activities', async () => {
  const server = createServer()
  await server.listen(port, '127.0.0.1')
  const rooms: Room[] = []
  async function add(request: Promise<Room>) {
    const room = await request
    rooms.push(room)
    const p = follow(room)
    await expect.poll(() => p.view()).toBeDefined()
    return p
  }
  try {
    const first = await add(
      client().create('table', { salon: 'Bannières jumelles', definition: astraKit('wargame') }),
    )
    const spectator = await add(client().joinById(first.room.roomId, { spectate: true }))
    spectator.room.send('bots', { level: 'hard' })
    first.room.send('bots', { level: 'medium', count: 1 })
    await expect.poll(() => spectator.view().presence[1]?.bot).toBe('medium')
    expect(first.view().vacancies).toBe(0)
    first.end()
    await expect.poll(() => first.view().game.revision, { timeout: 15000 }).toBeGreaterThan(1)
    expect(first.errors).toEqual([])
    await expect.poll(() => first.view().game.active, { timeout: 35000 }).toBe(0)
    first.table('return')
    await expect.poll(() => first.view().salon?.waiting).toBe(true)
    expect(first.view().online).toEqual([0])
    expect(first.view().presence[1]).toBeUndefined()
    expect(first.view().salon?.host).toBe(0)

    const board = blank()
    board.settings.turns = false
    const die = entity('die')
    board.entities = [die]
    const sandbox = await add(client().create('table', { definition: board }))
    sandbox.room.send('bots', { level: 'easy' })
    await expect.poll(() => sandbox.view().connected).toBe(2)
    sandbox.room.send('intent', {
      revision: sandbox.view().game.revision,
      action: { type: 'roll', id: die.id },
    })
    await expect.poll(() => sandbox.view().game.events[0]?.player, { timeout: 10000 }).toBe(1)
    expect(sandbox.view().game.revision).toBe(2)
    const group = await add(client().create('table', { salon: 'Cartes' }))
    const teams = ['Azur', 'Corail', 'Azur', 'Corail']
    group.room.sendBytes(
      'table',
      new TextEncoder().encode(
        JSON.stringify({
          kind: 'project',
          revision: group.view().game.revision,
          definition: edition('gale', 4),
          formation: { teams, members: [group.view().presence[0].peer] },
        }),
      ),
    )
    await expect.poll(() => group.view().game.match?.teams).toEqual(teams)
    const id = group.room.roomId
    group.room.send('bots', { level: 'easy', count: 4 })
    await expect.poll(() => group.errors.length).toBe(1)
    group.room.send('bots', { level: 'easy', count: 1 })
    await expect.poll(() => group.view().vacancies).toBe(2)
    const guest = await add(client().joinById(id))
    const key = guest.token()
    await guest.room.leave()
    await expect.poll(() => group.view().connected).toBe(2)
    expect(group.view().vacancies).toBe(1)
    group.room.send('bots', { level: 'hard' })
    await expect.poll(() => group.view().presence[3]?.bot).toBe('hard')
    expect(group.view().presence[2]).toBeUndefined()
    const back = await add(client().joinById(id, { token: key }))
    expect(back.view().seat).toBe(2)
    expect(back.view().connected).toBe(4)

    const host = await add(
      client().create('table', {
        salon: 'Tables',
        decor: { layout: 3, theme: 'garden', screen: true },
      }),
    )
    const hall = host.room.roomId
    const next = await add(client().joinById(hall, { inviteTable: 1 }))
    await expect.poll(() => next.view().tables?.[1].players).toEqual([1])
    next.table('project')
    await expect.poll(() => next.view().playingAt).toBe(1)
    const friend = await add(
      client().joinById(hall, readInvite(inviteLink('https://example.org', hall, 1))),
    )
    await expect.poll(() => friend.view().playingAt).toBe(1)
    expect(friend.view().seat).toBe(1)
    const guestToken = friend.token()
    await friend.room.leave()
    await expect.poll(() => next.view().connected).toBe(1)
    next.room.send('bots', { level: 'medium' })
    await expect.poll(() => next.errors.length).toBe(1)
    expect(next.view().vacancies).toBe(0)
    const reconnect = await add(client().joinById(hall, { token: guestToken, inviteTable: 0 }))
    await expect.poll(() => reconnect.view().playingAt).toBe(1)
    next.table('return')
    await expect.poll(() => next.view().playingAt).toBeUndefined()
    const instance = '1'.repeat(64)
    const activity = () => add(client().joinOrCreate('activity', { instance }))
    const [a, b, observer] = [await activity(), await activity(), await activity()]
    for (const [i, p] of [a, b].entries()) {
      p.room.send('visit', { table: i })
      await expect.poll(() => p.view().tables?.[i].players).toContain(i)
      p.table('project')
      await expect.poll(() => p.view().playingAt).toBe(i)
      p.room.send('bots', { level: i ? 'medium' : 'easy' })
      await expect.poll(() => p.view().connected).toBe(2)
    }
    await expect.poll(() => observer.view().tables?.[1].players.length).toBe(2)
    const ids = [a, b].map((p) => p.view().hall!.slots[1])
    expect(ids[0]).not.toBe(ids[1])
    for (const [i, slot] of ids.entries()) {
      expect(slot).toBeGreaterThanOrEqual(tableLimit)
      expect(observer.view().positions?.[slot]).toBeDefined()
      expect(observer.view().presence[slot]?.bot).toBe(i ? 'medium' : 'easy')
      expect(observer.view().tables![i].players).toEqual([i, slot])
    }
    expect(observer.view().connected).toBe(3)
    const start = a.view().game.revision
    const other = b.view().game.revision
    a.room.send('intent', { revision: start, action: { type: 'duel', choice: 'strike' } })
    await expect.poll(() => a.view().game.revision, { timeout: 15000 }).toBe(start + 2)
    expect(b.view().game.revision).toBe(other)
    a.table('return')
    await expect.poll(() => observer.view().presence[ids[0]]).toBeUndefined()
    expect(observer.view().positions?.[ids[0]]).toBeUndefined()
    expect(b.view().connected).toBe(2)
    b.room.send('stand')
    await expect.poll(() => observer.view().tables?.[1].host).toBeNull()
    a.room.send('clearDesk', 1)
    await expect.poll(() => observer.view().tables?.[1].game).toBeUndefined()
    expect(observer.view().presence[ids[1]]).toBeUndefined()
    expect(sandbox.view().game.revision).toBe(2)
  } finally {
    await Promise.allSettled(rooms.filter((r) => r.connection.isOpen).map((r) => r.leave()))
    await server.gracefullyShutdown(false)
  }
}, 90000)
