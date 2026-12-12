import { it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { act, start, project } from '../packages/engine/src'
import { fromJSON } from '../packages/game-schema/src'
function load(name: string) {
  return fromJSON(readFileSync('apps/web/src/examples/' + name + '.json', 'utf8'))
}
it.each([2, 3, 4])('finishes a %i-player path and checks turn limits', (n) => {
  const d = load('crystal-' + n)
  let s = start(d)
  const id = d.entities.find((e) => e.components.Dice)!.id
  for (let i = 0; i < 100 && s.winner === null; i++) {
    s = act(d, s, { type: 'roll', id })
    expect(() => act(d, s, { type: 'roll', id })).toThrow()
    if (s.winner === null) s = act(d, s, { type: 'end' })
  }
  expect(s.winner).not.toBeNull()
  expect(s.players[s.winner!].progress).toBe(d.settings.path.length - 1)
})
it('acquires regions, receives income and wins', () => {
  const d = load('kingdom')
  let s = start(d)
  for (let i = 0; i < 20 && s.winner === null; i++) {
    const id = s.entities.find(
      (e) => e.components.CustomProperties?.claimable && e.components.Ownership === undefined,
    )!.id
    const before = s.players[s.active].gold
    s = act(d, s, { type: 'claim', id })
    expect(s.players[s.active].gold).toBe(before - 2)
    if (s.winner === null) s = act(d, s, { type: 'end' })
  }
  expect(s.winner).toBe(0)
})
it('plays private cards and resolves lethal damage', () => {
  const d = load('arcane')
  let s = start(d)
  expect(project(s, 0).players[1].hand).toHaveLength(0)
  expect(project(s, 1).players[1].hand).toHaveLength(3)
  for (let turn = 0; turn < 32 && s.winner === null; turn++) {
    const p = s.players[s.active],
      deck = s.entities.find((e) => e.components.Ownership === s.active && !!e.components.Deck)!
    if (deck.components.Deck!.cards.length) s = act(d, s, { type: 'draw', id: deck.id })
    const index = s.players[s.active].hand.findIndex(
      (c) => c.effect === 'damage' && c.cost <= p.gold,
    )
    if (index >= 0) s = act(d, s, { type: 'play', index })
    if (s.winner === null) s = act(d, s, { type: 'end' })
  }
  expect(s.winner).not.toBeNull()
  expect(s.players[1 - s.winner!].health).toBeLessThanOrEqual(0)
})
