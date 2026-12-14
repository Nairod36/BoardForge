import { Client, type Room } from 'colyseus.js'
import type { GameDefinition } from '../packages/game-schema/src'
import { edition } from '../packages/asset-library/src'
import { applyPatch, type RoomView, type Patch } from '../packages/networking/src'

export async function until(check: () => boolean) {
  const start = Date.now()
  while (!check()) {
    if (Date.now() - start > 5000) throw Error('Table did not synchronize')
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
}
export async function tablePlayers(
  endpoint: string,
  rooms: Room[],
  title: 'gale' | 'noughts' | 'chess' | GameDefinition,
) {
  async function attach(join: Promise<Room>) {
    const room = await join
    rooms.push(room)
    let view: RoomView,
      token = ''
    const errors: string[] = []
    room.onMessage('view', (v: RoomView) => {
      view = v
      if (v.seatKey) token = v.seatKey
    })
    room.onMessage('patch', (p: Patch) => {
      view = { ...view, game: applyPatch(view.game, p)! }
    })
    room.onMessage('rejected', (s: string) => errors.push(s))
    room.onMessage('*', () => {})
    await until(() => !!view)
    return {
      room,
      view: () => view,
      token,
      errors,
      vote: (ready = true, revision = view.game.revision) =>
        room.send('rematch', { ready, revision }),
    }
  }
  const client = () => new Client(endpoint)
  const a = await attach(
    client().create('table', {
      salon: 'Test',
      definition: typeof title === 'string' ? edition(title, 2) : title,
      patches: true,
      profile: { name: 'Nova', animal: 'fox' },
    }),
  )
  const id = a.room.roomId
  const b = await attach(
    client().joinById(id, { patches: true, profile: { name: 'Orion', animal: 'fox' } }),
  )
  const observer = await attach(client().joinById(id, { spectate: true, patches: true }))
  async function play(cells: number[] = []) {
    for (let turn = 0; turn < 500; turn++) {
      const { active, revision, winner } = a.view().game
      if (winner !== null) return
      const p = [a, b][active]
      const choices = p.view().game.match!.choices
      const call = choices.findIndex((c) => c.label === 'Rafale !')
      const index =
        title === 'gale' ? Math.max(0, call) : choices.findIndex((c) => c.cell === cells[turn])
      if (!choices[index]) throw Error('No legal move')
      await new Promise((resolve) => setTimeout(resolve, 65))
      p.room.send('intent', { revision, action: { type: 'choose', index } })
      await until(() => [a, b, observer].every((p) => p.view().game.revision === revision + 1))
    }
    throw Error('Game did not end')
  }
  return { a, b, observer, id, play }
}

// Stop on a real unannounced card without assuming anything about the server's shuffle.
export async function missedCall(table: Awaited<ReturnType<typeof tablePlayers>>) {
  const { a, b, observer } = table
  for (let i = 0; i < 350; i++) {
    const { match, active, revision } = a.view().game
    const target = match?.classic?.exposed
    if (target !== undefined) return target
    const player = [a, b][active]
    await new Promise((resolve) => setTimeout(resolve, 65))
    player.room.send('intent', { revision, action: { type: 'choose', index: 0 } })
    await until(() => [a, b, observer].every((p) => p.view().game.revision === revision + 1))
  }
  throw Error('No player reached a final card')
}
