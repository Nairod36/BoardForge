import { Client, type Room } from 'colyseus.js'
import { createServer } from '../apps/multiplayer/src/server'
import { tablePlayers, until } from './tablePlayers'
import { plausible, suspect } from '../packages/game-schema/src'
import type { RoomView } from '../packages/networking/src'
import { expect, it } from 'vitest'
import type { Title, Move } from '../packages/game-schema/src'
import { edition } from '../packages/asset-library/src'
import { act, decide, start, project } from '../packages/engine/src'
import { applyPatch, difference } from '../packages/networking/src'
import { damage } from '../packages/engine/src/expedition'

function run(id: Title, seats = 2, buyIn = 500) {
  const d = edition(id, seats)
  if (id === 'poker' || id === 'blackjack')
    d.settings.variant = { values: { buyIn }, guide: '', rules: [] }
  let s = start(d, 123)
  const view = (i = s.active) => project(s, i).match!
  const choose = (test: number | string | ((o: Move) => boolean)) => {
    const index = view().choices.findIndex((o) =>
      typeof test === 'number'
        ? o.amount === test
        : typeof test === 'string'
          ? o.label === test
          : test(o),
    )
    expect(
      index,
      String(test) +
        ' from ' +
        view()
          .choices.slice(0, 6)
          .map((o) => o.label),
    ).toBeGreaterThanOrEqual(0)
    const move = { type: 'choose' as const, index }
    const after = act(d, s, move)
    expect(act(d, JSON.parse(JSON.stringify(s)), move)).toEqual(after)
    const before = project(s, -1)
    expect(applyPatch(before, difference(before, project(after, -1)))).toEqual(project(after, -1))
    s = after
  }
  return {
    d,
    view,
    choose,
    state: () => s,
    m: () => s.match!,
    balances: () => s.players.map((p) => p.points),
  }
}
it('reserves real seats but never deals before all stakes are entered, even after reconnecting', () => {
  const { view, choose, balances, m, state, d } = run('blackjack')
  expect(balances()).toEqual([500, 500])
  expect(view().choices.map((o) => o.amount)).toEqual(
    Array.from({ length: 100 }, (_, i) => 2 * (i + 1)),
  )
  expect(() => act(d, state(), { type: 'choose', index: 100 })).toThrow()
  expect(() => act(d, state(), { type: 'choose', index: 10 }, 1)).toThrow()
  choose(42)
  expect(balances()).toEqual([458, 500])
  expect(m().hands.flat()).toEqual([])
  expect(view(-1).stakes?.paid).toEqual([42, 0])
  expect(view(0).choices).toEqual([])
  choose(60)
  expect(view().hands[0]).toHaveLength(2)
  expect(view().hands[1]).toEqual([])
  expect(view(-1).table).toHaveLength(1)
  expect(view(-1).deck).toEqual([])
  m().hands = [
    [12, 8],
    [0, 7],
  ]
  m().table = [6]
  m().deck = [22, 21]
  choose('Rester')
  choose('Doubler')
  expect(m().table).toEqual([6, 22])
  expect(balances()).toEqual([563, 620])
  expect(view(-1).stakes?.net).toEqual([63, 120])
  choose('Manche suivante')
  expect(m().sets.flat()).toEqual([])
  expect(balances()).toEqual([563, 620])
  expect(m().stakes?.paid).toEqual([0, 0])
  expect(state().active).toEqual(1)
})
it('pays a push and advances past a bankrupt seat, never offers an unaffordable double', () => {
  const { view, choose, balances, m, state } = run('blackjack', 2, 10)
  choose(10)
  choose(10)
  m().hands = [
    [12, 8],
    [0, 7],
  ]
  m().table = [25]
  m().deck = [21]
  choose('Rester')
  expect(view().choices.some((o) => o.label === 'Doubler')).toBe(false)
  choose('Rester')
  expect(balances()).toEqual([10, 0])
  choose('Manche suivante')
  expect(state().active).toBe(0)
  choose(10)
  expect(m().hands[1]).toEqual([])
  m().hands[0] = [0, 7]
  m().table = [12]
  m().deck = [8]
  choose('Rester')
  expect(state().winner).not.toBeNull()
  expect(balances()).toEqual([0, 0])
})
it('reopens a raised pot, keeps folded hands private and splits an odd chip in lead order', () => {
  const { choose, m, balances, view } = run('poker', 3)
  m().hands = [
    [0, 2, 4, 6, 8],
    [1, 3, 5, 7, 9],
    [13, 15, 17, 19, 21],
  ]
  for (let i = 0; i < 3; i++) choose('Valider')
  choose(25)
  choose('Suivre')
  choose(50)
  expect(view().stakes?.queue).toEqual([0, 1])
  choose('Suivre')
  choose('Se coucher')
  expect(balances()).toEqual([513, 475, 512])
  expect(view(-1).sets[1]).toEqual([])
  expect(view(-1).sets[2]).toHaveLength(5)
  expect(view(-1).stakes?.net).toEqual([13, -25, 12])
  choose('Manche suivante')
  expect(m().stakes?.queue).toEqual([1, 2, 0])
  expect(m().sets.flat()).toEqual([])
})
it('settles an uncontested pot without publishing a hand and stops with a lone funded seat', () => {
  const { choose, view, balances, state } = run('poker', 2, 20)
  choose('Valider')
  choose('Valider')
  expect(view().choices.map((o) => o.amount)).toEqual([undefined, 15, 20])
  choose(15)
  choose('Se coucher')
  expect(view(-1).table).toEqual([])
  expect(view(-1).sets.flat()).toEqual([])
  expect(balances()).toEqual([30, 10])
  choose('Manche suivante')
  choose('Valider')
  choose('Valider')
  expect(view().choices.map((o) => o.label)).toEqual(['Parole'])
  state().match!.hands = [
    [0, 1, 2, 3, 4],
    [8, 10, 12, 15, 23],
  ]
  choose('Parole')
  choose('Parole')
  expect(state().winner).toBe(0)
  expect(balances()).toEqual([40, 0])
})
for (const id of ['blackjack', 'poker'] as const)
  it(id + ' bots complete all stakes and deals with integer balances and no credit', () => {
    const { d } = run(id, id === 'poker' ? 6 : 5)
    for (let seed = 1; seed <= 8; seed++) {
      let state = start(d, seed)
      let r = seed
      const rng = () => (r = (Math.imul(r, 1664525) + 1013904223) >>> 0) / 2 ** 32
      while (state.winner === null && state.revision < 150) {
        const seat = state.active
        const action = decide(
          {
            definition: d,
            state,
            seat,
            level: (['easy', 'medium', 'hard'] as const)[seat % 3],
            budgetMs: 0,
          },
          rng,
        )!
        expect(action).toBeTruthy()
        state = act(d, state, action, seat)
        const b = state.match!.stakes!
        expect(state.players.every((p) => Number.isInteger(p.points) && p.points >= 0)).toBe(true)
        if (id === 'poker')
          expect(
            state.players.reduce((sum, p, i) => sum + p.points + (b.net ? 0 : b.paid[i]), 0),
          ).toBe(3000)
      }
      expect(state.winner).not.toBeNull()
    }
  })
it('only reveals a new pyramid card to the claimant, never the whole hand again', () => {
  const { m, view, choose } = run('pyramid')
  m().hands[0] = [12, 2, 3, 4]
  m().deck[m().deck.length - 1] = 25
  expect(view().hands[0]).toHaveLength(4)
  choose('Cartes mémorisées')
  expect(view(0).hands.flat()).toEqual([])
  choose('Cartes mémorisées')
  choose('Défier J2')
  choose('Contester')
  expect(view().hands.flat()).toEqual([])
  expect(view().choices.every((o) => o.card === undefined)).toBe(true)
  choose('Carte 1')
  expect(view().hands.flat()).toHaveLength(1)
  expect(view(-1).hands.flat()).toEqual([])
  expect(view(1).hands.flat()).toEqual([])
  choose('Carte mémorisée')
  expect(view(0).hands.flat()).toEqual([])
  expect(m().table).toHaveLength(2)
})
it('awards placement points only and collapses an off-center stack', () => {
  const { choose, m, balances } = run('palm')
  for (const challenge of ['Défi relevé', 'Passer le défi']) {
    choose('↑')
    choose(challenge)
    choose('→ +3')
  }
  expect(balances()).toEqual([3, 0])
  expect(m().social!.pile).toEqual([])
})
it('counts islands once per group and gives a bridge and pearl bonus', () => {
  const { choose, m, balances } = run('atolls')
  m().owners[6] = m().owners[8] = 0
  m().tiles[7] = 1
  choose((o) => o.cell === 7)
  expect(balances()).toEqual([12, 0])
})
it('rewards the preceding player on a suited overflow', () => {
  const { choose, m, balances } = run('thirteen')
  m().hands = [
    [7, 12],
    [6, 3],
  ]
  choose((o) => o.card === 7)
  choose((o) => o.card === 6)
  expect(m().step).toEqual(4)
  expect(balances()).toEqual([4, 0])
})
it('a phase shield absorbs one hit without cloning a core', () => {
  const { choose, m, state } = run('rift')
  choose(() => true)
  choose(() => true)
  choose((o) => o.cell !== undefined)
  const i = m().mission!.selected
  const f = m().figures[i]
  f.cargo = m().market.pop()!
  choose('Coque de phase')
  const s = state()
  damage(s, m(), i, 2)
  expect(m().figures[i].cargo).toBeGreaterThanOrEqual(0)
  damage(s, m(), i, 1)
  expect(m().market).toHaveLength(3)
})

it('restores a bet exactly once on reconnection and keeps the dealer deck private', async () => {
  const server = createServer()
  const rooms: Room[] = []
  const endpoint = 'ws://127.0.0.1:26889'
  await server.listen(26889, '127.0.0.1')
  try {
    const { d } = run('blackjack')
    const { a, b, observer, id } = await tablePlayers(endpoint, rooms, d)
    const { revision, match } = a.view().game
    const index = match!.choices.findIndex((o) => o.amount === 54)
    const intent = { action: { type: 'choose', index }, revision }
    a.room.send('intent', intent)
    await until(() => observer.view().game.revision === revision + 1)
    await a.room.leave()
    await until(() => observer.view().connected === 1)
    const back = await new Client(endpoint).joinById(id, { token: a.token })
    rooms.push(back)
    let resumed: RoomView | undefined
    back.onMessage('view', (v: RoomView) => {
      resumed = v
    })
    back.onMessage('*', () => {})
    await until(() => !!resumed)
    expect(resumed!.game.match!.stakes?.paid).toEqual([54, 0])
    expect(resumed!.game.match!.hands.flat()).toEqual([])
    back.send('intent', intent)
    await until(() => b.view().connected === 2)
    b.room.send('intent', { action: { type: 'choose', index: 9 }, revision: revision + 1 })
    await until(() => observer.view().game.revision === revision + 2)
    const final = observer.view().game
    expect(final.players.map((p) => p.points)).toEqual([446, 480])
    expect(final.match!.hands.flat()).toEqual([])
    expect(final.match!.deck).toEqual([])
    expect(final.match!.table).toHaveLength(1)
    expect(b.view().game.match!.hands[1]).toHaveLength(2)
  } finally {
    await Promise.allSettled(rooms.filter((r) => r.connection.isOpen).map((r) => r.leave()))
    await server.gracefullyShutdown(false)
  }
}, 30000)

it('assigns an unrepeatable alibi from public candidates with no leaked identity', () => {
  const { m, state, choose, view } = run('masque')
  choose(() => true)
  choose(() => true)
  const c = m().mission!,
    a = state().active
  m().figures[a].cell = c.book.sites[0]
  c.cleared = [0]
  c.clues = ['Masque · ' + suspect(c.culprit!)[0]]
  const before = c.traits[a].energy
  choose((o) => o.label.startsWith('Vérifier un alibi'))
  const updated = view(-1).mission!
  expect(updated.alibis).toHaveLength(1)
  expect(updated.alibis).not.toContain(c.culprit)
  expect(updated.culprit).toBeUndefined()
  expect(plausible(updated)).toContain(c.culprit)
  expect(updated.traits[a].energy).toBe(before - 1)
  expect(updated.threat).toBe(1)
  expect(view().choices.some((o) => o.label.startsWith('Vérifier un alibi'))).toBe(false)
})
it('turns the choice at the spring into party-wide healing or a threat reduction', () => {
  for (const alt of [false, true]) {
    const { m, state, choose } = run('briar')
    choose(() => true)
    choose(() => true)
    const c = m().mission!,
      a = state().active
    c.threat = 4
    c.book.scenes[0].dc = 5
    c.book.roster[0].skills = [8, 8, 8]
    m().figures[a].cell = c.book.sites[0]
    const other = m().figures[1 - a]
    other.hp -= 4
    c.traits[1 - a].energy = 0
    state().seed = 1800
    choose(alt ? c.book.scenes[0].alternative : c.book.scenes[0].action)
    expect(m().mission!.paths[0]).toBe(Number(alt))
    expect(m().mission!.threat).toBe(alt ? 2 : 4)
    expect(m().figures[1 - a].hp).toBe(alt ? other.max - 4 : other.max)
    expect(m().mission!.traits[1 - a].energy).toBe(alt ? c.book.energy : 0)
  }
})
it('banners break a tie only while defended and another player can replace one', () => {
  const { m, state, choose } = run('citadels')
  choose(() => true)
  choose(() => true)
  const first = state().active
  const cell = m().mission!.book.sites[1]
  choose((o) => o.cell !== undefined)
  m().figures[m().mission!.selected].cell = cell
  const cost = m().tokens[first]
  choose((o) => o.label.startsWith('Planter la bannière'))
  expect(m().mission!.flags![first]).toBe(cell)
  expect(m().tokens[first]).toBe(cost - 1)
  choose((o) => o.cell !== undefined)
  m().figures[m().mission!.selected].cell = cell - 1
  choose((o) => o.label.startsWith('Planter la bannière'))
  expect(m().mission!.flags![first]).toBe(-1)
  expect(m().mission!.flags![1 - first]).toBe(cell)
  for (let k = 0; k < 4; k++) {
    choose((o) => o.cell !== undefined)
    choose('Garde')
  }
  expect(m().owners[cell]).toBe(1 - first)
})
it('spends limited tactical charges without letting an army act twice with one unit', () => {
  const { m, choose, view } = run('basalt')
  m().figures[0].cell = 22
  m().figures[0].hp--
  choose((o) => o.label.startsWith('Canaliser'))
  expect(m().tokens[0]).toBe(1)
  expect(m().figures[0].hp).toBe(m().figures[0].max)
  expect(view().choices.some((o) => o.from === 22)).toBe(false)
  const fleet = run('armada')
  const wind = fleet.m().wind
  fleet.choose('Vent ↻')
  expect(fleet.m().wind).toBe((wind + 1) % 4)
  expect(fleet.view().choices.some((o) => o.label.startsWith('Vent'))).toBe(false)
})
