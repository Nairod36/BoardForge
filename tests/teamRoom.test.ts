import { expect, it } from 'vitest'
import { Client, type Room } from 'colyseus.js'
import { createServer } from '../apps/multiplayer/src/server'
import { edition } from '../packages/asset-library/src'
import type { RoomView, TableRequest, Line } from '../packages/networking/src'
import type { Team } from '../packages/game-schema/src'

it('keeps hands, team messages, reconnects and a rematch private at a real table', async () => {
  const versionId = crypto.randomUUID()
  const server = createServer(undefined, async (id) =>
    id === versionId ? edition('prism', 4) : undefined,
  )
  const url = 'ws://127.0.0.1:26817'
  await server.listen(26817, '127.0.0.1')
  const rooms: Room[] = []
  const views: RoomView[] = []
  const messages: string[][] = []
  const tokens: string[] = []
  const errors: string[] = []
  const teams: Team[] = ['Azur', 'Corail', 'Azur', 'Corail']
  async function connect(i: number, token?: string) {
    const client = new Client(url)
    const room =
      i === 0
        ? await client.create('table', { salon: 'Les tavernes' })
        : await client.joinById(rooms[0].roomId, { spectate: i === 4, token })
    rooms[i] = room
    messages[i] = []
    room.onMessage('view', (v: RoomView) => {
      views[i] = v
      if (v.seatKey) tokens[i] = v.seatKey
    })
    room.onMessage('teamChat', (l: Line) => messages[i].push(l.text))
    room.onMessage('rejected', (why: string) => errors.push(why))
    room.onMessage('*', () => {})
  }
  const send = (req: TableRequest) =>
    rooms[0].sendBytes('table', new TextEncoder().encode(JSON.stringify(req)))
  const members = () => teams.map((_, i) => views[0].presence[i].peer!)
  const revision = () => views[0].game.revision
  try {
    for (let i = 0; i < 5; i++) await connect(i)
    await expect.poll(() => views[0]?.spectators).toBe(1)
    const definition = edition('gale', 4)
    send({
      kind: 'project',
      revision: 0,
      definition,
      formation: { teams, members: members().reverse() },
    })
    await expect.poll(() => errors.length).toBe(1)
    expect(views[0].game.match).toBeUndefined()
    send({ kind: 'project', revision: 0, definition, formation: { teams, members: members() } })
    await expect.poll(() => views[4]?.game.match?.id).toBe('gale')
    expect(views[2].game.match!.hands.map((h) => h.length)).toEqual([6, 0, 6, 0])
    expect(views[1].game.match!.hands.map((h) => h.length)).toEqual([0, 6, 0, 6])
    expect(views[4].game.match!.hands.flat()).toEqual([])
    rooms[4].send('teamChat', 'interdit')
    rooms[0].send('teamChat', 'bleu')
    rooms[3].send('teamChat', 'orange')
    await expect.poll(() => messages).toEqual([['bleu'], ['orange'], ['bleu'], ['orange'], []])
    await rooms[2].leave()
    await expect.poll(() => views[0].connected).toBe(3)
    await connect(2, tokens[2])
    await expect.poll(() => views[2].teamChat.map((l) => l.text)).toEqual(['bleu'])
    expect(views[2].game.match!.hands).toEqual(views[0].game.match!.hands)
    expect(views[4].teamChat).toEqual([])
    send({ kind: 'return', revision: revision() })
    await expect.poll(() => views[4].salon?.waiting).toBe(true)
    expect(views.every((v) => !v.teamChat.length)).toBe(true)
    send({
      kind: 'release',
      revision: revision(),
      versionId,
      formation: { teams, members: members() },
    })
    await expect.poll(() => views[4].game.match?.id).toBe('prism')
    for (const col of [0, 1, 0, 1, 0, 1, 0]) {
      const active = views[0].game.active
      const index = views[active].game.match!.choices.findIndex(
        (o) => o.kind === 'drop' && o.cell! % 7 === col,
      )
      const rev = revision()
      rooms[active].send('intent', { revision: rev, action: { type: 'choose', index } })
      await expect.poll(() => views[4].game.revision).toBe(rev + 1)
    }
    expect(views[4].result?.wins).toEqual([1, 0, 1, 0])
    for (const r of rooms.slice(0, 4)) r.send('rematch', { revision: revision(), ready: true })
    await expect.poll(() => views[4].game.winner).toBeNull()
    expect(views[4].game.match?.teams).toEqual(teams)
    expect(errors).toHaveLength(1)
  } finally {
    await Promise.allSettled(rooms.map((r) => r.leave()))
    await server.gracefullyShutdown(false)
  }
}, 30000)
