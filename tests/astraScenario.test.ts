import { expect, it } from 'vitest'
import { astraKit, beaconRun, refit, zone } from '../packages/asset-library/src'
import { builder } from '../packages/editor/src'
import { act, astra as A, decide, project, start } from '../packages/engine/src'
import { parseProject, type AstraAction, type GameState } from '../packages/game-schema/src'
import { applyPatch, difference } from '../packages/networking/src'

function game() {
  const d = astraKit('wargame')
  d.entities = d.entities.filter(A.live)
  return { d, a: d.settings.astra! }
}
const goal = (cells: number[], points = 2) => ({
  ...zone('Signal', '#ffee44', cells),
  objective: { mode: 'exclusive' as const, points },
})
const ability = (s: GameState, idx = 1): AstraAction => ({
  type: 'astra',
  id: 'scout-0',
  revision: s.revision,
  group: 'squad',
  kind: 'ability',
  ability: idx,
})

it('round-trips an Army Book with subgroups, tags and relative offsets across odd and even rows', () => {
  const { d, a } = game()
  const template = builder.captureFormation(d, d.entities[0], 'squad')
  template.tags = ['Mist']
  a.army.formations = [template]
  const second = builder.importBook(
    game().d,
    JSON.parse(JSON.stringify(builder.extract(d, 'army'))),
  )
  const copy = second.settings.astra!.army.formations![0]
  copy.name = 'Transfer'
  expect(template.name).toBe('I')
  for (const n of [37, 48]) {
    const placed = builder.deployFormation(second, copy, n, 0)
    const group = placed.doc.entities.slice(-3)
    expect(group.map((e) => A.piece(e).unit)).toEqual(['A 2', 'A 2', 'B 2'])
    expect(group.every((e) => A.piece(e).squad === 'I 2')).toBe(true)
    expect(group.every((e) => A.tagged(A.profile(a, e), e, 'Mist'))).toBe(true)
    expect(
      builder.captureFormation(placed.doc, group[0], 'squad').members.map((m) => [m.q, m.r]),
    ).toEqual(template.members.map((m) => [m.q, m.r]))
    expect(start(placed.doc).entities).toHaveLength(9)
  }
  expect(second.entities).toHaveLength(6)
})
it('rotates around the lead, rejects a blocked follower atomically and validates imported references', () => {
  const { d, a } = game()
  const row = a.army.formations![0]
  for (let i = 0; i < 6; i++) {
    const points = builder.formationCells(d.board, row, 49, i)
    expect(points[0]).toBe(49)
    expect(A.count(d.board, points[0], points[1])).toBe(2)
  }
  expect(() => builder.deployFormation(d, row, 1, 1)).toThrow(/edge/)
  const saved = structuredClone(d)
  A.piece(d.entities[1]).at = 27
  refit(d)
  expect(() => builder.deployFormation(d, row, 49, 0)).toThrow(/Occupied/)
  expect(d.entities).toHaveLength(6)
  row.members[1].profile = 'missing'
  expect(() => builder.importBook(saved, builder.extract(d, 'army'))).toThrow(/missing/)
})
it('awards a public objective once per round to a non-active winner and keeps patches in sync', () => {
  const { d, a } = game()
  a.field.zones = [goal([45])]
  a.rules.goal = 2
  const s = start(d),
    t = act(d, s, { type: 'end' })
  expect(t.players[0].points).toBe(0)
  const result = act(d, t, { type: 'end' })
  expect(result.winner).toBe(0)
  expect(result.players.map((p) => p.points)).toEqual([2, 0])
  expect(result.events[0].trace).toEqual(['Signal · Joueur 1 +2'])
  const p = project(t, -1),
    q = project(result, -1)
  expect(applyPatch(p, difference(p, q))).toEqual(q)
  expect(() => act(d, result, { type: 'end' })).toThrow()
})
it('distinguishes exclusive control, majority and ties, with no concealed contest or score leak', () => {
  const { d, a } = game()
  a.field.zones = [goal([45, 23, 53])]
  const check = () => {
    const s = start(d),
      obj = s.astra!.books.field.zones[0]
    for (const i of [-1, 0, 1]) expect(A.control(project(s, i), obj)).toEqual(A.control(s, obj))
    return A.control(s, obj)
  }
  expect(check().state).toBe('contested')
  a.field.zones[0].objective!.mode = 'majority'
  expect(check().seat).toBe(0)
  a.field.zones.push({ ...zone('Grove', '#008800', [45]), tags: ['Forest'] })
  expect(check().state).toBe('contested')
  a.field.zones[0].cells = [45, 53]
  expect(check().seat).toBe(1)
  a.field.zones[0].cells = [45]
  expect(check().state).toBe('vacant')
})
it('shares control and combines points for allies even when the first seat is eliminated', () => {
  const { d, a } = game()
  d.players.push({ ...d.players[0], name: 'Ember', team: 'Sun' })
  d.players[0].team = 'Sun'
  d.entities[1].components.Ownership = 2
  a.field.zones = [goal([45, 23])]
  a.rules.goal = 3
  let s = start(d)
  expect(A.control(s, a.field.zones[0]).seat).toBe(0)
  for (const e of s.entities) if (e.components.Ownership === 0) e.components.Unit!.health = 0
  s.players[0].points = 1
  for (let i = 0; i < 3; i++) s = act(d, s, { type: 'end' })
  expect(s.winner).toBe(2)
  expect(s.players.map((p) => p.points)).toEqual([1, 0, 2])
})
it('consumes a named ability once per eligible miniature, not again on phase reset or retry', () => {
  const { d, a } = game()
  const phase = a.rules.phases[0]
  phase.ability = 2
  a.rules.phases.push({ ...phase, name: 'Second' })
  a.rules.rules.push({
    ...a.rules.rules[0],
    when: 'ability',
    where: '',
    name: 'Light',
    effect: 'inspire',
    duration: 1,
  })
  const s = start(d)
  expect(() => act(d, s, ability(s, 0))).toThrow()
  const used = act(d, s, ability(s))
  expect(used.astra!.stats['scout-0']).toMatchObject({ individual: 2, squad: 2, abilities: [1] })
  expect(used.astra!.stats['mystic-0'].individual).toBe(0)
  expect(() => act(d, used, ability(s))).toThrow()
  const fresh = act(d, used, { type: 'phase' })
  expect(A.abilityPlan(d.board, fresh, fresh.entities[0], 'squad', 1).map((v) => v.reason)).toEqual(
    ['Already used', 'Profile', 'Profile'],
  )
  expect(() => act(d, fresh, ability(fresh))).toThrow()
  const next = act(d, act(d, fresh, { type: 'end' }), { type: 'end' })
  expect(act(d, next, ability(next)).astra!.stats['scout-0'].status[0].name).toBe('Light')
})
it('gates an ability by phase, area, cost and health without consuming an invalid attempt', () => {
  const { d, a } = game()
  a.rules.rules.push({
    ...a.rules.rules[0],
    when: 'ability',
    name: 'Rest',
    effect: 'heal',
    amount: 3,
  })
  a.field.zones = []
  expect(() => act(d, start(d), ability(start(d)))).toThrow()
  a.field.zones = [{ ...zone('Home', '#557755', [45]), tags: ['Forest'] }]
  a.rules.phases[0].ability = 0
  const s = start(d)
  s.entities[0].components.Unit!.health = 3
  expect(() => act(d, s, ability(s))).toThrow()
  s.astra!.books.rules.phases[0].ability = 1
  const next = act(d, s, ability(s))
  expect(next.entities[0].components.Unit!.health).toBe(5)
  expect(next.astra!.stats['scout-0'].individual).toBe(1)
  expect(project(next, 1).events).toHaveLength(0)
})
it('uses effective bases for optional edge range and keeps legacy maps centre-to-centre', () => {
  const { d, a } = game()
  delete a.army.formations
  const s = start(parseProject(d))
  const from = s.entities[0],
    to = s.entities[5]
  const distance = A.count(d.board, A.piece(from).at, A.piece(to).at)
  expect(A.rangeBetween(d.board, s, from, to)).toBe(distance)
  s.astra!.books.rules.fromBases = true
  expect(A.rangeBetween(d.board, s, from, to)).toBe(distance - 1)
  s.astra!.books.rules.distance = 'cm'
  const edges = A.rangeBetween(d.board, s, from, to)
  s.astra!.books.rules.fromBases = false
  expect(A.rangeBetween(d.board, s, from, to) - edges).toBeCloseTo(3 * (0.41 + 0.615))
})
it('rejects cyclic scenery supports when parsing a shared project', () => {
  const d = astraKit('skirmish')
  d.settings.astra!.army.profiles.find((p) => p.id === 'wall')!.support = true
  const walls = d.entities.filter((e) => A.piece(e).profile === 'wall')
  A.piece(walls[0]).support = walls[1].id
  A.piece(walls[1]).support = walls[0].id
  expect(() => parseProject(d)).toThrow(/cycle/)
})
it('finishes Beacon run using activations and objective scoring with a public winner', () => {
  const d = beaconRun()
  let s = start(d)
  const types = new Set<string>()
  while (s.winner === null && s.revision < 160) {
    const action = decide(
      { definition: d, state: s, level: 'hard', seat: s.active, budgetMs: 350 },
      () => 0.1,
    )!
    if (action.type === 'astra') types.add(action.kind)
    s = act(d, s, action)
  }
  expect(s.winner).not.toBeNull()
  expect(types.has('ability')).toBe(true)
  expect(s.players.some((p) => p.points > 0)).toBe(true)
  expect(A.victors(project(s, -1))).toEqual(A.victors(s))
}, 30000)
it('reports alliance wins and ties without crediting an arbitrary player', () => {
  const { d } = game()
  const s = start(d)
  s.players.push({ ...s.players[0], team: 'A' })
  s.players[0].team = 'A'
  s.winner = 2
  expect(A.victors(s)).toEqual([0, 2])
  s.winner = -1
  expect(A.victors(s)).toEqual([])
})
