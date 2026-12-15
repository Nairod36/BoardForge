import { expect, it } from 'vitest'
import { edition } from '../packages/asset-library/src'
import { act, project, start } from '../packages/engine/src'
import type { Title, Move } from '../packages/game-schema/src'
import { tableBeat } from '../packages/renderer/src/TableMotion'

function opening(id: Title, filter: (m: Move) => boolean = () => true) {
  const d = edition(id, 2)
  if (id === 'blackjack') d.settings.variant = { values: { buyIn: 500 }, rules: [], guide: '' }
  const game = start(d, 47)
  function surface(s: typeof game, seat = -1) {
    const { revision, active, match } = project(s, seat)
    return { revision, active, match: match!, colors: ['#fff', '#000'] }
  }
  const index = surface(game, game.active).match.choices.findIndex(filter)
  expect(index).toBeGreaterThanOrEqual(0)
  const next = act(d, game, { type: 'choose', index })
  const before = surface(game)
  const after = surface(next)
  const beat = tableBeat(before, after)
  expect(beat).toEqual(tableBeat(surface(game, 0), surface(next, 0)))
  return { before, after, beat }
}

it('tracks only the new move on a shared board, including captures and drops', () => {
  const { before, after, beat } = opening('chess', (o) => o.from === 52 && o.cell === 36)
  expect(beat).toMatchObject({ seat: 0, source: 52, target: 36 })
  expect(tableBeat(after, after)).toBeUndefined()
  expect(tableBeat(before, { ...after, revision: before.revision + 2 })).toBeUndefined()
  const disks = opening('reversi')
  expect(disks.beat?.flip).toHaveLength(1)
  expect(disks.beat?.flip).not.toContain(disks.beat?.target)
  const four = opening('four')
  expect(four.beat?.target).toBeTypeOf('number')
  expect(tableBeat(before, four.after)).toBeUndefined()
})
it('moves card backs between seats without exposing their faces or the selected slot', () => {
  for (const id of ['oldmaid', 'hearts'] as const) {
    const { beat } = opening(id)
    expect(beat?.draw).toBeDefined()
    expect(beat?.origin).toBeDefined()
    expect(beat?.origin).not.toEqual(beat?.draw)
    expect(beat?.played).toBeUndefined()
    expect(beat?.source).toBeUndefined()
  }
  expect(opening('blackjack').beat?.stake).toBeDefined()
})
