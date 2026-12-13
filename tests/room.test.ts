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

import {
  frameSamples,
  type Grip,
  type Line,
  type Presence,
  type Reaction,
} from '../packages/networking/src'

it('keeps live hands, identities and opt-in voice scoped to the right audience', async () => {
  const server = createServer()
  await server.listen(26576, '127.0.0.1')
  const client = () => new Client('ws://127.0.0.1:26576')
  const d = blank(),
    pawn = entity('pawn'),
    secret = entity('pawn'),
    zone = entity('cube', [3, 0, 0])
  secret.components.Visibility = zone.components.Visibility = 'owner'
  secret.components.Ownership = zone.components.Ownership = 0
  zone.components.Zone = { width: 2, depth: 2 }
  d.entities = [pawn, secret, zone]
  const rooms: Room[] = []
  function attach(room: Room) {
    rooms.push(room)
    const state = {
      reactions: [] as Reaction[],
      grips: [] as Grip[],
      audio: [] as Uint8Array[],
      chat: [] as Line[],
      people: {} as Record<number, Presence>,
      locks: {} as Record<string, number>,
      view: undefined as RoomView | undefined,
    }
    room.onMessage('view', (v: RoomView) => {
      state.view = v
      state.people = v.presence
    })
    room.onMessage('presence', (p) => (state.people = p))
    room.onMessage('locks', (l) => (state.locks = l))
    room.onMessage('emote', (e) => state.reactions.push(e))
    room.onMessage('grip', (g) => state.grips.push(g))
    room.onMessage('audio', (f) => state.audio.push(f))
    room.onMessage('spectatorChat', (l) => state.chat.push(l))
    return { room, state }
  }
  try {
    const a = attach(await client().create('table', { definition: d }))
    const b = attach(await client().joinById(a.room.roomId))
    const spectator = attach(await client().joinById(a.room.roomId, { spectate: true }))
    await expect.poll(() => spectator.state.view?.spectators).toBe(1)
    expect(b.state.people[0].voice).toBe('off')
    spectator.room.send('emote', { seat: 0, kind: 'cheer' })
    b.room.send('emote', { seat: 0, kind: 'wave' })
    b.room.send('emote', 'unknown')
    b.room.send('emote', 'heart')
    b.room.send('emote', 'no')
    await expect.poll(() => a.state.reactions.length).toBe(1)
    a.room.send('emote', 'clap')
    await expect.poll(() => spectator.state.reactions.length).toBe(2)
    for (const { state } of [a, b, spectator]) {
      await expect
        .poll(() => state.reactions)
        .toEqual([
          { seat: 1, kind: 'heart' },
          { seat: 0, kind: 'clap' },
        ])
      expect(state.chat).toHaveLength(0)
      expect(state.view?.game.revision).toBe(0)
    }
    a.room.send('profile', { animal: 'rabbit', name: 'Lila' })
    b.room.send('profile', { seat: 0, animal: 'cat', name: 'Fake' })
    spectator.room.send('voice', 'speak')
    b.room.send('voice', 'listen')
    await expect.poll(() => a.state.people[1]?.voice).toBe('listen')
    expect(a.state.people[1].name).toBe('')
    const frame = new Uint8Array(frameSamples).fill(42)
    a.room.sendBytes('audio', frame)
    a.room.send('voice', 'speak')
    a.room.sendBytes('audio', frame.slice(1))
    a.room.sendBytes('audio', frame)
    b.room.sendBytes('audio', frame)
    spectator.room.sendBytes('audio', frame)
    a.room.send('hold', { id: secret.id, release: false, position: [1, 0, 1] })
    a.room.send('hold', { id: pawn.id, release: false, position: [3, 0, 0] })
    a.room.send('hold', { id: pawn.id, release: false, position: [0, 0, 2] })
    a.room.send('spectatorChat', '  Salut  ')
    await expect.poll(() => spectator.state.chat.length).toBe(1)
    await expect.poll(() => b.state.chat.length).toBe(1)
    for (const { state } of [b, spectator]) {
      expect(state.people[0]).toEqual({ animal: 'rabbit', name: 'Lila', voice: 'speak' })
      expect(state.people[-1]).toEqual({ animal: 'rabbit', name: '', voice: 'off' })
      expect(state.grips).toEqual([{ seat: 0, id: pawn.id, position: [0, 0, 2] }])
      expect(state.locks).toEqual({ [pawn.id]: 0 })
      expect(state.view?.game.revision).toBe(0)
      expect(state.chat[0]).toMatchObject({ seat: 0, name: 'Lila', text: 'Salut' })
    }
    expect(b.state.audio).toHaveLength(1)
    expect([...b.state.audio[0]]).toEqual([0, ...frame])
    expect(a.state.audio).toHaveLength(0)
    expect(spectator.state.audio).toHaveLength(0)
    b.room.send('voice', 'off')
    await expect.poll(() => a.state.people[1]?.voice).toBe('off')
    a.room.sendBytes('audio', frame)
    a.room.send('intent', {
      revision: 0,
      action: { type: 'move', id: pawn.id, position: [0, 0, 2] },
    })
    await expect.poll(() => b.state.view?.game.revision).toBe(1)
    expect(b.state.view?.game.events[0]).toMatchObject({ pieceId: pawn.id, player: 0 })
    expect(b.state.audio).toHaveLength(1)
    await a.room.leave()
    rooms.shift()
    await expect.poll(() => b.state.people[0]).toBeUndefined()
  } finally {
    await Promise.allSettled(rooms.map((r) => r.leave()))
    await server.gracefullyShutdown(false)
  }
})

it('keeps player chat private and gives each observer an independent avatar and gestures', async () => {
  const server = createServer()
  await server.listen(26577, '127.0.0.1')
  const client = () => new Client('ws://127.0.0.1:26577')
  const rooms = new Set<Room>()
  const d = blank()
  const pawn = entity('pawn')
  d.entities = [pawn]
  function attach(room: Room) {
    rooms.add(room)
    const state = {
      view: undefined as RoomView | undefined,
      views: 0,
      rejected: 0,
      players: [] as Line[],
      shared: [] as Line[],
      reactions: [] as Reaction[],
    }
    room.onMessage('view', (v: RoomView) => {
      state.view = v
      state.views++
    })
    room.onMessage('chat', (line) => state.players.push(line))
    room.onMessage('spectatorChat', (line) => state.shared.push(line))
    room.onMessage('emote', (e) => state.reactions.push(e))
    room.onMessage('rejected', () => state.rejected++)
    room.onMessage('presence', () => {})
    return { room, state }
  }
  try {
    const host = attach(await client().create('table', { definition: d, open: true }))
    const id = host.room.roomId
    const other = attach(await client().joinById(id))
    const watch = async () => attach(await client().joinById(id, { spectate: true }))
    const first = await watch()
    await expect.poll(() => first.state.view?.seat).toBe(-1)
    host.room.send('chat', 'private')
    await expect.poll(() => other.state.players.length).toBe(1)
    first.room.send('chat', 'forged')
    first.room.send('profile', { animal: 'cat', name: 'Lune' })
    first.room.send('spectatorChat', 'bonjour')
    await expect.poll(() => host.state.shared.length).toBe(1)
    const second = await watch()
    await expect.poll(() => second.state.view?.seat).toBe(-2)
    expect(second.state.view?.spectatorChat).toMatchObject([
      { name: 'Lune', text: 'bonjour', seat: -1, serial: 1 },
    ])
    const list = await (await fetch('http://127.0.0.1:26577/tables')).json()
    expect(list[0]).toMatchObject({ connected: 2, spectators: 2, available: 0 })
    second.room.send('hold', { id: pawn.id, release: false })
    second.room.send('intent', { revision: 0, action: { type: 'end' } })
    await expect.poll(() => second.state.rejected).toBe(1)
    second.room.send('emote', 'cheer')
    await expect.poll(() => first.state.reactions.length).toBe(1)
    first.room.send('emote', 'wave')
    other.room.send('chat', 'private again')
    other.room.send('spectatorChat', 'bienvenue')
    for (const { room, state } of [host, other, first, second]) {
      await expect.poll(() => state.shared.at(-1)?.text).toBe('bienvenue')
      await expect
        .poll(() => state.reactions)
        .toEqual([
          { seat: -2, kind: 'cheer' },
          { seat: -1, kind: 'wave' },
        ])
      const before = state.views
      room.send('resync')
      await expect.poll(() => state.views).toBeGreaterThan(before)
      const view = state.view!
      expect(view.game.revision).toBe(0)
      expect(view.locks).toEqual({})
      expect(view.spectatorChat.map((l) => l.text)).toEqual(['bonjour', 'bienvenue'])
      expect(view.presence[-1].name).toBe('Lune')
      const expected = view.seat < 0 ? [] : ['private', 'private again']
      expect(state.players.map((l) => l.text)).toEqual(expected)
      expect(view.chat.map((l) => l.text)).toEqual(expected)
      if (view.seat < 0) expect(view.seatKey).toBeUndefined()
    }
    await first.room.leave()
    rooms.delete(first.room)
    await expect.poll(() => second.state.view?.spectators).toBe(1)
    expect(second.state.view?.presence[-1]).toBeUndefined()
    const replacement = await watch()
    await expect.poll(() => replacement.state.view?.seat).toBe(-1)
    expect(replacement.state.view?.presence[-1].name).toBe('')
    expect(second.state.view?.seat).toBe(-2)
  } finally {
    await Promise.allSettled([...rooms].map((room) => room.leave()))
    await server.gracefullyShutdown(false)
  }
})
