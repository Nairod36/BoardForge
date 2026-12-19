import { describe, expect, it } from 'vitest'
import { astraKit, blank, entity, island, refit } from '../packages/asset-library/src'
import {
  assignSide,
  attachBooks,
  bookConflicts,
  builder,
  syncLayout,
  useEditor,
} from '../packages/editor/src'
import { fromJSON, applyStatDefaults, bookStatistics, Astra } from '../packages/game-schema/src'
import { start } from '../packages/engine/src'
import { cell } from '../packages/shared/src'

describe('one project for the 3D scene and the books', () => {
  it('keeps the current board rather than loading a scenario, even on a tiny map', () => {
    const d = blank()
    d.board.cols = 2
    d.board.rows = 2
    d.board.grid = 'square'
    d.board.terrain = { '0,1': { height: 1.5, color: '#11ffaa' } }
    const before = structuredClone(d)
    const result = attachBooks(d, 'wargame')
    expect(d).toEqual(before)
    expect(result.board).toEqual(before.board)
    expect(result.metadata).toEqual(before.metadata)
    expect(result.entities).toEqual([])
    expect(result.players).toEqual(d.players)
    expect(result.settings.astra?.field.zones).toEqual([])
    expect(result.settings.astra?.rules.language).toBeDefined()
    expect(builder.deployment(result)).toHaveLength(2)
    expect(fromJSON(JSON.stringify(result))).toEqual(result)
  })
  it('preserves the example scene, including free offsets, names, appearances, rolls and terrain after a rules edit', () => {
    const d = island()
    const doc = attachBooks(d, 'skirmish')
    doc.settings.astra!.rules.rounds = 10
    refit(doc)
    const reloaded = fromJSON(JSON.stringify(doc))
    expect(reloaded.board).toEqual(d.board)
    expect(reloaded.entities.length).toBe(d.entities.length)
    for (const [i, e] of d.entities.entries()) {
      expect(reloaded.entities[i]).toMatchObject(e)
      expect(reloaded.entities[i].components.Astra).toBeDefined()
    }
    expect(reloaded.entities.slice(0, 2).map((e) => e.components.Ownership)).toEqual([0, 1])
    expect(() => start(reloaded, reloaded.settings.seed, true)).not.toThrow()
  })
  it('keeps seats and existing unit stats, plays with the books and reuses saved rules', () => {
    const d = blank()
    d.entities = [entity('knight', cell(d.board, 1, 1)), entity('wizard', cell(d.board, 8, 6))]
    d.entities[0].components.Ownership = 1
    d.entities[0].components.Unit = { steps: 3, health: 12, power: 2, range: 1, threshold: 3 }
    const doc = attachBooks(d, 'skirmish')
    expect(doc.entities.map((e) => e.components.Ownership)).toEqual([1, 0])
    const stats = doc.settings.astra!.army.profiles.find(
      (p) => p.id === doc.entities[0].components.Astra!.profile,
    )!
    expect(stats).toMatchObject({
      health: 12,
      speed: 3,
      gear: [{ threshold: 3, range: 1, damage: 2, dice: 1 }],
    })
    const rules = builder.extract(doc, 'rules')
    const replay = builder.importBook(doc, rules)
    expect(start(replay).astra).toBeDefined()
    expect(replay.entities.map((e) => e.id)).toEqual(d.entities.map((e) => e.id))
    assignSide(doc, d.entities[0].id, undefined)
    expect(doc.entities[0].components.Ownership).toBeUndefined()
    assignSide(doc, d.entities[0].id, 0)
    expect(doc.entities[0].components.Ownership).toBe(0)
  })
  it('never replaces existing game rules, private objects, tracks, cards or the chosen grid silently', () => {
    for (const kind of ['deck', 'card'] as const) {
      const d = blank()
      d.entities.push(entity(kind))
      const snapshot = structuredClone(d)
      expect(bookConflicts(d)[0].names).toEqual([d.entities[0].name])
      expect(() => attachBooks(d, 'skirmish')).toThrow()
      expect(d).toEqual(snapshot)
    }
    const d = blank()
    d.entities = [entity('pawn')]
    d.entities[0].components.Visibility = 'owner'
    expect(bookConflicts(d)[0].kind).toBe('private')
    d.entities = []
    d.settings.path = [[0, 0, 0]]
    expect(bookConflicts(d)[0].kind).toBe('path')
    d.settings.path = []
    d.settings.gameMaster = true
    expect(bookConflicts(d)[0].kind).toBe('rules')
    d.settings.gameMaster = false
    d.board.grid = 'none'
    d.settings.turns = false
    expect(() => attachBooks(d, 'skirmish')).toThrow()
    const next = attachBooks(d, 'skirmish', 'hex')
    expect(next.settings.turns).toBe(true)
    expect(next.board.grid).toBe('hex')
    expect(d.board.grid).toBe('none')
  })
  it('keeps deployment in sync on edits and undo, including a pre-existing template', () => {
    const doc = astraKit('wargame')
    const store = useEditor.getState
    store().load(doc)
    store().goTo('layout')
    store().add('tree', cell(doc.board, 2, 0))
    const tree = store().doc.entities.at(-1)!
    expect(tree.components.Astra?.at).toBe(2)
    store().edit('move', (d) => {
      d.entities.at(-1)!.components.Transform.position = cell(d.board, 5, 0)
    })
    expect(store().doc.entities.at(-1)!.components.Astra?.at).toBe(5)
    store().goTo('rules')
    store().undo()
    expect(store().doc.entities.at(-1)!.components.Astra?.at).toBe(2)
    store().undo()
    expect(store().doc).toEqual(doc)
    store().load(blank())
    expect(store().workspace).toBe('layout')
  })
  it('keeps a custom model, rotates, resizes and remaps its cell without rebuilding the mesh', () => {
    const d = blank()
    d.entities = [entity('cube', cell(d.board, 4, 3))]
    d.entities[0].components.Mesh.triangles = [0, 0, 0, 1, 0, 0, 0, 1, 0]
    const before = attachBooks(d, 'wargame'),
      doc = structuredClone(before)
    const c = doc.entities[0].components
    c.Transform.rotation[1] = 87
    c.Transform.scale = [1.1, 1.4, 1.3]
    c.Transform.position = cell(d.board, 5, 3)
    syncLayout(before, doc)
    builder.resize(doc, { cols: 12 })
    expect(c.Astra!.at).toBe(41)
    expect(c.Transform.position).toEqual(cell(doc.board, 5, 3))
    expect(c.Transform.scale).toEqual([1.1, 1.4, 1.3])
    expect(c.Transform.rotation[1]).toBe(87)
    expect(c.Mesh).toEqual(d.entities[0].components.Mesh)
  })
})

it('keeps standalone edits and undo history out of the original project', async () => {
  const { beginAuthoring, endAuthoring } = await import('../packages/editor/src')
  const previous = useEditor.getState()
  try {
    beginAuthoring(attachBooks(blank(), 'wargame'), 'rules')
    const editor = useEditor.getState()
    expect(editor.workspace).toBe('rules')
    editor.edit('rule', (d) => {
      d.settings.astra!.rules.name = 'Other'
    })
    expect(useEditor.getState().doc.settings.astra!.rules.name).toBe('Other')
  } finally {
    endAuthoring()
  }
  expect(useEditor.getState().doc).toBe(previous.doc)
  expect(useEditor.getState().past).toBe(previous.past)
  expect(useEditor.getState().workspace).toBe(previous.workspace)
})

it('retains custom map models and zone keywords when an army is applied afterwards', () => {
  const source = blank()
  source.entities.push(entity('rock'))
  const map = attachBooks(source, 'wargame')
  const a = map.settings.astra!
  a.keywords.push('Crête')
  const profile = a.army.profiles.find((p) => p.id === map.entities[0].components.Astra!.profile)!
  profile.tags = ['Crête']
  const target = attachBooks(blank(), 'wargame')
  const composed = builder.importBook(target, builder.extract(map, 'field'))
  const result = builder.importBook(composed, builder.extract(target, 'army'))
  expect(result.settings.astra!.army.profiles.find((p) => p.id === profile.id)?.tags).toEqual([
    'Crête',
  ])
  expect(result.entities).toHaveLength(1)
})

it('saves a full arsenal, rule references, points and composition independently of the profile', () => {
  const doc = attachBooks(blank(), 'wargame')
  const a = doc.settings.astra!
  const p = a.army.profiles[0]
  p.members = 5
  p.points = 120
  a.rules.statNotes = { STA01: 'Par case', STA08: 'Portée du tir' }
  const spare = { ...p.gear[0], name: 'Arc', keyword: 'Archer', range: 9 }
  const id = builder.stock(a, spare)
  expect(() => builder.swapEquipment(a, p, 0, id)).toThrow()
  builder.toggleAlternative(a, p, 0, spare)
  const old = structuredClone(p.gear[0])
  builder.swapEquipment(a, p, 0, id)
  expect(p.gear[0]).toEqual(spare)
  const before = structuredClone(doc)
  const copy = builder.libraryCopy(doc, 'army')
  expect(doc).toEqual(before)
  const loaded = builder.importBook(
    attachBooks(blank(), 'wargame'),
    JSON.parse(JSON.stringify(copy)),
  ).settings.astra!
  expect(loaded.rules.statNotes).toEqual(a.rules.statNotes)
  const unit = loaded.army.profiles[0]
  expect(unit).toMatchObject({ points: 120, members: 5 })
  expect(loaded.army.arsenal?.map((v) => v.item)).toEqual(
    expect.arrayContaining(loaded.army.profiles.flatMap((v) => v.gear)),
  )
  builder.swapEquipment(loaded, unit, 0, unit.wargear![0].choices[0])
  expect(unit.gear[0]).toEqual(old)
  expect(loaded.army.arsenal!.find((v) => v.id === id)?.item).toEqual(spare)
})
it('rejects dangling alternatives, bad counts and negative costs, and reindexes slots after removal', () => {
  const doc = attachBooks(blank(), 'wargame')
  const a = doc.settings.astra!
  const p = a.army.profiles[0]
  const reserve = { ...p.gear[0], name: 'Bouclier' }
  builder.toggleAlternative(a, p, 1, reserve)
  builder.removeGear(a, p, 0)
  expect(p.wargear![0].slot).toBe(0)
  const read = () => fromJSON(JSON.stringify(doc))
  expect(read).not.toThrow()
  p.members = a.army.maxMembers + 1
  expect(read).toThrow()
  p.members = 1
  p.points = -1
  expect(read).toThrow()
  p.points = 0
  a.army.arsenal = []
  expect(read).toThrow()
})

it('starts with an empty reference, keeps legacy books and applies configured defaults only to fresh profiles', () => {
  const project = attachBooks(blank(), 'wargame')
  const a = project.settings.astra!
  expect(bookStatistics(a.rules)).toEqual([])
  const old = structuredClone(a.rules)
  delete old.statistics
  expect(bookStatistics(old)).toHaveLength(12)
  const original = structuredClone(a.army.profiles[0])
  a.keywords.push('ARM03', 'Pilote')
  a.rules.statistics = [
    { id: 'STA04', label: 'Résistance', short: 'R', initial: 10 },
    { id: 'STA02', initial: 3 },
    { id: 'STA08', initial: 22 },
    { id: 'STA11', initial: 2 },
  ]
  const copy = builder.importBook(
    attachBooks(blank(), 'wargame'),
    JSON.parse(JSON.stringify(builder.libraryCopy(project, 'rules'))),
  ).settings.astra!
  expect(copy.keywords).toEqual(expect.arrayContaining(['ARM03', 'Pilote']))
  expect(copy.rules.statistics).toEqual(a.rules.statistics)
  const fresh = applyStatDefaults(copy.rules, structuredClone(original))
  expect(fresh.health).toBe(10)
  expect(fresh.traits?.STA02).toBe(3)
  expect(fresh.gear[0]).toMatchObject({ range: 22, traits: { STA11: 2 } })
  expect(copy.army.profiles[0]).toEqual(original)
  copy.rules.statistics = []
  expect(bookStatistics(copy.rules)).toEqual([])
  expect(fresh.health).toBe(10)
})
it('validates the selected statistics and their default values', () => {
  const parse = (statistics: unknown) =>
    Astra.shape.rules.parse({
      ...attachBooks(blank(), 'wargame').settings.astra!.rules,
      statistics,
    })
  for (const invalid of [
    [{ id: 'STA01' }, { id: 'STA01' }],
    [{ id: 'STA88' }],
    [{ id: 'STA03', initial: 1 }],
    [{ id: 'STA04', initial: 31 }],
  ]) {
    expect(() => parse(invalid)).toThrow()
  }
})

it('isolates relief history per visit, preserving previous edits and redo outside relief', () => {
  const state = useEditor.getState,
    previous = state()
  try {
    state().load(blank())
    state().edit('title', (d) => {
      d.metadata.name = 'Before terrain'
    })
    const before = state().doc
    state().goTo('relief')
    expect(state().canUndo()).toBe(false)
    state().undo()
    expect(state().doc).toBe(before)
    state().edit('terrain', (d) => {
      d.board.tracks = [{ kind: 'wave', x: 0, z: 0, base: 1, radius: 1, width: 0.4, direction: 0 }]
    })
    const group = Symbol()
    for (const tint of ['#123456', '#112233'])
      state().edit(
        'tint',
        (d) => {
          d.board.tracks![0].tint = tint
        },
        group,
      )
    state().undo()
    expect(state().doc.board.tracks![0].tint).toBeUndefined()
    state().undo(true)
    expect(state().doc.board.tracks![0].tint).toBe('#112233')
    state().undo()
    state().undo()
    state().undo()
    expect(state().doc).toBe(before)
    expect(state().canUndo(true)).toBe(true)
    state().goTo('layout')
    state().goTo('relief')
    expect(state().canUndo(true)).toBe(false)
    state().undo(true)
    expect(state().doc).toBe(before)
    state().goTo('layout')
    state().undo(true)
    expect(state().doc.board.tracks?.length).toBe(1)
    state().undo()
    state().undo()
    expect(state().doc.metadata.name).not.toBe('Before terrain')
  } finally {
    useEditor.setState(previous, true)
  }
})
it('undoes an entire stroke, not each sample, and clears only the draft redo branch on new input', () => {
  const state = useEditor.getState,
    previous = state()
  try {
    state().goTo('relief')
    state().edit('height', (d) => {
      d.board.thickness = 0.66
    })
    const doc = state().doc
    useEditor.setState({ terrainDraft: { kind: 'path', past: [], current: [], future: [] } })
    state().commitStroke([[0, 0, 0]])
    state().commitStroke([
      [0, 0, 0],
      [1, 0, 1],
      [2, 0, 2],
    ])
    state().undo()
    expect(state().terrainDraft?.current).toEqual([[0, 0, 0]])
    state().undo(true)
    expect(state().terrainDraft?.current.length).toBe(3)
    state().undo()
    state().commitStroke([
      [0, 0, 0],
      [0, 0, 1],
    ])
    expect(state().canUndo(true)).toBe(false)
    state().undo()
    state().undo()
    state().undo()
    expect(state().terrainDraft?.current).toEqual([])
    expect(state().doc).toBe(doc)
  } finally {
    useEditor.setState(previous, true)
  }
})
