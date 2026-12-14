import { it, expect } from 'vitest'
import { act, project, start } from '../packages/engine/src'
import { finish } from '../packages/engine/src/editionHelpers'
import { edition } from '../packages/asset-library/src'
import {
  teamWin,
  totals,
  titles,
  supportsTeams,
  type Team,
  type Title,
} from '../packages/game-schema/src'
import { difference, applyPatch } from '../packages/networking/src'

const pairs: Team[] = ['Azur', 'Corail', 'Azur', 'Corail']
const sides: Team[][] = [
  pairs,
  [...pairs, 'Azur', 'Corail'],
  ['Or', 'Corail', 'Azur', 'Or', 'Corail', 'Azur'],
]
function game(id: Title, teams = pairs) {
  const d = edition(id, teams.length)
  d.settings.teams = teams
  return d
}
it('requires an explicit balanced formation for a compatible title', () => {
  for (const teams of [
    ['Azur', 'Azur', 'Azur', 'Corail'],
    ['Azur', 'Corail', 'Or', 'Azur'],
    ['Azur', 'Or', 'Azur', 'Or', 'Corail'],
    ['Azur', 'Azur', 'Azur', 'Azur'],
  ] as Team[][])
    expect(() => start(game('gale', teams))).toThrow()
  expect(() => start(game('briar'))).toThrow()
  const d = edition('gale', 4)
  d.players.forEach((p) => (p.team = 'same'))
  expect(project(start(d), 0).match!.hands.map((h) => h.length)).toEqual([6, 0, 0, 0])
  d.settings.teams = sides[1]
  expect(() => start(d)).toThrow()
})

for (const teams of sides)
  it(
    'plays every compatible game, preserving team boundaries · ' + teams.join(' '),
    () => {
      const n = teams.length
      for (const id of titles.filter((id) => supportsTeams(id, n))) {
        const d = game(id, teams)
        let s = start(d, 594)
        let r = 31
        while (s.winner === null && s.revision < 650) {
          const seat = s.active
          const v = project(s, seat)
          const m = v.match!
          expect(m.choices.length, id).toBeGreaterThan(0)
          if (s.revision % 19 === 0) {
            for (let viewer = -1; viewer < n; viewer++) {
              const view = project(s, viewer).match!
              expect(view.hands, id).toEqual(
                s.match!.hands.map((h, i) => (teams[i] === teams[viewer] ? h : [])),
              )
              expect(view.deck).toEqual([])
              if (viewer !== seat) expect(view.choices).toEqual([])
            }
          }
          r = (Math.imul(1664525, r) + 1013904223) >>> 0
          const next = act(d, s, { type: 'choose', index: r % m.choices.length })
          if (s.revision % 23 === 0) {
            const ally = teams.findIndex((t, i) => t === teams[seat] && seat !== i)
            const before = project(s, ally)
            const after = project(next, ally)
            expect(applyPatch(before, difference(before, after))).toEqual(after)
          }
          s = next
        }
        expect(s.winner, id).not.toBeNull()
        for (const victor of s.match!.victors) {
          for (const [i, team] of teams.entries())
            if (team === teams[victor]) expect(s.match!.victors, id).toContain(i)
        }
      }
    },
    50000,
  )

it('allows only rivals to counter, and credits the side that sheds its last card first', () => {
  const d = game('gale')
  const s = start(d)
  const m = s.match!
  m.hands[0] = [2, 3]
  m.wind = 0
  const turn = act(d, s, { type: 'choose', index: 0 })
  expect(turn.match!.classic!.exposed).toBe(0)
  const counter = { type: 'gale', choice: 'counter' } as const
  expect(() => act(d, turn, counter, 2)).toThrow()
  expect(() => act(d, turn, { type: 'choose', index: 0 }, 2)).toThrow()
  const next = act(d, turn, counter, 3)
  expect(project(next, 2).match!.hands[0]).toHaveLength(3)
  expect(project(next, 1).match!.hands[0]).toEqual([])
  turn.active = 0
  const end = act(d, turn, { type: 'choose', index: 0 })
  expect(end.match!.victors).toEqual([0, 2])
  expect(teamWin(end.match!)).toBe(true)
})
it('combines individual results and distinguishes a team victory from a draw', () => {
  const s = start(game('poker'))
  s.players.forEach((p, i) => (p.points = [4, 7, 5, 1][i]))
  expect(totals(s.match!, s.players)).toEqual([9, 8, 9, 8])
  finish(s)
  expect(s.match!.victors).toEqual([0, 2])
  expect(teamWin(s.match!)).toBe(true)
  s.players[3].points++
  finish(s)
  expect(s.match!.victors).toEqual([0, 1, 2, 3])
  expect(teamWin(s.match!)).toBe(false)
})
it('builds a single Prisme line out of two different players’ crystals', () => {
  const d = game('prism')
  let s = start(d)
  for (const col of [0, 1, 0, 1, 0, 1, 0]) {
    const index = project(s, s.active).match!.choices.findIndex(
      (o) => o.kind === 'drop' && o.cell! % 7 === col,
    )
    s = act(d, s, { type: 'choose', index })
  }
  expect(s.match!.winning).toHaveLength(4)
  expect(s.match!.victors.sort()).toEqual([0, 2])
})
it('allows allied healing but never targeted friendly fire', () => {
  const s = start(game('basalt'))
  const allies = s.match!.figures.filter((f) => f.owner === 2)
  s.match!.figures[0].cell = 15
  allies[0].cell = 16
  allies[0].hp--
  s.match!.figures[2].cell = 17
  const options = project(s, 0).match!.choices.filter((o) => o.cell === 16)
  expect(options.some((o) => o.kind === 'heal')).toBe(true)
  expect(options.some((o) => o.kind === 'push')).toBe(false)
})
