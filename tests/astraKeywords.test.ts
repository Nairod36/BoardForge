import { it, expect } from 'vitest'
import { astraKit, firstLight, refit, zone } from '../packages/asset-library/src'
import { act, start, project, astra as A, decide } from '../packages/engine/src'
import {
  parseProject,
  keywordRule,
  newKeywordBook,
  keywordNames,
  type GameState,
  type AstraAction,
  type KeywordRule,
} from '../packages/game-schema/src'
import { difference, applyPatch } from '../packages/networking/src'
import { builder } from '../packages/editor/src'
import catalog from '../apps/web/src/astra/lexicon.json'

function game() {
  const d = astraKit('wargame'),
    a = d.settings.astra!
  d.entities = d.entities.filter(A.live)
  A.piece(d.entities[3]).at = 49
  a.field.zones = []
  a.rules.language = newKeywordBook()
  const profile = a.army.profiles[0],
    item = profile.gear[0]
  refit(d)
  return { d, a, book: a.rules.language, profile, item }
}
const rule = (v: Record<string, unknown> = {}) =>
  keywordRule.parse({
    name: 'Pause',
    by: 'all',
    who: '',
    verb: 'EFF06',
    key: 'ACT01',
    priority: 1,
    enabled: true,
    conditions: [],
    except: [],
    ...v,
  })
const test = (key: string, on = 'self', op = 'yes', value = 1) => ({ key, on, op, value })
const action = (s: GameState, extra: Partial<AstraAction> = {}): AstraAction => ({
  type: 'astra',
  id: 'scout-0',
  group: 'individual',
  kind: 'move',
  dest: 46,
  revision: s.revision,
  ...extra,
})
const shot = (s: GameState) =>
  ({
    type: 'astra',
    id: 'scout-0',
    group: 'individual',
    kind: 'attack',
    target: 'scout-1',
    revision: s.revision,
  }) as const
const confirm = (s: GameState, id = 'mystic-1') =>
  ({ type: 'astra', id, group: 'individual', kind: 'allocate', revision: s.revision }) as const
it('keeps 138 unique bilingual references including the 86 marked Test v1', () => {
  expect(catalog.filter((v) => v.v1)).toHaveLength(86)
  expect(catalog).toHaveLength(138)
  expect(Object.keys(keywordNames)).toEqual(catalog.map((v) => v.id))
  for (const v of catalog)
    expect(keywordNames[v.id as keyof typeof keywordNames]).toEqual([v.fr, v.en])
})
it('keeps the keywords through a rule book export and rejects unknown verbs, references and invalid values', () => {
  const { d, a, book, item } = game()
  book.rules.push(rule({ conditions: [[test('@Scout')]] }))
  const copy = builder.importBook(game().d, JSON.parse(JSON.stringify(builder.extract(d, 'rules'))))
  expect(copy.settings.astra!.rules.language).toEqual(book)
  expect(() => rule({ verb: 'run' })).toThrow()
  expect(() => rule({ conditions: [[test('unknown')]] })).toThrow()
  item.traits = { ARM01: -1 }
  expect(() => parseProject(d)).toThrow()
  delete item.traits
  a.keywords = a.keywords.filter((t) => t !== 'Scout')
  expect(() => parseProject(d)).toThrow()
})
it('composes grouped AND, OR, target/source values and exceptions and explains denials', () => {
  const { d, book, item } = game()
  item.traits = { ARM03: 1 }
  book.rules.push(
    rule({
      name: 'Blocked',
      key: 'ACT05',
      conditions: [[test('ETA02')], [test('ARM03', 'source'), test('STA04', 'target', '>=', 5)]],
      except: [[test('PRO04')]],
    }),
  )
  const s = start(d),
    e = s.entities[0],
    t = s.entities[3]
  const volley = () => A.volley(d.board, s, e, t)[0]
  expect(volley().reason).toContain('Blocked')
  expect(() => act(d, s, shot(s))).toThrow('Blocked')
  A.piece(e).traits = { PRO04: 1 }
  expect(volley().reason).toBe('')
  delete A.piece(e).traits
  t.components.Unit!.health = 3
  expect(volley().reason).toBe('')
})
it('prefers a specific exception and denies on tied permission while solid remains absolute', () => {
  const { d, book, a } = game()
  book.rules.push(rule({ verb: 'EFF05' }), rule())
  let s = start(d)
  expect(A.routes(d.board, s, s.entities[0]).reason).toContain('Pause')
  book.rules.push(
    rule({ verb: 'EFF05', by: 'object', who: 'scout-0', priority: 0 }),
    rule({ verb: 'EFF05', key: 'DCL05' }),
  )
  a.field.zones.push({ ...zone('Rock', '#224466', [46]), traits: { TER01: 1 } })
  s = start(d)
  const plan = A.routes(d.board, s, s.entities[0])
  expect(plan.reason).toBe('')
  expect(plan.errors.get(46)).toContain('TER01')
})
it('keeps A BOUGÉ through phase changes, clears it next turn and limits repeated actions', () => {
  const { d, a, item } = game()
  a.rules.phases.push({ ...a.rules.phases[0], name: 'Second' })
  item.traits = { ARM03: 1, ARM01: 2 }
  item.range = 6
  let s = start(d)
  s = act(d, s, action(s))
  expect(A.routes(d.board, s, s.entities[0]).reason).toContain('ETA09')
  const details = () => A.volley(d.board, s, s.entities[0], s.entities[3])[0].detail!
  expect(details().bonus).toBe(-1)
  expect(details().dice).toBe(4)
  s = act(d, s, { type: 'phase' })
  expect(A.routes(d.board, s, s.entities[0]).reason).toBe('')
  expect(details().bonus).toBe(-1)
  s = act(d, act(d, s, { type: 'end' }), { type: 'end' })
  expect(details().bonus).toBe(0)
})
it('uses a keyword granted on entry in another rule until its own expiry', () => {
  const { d, a, book } = game()
  a.keywords.push('Amber')
  a.field.zones.push(zone('Signal', '#776644', [46]))
  book.rules.push(
    rule({ verb: 'EFF01', key: '@Amber', value: 1, at: 'DCL05', to: 'self', lifetime: 'turn' }),
    rule({ key: 'ACT05', conditions: [[test('@Amber')]] }),
  )
  let s = start(d)
  s = act(d, s, action(s))
  expect(A.volley(d.board, s, s.entities[0], s.entities[3])[0].reason).toContain('Pause')
  s = act(d, act(d, s, { type: 'end' }), { type: 'end' })
  expect(A.fact({ s, self: s.entities[0] }, '@Amber')).toBe(0)
})
it('distinguishes pass from end, charges the maximum cost and enforces tight passages', () => {
  const { d, a, profile } = game()
  a.field.zones.push({ ...zone('Path', '#224466', [46]), traits: { TER06: 1, TER05: 3, TER07: 1 } })
  profile.traits = { PRO06: 2 }
  let s = start(d)
  expect(A.routes(d.board, s, s.entities[0]).errors.get(46)).toContain('TER07')
  A.piece(s.entities[0]).traits = { PRO06: 1 }
  const plan = A.routes(d.board, s, s.entities[0])
  expect(plan.errors.get(46)).toContain('TER06')
  expect(plan.map.get(46)?.cost).toBe(3)
  A.piece(s.entities[0]).traits = { PRO04: 1 }
  const fly = A.routes(d.board, s, s.entities[0])
  expect(fly.map.get(46)?.cost).toBe(1)
  expect(fly.errors.has(46)).toBe(true)
})
it('triggers a traversal only once on re-entry and never on the landing tile', () => {
  const { d, a, book } = game()
  a.field.zones.push(zone('Signal', '#776644', [46, 48]))
  book.rules.push(
    rule({ verb: 'EFF09', key: 'STA12', at: 'DCL06', lifetime: 'turn', to: 'self', value: 1 }),
  )
  const s = start(d),
    e = s.entities[0]
  A.traverse(s, e, [45, 46], [], d.board)
  expect(e.components.Unit!.health).toBe(5)
  A.traverse(s, e, [45, 46, 47, 48, 49], [], d.board)
  expect(e.components.Unit!.health).toBe(4)
})
it('conceals a figure, its memory and route in all client deltas and reveals after its shot', () => {
  const { d, a } = game()
  a.field.zones.push({ ...zone('Fog', '#776644', [46]), traits: { TER12: 1 } })
  const s = start(d),
    hidden = act(d, s, action(s))
  for (const seat of [1, -1]) {
    const after = project(hidden, seat)
    expect(JSON.stringify(after)).not.toContain('scout-0')
    expect(applyPatch(project(s, seat), difference(project(s, seat), after))).toEqual(after)
  }
  const next = act(d, hidden, shot(hidden))
  expect(project(next, 1).entities.some((e) => e.id === 'scout-0')).toBe(true)
})
it('resolves the five strength bands and exposes the save and hit arbitrations', () => {
  expect([8, 5, 4, 3, 2].map((x) => A.woundThreshold(x, 4))).toEqual([2, 3, 4, 5, 6])
  const { d, a, book, item } = game()
  item.traits = { STA11: 4 }
  item.bonus = 6
  a.field.zones = [1, 2].map((n) => ({
    ...zone('Cover' + n, '#552288', [49]),
    traits: { TER11: n },
  }))
  function detail() {
    const s = start(d)
    return A.volley(d.board, s, s.entities[0], s.entities[3])[0].detail!
  }
  expect(detail()).toMatchObject({ cover: 2, pen: 4, bonus: 1, save: 6 })
  book.hitCap = 'all'
  expect(detail().save).toBe(5)
  book.hitCap = 'hit'
  book.cover = 'sum'
  delete item.traits
  expect(detail().save).toBe(2)
  book.saveFloor = 'auto'
  expect(detail().save).toBe(1)
  item.traits = { ARM08: 1 }
  expect(detail().save).toBe(4)
})
it('hands allocation only to the defender, rejects replays and loses excess damage', () => {
  const { d, book, item } = game()
  book.rules.push(rule({ verb: 'EFF07', key: 'JET01' }), rule({ verb: 'EFF07', key: 'JET02' }))
  item.traits = { STA11: 10 }
  item.damage = 10
  item.dice = 1
  const s = start(d),
    pending = act(d, s, shot(s))
  expect(pending.active).toBe(1)
  expect(A.candidates(pending)).toHaveLength(2)
  expect(project(pending, -1).astra?.allocation).toBeUndefined()
  expect(() => act(d, pending, { type: 'end' })).toThrow('REG01')
  expect(() => act(d, pending, confirm(pending, 'titan-1'))).toThrow()
  expect(() => act(d, pending, confirm(pending), 0)).toThrow()
  const next = act(d, pending, confirm(pending))
  expect(next.active).toBe(0)
  expect(next.astra?.allocation).toBeUndefined()
  expect(next.entities[4].components.Unit!.health).toBe(0)
  expect(next.entities[3].components.Unit!.health).toBe(5)
  expect(next.players[0].points).toBe(1)
  expect(() => act(d, next, confirm(pending))).toThrow()
  for (const [x, y] of [
    [s, pending],
    [pending, next],
  ]) {
    const prev = project(x, 1),
      after = project(y, 1)
    expect(applyPatch(prev, difference(prev, after))).toEqual(after)
  }
})
it('allocates automatically to a wounded squadmate and keeps the leader last', () => {
  const { d, book, item } = game()
  book.rules.push(rule({ verb: 'EFF07', key: 'JET01' }), rule({ verb: 'EFF07', key: 'JET02' }))
  item.traits = { STA11: 10 }
  item.dice = 1
  const s = start(d)
  s.entities[4].components.Unit!.health = 3
  expect(act(d, s, shot(s)).entities[4].components.Unit!.health).toBe(2)
  A.piece(s.entities[4]).traits = { ENT11: 1 }
  expect(act(d, s, shot(s)).entities[3].components.Unit!.health).toBe(4)
})

it('prepares an advance once, uses that exact bonus, and allows an assault exception', () => {
  const { d, item } = game()
  const s = start(d, 17),
    roll = action(s, { kind: 'advance' })
  const next = act(d, s, roll),
    e = next.entities[0]
  const bonus = next.events[0].rolls![0].values[0]
  expect(A.routes(d.board, next, e).budget).toBe(6 + bonus)
  expect(() => act(d, next, roll)).toThrow()
  expect(() => act(d, next, { ...roll, revision: 1 })).toThrow('ETA03')
  expect(A.volley(d.board, next, e, next.entities[3])[0].reason).toContain('ETA03')
  const moved = act(d, next, action(next))
  expect(moved.astra!.stats[e.id].memory?.advance).toBeUndefined()
  expect(A.fact({ s: moved, self: moved.entities[0] }, 'ETA03')).toBe(1)
  item.traits = { ARM02: 1 }
  const other = act(d, start(d), roll)
  expect(A.volley(d.board, other, other.entities[0], other.entities[3])[0].reason).toBe('')
})
it('forbids advance after a shot and shows a source keyword for a disabled action', () => {
  const { d } = game()
  const s = start(d),
    e = s.entities[0]
  A.remember(s, e, 'ACT05')
  expect(A.advanceReason(s, e, 'individual')).toContain('ACT05')
})
it('offers pre-round scout steps to both seats without spending points or skipping turn one', () => {
  const { d, profile } = game()
  profile.traits = { CAP01: 2 }
  const s = start(d)
  expect(s.astra!.scouting).toBe(true)
  expect(() => act(d, s, shot(s))).toThrow('CAP01')
  expect(A.routes(d.board, s, s.entities[0]).budget).toBe(2)
  const other = act(d, s, action(s))
  expect(other.active).toBe(1)
  expect(other.astra!.stats['scout-0'].individual).toBe(0)
  const main = act(d, other, { type: 'end' })
  expect(main.active).toBe(0)
  expect(main.turn).toBe(1)
  expect(main.astra!.scouting).toBeUndefined()
  expect(applyPatch(other, difference(other, main))).toEqual(main)
})
it('respects object overrides and enforces the minimum unit size at deployment', () => {
  const { d, a, profile } = game()
  profile.traits = { STA03: 5 }
  A.piece(d.entities[0]).traits = { STA03: 3 }
  const s = start(d)
  expect(A.fact({ s, self: s.entities[0] }, 'STA03')).toBe(3)
  a.army.minUnit = 2
  expect(() => start(d)).toThrow('ENT10')
})
it('gives bots a legal allocation while waiting for a choice', () => {
  const { d, book } = game()
  book.rules.push(rule({ verb: 'EFF07', key: 'JET01' }), rule({ verb: 'EFF07', key: 'JET02' }))
  const s = start(d),
    p = act(d, s, shot(s))
  const choice = decide({ definition: d, state: p, seat: p.active, level: 'hard', turnActions: 21 })
  expect(choice).toMatchObject({ kind: 'allocate' })
  expect(() => act(d, p, choice!)).not.toThrow()
})

it('applies a custom terrain condition to occupied bases and expires it when leaving the area', () => {
  const { a, d, book } = game()
  book.rules.push(
    rule({
      at: 'DCL05',
      verb: 'EFF01',
      to: 'self',
      key: 'CAP02',
      value: 1,
      lifetime: 'zone',
      conditions: [[test('area@Forest')]],
    }),
  )
  a.field.zones.push({ ...zone('Glade', '#336644', [46]), tags: ['Forest'] })
  a.rules.rules = []
  const s = start(d)
  const e = s.entities[0]
  A.traverse(s, e, [45, 46], [], d.board)
  expect(A.fact({ s, self: e }, 'CAP02')).toBe(1)
  A.traverse(s, e, [46, 47], [], d.board)
  expect(A.fact({ s, self: e }, 'CAP02')).toBe(0)
})
it('plays First light to completion from saved content, including free scout movement', () => {
  const d = parseProject(JSON.parse(JSON.stringify(firstLight())))
  let s = start(d, 17)
  expect(s.astra!.scouting).toBe(true)
  for (let turn = 0; s.winner === null && turn < 160; turn++) {
    const move = decide(
      { definition: d, state: s, seat: s.active, level: 'medium', budgetMs: 400 },
      () => 0.4,
    )!
    s = act(d, s, move)
  }
  expect(s.winner).not.toBeNull()
  expect(s.astra!.scouting).toBeUndefined()
}, 20000)
it('shows the targeting effect without spending it, even on repeated previews', () => {
  const { d, book } = game()
  book.rules.push(
    rule({ verb: 'EFF01', key: 'CAP02', to: 'target', at: 'DCL08', value: 1, lifetime: 'turn' }),
  )
  const s = start(d),
    before = structuredClone(s)
  for (let i = 0; i < 2; i++)
    expect(A.volley(d.board, s, s.entities[0], s.entities[3])[0].bonus).toBe(-1)
  expect(s).toEqual(before)
  const next = act(d, s, shot(s))
  expect(A.fact({ s: next, self: next.entities[3] }, 'CAP02')).toBe(1)
})
it('allows exactly one triggered move after moving without an infinite reaction chain', () => {
  const { d, book } = game()
  book.rules.push(
    rule({ verb: 'EFF10', key: 'ACT01', to: 'self', at: 'afterMove', value: 2, lifetime: 'turn' }),
  )
  const s = start(d)
  const once = act(d, s, action(s))
  expect(A.routes(d.board, once, once.entities[0]).budget).toBe(2)
  const twice = act(d, once, action(once, { dest: 47 }))
  expect(twice.astra!.stats['scout-0'].memory?.free).toBeUndefined()
  expect(twice.astra!.stats['scout-0'].individual).toBe(1)
  expect(() => act(d, twice, action(twice))).toThrow('ETA09')
})
it('combines modifiers and honors a fixed value, then removes a custom keyword', () => {
  const { d, book } = game()
  book.rules.push(
    rule({ verb: 'EFF03', key: 'STA01', value: 2 }),
    rule({ verb: 'EFF04', key: 'STA01', value: 4 }),
    rule({ verb: 'EFF02', key: '@Scout', to: 'self', at: 'DCL03', value: 1, lifetime: 'turn' }),
  )
  const s = start(d)
  expect(A.routes(d.board, s, s.entities[0]).budget).toBe(4)
  expect(A.fact({ s, self: s.entities[0] }, '@Scout')).toBe(0)
})
it('cancels damage on the defender and consumes only the intended rolls', () => {
  const { d, book, item } = game()
  item.traits = { STA11: 12 }
  for (const key of ['JET01', 'JET02']) book.rules.push(rule({ verb: 'EFF07', key }))
  book.rules.push(rule({ verb: 'EFF08', key: 'STA12' }))
  const s = start(d)
  let p = act(d, s, shot(s))
  for (let i = 0; i < 2 && p.astra!.allocation; i++) p = act(d, p, confirm(p))
  expect(p.astra!.allocation).toBeUndefined()
  expect(p.entities[4].components.Unit!.health).toBe(5)
})

it('carries the Rule Book with an army and resolves equipment keywords only while equipped', () => {
  const { d, a, book, item } = game()
  a.rules.name = 'Sentinelles'
  a.keywords.push('Balise')
  item.keyword = 'Balise'
  book.rules.push(rule({ name: 'Silence', by: 'tag', who: 'Balise', key: 'ACT05' }))
  const saved = JSON.parse(JSON.stringify(builder.extract(d, 'army')))
  const target = game().d
  const linked = builder.importBook(target, saved)
  expect(linked.settings.astra!.rules.name).toBe('Sentinelles')
  expect(target.settings.astra!.rules.name).not.toBe('Sentinelles')
  const state = start(linked)
  expect(() => act(linked, state, shot(state))).toThrow('Silence')
  delete linked.settings.astra!.army.profiles[0].gear[0].keyword
  const next = start(linked)
  expect(() => act(linked, next, shot(next))).not.toThrow()
  expect(() => builder.importBook(target, { ...saved, rulebook: {} })).toThrow()
})

it('uses the linked unit and equipment rules after a book round-trip and a swap', () => {
  const { d, a, book, profile } = game()
  const id = builder.stock(a, { ...profile.gear[0], keyword: 'Swift', name: 'Boots' })
  builder.toggleAlternative(a, profile, 0, a.army.arsenal![0].item)
  book.rules.push(
    rule({ name: 'Recon', by: 'tag', who: 'Scout', verb: 'EFF03', key: 'STA01', value: 1 }),
    rule({ name: 'Sprint', by: 'tag', who: 'Swift', verb: 'EFF03', key: 'STA01', value: 2 }),
  )
  const copy = builder.importBook(
    game().d,
    JSON.parse(JSON.stringify(builder.libraryCopy(d, 'army'))),
  )
  const books = copy.settings.astra!
  const unit = books.army.profiles[0]
  const speed = () => {
    const s = start(copy)
    const self = s.entities.find((e) => e.id === 'scout-0')!
    return A.modified({ s, self }, 'STA01', unit.speed)
  }
  expect(speed()).toBe(unit.speed + 1)
  builder.swapEquipment(books, unit, 0, id)
  expect(speed()).toBe(unit.speed + 3)
  builder.swapEquipment(books, unit, 0, unit.wargear![0].choices[0])
  expect(speed()).toBe(unit.speed + 1)
})
