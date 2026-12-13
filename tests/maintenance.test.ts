import { expect, it } from 'vitest'
import { Client, type Room } from 'colyseus.js'
import { Maintenance } from '../apps/multiplayer/src/maintenance'
import { createServer } from '../apps/multiplayer/src/server'
import { edition } from '../packages/asset-library/src'
import type { RoomView, UpdateNotice } from '../packages/networking/src'

it('resets the countdown when a player returns and clears a stale maintenance lock', () => {
  const gate = new Maintenance()
  let active = 0
  const notices: UpdateNotice[] = []
  gate.floors.add({ notify: (v) => notices.push(v), active: () => active })
  expect(gate.request(1)).toBe('busy')
  expect(gate.request(29001)).toBe('busy')
  active++
  expect(gate.request(30002)).toBe('busy')
  active--
  expect(gate.request(30003)).toBe('busy')
  expect(gate.state).toEqual({ stage: 'countdown', seconds: 30 })
  expect(gate.request(60002)).toBe('busy')
  expect(gate.request(60003)).toBe('ready')
  expect(gate.tick(120000)).toBe('ready')
  gate.cancel()
  expect(notices.at(-1)).toBeNull()
  gate.request(130000)
  expect(gate.tick(160001)).toBe('expired')
  expect(gate.state).toBeNull()
})

it('protects unlisted and Discord games, blocks new starts, and broadcasts the final countdown', async () => {
  const gate = new Maintenance(2000)
  const server = createServer(undefined, undefined, gate)
  const rooms: Room[] = []
  await server.listen(26792, '127.0.0.1')
  const client = () => new Client('ws://127.0.0.1:26792')
  const activity = () => client().joinOrCreate('activity', { instance: 'd'.repeat(64) })
  async function add(p: Promise<Room>) {
    const room = await p
    rooms.push(room)
    let view: RoomView | undefined
    const errors: string[] = [],
      notices: UpdateNotice[] = []
    room.onMessage('view', (v: RoomView) => {
      view = v
    })
    room.onMessage('maintenance', (n: UpdateNotice) => notices.push(n))
    room.onMessage('rejected', (msg: string) => errors.push(msg))
    room.onMessage('*', () => {})
    await expect.poll(() => view).toBeDefined()
    return {
      room,
      errors,
      notices,
      view: () => view!,
      launch: () =>
        room.sendBytes(
          'table',
          new TextEncoder().encode(
            JSON.stringify({
              kind: 'project',
              definition: edition('prism', 2),
              revision: view!.game.revision,
            }),
          ),
        ),
    }
  }
  try {
    const a = await add(activity()),
      b = await add(activity()),
      c = await add(activity())
    for (const [i, person] of [a, b, c].entries()) {
      const index = i === 2 ? 1 : 0
      person.room.send('visit', { table: index })
      await expect.poll(() => person.view().tables?.[index].players).toContain(i)
    }
    a.launch()
    await expect.poll(() => b.view().game.match?.id).toBe('prism')
    const x = await add(client().create('table', { definition: edition('masks', 2) }))
    const y = await add(client().joinById(x.room.roomId))
    await expect.poll(() => x.view().connected).toBe(2)
    expect(gate.request()).toBe('busy')
    await expect.poll(() => b.notices.at(-1)).toEqual({ stage: 'playing', count: 2 })
    c.launch()
    await expect.poll(() => c.errors.at(-1)).toContain('Mise à jour')
    x.room.send('intent', {
      revision: x.view().game.revision,
      action: { type: 'choose', index: 4 },
    })
    await expect.poll(() => y.view().game.match?.sealed[0]).toBe(-2)
    expect(y.view().game.match!.hands[0]).toEqual([])
    expect(x.view().game.match!.sealed[0]).toBe(5)
    await x.room.leave()
    gate.request()
    expect(gate.state).toEqual({ stage: 'playing', count: 2 })
    await y.room.leave()
    await expect
      .poll(() => {
        gate.request()
        return gate.state
      })
      .toEqual({ stage: 'playing', count: 1 })
    for (const col of [0, 1, 0, 1, 0, 1, 0]) {
      const player = [a, b][a.view().game.active]
      const game = player.view().game
      const index = game.match!.choices.findIndex((o) => o.kind === 'drop' && o.cell! % 7 === col)
      player.room.send('intent', { revision: game.revision, action: { type: 'choose', index } })
      await expect
        .poll(() => [a, b].every((r) => r.view().game.revision > game.revision))
        .toBe(true)
    }
    expect(a.view().game.winner).toBe(0)
    const now = Date.now()
    expect(gate.request(now)).toBe('busy')
    await expect.poll(() => a.notices.at(-1)).toEqual({ stage: 'countdown', seconds: 2 })
    expect(gate.request(now + 2000)).toBe('ready')
    await expect.poll(() => c.notices.at(-1)).toEqual({ stage: 'switching' })
    gate.cancel()
    await expect.poll(() => b.notices.at(-1)).toBeNull()
    c.launch()
    await expect.poll(() => c.view().playingAt).toBe(1)
  } finally {
    await Promise.allSettled(rooms.filter((r) => r.connection.isOpen).map((r) => r.leave()))
    await server.gracefullyShutdown(false)
  }
}, 60000)
