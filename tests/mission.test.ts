import { it, expect } from 'vitest'
import type { Room } from 'colyseus.js'
import { createServer } from '../apps/multiplayer/src/server'
import { tablePlayers, until } from './tablePlayers'
import { act, project, start } from '../packages/engine/src'
import { reach, clearLine } from '../packages/engine/src/expedition'
import { edition } from '../packages/asset-library/src'
import {
  parseProject,
  squads,
  suspect,
  type CampaignId,
  type Move,
} from '../packages/game-schema/src'

function launch(mode: CampaignId) {
  const d = edition(mode, 2)
  let game = start(d, 72)
  function pick(where: number | string | ((o: Move) => boolean)) {
    const choices = project(game, game.active).match!.choices
    const index =
      typeof where === 'number'
        ? where
        : choices.findIndex((o) => (typeof where === 'string' ? o.label === where : where(o)))
    if (!choices[index])
      throw Error('Missing ' + String(where) + ' from ' + choices.map((o) => o.label))
    game = act(d, game, { type: 'choose', index })
  }
  pick(0)
  pick(0)
  return { pick, state: () => game, match: () => game.match!, book: d.settings.campaign! }
}
it('rejects broken maps and recruitment constraints before opening a room', () => {
  const d = edition('citadels', 2),
    b = d.settings.campaign!
  expect(squads(b.roster, b.budget).length).toBeGreaterThan(2)
  b.budget = 3
  expect(() => parseProject(d)).toThrow(/budget/)
  b.budget = 12
  b.terrain[63] = b.terrain[73] = 1
  expect(() => parseProject(d)).toThrow(/passage/)
  b.terrain[63] = 0
  expect(parseProject(d).settings.campaign).toEqual(b)
  b.mode = 'masque'
  expect(() => parseProject(d)).toThrow()
})
it('charges for woods, blocks walls and occupied sites, and joins vortex edges', () => {
  const play = launch('rift'),
    m = play.match()
  expect(reach(m, 26, 1).get(54)).toBe(1)
  expect(reach(m, 11, 1).has(10)).toBe(false)
  expect(reach(m, 11, 2).get(10)).toBe(2)
  expect(reach(m, 11, 5).has(12)).toBe(false)
  expect(clearLine(m, 11, 13)).toBe(false)
  expect(reach(m, 11, 9).has(m.figures[0].cell)).toBe(false)
})
it('counts neighbouring control at the end of a round and rotates the crown', () => {
  const { state, match, pick, book } = launch('citadels')
  const m = match(),
    crown = m.mission!.weather
  m.figures[0].cell = book.sites[crown]
  for (let i = 0; i < 6; i++) {
    pick((o) => o.cell !== undefined)
    pick('Garde')
  }
  expect(state().players[0].points).toBe(3)
  expect(match().mission!.weather).not.toBe(crown)
  expect(match().round).toBe(2)
  expect(match().figures.every((f) => !f.spent)).toBe(true)
})
it('spends command once and settles an announced formation at round end', () => {
  const { match, state, pick } = launch('citadels')
  const owner = state().active,
    initial = match().tokens[owner]
  pick('Contrat · Front uni')
  expect(match().tokens[owner]).toBe(initial - 1)
  expect(project(state(), owner).match!.choices.every((o) => o.cell !== undefined)).toBe(true)
  for (let i = 0; i < 6; i++) {
    pick((o) => o.cell !== undefined)
    pick('Garde')
  }
  expect(state().players[owner].points).toBe(2)
  expect(match().mission!.contracts).toEqual([-1, -1])
})
it('lets a carrier pass a core to a team mate near home and replenishes it', () => {
  const { state, match, pick, book } = launch('rift')
  const a = state().active
  pick((o) => o.cell !== undefined)
  const m = match(),
    f = m.figures[m.mission!.selected],
    base = book.bases[a]
  const ally = m.figures.find((g) => g !== f && g.owner === a)!
  ally.cell = base
  f.cell = base === 8 ? 6 : 74
  f.cargo = m.market.pop()!
  pick((o) => o.label.startsWith('Relais'))
  expect(state().players[a].points).toBe(4)
  expect(match().market).toHaveLength(3)
  expect(match().figures.every((g) => g.cargo < 0)).toBe(true)
})
it('resolves a story test, shares XP, equips loot, unlocks the boss and awards a group victory', () => {
  const { state, match, pick, book } = launch('briar')
  const a = state().active,
    m = match(),
    c = m.mission!
  m.figures[a].cell = book.sites[0]
  c.traits[a].xp = 1
  state().seed = 1800
  c.traits[a].boost = true
  pick(book.scenes[0].action)
  expect(match().mission!.rolled).toMatch(/d20.*\//)
  expect(match().mission!.phase).toBe('level')
  expect(match().mission!.traits[1 - a].xp).toBe(1)
  pick('+1 Vigueur')
  expect(match().mission!.traits[a].level).toBe(2)
  pick('Talisman')
  expect(match().mission!.traits[a].gear).toBe(1)
  const n = match(),
    boss = n.figures.find((f) => f.role === 5)!
  n.figures[state().active].cell = boss.cell - 1
  boss.hp = 1
  const canHit = () =>
    project(state(), state().active).match!.choices.some(
      (o) => o.kind === 'push' && o.cell === boss.cell,
    )
  expect(canHit()).toBe(false)
  n.mission!.cleared = [0, 1, 2]
  expect(canHit()).toBe(true)
  state().seed = 1800
  n.mission!.traits[state().active].rank[0] = 6
  pick((o) => o.kind === 'push' && o.cell === boss.cell)
  expect(match().mission!.outcome).toBe('won')
  expect(match().victors).toEqual([0, 1])
})
it('requires deduction and sometimes a third clue, independently of the order of discovery', () => {
  const cast = edition('masque', 2).settings.campaign!.suspects
  expect(cast.length).toBe(6)
  const details = cast.map((_, i) => suspect(i))
  expect(new Set(details.map((d) => d.join())).size).toBe(6)
  for (const k of [0, 1, 2]) {
    const pairs = details.map((d) => d.filter((_, i) => i !== k).join())
    expect(new Set(pairs.map((p) => pairs.filter((q) => q === p).length))).toEqual(new Set([1, 2]))
    for (const d of details) expect(details.filter((other) => other[k] === d[k])).toHaveLength(3)
  }
  const { match, state, pick, book } = launch('masque')
  match().mission!.cleared = [0, 2]
  match().figures[state().active].cell = book.throne
  pick('Accuser')
  pick('Poursuivre l’enquête')
  expect(match().mission).toMatchObject({ phase: 'act', left: 1, cleared: [0, 2] })
  expect(state().winner).toBeNull()
  const previous = edition('masque', 2)
  previous.settings.campaign!.suspects = cast.slice(0, 4)
  expect(start(previous).match!.mission!.culprit).toBeLessThan(4)
  expect(suspect(3, 4)[2]).toBe('rose')
})
it('keeps the culprit secret and resolves both correct and mistaken accusations', () => {
  for (const offset of [0, 1]) {
    const { state, match, pick, book } = launch('masque')
    const m = match(),
      c = m.mission!,
      who = c.culprit!
    for (const viewer of [-1, 0, 1])
      expect(project(state(), viewer).match!.mission!.culprit).toBeUndefined()
    c.cleared = [0, 1]
    c.clues = suspect(who).slice(0, 2)
    m.figures[state().active].cell = book.throne
    pick('Accuser')
    pick((who + offset) % book.suspects.length)
    expect(match().mission!.outcome).toBe(offset ? 'lost' : 'won')
    expect(project(state(), -1).match!.mission!.culprit).toBe(who)
  }
})
it('syncs a complete cooperative investigation over sockets while keeping the GM notes private', async () => {
  const server = createServer(),
    rooms: Room[] = []
  await server.listen(26871, '127.0.0.1')
  try {
    const d = edition('masque', 2),
      book = d.settings.campaign!
    book.director = true
    book.foes = []
    book.sites = [75, 77, 67]
    book.bases = [76, 66, 68, 78]
    book.terrain.fill(0)
    book.throne = 57
    book.rounds = 20
    book.goal = 40
    book.scenes.forEach((s) => (s.dc = 5))
    book.roster[0].skills = [8, 8, 8]
    const { a, b, observer } = await tablePlayers('ws://127.0.0.1:26871', rooms, d)
    for (let n = 0; n < 60 && a.view().game.winner === null; n++) {
      const { revision, active } = a.view().game,
        p = [a, b][active]
      const m = p.view().game.match!,
        c = m.mission!,
        f = m.figures[active]
      expect(a.view().game.match!.mission!.book.notes).toBe(book.notes)
      for (const guest of [b, observer]) {
        const view = guest.view().game.match!.mission!
        expect(view.book.notes).toBe('')
        expect(view.culprit).toBeUndefined()
      }
      expect(observer.view().game.match!.choices).toEqual([])
      let index = 0
      if (c.phase === 'act') {
        index = m.choices.findIndex((o) => book.scenes.some((s) => s.action === o.label))
        if (index < 0 && c.cleared.length === 3) {
          index = m.choices.findIndex((o) => o.label === 'Accuser')
          if (index < 0) index = m.choices.findIndex((o) => o.cell === 57 || o.cell === 58)
        }
        if (index < 0) index = m.choices.findIndex((o) => o.label === 'Fin de tour')
      } else if (c.phase === 'accuse') {
        index = m.choices.findIndex((_, i) =>
          c.clues.every((clue) => suspect(i).includes(clue.split(' · ')[1])),
        )
      }
      expect(index, 'phase ' + c.phase + ' at ' + f.cell).toBeGreaterThanOrEqual(0)
      await new Promise((r) => setTimeout(r, 75))
      p.room.send('intent', { revision, action: { type: 'choose', index } })
      await until(() => [a, b, observer].every((x) => x.view().game.revision === revision + 1))
    }
    for (const p of [a, b, observer]) {
      expect(p.view().game.match!.mission!.outcome).toBe('won')
      expect(p.view().result?.wins).toEqual([1, 1])
    }
  } finally {
    await Promise.allSettled(rooms.map((r) => r.leave()))
    await server.gracefullyShutdown(false)
  }
}, 30000)

it('offers each starting figure an exit at a full table, without stacking or crossing a rival', () => {
  for (const mode of ['citadels', 'rift', 'briar', 'masque'] as const) {
    const d = edition(mode, 4)
    let state = start(d)
    for (let i = 0; i < 4; i++) state = act(d, state, { type: 'choose', index: 0 })
    const m = state.match!
    for (const f of m.figures.filter((u) => u.owner >= 0)) {
      const steps = reach(m, f.cell, m.mission!.book.roster[f.role].speed)
      expect(steps.size, mode + ' ' + f.cell).toBeGreaterThan(0)
      expect(m.figures.every((g) => !steps.has(g.cell))).toBe(true)
    }
    if (mode === 'citadels') {
      expect(reach(m, 72, 2).has(54)).toBe(true)
      m.figures.find((f) => f.cell === 63)!.owner = 1
      expect(reach(m, 72, 2).has(54)).toBe(false)
    }
  }
})
