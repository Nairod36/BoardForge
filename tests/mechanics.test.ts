import { it, expect } from 'vitest'
import { edition, blank, entity } from '../packages/asset-library/src'
import { cell } from '../packages/shared/src'
import {
  act,
  decide,
  start,
  project,
  options,
  skillChoices,
  goScore,
  pokerHand,
} from '../packages/engine/src'
import { pokerScore } from '../packages/engine/src/classicCards'
import {
  GameDefinition,
  initialLaw,
  initialReward,
  workshop,
  defaultStage,
  goSizes,
  type Skill,
  type Card,
  type GameState,
  type Variant,
  type Title,
} from '../packages/game-schema/src'
const skill: Skill = {
  name: 'Halo',
  id: 'halo',
  cost: 1,
  power: 2,
  radius: 1,
  range: 3,
  cooldown: 1,
  turns: 2,
  xp: 1,
  effect: 'blast',
}
const effect = (kind: NonNullable<Card['ability']>['kind'], amount = 2): Card => ({
  name: kind,
  effect: 'none',
  power: 0,
  cost: 0,
  ability: { kind, amount, end: false, match: 'free' },
})
const make = (id: Title, v: Partial<Variant>) => {
  const d = edition(id, 2)
  d.settings.variant = { values: {}, rules: [], guide: '', ...v }
  return d
}
const craft = (kind: 'learn' | 'skill' | 'reply' | 'role' | 'dialogue', index = 0) => ({
  type: 'craft' as const,
  kind,
  index,
})
function play(d: GameDefinition, s: GameState, card: number) {
  const m = project(s, s.active).match!
  const index = m.choices.findIndex((o) => o.card === card)
  return act(d, s, { type: 'choose', index })
}
it('returns a doubled stack while keeping the optional direction and custom powers', () => {
  const d = make('gale', {
    values: { burden: 4, multiplier: 2, flip: 0, matching: 3 },
    specials: [{ slot: 0, name: 'Miroir', kind: 'shield', amount: 1 }],
  })
  const g = start(d)
  g.match!.hands = [
    [10, 1, 4],
    [16, 31, 33],
  ]
  const h = play(d, g, 10)
  expect(h.match!.classic?.debt).toBe(4)
  const t = play(d, h, 16)
  expect(t.active).toBe(0)
  expect(t.match!.classic).toMatchObject({ debt: 8, direction: 1 })
  expect(t.events[0].message).toContain('Miroir')
  expect(
    act(d, t, {
      type: 'choose',
      index: project(t, 0).match!.choices.findIndex((o) => o.label === 'Encaisser +8'),
    }).match!.hands[0],
  ).toHaveLength(10)
})
it('allows a new chess piece for both seats and respects its capture pattern', () => {
  const d = make('chess', {
    piece: { name: 'Renard', pattern: [10], capture: 'none', replace: '2' },
  })
  let s = start(d)
  expect(s.match!.tiles[57]).toBe(7)
  const v = project(s, 0).match!.choices
  const index = v.findIndex((o) => o.from === 57 && o.cell === 41)
  expect(v[index].label).toContain('Renard')
  s = act(d, s, { type: 'choose', index })
  expect(project(s, 1).match!.choices.some((c) => c.from === 1 && c.cell === 17)).toBe(true)
  s.match!.tiles[17] = 1
  expect(project(s, 1).match!.choices.some((c) => c.from === 1 && c.cell === 17)).toBe(false)
})
it('applies every go size, capture restrictions, instant victory and scoring', () => {
  for (const [size, n] of goSizes.entries()) {
    const d = make('go', { values: { size } })
    const s = start(d)
    expect(project(s, 0).match!.choices.length).toBe(n * n + 1)
    expect(act(d, s, { type: 'choose', index: n * n - 1 }).match!.tiles.at(-1)).toBe(0)
  }
  for (const capture of [0, 1, 2]) {
    const d = make('go', { values: { size: 0, capture } })
    const s = start(d)
    s.match!.tiles[0] = 1
    s.match!.tiles[1] = 0
    const index = project(s, 0).match!.choices.findIndex((c) => c.cell === 5)
    if (capture === 1) {
      expect(index).toBe(-1)
      continue
    }
    const t = act(d, s, { type: 'choose', index })
    expect(t.winner).toBe(capture === 2 ? 0 : null)
    expect(t.match!.tricks[0]).toBe(1)
  }
  expect(goScore([0, 0, -1, 0], 0, 1, [3, 0])).toEqual([4, 0])
  expect(goScore([0, 0, -1, 0], 0, 2)).toEqual([3, 0])
})
it('ranks custom poker patterns in both the showdown and the private preview', () => {
  const d = make('poker', {
    values: { rounds: 1 },
    combos: [{ name: 'Triade', kind: 'aces', threshold: 3, priority: 90 }],
  })
  let s = start(d)
  s.match!.hands = [
    [12, 25, 38, 6, 11],
    [0, 1, 2, 3, 4],
  ]
  expect(pokerHand(s.match!.hands[0], d.settings.variant)).toBe('Triade')
  for (let i = 0; i < 2; i++)
    s = act(d, s, {
      type: 'choose',
      index: project(s, i).match!.choices.findIndex((c) => c.label === 'Valider'),
    })
  expect(s.winner).toBe(0)
  const v = { ...d.settings.variant!, combos: [], ranking: [8, 1, 2, 3, 4, 5, 6, 7, 0] }
  expect(pokerScore([12, 25, 38, 6, 11], v).score).toBeGreaterThan(
    pokerScore([0, 1, 2, 3, 4], v).score,
  )
})
it('enforces phases, applies ordered AND/OR effects, tests once per seat and resolves defeat', () => {
  const d = blank(),
    w = (d.settings.workshop = workshop())
  const die = entity('die')
  d.entities.push(die)
  d.settings.phases = ['Dés', 'Commerce']
  w.steps = [
    { ...defaultStage(), limit: 1, allow: ['roll'] },
    { ...defaultStage(), allow: ['claim'] },
  ]
  w.laws = [
    {
      ...initialLaw,
      on: 'roll',
      tests: [
        { stat: 'roll', op: '>=', value: 1 },
        { stat: 'phase', op: '=', value: 1 },
      ],
      once: true,
      then: [initialReward, { ...initialReward, kind: 'counter', amount: 5 }],
    },
    {
      ...initialLaw,
      on: 'phase',
      mode: 'any',
      tests: [
        { stat: 'points', op: '>', value: 100 },
        { stat: 'counter', op: '=', value: 5 },
      ],
      then: [{ ...initialReward, kind: 'defeat' }],
    },
  ]
  let s = start(d)
  expect(() => act(d, s, { type: 'end' })).toThrow()
  s = act(d, s, { type: 'roll', id: die.id })
  expect(s.players[0].points).toBe(1)
  expect(() => act(d, s, { type: 'roll', id: die.id })).toThrow()
  expect(act(d, s, { type: 'phase' }).winner).toBe(1)
})
it('protects the responder, accepts only their reaction and replays a reflected penalty', () => {
  const d = blank(),
    w = (d.settings.workshop = workshop())
  w.react = true
  const deck = entity('deck')
  deck.components.Deck = { cards: Array.from({ length: 6 }, () => effect('score')) }
  d.entities.push(deck)
  let s = start(d)
  s.players[0].hand = [effect('penalty')]
  s.players[1].hand = [effect('counter'), effect('none')]
  s = act(d, s, { type: 'play', index: 0 })
  expect(s.active).toBe(0)
  expect(s.runtime?.pending?.seat).toBe(1)
  expect(project(s, 0).players[1].hand).toEqual([])
  expect(project(s, -1).runtime?.menu).toBeUndefined()
  expect(() => act(d, s, craft('reply'), 0)).toThrow()
  expect(() => act(d, s, craft('reply', 1), 1)).toThrow()
  expect(() => act(d, s, { type: 'end' })).toThrow()
  const next = act(d, s, craft('reply'), 1)
  expect(next.players[0].hand).toHaveLength(4)
  expect(next.players[1].hand).toHaveLength(1)
  expect(next.runtime?.pending).toBeUndefined()
  expect(act(d, JSON.parse(JSON.stringify(s)), craft('reply'), 1)).toEqual(next)
  expect(() => act(d, next, craft('reply'), 1)).toThrow()
})
it('defends against damage cards off turn with block, counter-attack and acceptance', () => {
  const d = blank()
  d.settings.workshop = { ...workshop(), react: true }
  for (const k of ['shield', 'retaliate', 'accept'] as const) {
    let s = start(d)
    s.players[0].hand = [{ name: 'Météore', effect: 'damage', power: 5, cost: 0 }]
    if (k !== 'accept') s.players[1].hand = [effect(k, 3)]
    s = act(d, s, { type: 'play', index: 0 })
    const t = act(d, s, craft('reply', k === 'accept' ? -1 : 0), 1)
    expect(t.players.map((p) => p.health)).toEqual(
      k === 'accept' ? [20, 15] : k === 'shield' ? [20, 20] : [17, 20],
    )
  }
})
it('keeps future dialogue branches private, verifies conditions and rejects cyclic graphs', () => {
  const d = blank(),
    w = (d.settings.workshop = workshop())
  w.roles = [{ id: 'sage', name: 'Sage', xp: 2, gold: 1 }]
  w.stories = [
    {
      id: 'a',
      speaker: 'Eve',
      line: 'Qui êtes-vous ?',
      choices: [
        {
          title: 'Un sage',
          next: 'b',
          tests: [{ stat: 'xp', op: '>=', value: 2 }],
          reward: initialReward,
        },
      ],
    },
    {
      id: 'b',
      speaker: 'Eve',
      line: 'Passage caché',
      choices: [{ title: 'Entrer', tests: [], reward: { ...initialReward, kind: 'win' } }],
    },
  ]
  let s = start(d)
  expect(JSON.stringify(project(s, 0))).not.toContain('Passage caché')
  expect(() => act(d, s, craft('dialogue'))).toThrow()
  s = act(d, s, craft('role'))
  expect(() => act(d, s, craft('role'))).toThrow()
  s = act(d, s, craft('dialogue'))
  expect(s.players[0].points).toBe(1)
  expect(JSON.stringify(project(s, 1))).not.toContain('Passage caché')
  expect(act(d, s, craft('dialogue')).winner).toBe(0)
  w.stories[1].choices[0].next = 'a'
  expect(() => start(d)).toThrow()
})
it('executes a movement stencil and a talent tree with cost, radius, duration and cooldown', () => {
  const d = blank(),
    w = (d.settings.workshop = workshop())
  d.board.grid = 'square'
  w.roles = [{ id: 'sage', name: 'Sage', xp: 3, gold: 0 }]
  w.skills = [
    { ...skill, role: 'sage' },
    { ...skill, role: 'sage', id: 'child', parent: 'halo' },
  ]
  d.entities = [
    [3, 3],
    [5, 3],
    [5, 4],
    [8, 4],
  ].map(([x, y], i) => {
    const o = entity('pawn', cell(d.board, x, y))
    o.components.Ownership = i ? 1 : 0
    o.components.Unit = { steps: 1, health: 7, range: 1, power: 1, threshold: 4, pattern: [9] }
    return o
  })
  let s = start(d)
  expect(options(d.board, s.entities, s.entities[0]).points).toEqual([cell(d.board, 2, 1)])
  expect(() => act(d, s, craft('learn'))).toThrow()
  s = act(d, s, craft('role'))
  expect(() => act(d, s, craft('learn', 1))).toThrow()
  s = act(d, s, craft('learn'))
  s = act(d, s, craft('learn', 1))
  const cast = { ...craft('skill'), source: d.entities[0].id, target: d.entities[1].id }
  expect(() => act(d, s, { ...cast, target: d.entities[3].id })).toThrow()
  s = act(d, s, cast)
  expect(s.players[0].gold).toBe(2)
  expect(s.entities.map((e) => e.components.Unit!.health)).toEqual([7, 5, 5, 7])
  expect(() => act(d, s, cast)).toThrow()
  const cycle = () => {
    s = act(d, act(d, s, { type: 'end' }), { type: 'end' })
  }
  cycle()
  expect(s.entities.map((e) => e.components.Unit!.health)).toEqual([7, 3, 3, 7])
  expect(() => act(d, s, cast)).toThrow()
  cycle()
  expect(act(d, s, cast).players[0].gold).toBe(1)
})
it('uses the selected campaign figure and debits an action on a real adventure', () => {
  const d = edition('briar', 2),
    w = (d.settings.workshop = workshop())
  w.skills = [{ ...skill, effect: 'restore', cost: 0, xp: 0 }]
  let s = start(d)
  while (s.match?.mission?.phase !== 'act' && s.revision < 10)
    s = act(d, s, { type: 'choose', index: 0 })
  const a = s.active
  s = act(d, s, craft('learn'))
  const unit = s.match!.mission!.selected
  s.match!.figures[unit].hp -= 2
  const c = skillChoices(s, d.board, a, w.skills[0]).find((c) => c.source === c.target)!
  const t = act(d, s, { ...craft('skill'), source: c.source, target: c.target })
  expect(t.match!.figures[unit].hp).toBe(s.match!.figures[unit].hp + 2)
  expect(t.match!.mission!.left).toBe(s.match!.mission!.left - 1)
})
it('rejects invalid rules, skill cycles and variants on unrelated templates', () => {
  const d = blank(),
    w = (d.settings.workshop = workshop())
  w.skills = [{ ...skill, parent: 'halo' }]
  expect(GameDefinition.safeParse(d).success).toBe(false)
  expect(() => start(make('chess', { ranking: [1] }))).toThrow()
  expect(() => start(make('go', { specials: [] }))).toThrow()
})

it('accepts a single optional off-turn riposte and does not enable it for concealed units', () => {
  const d = blank()
  d.settings.workshop = { ...workshop(), riposte: { power: 2, range: 2 } }
  d.entities = [0, 1].map((i) => {
    const o = entity('pawn', cell(d.board, 2 + i, 3))
    o.components.Ownership = i
    o.components.Unit = { steps: 1, health: 8, range: 2, power: 1, threshold: 1 }
    return o
  })
  const move = { type: 'pulse' as const, id: d.entities[0].id, target: d.entities[1].id }
  const hit = act(d, start(d), move)
  expect(hit.runtime?.pending?.kind).toBe('riposte')
  expect(decide({ definition: d, state: hit, seat: 0, level: 'medium' })).toBeUndefined()
  expect(decide({ definition: d, state: hit, seat: 1, level: 'medium' })).toEqual(craft('reply'))
  expect(() => act(d, hit, craft('reply'), 0)).toThrow()
  const next = act(d, hit, craft('reply'), 1)
  expect(next.entities[0].components.Unit!.health).toBe(6)
  expect(next.active).toBe(0)
  expect(next.runtime?.pending).toBeUndefined()
  expect(() => act(d, next, craft('reply'), 1)).toThrow()
  d.entities[0].components.Visibility = 'owner'
  expect(act(d, start(d), move).runtime?.pending).toBeUndefined()
})
it('uses a movement stencil and spends the caster on the basalt board', () => {
  const d = make('basalt', { movement: [{ role: 0, pattern: [40] }] })
  const w = (d.settings.workshop = workshop())
  w.skills = [{ ...skill, cost: 0, xp: 0, range: 12, turns: 1 }]
  let s = start(d)
  const moves = project(s, 0).match!.choices.filter((o) => o.from === 0 && o.kind === undefined)
  expect(moves.map((o) => o.cell)).toEqual([16])
  s = act(d, s, craft('learn'))
  const c = skillChoices(s, d.board, 0, w.skills[0]).find(
    (x) => x.source === '0' && x.target === '3',
  )!
  const t = act(d, s, { ...craft('skill'), source: c.source, target: c.target })
  expect(t.match!.figures[3].hp).toBe(s.match!.figures[3].hp - 2)
  expect(t.match!.figures[0].spent).toBe(true)
})
it.each(['basalt', 'armada'] as const)('offers a riposte on %s with no custom law', (id) => {
  const d = make(id, {}),
    w = (d.settings.workshop = workshop())
  w.riposte = { range: 3, power: 1 }
  const s = start(d),
    m = s.match!
  m.figures[0].cell = 14
  m.figures.find((f) => f.owner === 1)!.cell = 15
  const index = project(s, 0).match!.choices.findIndex(
    (x) => x.kind === 'push' && x.from === 14 && x.cell === 15,
  )
  expect(index).toBeGreaterThanOrEqual(0)
  const h = act(d, s, { type: 'choose', index })
  expect(h.active).toBe(0)
  expect(project(h, 1).runtime?.pending?.seat).toBe(1)
  expect(project(h, 0).match!.choices).toEqual([])
  expect(act(d, h, craft('reply'), 1).match!.figures[0].hp).toBe(m.figures[0].hp - 1)
})
it('distinguishes a custom symbol shared across colors from a single matching color', () => {
  const d = make('gale', {
    values: { matching: 3 },
    specials: [{ slot: 0, name: 'Miroir', kind: 'shield', amount: 1 }],
  })
  d.settings.workshop = {
    ...workshop(),
    laws: ['Miroir', 'Azur Miroir', 'Corail Miroir'].map((card, i) => ({
      ...initialLaw,
      card,
      on: 'play' as const,
      tests: [],
      then: [{ ...initialReward, amount: 1 << i }],
    })),
  }
  const s = start(d)
  s.match!.hands[0] = [16, 34, 36]
  expect(play(d, s, 16).players[0].points).toBe(3)
})
