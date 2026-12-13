import { expect, it } from 'vitest'
import { Client, type Room } from 'colyseus.js'
import { createServer } from '../apps/multiplayer/src/server'
import { edition } from '../packages/asset-library/src'
import { type TableStatus, type RoomView, type HallView } from '../packages/networking/src'
import {
  type Title,
  type MotionOnTable,
  type Positions,
  desks,
  chair,
  insideDesk,
  hallSize,
} from '../packages/game-schema/src'
import { Walking } from '../apps/multiplayer/src/walking'

it('every arrival has a walkable route to the enlarged desks', () => {
  for (const n of [1, 2, 3] as const) {
    for (const desk of desks(n)) {
      for (let i = -8; i < 8; i++) {
        const hall = new Walking(n)
        hall.enter(i)
        expect(hall.tables.some((d) => insideDesk(hall.positions[i], d))).toBe(false)
        const target = chair(desk, i < 0 ? 16 + i : i)
        expect(Math.abs(target.x)).toBeLessThanOrEqual(hallSize.x)
        expect(Math.abs(target.z)).toBeLessThanOrEqual(hallSize.z)
        expect(hall.move(i, target)).toBe(true)
      }
    }
  }
})
it('shares live pieces with passers-by and the other desk, never the cards, bids or legal choices', async () => {
  const server = createServer()
  const rooms: Room[] = []
  await server.listen(26795, '127.0.0.1')
  async function join() {
    const room = await new Client('ws://127.0.0.1:26795').joinOrCreate('activity', {
      instance: '9'.repeat(64),
    })
    rooms.push(room)
    let view: RoomView | undefined,
      tables: TableStatus[] = [],
      positions: Positions = {}
    const lifts: MotionOnTable[] = []
    room.onMessage('view', (v: RoomView) => {
      view = v
      tables = v.tables ?? v.hall?.tables ?? []
      positions = v.positions ?? {}
    })
    room.onMessage('hall', (h: HallView) => {
      tables = h.tables
    })
    room.onMessage('tables', (data: TableStatus[]) => {
      tables = data
    })
    room.onMessage('positions', (data: Positions) => {
      positions = data
    })
    room.onMessage('preview', (motion: MotionOnTable) => lifts.push(motion))
    room.onMessage('*', () => {})
    await expect.poll(() => view).toBeDefined()
    return {
      room,
      view: () => view!,
      tables: () => tables,
      positions: () => positions,
      lifts,
      launch: (id: Title) =>
        room.sendBytes(
          'table',
          new TextEncoder().encode(
            JSON.stringify({
              kind: 'project',
              definition: edition(id, 2),
              revision: view!.game.revision,
            }),
          ),
        ),
    }
  }
  try {
    const walker = await join(),
      one = await join(),
      two = await join(),
      three = await join(),
      four = await join()
    for (const [person, table] of [
      [one, 1],
      [two, 1],
      [three, 0],
      [four, 0],
    ] as const) {
      person.room.send('visit', { table })
      await expect.poll(() => walker.tables()[table].players).toContain(person.view().seat)
    }
    one.launch('masks')
    three.launch('basalt')
    await expect.poll(() => two.view().playingAt).toBe(1)
    await expect.poll(() => three.view().playingAt).toBe(0)
    await expect.poll(() => one.tables()[0].surface?.match.id).toBe('basalt')
    expect(one.view().hall?.slots[0]).toBe(1)
    expect(one.view().hall?.decor?.theme).toBe('neon')
    const revision = one.view().game.revision
    const lift = { kind: 'card', x: 0.8, z: 0.4 }
    two.room.send('preview', { revision, lift })
    one.room.send('preview', { revision: revision - 1, lift })
    one.room.send('preview', { revision, lift: { ...lift, source: 4 } })
    one.room.send('preview', { revision, lift: { ...lift, x: 12 } })
    one.room.send('preview', { revision, lift })
    await expect
      .poll(() => walker.lifts)
      .toEqual([{ revision, seat: 0, table: 1, lift: { ...lift, x: 0 } }])
    await expect.poll(() => three.lifts).toEqual(walker.lifts)
    expect(two.lifts).toEqual(walker.lifts)
    one.room.send('intent', { revision, action: { type: 'choose', index: 4 } })
    await expect.poll(() => walker.tables()[1].surface?.match.sealed[0]).toBe(-2)
    expect(one.view().game.match!.sealed[0]).toBe(5)
    for (const p of [walker, two, three]) {
      const publicState = p.tables()[1].surface!.match
      expect(publicState.hands).toEqual([[], []])
      expect(publicState.deck).toEqual([])
      expect(publicState.choices).toEqual([])
      expect(publicState.sealed[0]).toBe(-2)
    }
    const board = three.view().game
    const index = board.match!.choices.findIndex((o) => o.cell !== undefined)
    three.room.send('intent', { revision: board.revision, action: { type: 'choose', index } })
    await expect
      .poll(() => one.tables()[0].surface?.match.lastCell)
      .toBe(board.match!.choices[index].cell)
    const late = await join()
    expect(late.tables()[0].surface?.match.figures).toEqual(four.view().game.match?.figures)
    expect(late.tables()[1].surface!.match.sealed[0]).toBe(-2)
    walker.room.send('walk', { x: 0, z: 6 })
    await expect.poll(() => two.positions()[0]).toEqual({ x: 0, z: 6 })
    walker.room.send('drive', { x: 1, z: 0 })
    await expect.poll(() => two.positions()[0].velocity?.x).toBeCloseTo(8)
    const startX = two.positions()[0].x
    walker.room.send('drive', { x: 1, z: 0 })
    await expect.poll(() => two.positions()[0].x).toBeGreaterThan(startX + 1.1)
    walker.room.send('drive', null)
    await expect.poll(() => two.positions()[0].velocity).toBeUndefined()
    const stop = two.positions()[0]
    await new Promise((resolve) => setTimeout(resolve, 160))
    expect(two.positions()[0]).toEqual(stop)
  } finally {
    await Promise.allSettled(rooms.map((r) => r.leave()))
    await server.gracefullyShutdown(false)
  }
}, 65000)
