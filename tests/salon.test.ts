import { it, expect } from 'vitest'
import { Client, type Room } from 'colyseus.js'
import { createServer } from '../apps/multiplayer/src/server'
import { duel } from '../packages/asset-library/src'
import { defaultLook } from '../packages/game-schema/src'
import type { RoomListing, RoomView, TableRequest } from '../packages/networking/src'
import ether from '../apps/web/src/examples/ether.json'

it('keeps one salon across games, preserves profiles and enforces the current host and revision', async () => {
  const version = crypto.randomUUID()
  const server = createServer(undefined, async (id, listed) =>
    listed && id === version ? ether : undefined,
  )
  const url = 'ws://127.0.0.1:26687'
  await server.listen(26687, '127.0.0.1')
  const rooms = new Set<Room>()
  const directory = async () =>
    (await (await fetch('http://127.0.0.1:26687/tables')).json()) as RoomListing[]
  function track(room: Room) {
    rooms.add(room)
    const state = { view: undefined as RoomView | undefined, errors: [] as string[] }
    room.onMessage('view', (v: RoomView) => (state.view = v))
    room.onMessage('rejected', (why: string) => state.errors.push(why))
    room.onMessage('presence', (presence: RoomView['presence']) => {
      if (state.view) state.view.presence = presence
    })
    for (const event of ['locks', 'chat', 'spectatorChat']) room.onMessage(event, () => {})
    return {
      room,
      state,
      send: (req: TableRequest) =>
        room.sendBytes('table', new TextEncoder().encode(JSON.stringify(req))),
    }
  }
  try {
    const a = track(await new Client(url).create('table', { salon: 'Salon test', open: true }))
    const id = a.room.roomId
    const profile = {
      name: 'Zia',
      animal: 'cat',
      look: { ...defaultLook, outfit: 'royal', hat: 'flower' },
    }
    const b = track(await new Client(url).joinById(id, { profile }))
    const observer = track(await new Client(url).joinById(id, { spectate: true }))
    const privateRoom = track(await new Client(url).create('table', { salon: 'Discret' }))
    await expect.poll(() => a.state.view?.spectators).toBe(1)
    expect((await directory()).map((x) => x.id)).toEqual([id])
    expect(privateRoom.room.roomId).not.toBe(id)
    expect(a.state.view?.salon).toEqual({ name: 'Salon test', waiting: true, host: 0 })
    const vote = { revision: 0, choice: 'duel', ready: true }
    observer.room.send('vote', vote)
    b.room.send('vote', vote)
    await expect.poll(() => a.state.view?.presence[1].vote).toMatchObject(vote)
    expect(a.state.view?.presence[-1].vote).toBeUndefined()
    const launch = { kind: 'project', revision: 0, definition: duel() } as const
    b.send(launch)
    observer.send(launch)
    await expect.poll(() => b.state.errors.length + observer.state.errors.length).toBe(2)
    b.room.send('spectatorChat', 'bonjour')
    await expect.poll(() => b.state.view?.connected).toBe(2)
    a.send(launch)
    await expect.poll(() => observer.state.view?.game.duel).toBe(true)
    expect(a.state.view?.presence[1]).toMatchObject(profile)
    expect(a.state.view?.presence[1].vote).toBeUndefined()
    expect(observer.state.view?.spectatorChat.at(-1)?.text).toBe('bonjour')
    expect((await directory())[0]).toMatchObject({
      name: 'Duel des remparts',
      available: 0,
      salon: { waiting: false },
    })
    a.room.send('intent', { revision: 0, action: { type: 'duel', choice: 'strike' } })
    await expect.poll(() => a.state.errors.length).toBe(1)
    a.send({ kind: 'return', revision: 1 })
    await expect.poll(() => b.state.view?.salon?.waiting).toBe(true)
    observer.room.send('switchSeat')
    await expect.poll(() => observer.state.view?.seat).toBe(2)
    a.send({ ...launch, revision: 2 })
    await expect.poll(() => a.state.errors.length).toBe(2)
    observer.room.send('switchSeat')
    await expect.poll(() => observer.state.view?.seat).toBe(-1)
    a.send({ kind: 'release', revision: 2, versionId: version })
    await expect.poll(() => b.state.view?.versionId).toBe(version)
    expect(b.state.view?.game.duel).toBeUndefined()
    expect(b.state.view?.presence[1]).toMatchObject(profile)
    await a.room.leave()
    rooms.delete(a.room)
    await expect.poll(() => b.state.view?.salon?.host).toBe(1)
    b.send({ kind: 'return', revision: 3 })
    await expect.poll(() => b.state.view?.seat).toBe(0)
    expect(b.state.view?.salon).toMatchObject({ waiting: true, host: 0 })
    expect(b.state.view?.presence[0]).toMatchObject(profile)
    expect((await directory())[0].id).toBe(id)
    expect(b.state.view?.salon?.last?.name).toBe(ether.metadata.name)
    b.send({ kind: 'again', revision: 4 })
    await expect.poll(() => b.state.view?.versionId).toBe(version)
    expect(b.state.view?.game.revision).toBe(5)
  } finally {
    await Promise.allSettled([...rooms].map((r) => r.leave()))
    await server.gracefullyShutdown(false)
  }
}, 30000)

import { Walking } from '../apps/multiplayer/src/walking'
import { distance, proximity, tableEdge, hallSize } from '../packages/game-schema/src'

it('routes around the table at bounded speed and smooths distance per listener', () => {
  const hall = new Walking()
  hall.enter(0)
  hall.enter(1)
  hall.enter(-1)
  const p = hall.positions
  expect(proximity(undefined, 0, 1)).toBe(1)
  expect(proximity(p, 0, 4)).toBe(0)
  expect(proximity(p, 0, 1)).toBeLessThan(0.25)
  for (const target of [
    { x: 0, z: 0 },
    { x: hallSize.x + 1, z: 7 },
    { x: 4, z: 3, seat: 1 },
    { x: NaN, z: 0 },
  ]) {
    hall.move(0, target)
    expect(hall.step()).toBe(false)
  }
  for (const target of [
    { x: 7, z: 2 },
    { x: -11, z: -4 },
    { x: 0, z: 7 },
    { x: 0, z: -7 },
  ]) {
    hall.move(0, target)
    let prev = p[0],
      n = 0
    while (hall.step()) {
      expect(++n).toBeLessThan(90)
      expect(distance(prev, p[0])).toBeLessThanOrEqual(0.48001)
      expect(Math.abs(p[0].x) >= tableEdge.x - 1e-6 || Math.abs(p[0].z) >= tableEdge.z - 1e-6).toBe(
        true,
      )
      prev = p[0]
    }
    expect(p[0]).toEqual(target)
    if (target.x === 7) expect(proximity(p, 0, 1)).toBe(1)
  }
  hall.move(-1, { x: 7, z: 4 })
  hall.leave(-1)
  expect(hall.step()).toBe(false)
})
