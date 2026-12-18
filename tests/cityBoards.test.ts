import { it, expect } from 'vitest'
import { edition } from '../packages/asset-library/src'
import { start, act, project } from '../packages/engine/src'
import {
  caseEvidence,
  diceTrays,
  hallPaths,
  portRent,
  ports,
  hallLinks,
} from '../packages/game-schema/src'
for (const id of ['quays', 'alibis'] as const)
  it('publishes a single throw on the right rail for ' + id, () => {
    const d = edition(id, 3)
    let s = start(d, 7)
    expect(diceTrays(project(s, -1))?.map((t) => t.dice)).toEqual([[], [], []])
    s = act(d, s, { type: 'choose', index: 0 })
    const dice = s.match!.market
    expect(dice).toHaveLength(2)
    expect(dice.every((x) => x >= 1 && x <= 6)).toBe(true)
    for (const seat of [-1, 0, 1, 2]) {
      const trays = diceTrays(project(s, seat))!
      expect(trays[0].dice.map((x) => x.value)).toEqual(dice)
      expect(trays[1].dice).toEqual([])
    }
    const rev = s.revision
    s = act(d, s, { type: 'choose', index: 0 })
    expect(s.events[0].dice).toBeUndefined()
    expect(diceTrays(project(s, 0))![0].revision).toBe(rev)
  })
it('uses doors, blocked corridors and a turn-ending room entry', () => {
  for (let i = 0; i <= 28; i++) for (const k of hallLinks(i)) expect(hallLinks(k)).toContain(i)
  const paths = hallPaths(9, 2, [10])
  expect(paths.has(10)).toBe(false)
  expect(paths.get(0)).toEqual([9, 8, 0])
  expect(paths.has(1)).toBe(false)
  const d = edition('alibis', 4)
  let s = start(d, 4)
  s = act(d, s, { type: 'choose', index: 0 })
  const moves = project(s, 0).match!.choices
  s = act(d, s, { type: 'choose', index: moves.findIndex((x) => x.slot === 0) })
  expect(s.match!.tokens[0]).toBe(0)
  expect(project(s, 0).match!.choices.every((o) => o.label.includes('Serre'))).toBe(true)
})
it('allows a mortgage to pay debt and removes rent until redemption', () => {
  const d = edition('quays', 2)
  let s = start(d, 14)
  const m = s.match!
  expect(ports).toHaveLength(28)
  m.owners[1] = m.owners[2] = 0
  expect(portRent(m.owners, m.tiles, 1)).toBe(12)
  m.parlor!.debt = { owner: 1, sum: 25 }
  m.parlor!.phase = 'Régler la dette'
  s.players[0].points = 0
  const i = project(s, 0).match!.choices.findIndex((o) => o.port === 1)
  s = act(d, s, { type: 'choose', index: i })
  expect(s.players[0].points).toBe(5)
  expect(s.players[1].points).toBe(1025)
  expect(s.match!.parlor!.debt).toBeUndefined()
  expect(portRent(m.owners, m.tiles, 1, s.match!.parlor!.mortgage)).toBe(0)
})

it('does not let a player immediately buy back a mortgage or accuse with known evidence', () => {
  const d = edition('quays', 2)
  let s = start(d, 7)
  s.match!.owners[1] = 0
  s.match!.parlor!.phase = 'Gestion'
  const index = project(s, 0).match!.choices.findIndex((o) => o.label.startsWith('Hypothéquer'))
  expect(index).toBeGreaterThanOrEqual(0)
  s = act(d, s, { type: 'choose', index })
  expect(project(s, 0).match!.choices.some((o) => o.label.startsWith('Racheter'))).toBe(false)
  const m = project(start(edition('alibis', 6), 18), 0).match!
  const cases = m.choices.filter((o) => o.caseId !== undefined)
  expect(cases.length).toBeGreaterThan(0)
  for (const o of cases)
    expect(caseEvidence(o.caseId!).some((c) => m.hands[0].includes(c))).toBe(false)
})
