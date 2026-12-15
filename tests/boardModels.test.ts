import { Client, type Room } from 'colyseus.js'
import { createServer } from '../apps/multiplayer/src/server'
import { tablePlayers, until } from './tablePlayers'
import type { RoomView } from '../packages/networking/src'
import { expect, it } from 'vitest'
import { astraKit, blank, entity, miniature, refit } from '../packages/asset-library/src'
import { builder, attachBooks, saveModel, placeSavedModel, useEditor } from '../packages/editor/src'
import { fromJSON, ModelPreset, parseProject, type Entity } from '../packages/game-schema/src'
import { start, startMatch, scenery, project } from '../packages/engine/src'
import { cell, nearest, gridDistance } from '../packages/shared/src'

it('captures independent sizes, imported geometry, texture and classic stats without scene links', () => {
  const e = entity('cube', [1, 3, 2])
  const c = e.components
  c.Mesh.triangles = [0, 0, 0, 1, 0, 0, 0, 1, 0]
  c.Mesh.texture = 'A'.repeat(87382) + '=='
  c.Transform.scale = [1.6, 2, 0.75]
  c.CustomProperties = { bfStackOn: 'prior', bfGroup: 'old', bfScatter: 'old', magic: 92 }
  c.Ownership = 1
  c.Unit = { health: 17, steps: 4, range: 3, power: 5, threshold: 2 }
  const one = saveModel('Scout', e)
  c.Unit.health = 2
  c.Transform.scale[0] = 3
  const two = saveModel('Healer', e)
  const d = blank()
  const a = placeSavedModel(d, JSON.parse(JSON.stringify(one)), 0)
  const b = placeSavedModel(d, two, 1)
  expect(parseProject(d).entities).toHaveLength(2)
  expect(a.id).not.toBe(b.id)
  expect(a.components.Mesh).toEqual(c.Mesh)
  expect(a.components.Transform.scale).toEqual([1.6, 2, 0.75])
  expect(a.components.Transform.position).not.toEqual(b.components.Transform.position)
  expect(a.components.Ownership).toBe(0)
  expect(a.components.Unit?.health).toBe(17)
  expect(b.components.Unit?.health).toBe(2)
  expect(a.components.CustomProperties).toEqual({ magic: 92 })
  a.components.Mesh.triangles![0] = 0.2
  expect(one.object!.components.Mesh.triangles![0]).toBe(0)
  expect(
    ModelPreset.safeParse({ ...two, profile: miniature('xyz', 'Other', 'wizard') }).success,
  ).toBe(false)
})

it('transfers a custom army profile and keywords without overwriting previous copies', () => {
  const p = miniature('scout', 'Leader', 'wizard')
  Object.assign(p, { health: 16, speed: 12, scale: 1.8, tags: ['Valor'], surfaces: ['Frost'] })
  p.gear[0].damage = 5
  const d = attachBooks(blank(), 'wargame')
  const saved = saveModel('Guard', undefined, p)
  const a = placeSavedModel(d, saved, 1)
  const b = placeSavedModel(d, saved, 0)
  const book = d.settings.astra!
  expect(a.components.Astra?.profile).toBe(b.components.Astra?.profile)
  expect(a.components.Transform.scale).toEqual([1.8, 1.8, 1.8])
  expect(a.components.Unit?.health).toBe(16)
  expect(book.keywords).toEqual(expect.arrayContaining(['Valor', 'Frost']))
  const original = book.army.profiles.find((q) => q.id === a.components.Astra?.profile)!
  original.health = 2
  const c = placeSavedModel(d, saved, 0)
  expect(c.components.Astra?.profile).not.toBe(original.id)
  expect(book.army.profiles.at(-1)?.gear[0].damage).toBe(5)
  expect(c.components.Unit?.health).toBe(16)
  expect(parseProject(d).entities).toHaveLength(3)
})

it('keeps imported layouts and nonuniform transforms through tactical refits', () => {
  const source = blank()
  const e = entity('cube')
  e.components.Transform.scale = [2, 1.5, 0.65]
  e.components.Mesh.triangles = [0, 0, 0, 1, 0, 0, 0, 1, 0]
  e.components.Ownership = 0
  source.entities.push(e)
  const d = attachBooks(source, 'skirmish')
  const profile = d.settings.astra!.army.profiles.find(
    (p) => p.id === d.entities[0].components.Astra?.profile,
  )!
  profile.health = 21
  refit(d)
  const snapshot = saveModel('Golem', d.entities[0], profile)
  const dest = attachBooks(blank(), 'wargame')
  const placed = placeSavedModel(dest, snapshot, 1)
  refit(dest)
  expect(placed.components.Transform.scale).toEqual(e.components.Transform.scale)
  expect(placed.components.Mesh).toEqual(e.components.Mesh)
  expect(placed.components.Unit?.health).toBe(21)
  expect(parseProject(dest).entities[0].components.Ownership).toBe(1)
})

function forest() {
  const d = blank()
  d.board.grid = 'square'
  const tree = entity('tree', cell(d.board, 0, 0))
  tree.id = 'fir'
  d.entities.push(tree)
  d.settings.scenery = {
    seed: 42,
    rules: [{ id: tree.id, count: 7, spacing: 2, frequency: 100, maxHeight: 0 }],
    bounds: { fir: { min: [-0.25, 0, -0.25], max: [0.25, 1, 0.25] } },
  }
  d.board.terrain['1,1'] = { height: 2, color: '#fffefe' }
  return d
}
const positions = (entities: Entity[]) => entities.map((e) => e.components.Transform.position)
it('rolls seeded boards without accumulating preview copies, respects height, gaps and paths', () => {
  const d = forest()
  d.settings.path = [cell(d.board, 4, 4)]
  const preview = scenery.scatterObjects(
    d,
    d.settings.scenery!.rules,
    42,
    new Map(Object.entries(d.settings.scenery!.bounds)),
  )
  d.entities = preview.entities
  const original = JSON.stringify(d)
  const published = fromJSON(original)
  const game = start(published, 888)
  expect(start(published, 888)).toEqual(game)
  expect(positions(game.entities)).not.toEqual(positions(start(published, 889).entities))
  expect(positions(start(published, 42).entities)).toEqual(positions(preview.entities))
  expect(JSON.stringify(d)).toEqual(original)
  expect(game.entities).toHaveLength(8)
  for (const [x, y, z] of positions(game.entities)) {
    expect(y).toBe(0)
    expect([x, y, z]).not.toEqual(d.settings.path[0])
    for (const [a, , b] of positions(game.entities)) {
      if (a === x && b === z) continue
      expect(
        gridDistance(d.board, nearest(d.board, x, z), nearest(d.board, a, b)),
      ).toBeGreaterThanOrEqual(2)
    }
  }
  scenery.pin(d.entities[1])
  d.settings.scenery!.rules[0].frequency = 0
  expect(start(d, 52).entities.map((e) => e.id)).toEqual([d.entities[0].id, d.entities[1].id])
  delete d.settings.scenery
  expect(positions(start(d, 888).entities)).toEqual(positions(preview.entities))
})

it('uses the same saved rules in the local timeline and drops a deleted source', () => {
  const d = forest()
  const state = useEditor.getState()
  useEditor.setState({ doc: d, workspace: 'layout', game: undefined, preview: undefined })
  try {
    state.play(true)
    const first = useEditor.getState().game!
    state.seek(0)
    expect(useEditor.getState().game).toEqual(first)
    state.play(false)
    state.edit('Remove', (draft) => {
      draft.entities = []
    })
    expect(useEditor.getState().doc.settings.scenery).toBeUndefined()
  } finally {
    useEditor.setState(state, true)
  }
})

it('preserves player deployment and manual pieces when both generators run', () => {
  const d = astraKit('skirmish')
  const a = d.settings.astra!
  const field = a.field
  field.reroll = true
  field.starts = d.players.map((_, i) =>
    d.entities.filter((e) => e.components.Ownership === i).map((e) => e.components.Astra!.at),
  )
  const tree = d.entities.find((e) => e.components.Astra?.profile === 'tree')!
  d.settings.scenery = forest().settings.scenery
  const plan = d.settings.scenery!
  plan.rules[0].id = tree.id
  plan.bounds = { [tree.id]: plan.bounds.fir }
  const book = builder.extract(d, 'field')
  const target = structuredClone(d)
  delete target.settings.scenery
  const imported = builder.importBook(target, book)
  expect(imported.settings.scenery).toEqual(d.settings.scenery)
  for (let i = 1; i <= 10; i++) {
    const s = start(imported, i)
    expect(s.astra!.deployment?.roster.length).toBeGreaterThan(0)
    expect(s.entities.some((e) => e.components.Astra?.generated)).toBe(true)
    expect(s.entities.some((e) => e.components.CustomProperties?.bfScatter === tree.id)).toBe(true)
    for (const e of s.entities) expect(field.starts.flat()).not.toContain(e.components.Astra?.at)
    expect(project(s, 0).astra?.books.field.seed).toBe(field.seed)
  }
})

it('sends the same rolled layout to players, an observer and a returning seat', async () => {
  const server = createServer()
  const rooms: Room[] = []
  const endpoint = 'ws://127.0.0.1:26888'
  await server.listen(26888, '127.0.0.1')
  try {
    const { a, b, observer, id } = await tablePlayers(endpoint, rooms, forest())
    const layout = positions(a.view().game.entities)
    expect(layout).toHaveLength(8)
    for (const p of [b, observer]) expect(positions(p.view().game.entities)).toEqual(layout)
    const token = b.token
    await b.room.leave()
    rooms.splice(rooms.indexOf(b.room), 1)
    await until(() => a.view().connected === 1)
    const reconnect = await new Client(endpoint).joinById(id, { token })
    rooms.push(reconnect)
    let view: RoomView | undefined
    reconnect.onMessage('view', (snapshot: RoomView) => {
      view = snapshot
    })
    reconnect.onMessage('*', () => {})
    await until(() => !!view)
    expect(positions(view!.game.entities)).toEqual(layout)
  } finally {
    await Promise.allSettled(rooms.map((r) => r.leave()))
    await server.gracefullyShutdown(false)
  }
}, 30000)

it('rerolls an identical rematch, keeps its replay seed and bounds retries on a fixed outcome', () => {
  const d = forest()
  const first = start(d, 101)
  const seeds = [101, 102]
  const match = startMatch(d, () => seeds.shift()!, first)
  expect(match.seed).toBe(102)
  expect(match.game).toEqual(start(d, 102))
  d.settings.scenery!.rules[0].frequency = 0
  let attempts = 0
  const noRoom = startMatch(d, () => ++attempts, start(d, 52))
  expect(noRoom.game.entities).toHaveLength(1)
  expect(attempts).toBe(4)
})
