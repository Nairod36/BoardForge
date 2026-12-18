import { expect, it } from 'vitest'
import {
  actionPages,
  dieResult,
  diceTrays,
  pageTime,
  type AstraRoll,
  type PublicRoll,
} from '../packages/game-schema/src'
import { edition, astraKit } from '../packages/asset-library/src'
import { start, project, act } from '../packages/engine/src'
import { botDelay } from '../apps/multiplayer/src/bots'

it('shows natural hits, ordinary saves, discarded checks and neutral dice correctly', () => {
  const roll: AstraRoll = {
    name: 'Scout',
    item: 'JET01',
    sides: 6,
    values: [1, 2, 6],
    threshold: 4,
    bonus: 3,
    hits: 2,
    color: '#ffffff',
  }
  expect(dieResult(roll, 0)).toBe('failure')
  expect(dieResult(roll, 1)).toBe('success')
  expect(dieResult({ ...roll, bonus: -4 }, 2)).toBe('success')
  expect(dieResult({ ...roll, item: 'JET03', threshold: 7, bonus: 0 }, 2)).toBe('failure')
  expect(dieResult({ ...roll, item: 'ACT02' }, 0)).toBe('neutral')
  const check: PublicRoll = {
    seat: 0,
    values: [1, 20],
    kind: 'check',
    kept: 1,
    threshold: 25,
    sides: 20,
  }
  expect(dieResult(check, 0)).toBe('ignored')
  expect(dieResult(check, 1)).toBe('success')
  expect(dieResult({ ...check, bonus: 40, kept: 0 }, 0)).toBe('failure')
  expect(dieResult({ seat: 0, sides: 6, values: [1] }, 0)).toBe('neutral')
})
it('keeps private rolls out of the projected recap and colours only public results', () => {
  const s = start(astraKit('skirmish'))
  s.events = [
    {
      revision: s.revision,
      player: 0,
      type: 'astra',
      trace: [],
      message: 'roll',
      audience: [0],
      rolls: [
        {
          seat: 0,
          name: 'A',
          item: 'JET01',
          sides: 6,
          values: [1, 6],
          threshold: 3,
          bonus: 0,
          hits: 1,
          color: '#fff',
        },
      ],
    },
  ]
  expect(project(s, -1).events).toHaveLength(0)
  expect(diceTrays(project(s, -1))![0].dice).toEqual([])
  expect(diceTrays(project(s, 0))![0].dice.map((d) => d.result)).toEqual(['failure', 'success'])
  expect(botDelay('easy', s)).toBeGreaterThanOrEqual(1800)
})
it('replays each monster separately before initiative and budgets enough reading time for the next bot', () => {
  const d = edition('briar', 2)
  let s = start(d, 7)
  for (let n = 0; n < 30 && s.winner === null; n++) {
    const options = project(s, s.active).match!.choices
    const index = Math.max(
      0,
      options.findIndex((o) => o.label === 'Fin de tour'),
    )
    s = act(d, s, { type: 'choose', index }, s.active)
    const event = project(s, -1).events[0]
    if (!event.enemies?.some((e) => e.action === 'attack')) continue
    const pages = actionPages(event)
    expect(pages.filter((p) => p.step)).toHaveLength(event.enemies.length)
    const attack = pages.find((p) => p.step?.action === 'attack')!
    expect(attack.dice[0]).toMatchObject({ seat: -1, kind: 'attack', name: attack.step!.actor })
    expect(attack.dice[0].threshold).toBeGreaterThan(0)
    expect(pages.at(-1)?.initiative).toBe(true)
    expect(pages.flatMap((p) => p.dice)).toEqual(event.dice)
    expect(botDelay('medium', s)).toBeGreaterThanOrEqual(pages.reduce((n, p) => n + pageTime(p), 0))
    expect(s.match!.mission!.enemies).toBeUndefined()
    return
  }
  throw Error('Expected a monster attack')
})
