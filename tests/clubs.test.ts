import { expect, it } from 'vitest'
import { Client, type Room } from 'colyseus.js'
import { createServer } from '../apps/multiplayer/src/server'
import { blank, entity, duel } from '../packages/asset-library/src'
import { type QueueEntry, type NowPlaying, type RoomView } from '../packages/networking/src'
import { Walking } from '../apps/multiplayer/src/walking'
import { desks, distance, insideDesk } from '../packages/game-schema/src'
const settings = { theme: 'garden', layout: 3, screen: true }
const addr = 'http://127.0.0.1:26776'
const client = () => new Client(addr.replace('http', 'ws'))
function attach(room: Room) {
  const state = {
    view: undefined as RoomView | undefined,
    errors: [] as string[],
    ticket: '',
    media: null as NowPlaying | null,
    queue: [] as QueueEntry[],
    token: '',
  }
  room.onMessage('view', (v: RoomView) => {
    state.view = v
    if (v.seatKey) state.token = v.seatKey
  })
  room.onMessage('rejected', (v: string) => state.errors.push(v))
  room.onMessage('tables', (v: RoomView['tables']) => {
    if (state.view?.hall && v) state.view.hall.tables = v
    else if (state.view) state.view.tables = v
  })
  room.onMessage('hall', (v: RoomView['hall']) => {
    if (state.view) state.view.hall = v
  })
  room.onMessage('media', (v: NowPlaying) => (state.media = v))
  room.onMessage('mediaQueue', (v: QueueEntry[]) => (state.queue = v))
  room.onMessage('upload', (v: string) => (state.ticket = v))
  for (const event of ['positions', 'locks', 'presence', 'chat', 'spectatorChat', 'emote'])
    room.onMessage(event, () => {})
  return {
    room,
    state,
    view: () => state.view!,
    table: (kind: string) =>
      room.sendBytes(
        'table',
        new TextEncoder().encode(
          JSON.stringify({
            kind,
            revision: state.view!.game.revision,
            ...(kind === 'project' ? { definition: duel() } : {}),
          }),
        ),
      ),
  }
}
it('isolates simultaneous games, observers, host controls, media and Discord instances', async () => {
  const server = createServer()
  const rooms: Room[] = []
  await server.listen(26776, '127.0.0.1')
  async function add(request: Promise<Room>) {
    const r = await request
    rooms.push(r)
    const p = attach(r)
    await expect.poll(() => p.state.view).toBeDefined()
    return p
  }
  try {
    const a = await add(client().create('table', { salon: 'Club', decor: settings, open: true }))
    const id = a.room.roomId
    const b = await add(client().joinById(id)),
      c = await add(client().joinById(id)),
      d = await add(client().joinById(id)),
      e = await add(client().joinById(id))
    b.room.send('decorate', { ...settings, name: 'Pirate' })
    a.room.send('decorate', { ...settings, name: 'Thé de nuit' })
    await expect.poll(() => c.view().salon?.name).toEqual('Thé de nuit')
    b.room.send('media', { kind: 'track', track: 'cafe' })
    await expect.poll(() => e.state.media?.source).toBe('cafe')
    a.room.send('media', { kind: 'track', track: 'dusk' })
    await expect.poll(() => e.state.queue.length).toBe(1)
    expect(e.state.media?.source).toBe('cafe')
    a.room.send('media', { kind: 'next', current: e.state.media!.id })
    await expect.poll(() => e.state.media?.source).toBe('dusk')
    a.room.send('media', { kind: 'seek', time: 25 })
    a.room.send('media', { kind: 'pause' })
    await expect.poll(() => e.state.media?.playing).toBe(false)
    expect(e.state.media?.time).toBeGreaterThanOrEqual(25)
    a.room.send('media', { kind: 'upload', mime: 'video/mp4' })
    await expect.poll(() => a.state.ticket).not.toBe('')
    const url = addr + '/media/' + a.state.ticket
    const sample = Buffer.from('00000018667479706d70343200000000', 'hex')
    expect((await fetch(url, { method: 'POST', body: sample })).status).toBe(204)
    expect((await fetch(url, { method: 'POST', body: sample })).status).toBe(403)
    await expect.poll(() => b.state.queue[0]?.kind).toBe('video')
    expect(b.state.media?.playing).toBe(false)
    a.room.send('media', { kind: 'next', current: b.state.media!.id })
    await expect.poll(() => b.state.media?.kind).toBe('video')
    const stream = addr + '/media/' + b.state.media?.source
    const range = await fetch(stream, { headers: { range: 'bytes=4-7' } })
    expect(range.status).toBe(206)
    expect(await range.text()).toBe('ftyp')
    a.room.send('media', { kind: 'stop' })
    await expect.poll(() => c.state.media).toBeNull()
    expect((await fetch(stream)).status).toBe(404)
    for (const [i, p] of [a, b, c, d].entries()) {
      p.room.send('visit', { table: Math.floor(i / 2) })
      await expect.poll(() => e.view().tables?.[Math.floor(i / 2)].players).toContain(i)
    }
    a.room.send('media', { kind: 'link', url: 'https://youtu.be/M7lc1UVf-VE', title: 'Salon' })
    await expect.poll(() => e.state.media?.kind).toBe('youtube')
    const clip = e.state.media!.id
    b.table('project')
    await expect.poll(() => b.state.errors.length).toBe(1)
    a.table('project')
    c.table('project')
    await expect.poll(() => b.view().playingAt).toBe(0)
    await expect.poll(() => d.view().playingAt).toBe(1)
    expect(
      e
        .view()
        .tables?.slice(0, 2)
        .map((t) => t.players),
    ).toEqual([
      [0, 1],
      [2, 3],
    ])
    expect(e.view().game.duel).toBeUndefined()
    e.room.send('profile', { animal: 'girl', name: 'Mira' })
    await expect.poll(() => a.view().hall?.presence[4]?.animal).toBe('girl')
    a.room.send('profile', { animal: 'boy', name: 'Elio' })
    await expect.poll(() => d.view().hall?.presence[0]?.animal).toBe('boy')
    await expect.poll(() => a.view().hall?.tables[1].project?.duel).toBe(true)
    expect(a.view().facing).toEqual([0, 180])
    const publicGame = e.view().tables![0].project!
    expect(publicGame.entities.some((e) => e.id === 'shield-1')).toBe(true)
    expect(publicGame.entities.every((e) => e.components.Deck === undefined)).toBe(true)
    expect(publicGame.deckSizes?.draw).toBeGreaterThan(0)
    expect(publicGame).not.toHaveProperty('players')
    // A host of another table does not gain control over salon playback.
    c.room.send('media', { kind: 'stop' })
    a.room.send('media', { kind: 'pause' })
    await expect.poll(() => d.state.media?.playing).toBe(false)
    expect(b.state.media?.id).toBe(clip)
    a.room.send('media', { kind: 'play' })
    await expect.poll(() => d.state.media?.playing).toBe(true)
    const unmodified = d.view().game.revision
    a.room.send('intent', {
      revision: a.view().game.revision,
      action: { type: 'duel', choice: 'strike' },
    })
    await expect.poll(() => e.view().tables?.[0].turn).toBe(1)
    expect(d.view().game.revision).toBe(unmodified)
    expect(e.view().tables?.[0].action?.seat).toBe(0)
    expect(e.view().tables?.[0].project?.revision).toBe(publicGame.revision + 1)
    a.room.send('chat', 'privé')
    e.room.send('visit', { table: 0, watch: true })
    await expect.poll(() => e.view().seat).toBeLessThan(0)
    expect(e.view().chat).toEqual([])
    expect(e.view().game.players.every((p) => !p.hand.length)).toBe(true)
    e.room.send('stand')
    await expect.poll(() => e.view().seat).toBe(4)
    a.table('return')
    await expect.poll(() => b.view().salon?.waiting).toBe(true)
    expect(c.view().playingAt).toBe(1)
    expect(e.view().tables?.[1].game).toBe('Duel des remparts')
    const key = d.state.token
    await d.room.leave()
    await expect.poll(() => e.view().tables?.[1].players.length).toBe(1)
    e.room.send('visit', { table: 1 })
    await expect.poll(() => e.state.errors.some((m) => m.includes('réservés'))).toBe(true)
    const back = await add(client().joinById(id, { token: key }))
    await expect.poll(() => back.view().playingAt).toBe(1)
    expect(back.view().seat).toBe(1)
    expect(back.view().game.revision).toBe(unmodified)
    const instance = 'f'.repeat(64)
    const [x, y] = await Promise.all([
      add(client().joinOrCreate('activity', { instance })),
      add(client().joinOrCreate('activity', { instance })),
    ])
    const z = await add(client().joinOrCreate('activity', { instance: 'b'.repeat(64) }))
    expect(x.room.roomId).toBe(y.room.roomId)
    expect(z.room.roomId).not.toBe(x.room.roomId)
    expect(y.view().tables).toHaveLength(2)
    expect((await (await fetch(addr + '/tables')).json()).map((r: { id: string }) => r.id)).toEqual(
      [id],
    )
  } finally {
    await Promise.allSettled(rooms.filter((r) => r.connection.isOpen).map((r) => r.leave()))
    await server.gracefullyShutdown(false)
  }
}, 45000)

it('keeps every step in the aisles with three desks', () => {
  const hall = new Walking(3)
  hall.enter(0)
  for (const point of [
    { x: -10.8, z: -7 },
    { x: 11, z: 7 },
    { x: 0, z: -7 },
  ]) {
    let before = hall.positions[0],
      steps = 0
    expect(hall.move(0, point)).toBe(true)
    while (hall.step(0.315)) {
      expect(++steps).toBeLessThan(200)
      expect(desks(3).some((d) => insideDesk(hall.positions[0], d))).toBe(false)
      expect(distance(before, hall.positions[0])).toBeLessThan(0.3151)
      before = hall.positions[0]
    }
    expect(hall.positions[0]).toEqual(point)
  }
})

it('shares a FIFO across players and spectators with removal and playback reserved to the current host', async () => {
  const server = createServer()
  await server.listen(26894, '127.0.0.1')
  const peers: Room[] = []
  async function join(id?: string, spectate = false) {
    const client = new Client('ws://127.0.0.1:26894')
    const room = id
      ? await client.joinById(id, { spectate })
      : await client.create('table', { salon: 'Jukebox', decor: settings, open: true })
    peers.push(room)
    const user = attach(room)
    await expect.poll(() => user.state.view).toBeDefined()
    return { ...user, send: (raw: unknown) => room.send('media', raw) }
  }
  try {
    const host = await join(),
      id = host.room.roomId
    const b = await join(id),
      viewer = await join(id, true)
    viewer.send({
      kind: 'link',
      url: 'https://music.youtube.com/watch?v=M7lc1UVf-VE',
      title: 'Concert',
    })
    await expect.poll(() => host.state.media?.label).toBe('Concert')
    expect(host.state.media?.by).toBe('Spectateur 1')
    const current = host.state.media!.id
    b.send({ kind: 'track', track: 'cafe' })
    b.send({ kind: 'track', track: 'cafe' })
    await expect.poll(() => host.state.queue).toHaveLength(2)
    const [one, two] = host.state.queue
    expect(one.id).not.toBe(two.id)
    expect(Object.keys(one).sort()).toEqual(['by', 'id', 'kind', 'label'])
    for (const guest of [b, viewer]) {
      guest.send({ kind: 'remove', id: one.id })
      guest.send({ kind: 'next', current })
      guest.send({ kind: 'stop' })
      guest.send({ kind: 'duration', id: current, duration: 0.01 })
      guest.send({ kind: 'pause' })
      guest.send({ kind: 'link', url: 'https://media.example.org/a.mp4' })
      guest.send({ kind: 'upload', mime: 'video/mp4' })
    }
    viewer.send({ kind: 'track', track: 'dusk' })
    await expect.poll(() => host.state.queue).toHaveLength(3)
    const newcomer = await join(id)
    await expect.poll(() => newcomer.state.queue).toEqual(host.state.queue)
    expect(newcomer.state.media).toMatchObject({ id: current, playing: true })
    expect(b.state.ticket).toBe('')
    host.send({ kind: 'remove', id: one.id })
    await expect.poll(() => viewer.state.queue).toHaveLength(2)
    expect(viewer.state.queue[0]).toEqual(two)
    host.send({ kind: 'next', current })
    host.send({ kind: 'next', current })
    await expect.poll(() => b.state.media?.id).toBe(two.id)
    host.send({ kind: 'stop' })
    await expect.poll(() => b.state.media).toBeNull()
    expect(b.state.queue).toHaveLength(1)
    await host.room.leave()
    await expect.poll(() => b.view().salon?.host).toBe(b.view().seat)
    b.send({ kind: 'remove', id: b.state.queue[0].id })
    await expect.poll(() => viewer.state.queue).toHaveLength(0)
    viewer.send({ kind: 'upload', mime: 'audio/mpeg', title: 'Première' })
    b.send({ kind: 'upload', mime: 'audio/mpeg', title: 'Deuxième' })
    await expect.poll(() => viewer.state.ticket && b.state.ticket).toBeTruthy()
    const submit = (key: string) =>
      fetch('http://127.0.0.1:26894/media/' + key, { method: 'POST', body: Buffer.from('ID3mock') })
    expect((await submit(viewer.state.ticket)).status).toBe(204)
    expect((await submit(b.state.ticket)).status).toBe(204)
    await expect.poll(() => newcomer.state.queue[0]?.label).toBe('Deuxième')
    expect(newcomer.state.media?.label).toBe('Première')
    const first = newcomer.state.media!
    b.send({ kind: 'pause' })
    b.send({ kind: 'duration', id: first.id, duration: 2 })
    b.send({ kind: 'seek', time: 3 })
    await expect.poll(() => viewer.state.media?.playing).toBe(false)
    b.send({ kind: 'play' })
    await expect.poll(() => viewer.state.media?.label).toBe('Deuxième')
    expect((await fetch('http://127.0.0.1:26894/media/' + first.source)).status).toBe(404)
    expect(viewer.state.queue).toHaveLength(0)
  } finally {
    await Promise.allSettled(peers.filter((p) => p.connection.isOpen).map((p) => p.leave()))
    await server.gracefullyShutdown(false)
  }
}, 65000)

it.skipIf(process.env.TEST_DATABASE !== '1')(
  'keeps decor bound to the personal owner across host transfer',
  async () => {
    const { database } = await import('../packages/database/src')
    const { randomBytes } = await import('node:crypto')
    const { digest } = await import('../apps/multiplayer/src/vault')
    const id = randomBytes(9).toString('hex'),
      pass = randomBytes(32).toString('hex')
    const ownerId = crypto.randomUUID()
    const data = { ...settings, name: 'Mon atelier', listed: false }
    const server = createServer()
    await server.listen(26926, '127.0.0.1')
    const connect = () => new Client('ws://127.0.0.1:26926')
    const rooms: Room[] = []
    try {
      await database.user.create({
        data: {
          id: ownerId,
          name: 'Nova',
          email: ownerId + '@example.org',
          personalSalon: {
            create: {
              id,
              passHash: digest(pass),
              expires: new Date(Date.now() + 90000),
              decor: data,
            },
          },
        },
      })
      const owner = attach(
        await connect().create('table', { personal: id, pass, salon: 'Mon salon' }),
      )
      rooms.push(owner.room)
      await expect.poll(() => owner.view()?.salon?.canDecorate).toBe(true)
      expect(owner.room.roomId).toBe(id)
      const guest = attach(await connect().joinById(id))
      rooms.push(guest.room)
      await expect.poll(() => guest.view()?.salon?.canDecorate).toBe(false)
      await owner.room.leave()
      await expect.poll(() => guest.view().salon?.host).toBe(guest.view().seat)
      guest.room.send('decorate', { ...data, name: 'Intrus', listed: true })
      const watcher = attach(await connect().joinById(id, { spectate: true }))
      rooms.push(watcher.room)
      await expect.poll(() => watcher.view()?.salon?.name).toBe(data.name)
      expect(guest.view().salon?.canDecorate).toBe(false)
      const record = await database.personalSalon.findUniqueOrThrow({ where: { id } })
      expect(record.decor).toEqual(data)
      expect(record.passHash).toBeNull()
    } finally {
      await Promise.allSettled(rooms.filter((r) => r.connection.isOpen).map((r) => r.leave()))
      await server.gracefullyShutdown(false)
      await database.user.deleteMany({ where: { id: ownerId } })
    }
  },
  45000,
)

it('renders projects across tables and stops the public movement before a private zone', async () => {
  const server = createServer()
  await server.listen(26777, '127.0.0.1')
  const rooms: Room[] = []
  const clients = () => new Client('ws://127.0.0.1:26777')
  async function join(p: Promise<Room>) {
    const room = await p
    rooms.push(room)
    const user = attach(room)
    room.onMessage('*', () => {})
    await expect.poll(() => user.state.view).toBeDefined()
    return user
  }
  try {
    const host = await join(clients().create('table', { salon: 'Plateau', decor: settings }))
    const id = host.room.roomId
    const other = await join(clients().joinById(id))
    const walker = await join(clients().joinById(id))
    const gestures: unknown[] = []
    walker.room.onMessage('preview', (msg) => gestures.push(msg))
    for (const c of [host, other]) {
      c.room.send('visit', { table: 0 })
      await expect.poll(() => walker.view().tables?.[0].players).toContain(c.view().seat)
    }
    const definition = blank()
    const piece = entity('pawn'),
      zone = entity('cube', [2, 0, 1]),
      card = entity('card', [-3, 0, 1]),
      deck = entity('deck', [-1, 0, 0])
    zone.components.Zone = { width: 1, depth: 1 }
    zone.components.Visibility = 'owner'
    zone.components.Ownership = 0
    deck.components.CustomProperties = { secret: 'private-note' }
    definition.entities = [piece, zone, card, deck]
    host.room.sendBytes(
      'table',
      new TextEncoder().encode(
        JSON.stringify({ kind: 'project', revision: host.view().game.revision, definition }),
      ),
    )
    const board = () => walker.view().tables?.[0].project
    await expect.poll(() => board()?.entities.length).toBe(3)
    const json = JSON.stringify(board())
    expect(json).not.toContain('private-note')
    expect(json).not.toContain(card.components.Card!.data.name)
    expect(json).not.toContain(zone.id)
    const hold = (position: number[]) =>
      host.room.send('hold', { id: piece.id, release: false, position })
    hold([1, 0, 0])
    await expect.poll(() => gestures.length).toBe(1)
    expect(gestures[0]).toMatchObject({
      table: 0,
      seat: 0,
      grip: { id: piece.id, position: [1, 0, 0] },
    })
    hold([2, 0, 1])
    host.room.send('intent', {
      revision: board()!.revision,
      action: { type: 'move', id: piece.id, position: [2, 0, 1] },
    })
    await expect.poll(() => board()?.entities.length).toBe(2)
    expect(gestures).toHaveLength(1)
    expect(JSON.stringify(board())).not.toContain(piece.id)
  } finally {
    await Promise.allSettled(rooms.map((r) => r.leave()))
    await server.gracefullyShutdown(false)
  }
})
