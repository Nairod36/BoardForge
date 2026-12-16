import { it, expect } from 'vitest'
import type { Room } from 'colyseus.js'
import { createServer } from '../apps/multiplayer/src/server'
import { TurnMemory } from '../apps/multiplayer/src/turn'
import { Walking } from '../apps/multiplayer/src/walking'
import { tablePlayers, until } from './tablePlayers'
import { blank, entity, astraKit } from '../packages/asset-library/src'
import { project, act, start } from '../packages/engine/src'
import {
  diceTrays,
  onSofa,
  sofaPlace,
  televisionGain,
  Decor,
  insideDesk,
} from '../packages/game-schema/src'

it('uses the same physical layout for walking, screen, sofa and sound', () => {
  const decor = {
    name: 'Club',
    theme: 'neon',
    screen: true,
    layout: 2,
    display: { x: 3, y: 3, scale: 1.15 },
    positions: [
      { x: -8, z: -2 },
      { x: 8, z: 3 },
    ],
  }
  expect(Decor.safeParse(decor).success).toBe(true)
  for (const positions of [
    [{ x: 0, z: 0 }],
    [
      { x: 0, z: 0 },
      { x: 1, z: 0 },
    ],
    [
      { x: -15, z: 0 },
      { x: 8, z: 0 },
    ],
    [
      { x: -8, z: 0 },
      { x: 8, z: -6 },
    ],
  ]) {
    expect(Decor.safeParse({ ...decor, positions }).success).toBe(false)
  }
  expect(Decor.safeParse({ ...decor, display: { x: 0, y: 3, scale: 9 } }).success).toBe(false)
  const w = new Walking(2, decor.positions)
  for (let i = 0; i < 16; i++) {
    w.enter(i)
    expect(w.tables.some((d) => insideDesk(w.positions[i], d))).toBe(false)
  }
  expect(w.move(1, { x: 8, z: 3 })).toBe(false)
  const place = sofaPlace({}, 1, 3)
  expect(onSofa(place, 3)).toBe(true)
  expect(televisionGain({ x: 10, z: -10 }, 3)).toBeGreaterThan(
    televisionGain({ x: 10, z: -10 }, -3),
  )
})
it('keeps the original health capacity and conceals private throws from the rail', () => {
  const d = astraKit('skirmish')
  const s = start(d)
  const u = s.entities.find((e) => e.components.Unit)!.components.Unit!
  const maximum = u.health
  u.health--
  expect(u.maxHealth).toBe(maximum)
  s.events = [
    {
      type: 'astra',
      player: 0,
      revision: 1,
      message: 'test',
      trace: [],
      audience: [0],
      rolls: [
        {
          name: 'a',
          item: 'x',
          sides: 6,
          color: '#ffffff',
          values: [1, 6],
          threshold: 3,
          bonus: 0,
          hits: 1,
        },
      ],
    },
  ]
  expect(diceTrays(project(s, 0))?.[0].dice.map((d) => d.value)).toEqual([1, 6])
  expect(diceTrays(project(s, -1))?.[0].dice).toEqual([])
  expect(diceTrays(project(s, 1))?.[0].dice).toEqual([])
  delete s.events[0].audience
  const rolls = s.events[0].rolls!
  rolls.push({ ...rolls[0], seat: 1, item: 'JET03', values: [3] })
  const trays = diceTrays(project(s, -1))!
  expect(trays[0].dice.map((d) => d.value)).toEqual([1, 6])
  expect(trays[1].dice.map((d) => d.value)).toEqual([3])
})
it('keeps turn history if storage fails and never gives undo to the next player', () => {
  const book = new TurnMemory(),
    d = blank(),
    die = entity('die')
  d.entities = [die]
  const state = start(d)
  const action = { type: 'roll' as const, id: die.id }
  const next = act(d, state, action)
  book.record(state, next, 0, action)
  expect(book.count(next, 1)).toBe(0)
  expect(() =>
    book.restore(next, 0, true, () => {
      throw Error('disk')
    }),
  ).toThrow('disk')
  expect(book.count(next, 0)).toBe(1)
  const end = act(d, next, { type: 'end' })
  book.record(next, end, 0, { type: 'end' })
  expect(book.count(end, 1)).toBe(0)
  expect(book.count(next, 0)).toBe(0)
})
it('synchronizes one-step and full undo, keeps the same die and rejects stale or spectator requests', async () => {
  const server = createServer()
  await server.listen(26717, '127.0.0.1')
  const rooms: Room[] = []
  try {
    const d = blank(),
      die = entity('die')
    d.entities = [die]
    const { a, b, observer } = await tablePlayers('ws://127.0.0.1:26717', rooms, d)
    const start = a.view().game.revision
    const synced = (n: number) =>
      until(() => [a, b, observer].every((p) => p.view().game.revision === start + n))
    const roll = () =>
      a.room.send('intent', {
        revision: a.view().game.revision,
        action: { type: 'roll', id: die.id },
      })
    roll()
    await synced(1)
    const first = diceTrays(observer.view().game)![0].dice
    expect(first).toHaveLength(1)
    expect(first).toEqual(diceTrays(a.view().game)![0].dice)
    for (const p of [b, observer]) p.room.send('undoTurn', { revision: start + 1, all: true })
    a.room.send('undoTurn', { revision: start, all: true })
    roll()
    await synced(2)
    expect(a.view().game.events).toHaveLength(2)
    a.room.send('undoTurn', { revision: start + 2, all: false })
    await synced(3)
    expect(a.view().game.events).toHaveLength(1)
    expect(a.view().undoCount).toBe(1)
    expect(observer.view().undoCount).toBe(0)
    roll()
    await synced(4)
    a.room.send('undoTurn', { revision: start + 4, all: true })
    await synced(5)
    expect(observer.view().game.events).toHaveLength(0)
    roll()
    await synced(6)
    expect(diceTrays(observer.view().game)![0].dice).toEqual(first)
    a.room.send('intent', { revision: start + 6, action: { type: 'end' } })
    await synced(7)
    expect(b.view().game.active).toBe(1)
  } finally {
    await Promise.allSettled(rooms.filter((r) => r.connection.isOpen).map((r) => r.leave()))
    await server.gracefullyShutdown(false)
  }
}, 40000)
