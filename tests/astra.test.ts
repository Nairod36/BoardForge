import { it, expect, describe } from 'vitest'
import {
  astraKit,
  beaconRun,
  firstLight,
  placeAstra,
  refit,
  zone,
} from '../packages/asset-library/src'
import { act, astra as A, project, start } from '../packages/engine/src'
import {
  parseProject,
  fromJSON,
  gameDisplayName,
  type GameDefinition,
  type AstraAction,
  type GameState,
} from '../packages/game-schema/src'
import { difference, applyPatch } from '../packages/networking/src'
import { distances } from '../packages/shared/src'

it('keeps only the four game titles in new games and existing workshop drafts', () => {
  const games = [astraKit('skirmish'), astraKit('wargame'), beaconRun(), firstLight()]
  expect(games.map((g) => g.metadata.name)).toEqual([
    'Mist crossing',
    'Twin banners',
    'Beacon run',
    'First light',
  ])
  for (const d of games) {
    const old = structuredClone(d)
    old.metadata.name = 'Astra · ' + d.metadata.name
    expect(gameDisplayName(old.metadata.name)).toBe(d.metadata.name)
    expect(fromJSON(JSON.stringify(old))).toEqual(parseProject(d))
    expect(old.metadata.name).toBe('Astra · ' + d.metadata.name)
  }
  const d = firstLight()
  for (const name of ['Astra · Ma création', 'Les Îles d’Astral', 'Astra · First light II']) {
    d.metadata.name = name
    expect(parseProject(d).metadata.name).toBe(name)
    expect(gameDisplayName(name)).toBe(name)
  }
})
function empty() {
  const d = astraKit('skirmish'),
    a = d.settings.astra!
  d.entities = d.entities.filter((e) => A.piece(e).profile === 'scout')
  a.field.zones = []
  return {
    d,
    a,
    place: (id: string, n: number) =>
      placeAstra(d, a.army.profiles.find((p) => p.id === id)!, n, 0, id + n),
  }
}
const step = (dest: number, state: GameState, over: Partial<AstraAction> = {}): AstraAction => ({
  type: 'astra',
  id: 'scout-0',
  revision: state.revision,
  kind: 'move',
  group: 'individual',
  dest,
  ...over,
})
function test(d: GameDefinition) {
  refit(d)
  const s = start(parseProject(JSON.parse(JSON.stringify(d))))
  return { s, r: A.routes(d.board, s, s.entities[0]) }
}
describe('Astra · common ruler and navigation', () => {
  it('counts 0 then 1 on all six axes. Three cells can cost six points over five steps', () => {
    const { d, place, a } = empty(),
      b = d.board
    place('wall', 24)
    place('wall', 35)
    a.field.zones.push({ ...zone('Mud', '#665544', [13]), cost: 2 })
    const from = A.center(b, 45),
      adj = A.neighbours(b, 45)
    expect(adj).toHaveLength(6)
    for (const n of [45, ...adj])
      expect(distances(b, from, A.center(b, n)).steps).toBe(n === 45 ? 0 : 1)
    expect(distances(b, from, A.center(b, 13)).steps).toBe(3)
    const { s, r } = test(d)
    expect(r.map.get(13)).toMatchObject({ cost: 6, steps: 5 })
    expect(act(d, s, step(13, s)).events[0].routes).toEqual(r.map.get(13)?.positions)
    a.army.profiles[0].speed = 5
    const low = test(d)
    expect(low.r.errors.get(13)).toBe('Budget')
    expect(() => act(d, low.s, step(13, s))).toThrow()
  })
  it('follows the deck without stopping. A tall enough bridge can also carry traffic underneath', () => {
    const d = astraKit('skirmish'),
      { r, s } = test(d)
    expect(r.map.get(50)?.nodes).toContain(148)
    expect(r.errors.get(148)).toMatch(/stop/)
    expect(() => act(d, s, step(148, s))).toThrow()
    const p = d.settings.astra!.army.profiles.find((p) => p.role === 'bridge')!
    p.under = true
    p.clear = 1.6
    p.access = 'all'
    expect(test(d).r.errors.has(49)).toBe(false)
    p.clear = 1
    expect(test(d).r.errors.get(49)).toBe('Headroom')
  })
  it('tests actual footprint on a narrow route, using the same data as a projected client', () => {
    const { d, place, a } = empty()
    a.army.profiles.find((p) => p.role === 'wall')!.depth = 0.62
    for (const n of [36, 58]) {
      const wall = place('wall', n)
      wall.components.Astra!.span = 2
    }
    for (const scale of [1, 1.5]) {
      a.army.profiles[0].scale = scale
      const { r, s } = test(d)
      expect(r.map.has(47)).toBe(scale === 1)
      const view = project(s, 0)
      expect(A.routes(d.board, view, view.entities[0]).map.get(47)).toEqual(r.map.get(47))
    }
  })
  it('uses the staircase and the actual altitude of the hill', () => {
    const { d, place } = empty()
    place('stairs', 46)
    d.board.terrain['3,4'] = { height: 1.2, color: '#999999' }
    const { s, r } = test(d)
    expect(r.map.get(47)?.positions['scout-0'].map((p) => p[1])).toEqual([0, 0.6, 1.2])
    expect(act(d, s, step(47, s)).entities[0].components.Transform.position[1]).toBe(1.2)
  })
})
describe('Astra · phases, vision and interactions', () => {
  it('checks sight across elevated tiles in both directions only when required', () => {
    const { d, a } = empty()
    A.piece(d.entities[1]).at = 49
    d.board.terrain['3,4'] = { height: 2.5, color: '#888888' }
    refit(d)
    for (const block of [true, false]) {
      a.rules.blockSight = block
      const s = start(d)
      for (const seat of [0, 1])
        expect(A.volley(d.board, s, s.entities[seat], s.entities[1 - seat])[0].reason).toBe(
          block ? 'Line of sight' : '',
        )
    }
  })
  it('charges a door only once and recomputes routes', () => {
    const { d, place } = empty()
    place('gate', 46)
    const { r, s } = test(d)
    expect(r.map.has(46)).toBe(false)
    const open = step(46, s, { kind: 'open', target: 'gate46' })
    const next = act(d, s, open)
    expect(A.routes(d.board, next, next.entities[0]).map.get(46)?.cost).toBe(1)
    expect(next.astra!.stats['scout-0'].individual).toBe(1)
    expect(() => act(d, next, open)).toThrow()
    expect(() => act(d, next, { ...open, revision: 1 })).toThrow()
    expect(() =>
      act(d, s, {
        type: 'move',
        id: 'scout-0',
        position: A.center(d.board, 46),
      }),
    ).toThrow()
  })
  it('handles proximity once per crossing even with multiple affected steps', () => {
    const { d, a } = empty()
    a.field.zones = [{ ...zone('Aura', '#888888', [47]), radius: 1 }]
    const s = start(d),
      t = act(d, s, step(49, s))
    expect(t.events[0].trace).toEqual(['enter · Aura', 'pass · Aura', 'leave · Aura'])
  })
  it('redacts entities, effects and old traces on reconnect and in deltas', () => {
    const { d, a } = empty()
    a.field.zones = [{ ...zone('Trees', '#448822', [47]), tags: ['Forest'] }]
    const s = start(d),
      prior = act(d, s, step(46, s)),
      after = act(d, prior, step(47, prior))
    expect(project(after, 0).astra!.stats['scout-0'].status[0].kind).toBe('hide')
    for (const seat of [-1, 1]) {
      const before = project(prior, seat),
        afterReload = project(JSON.parse(JSON.stringify(after)), seat)
      expect(JSON.stringify(afterReload)).not.toContain('scout-0')
      expect(applyPatch(before, difference(before, afterReload))).toEqual(afterReload)
    }
    const back = act(d, act(d, after, { type: 'end' }), { type: 'end' })
    expect(project(act(d, back, step(48, back)), 1).entities).toHaveLength(2)
  })
  it('honors phase-specific collective caps', () => {
    const d = astraKit('wargame'),
      s = start(d),
      e = s.entities[0],
      p = s.astra!.books.rules.phases[0]
    s.astra!.stats[e.id].individual = 1
    s.astra!.stats[e.id].squad = p.squad
    expect(A.actionCost(s, e, 'individual', 'move').reason).toBe('')
    p.capSingles = true
    expect(A.actionCost(s, e, 'individual', 'move').reason).toMatch(/Squad/)
  })
  it('retains both dice pools and explains exclusions. Replaying an intention cannot reroll', () => {
    const d = astraKit('wargame')
    d.entities = d.entities.filter(A.live)
    A.piece(d.entities[3]).at = 49
    const { s } = test(d)
    const plan = A.volley(d.board, s, s.entities[0], s.entities[3], 'squad')
    expect(plan.map((x) => x.reason)).toEqual(['', '', 'Range'])
    const a = step(0, s, { kind: 'attack', group: 'squad', target: 'scout-1' })
    const result = act(d, s, a)
    expect(result.events[0].rolls?.map((x) => [x.values.length, x.sides])).toEqual([
      [2, 6],
      [1, 8],
    ])
    expect(() => act(d, result, a)).toThrow()
    expect(result).toEqual(act(d, s, a))
    expect(result.astra!.stats['titan-0'].individual).toBe(0)
  })
})
import { builder } from '../packages/editor/src'
import { loadModel, kitGeometry } from '../packages/renderer/src/kits'
describe('Astra · construction', () => {
  it('remaps zones, free scenery and miniatures when resizing or importing a wider board', () => {
    const d = astraKit('skirmish')
    const before = structuredClone(d)
    builder.resize(d, { cols: 14, rows: 11 })
    expect(A.piece(d.entities[0]).at).toBe(57)
    expect(d.settings.astra!.field.zones[0].cells).toEqual([32, 33, 46])
    const pine = d.entities.find((e) => e.id === 'pine26')!
    const [x, , z] = A.center(d.board, 32)
    expect(pine.components.Transform.position[0] - x).toBeCloseTo(0.27)
    expect(pine.components.Transform.position[2] - z).toBeCloseTo(-0.36)
    const copy = builder.importBook(before, builder.extract(d, 'field'))
    expect(A.piece(copy.entities[0]).at).toBe(57)
    expect(() => builder.resize(d, { cols: 3 })).toThrow(/Outside board/)
    expect(d.board.cols).toBe(14)
    builder.resize(d, { cols: 11, rows: 9 })
    expect(A.piece(d.entities[0]).at).toBe(45)
    expect(d.settings.astra!.field.zones).toEqual(before.settings.astra!.field.zones)
  })
  it('assembles the real Dungeon barrier mesh around its endpoints after rotation', async () => {
    const { d, a } = empty()
    const p = a.army.profiles.find((p) => p.id === 'barrier')!
    const mesh = kitGeometry(await loadModel(p.model), '#ffffff')
    mesh.computeBoundingBox()
    const x = mesh.boundingBox!.max.x
    expect(mesh.boundingBox!.min.x).toBeCloseTo(-0.5)
    expect(x).toBeCloseTo(0.5)
    const run = builder.wallLine(d, p, [-2, 0, -3], [0.4, 0, 1], true)
    expect(run.length).toBe(4)
    const edge = (i: number, side: number) => {
      const t = run[i].components.Transform,
        angle = (t.rotation[1] * Math.PI) / 180
      return [
        t.position[0] + side * x * t.scale[0] * Math.cos(angle),
        t.position[2] - side * x * t.scale[0] * Math.sin(angle),
      ]
    }
    for (let i = 1; i < run.length; i++)
      edge(i - 1, 1).forEach((v, k) => expect(v).toBeCloseTo(edge(i, -1)[k]))
    mesh.dispose()
  })
  it('snaps a run to the nearest end, repeats it and stretches a selected segment in place', () => {
    const { d, a } = empty()
    const p = a.army.profiles.find((q) => q.id === 'barrier')!
    const [first] = builder.wallLine(d, p, [-2, 0, 0], [-1, 0, 0], true, true)
    const join = builder.anchors(d.board, first, p)[1]
    const [second] = builder.wallLine(d, p, [join[0] + 0.12, 0, 0.08], [1, 0, 0], true, true)
    const anchors = () => builder.anchors(d.board, second, p)
    expect(anchors()[0][0]).toBeCloseTo(join[0])
    expect(anchors()[0][2]).toBeCloseTo(join[2])
    const n = d.entities.length
    const original = second.id
    A.piece(second).generated = true
    builder.extendSegment(d, original, 1, [2, 0, 0], true, true)
    expect(d.entities).toHaveLength(n)
    expect(second.id).toBe(original)
    expect(A.piece(second).generated).toBe(false)
    expect(anchors()[0][0]).toBeCloseTo(join[0])
    expect(anchors()[1][0]).toBeCloseTo(2)
    const repeated = builder.extendSegment(d, original, 1, [4, 0, 0], true, false)
    expect(repeated.length).toBeGreaterThan(0)
    expect(d.entities.length).toBe(n + repeated.length)
    expect(builder.anchors(d.board, repeated[0], p)[0][0]).toBeCloseTo(2)
    expect(() => parseProject(d)).not.toThrow()
  })
  it('keeps a generated support under a hand placed model when the next seed is applied', () => {
    const { d, a } = empty()
    const p = a.army.profiles.find((q) => q.id === 'wall')!
    p.support = true
    const base = placeAstra(d, p, 58),
      top = placeAstra(d, p, 58)
    A.piece(base).generated = true
    A.piece(top).support = base.id
    refit(d)
    expect(top.components.Transform.position[1]).toBeGreaterThan(
      base.components.Transform.position[1],
    )
    const next = builder.generate(d, 123).doc
    expect(next.entities.find((q) => q.id === base.id)?.components.Astra?.generated).toBe(false)
    expect(next.entities.find((q) => q.id === top.id)?.components.Astra?.support).toBe(base.id)
    expect(A.piece(base).generated).toBe(true)
    expect(() => parseProject(next)).not.toThrow()
  })
  it('copies complete Army Books without shared references and flags unresolved scenery', () => {
    const a = astraKit('wargame'),
      b = astraKit('skirmish')
    a.settings.astra!.army.profiles[0].scale = 1.5
    const book = builder.extract(a, 'army'),
      copy = builder.importBook(b, book)
    expect(copy.settings.astra!.army).toEqual(a.settings.astra!.army)
    copy.settings.astra!.army.profiles[0].tags.push('Heavy')
    expect(a.settings.astra!.army.profiles[0].tags).toEqual(['Scout'])
    expect(b.settings.astra!.army.profiles[0].scale).toBe(1)
    expect(() =>
      builder.importBook(b, {
        ...book,
        content: {
          ...a.settings.astra!.army,
          profiles: a.settings.astra!.army.profiles.filter((p) => p.id !== 'wall'),
        },
      }),
    ).toThrow(/wall/)
    for (const k of ['rules', 'field'] as const)
      expect(builder.importBook(b, builder.extract(a, k)).settings.astra![k]).toEqual(
        a.settings.astra![k],
      )
  })
  it('seeds generation reproducibly, spaces objects and reports unmet constraints', () => {
    const d = astraKit('wargame')
    d.settings.astra!.field.generation[0].frequency = 100
    const first = builder.generate(d, 56)
    expect(first).toEqual(builder.generate(d, 56))
    expect(first.report).toEqual([])
    const objects = first.doc.entities.filter((e) => A.piece(e).generated)
    expect(objects.length).toBe(3)
    for (const x of objects)
      for (const y of first.doc.entities)
        if (x !== y)
          expect(A.count(d.board, A.piece(x).at, A.piece(y).at)).toBeGreaterThanOrEqual(3)
    d.settings.astra!.field.generation[0].spacing = 24
    expect(builder.generate(d, 56).report).toHaveLength(1)
  })
  it('keeps the group together and stops a follower crossing a solid obstacle', () => {
    const d = astraKit('wargame')
    const check = () => {
      const s = start(d)
      return A.routes(d.board, s, s.entities[0], 'unit')
    }
    expect(check().map.get(46)?.positions['mystic-0']).toHaveLength(2)
    placeAstra(d, d.settings.astra!.army.profiles.find((p) => p.id === 'wall')!, 24)
    expect(check().map.has(46)).toBe(false)
  })
  it('paints a graded hill without moving a piece to the wrong elevation', () => {
    const { d } = empty()
    builder.terrain(d, [45], 'hill', 1, 4)
    expect(A.center(d.board, 47)[1]).toBe(0.5)
    expect(d.entities[0].components.Transform.position[1]).toBe(1)
    expect(A.center(d.board, 48)[1]).toBe(0.25)
    expect(A.center(d.board, 49)[1]).toBe(0)
    builder.terrain(d, [45], 'hill', 2, 6)
    expect(A.center(d.board, 48)[1]).toBe(1)
    expect(A.center(d.board, 50)[1]).toBeCloseTo(1 / 3)
    expect(A.center(d.board, 51)[1]).toBe(0)
  })
})
import { decide } from '../packages/engine/src'
it('disallows deployments rejected by a zone even for a raw multiplayer definition', () => {
  const { d, a } = empty()
  a.field.zones = [{ ...zone('Blue only', '#0000ff', [45]), deny: ['deploy'], seat: 0 }]
  expect(builder.deployment(d)[0]).toContain('Blue only')
  expect(() => start(d)).toThrow(/Blue only/)
})
it('applies a timed status, then clears it on turn end, with an independent phase budget', () => {
  const { d, a } = empty()
  a.rules.phases.push({ ...a.rules.phases[0], name: 'Second', move: 0 })
  a.field.zones.push({ ...zone('Well', '#22ffff', [46]), tags: ['Mist'] })
  a.rules.rules.push({
    ...a.rules.rules[0],
    where: 'Mist',
    effect: 'inspire',
    duration: 1,
    name: 'Spark',
  })
  const s = start(d),
    next = act(d, s, step(46, s))
  expect(next.astra!.stats['scout-0'].status[0].kind).toBe('inspire')
  const phase = act(d, next, { type: 'phase' })
  expect(phase.astra!.stats['scout-0'].individual).toBe(0)
  expect(() => act(d, phase, step(47, phase))).toThrow()
  expect(act(d, phase, { type: 'end' }).astra!.stats['scout-0'].status).toEqual([])
})
for (const mode of ['skirmish', 'wargame'] as const)
  it(
    mode + ' is playable from the default deployment through the result',
    () => {
      const d = astraKit(mode)
      let s = start(d),
        actions = 0,
        shots = 0
      while (s.winner === null && actions++ < 160) {
        const a = decide(
          {
            definition: d,
            state: s,
            level: 'hard',
            seat: s.active,
            budgetMs: 350,
          },
          () => 0.2,
        )!
        if (a.type === 'astra' && a.kind === 'attack') shots++
        s = act(d, s, a)
      }
      expect(shots).toBeGreaterThan(0)
      expect(s.winner).not.toBeNull()
    },
    30000,
  )

it('keeps direct movement by default and charges the chosen detour once', () => {
  const { d, a } = empty()
  const { s, r } = test(d)
  const via = A.neighbours(d.board, 45).find(
    (n) => n !== 46 && A.neighbours(d.board, n).includes(46),
  )!
  const plan = A.routes(d.board, s, s.entities[0], 'individual', false, [via])
  expect(r.map.get(46)?.nodes).toEqual([45, 46])
  expect(plan.map.get(46)?.nodes).toEqual([45, via, 46])
  expect(plan.map.get(46)?.cost).toBe(2)
  const next = act(d, s, step(46, s, { route: [via, 46] }))
  expect(next.events[0].routes).toEqual(plan.map.get(46)?.positions)
  expect(next.revision).toBe(s.revision + 1)
  for (const route of [[via], [1, 46], [via, 45, 46], [46, 46], [999, 46]])
    expect(() => act(d, s, step(46, s, { route }))).toThrow()
  a.army.profiles[0].speed = 1
  const low = test(d).s
  expect(() => act(d, low, step(46, low, { route: [via, 46] }))).toThrow(/Budget/)
  expect(act(d, low, step(46, low)).events[0].routes).toEqual(r.map.get(46)?.positions)
})
