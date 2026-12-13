import { expect, it } from 'vitest'
import type { Room } from 'colyseus.js'
import { createServer } from '../apps/multiplayer/src/server'
import { tablePlayers, until } from './tablePlayers'
it('finishes Rafale, shares results without hands and waits for both seats for a fresh deal', async () => {
  const server = createServer(),
    rooms: Room[] = []
  await server.listen(26837, '127.0.0.1')
  try {
    const { a, b, observer, play } = await tablePlayers('ws://127.0.0.1:26837', rooms, 'gale')
    await play()
    const { winner, revision } = a.view().game
    expect(winner).not.toBeNull()
    expect(b.view().game.winner).toBe(winner)
    expect(observer.view().game.match!.hands.flat()).toEqual([])
    expect(a.view().result).toMatchObject({
      round: 1,
      wins: [0, 1].map((i) => Number(i === winner)),
      ready: [],
    })
    observer.vote()
    a.vote(true, revision - 1)
    await until(() => observer.errors.length === 1 && a.errors.length === 1)
    expect(b.view().result?.ready).toEqual([])
    b.vote()
    await until(() => a.view().result?.ready.includes(1) === true)
    b.vote(false)
    await until(() => a.view().result?.ready.length === 0)
    a.vote()
    b.vote()
    await until(() => [a, b, observer].every((p) => p.view().game.revision === revision + 1))
    for (const p of [a, b, observer]) {
      expect(p.view().game.winner).toBeNull()
      expect(p.view().result).toBeUndefined()
      expect(p.view().game.match!.handSizes).toEqual([6, 6])
      expect(p.view().game.match!.hands.flat()).toHaveLength(p === observer ? 0 : 6)
    }
  } finally {
    await Promise.allSettled(rooms.filter((r) => r.connection.isOpen).map((r) => r.leave()))
    await server.gracefullyShutdown(false)
  }
}, 60000)

it('does not count a draw as a win and clears votes when a player leaves', async () => {
  const server = createServer(),
    rooms: Room[] = []
  await server.listen(26838, '127.0.0.1')
  try {
    const { a, b, observer, play } = await tablePlayers('ws://127.0.0.1:26838', rooms, 'noughts')
    a.vote()
    await until(() => a.errors.length === 1)
    await play([0, 1, 2, 4, 3, 5, 7, 6, 8])
    expect(a.view().game.match!.victors).toEqual([0, 1])
    expect(b.view().result).toMatchObject({ round: 1, wins: [0, 0], ready: [] })
    const rev = a.view().game.revision
    a.vote()
    b.vote()
    await until(() => [a, b, observer].every((p) => p.view().game.revision === rev + 1))
    await play([0, 3, 1, 5, 2])
    expect(observer.view().result).toMatchObject({ round: 2, wins: [1, 0], ready: [] })
    a.vote()
    await until(() => b.view().result?.ready.length === 1)
    await a.room.leave()
    await until(() => b.view().connected === 1)
    expect(b.view().result?.ready).toEqual([])
    expect(b.view().result?.players[0].name).toBe('Nova')
    b.vote()
    await until(() => b.errors.length === 1)
    expect(b.view().game.winner).toBe(0)
  } finally {
    await Promise.allSettled(rooms.filter((r) => r.connection.isOpen).map((r) => r.leave()))
    await server.gracefullyShutdown(false)
  }
}, 30000)
