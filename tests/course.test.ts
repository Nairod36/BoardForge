import { expect, it } from 'vitest'
import { blank } from '../packages/asset-library/src'
import { act, start } from '../packages/engine/src'
import { configureCourse } from '../apps/web/src/course'
it('builds a playable race with generic rules, bonus cells and one runner per player', () => {
  const d = blank()
  d.settings.path = [
    [-1, 0, 0],
    [1, 0, 0],
  ]
  d.settings.bonuses[1] = 5
  configureCourse(d)
  configureCourse(d)
  expect(d.entities).toHaveLength(3)
  const game = start(d)
  const done = act(d, game, { type: 'roll', id: d.entities[2].id })
  expect(done.winner).toBe(0)
  expect(done.players[0]).toMatchObject({ progress: 1, points: 5 })
  expect(game.winner).toBeNull()
})
