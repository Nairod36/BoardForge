import { expect, it } from 'vitest'
import { act, start, project } from '../packages/engine/src'
import { entity, blank } from '../packages/asset-library/src'
import { difference, applyPatch } from '../packages/networking/src'

it('limits team and zone data before serializing views, traces and changes', () => {
  const d = blank()
  d.settings.turns = false
  d.players.forEach((p) => (p.team = 'A'))
  const zone = entity('cube', [2, 0, 1]),
    piece = entity('pawn', [0, 0, 0])
  piece.name = 'Pièce cachée'
  zone.components.Zone = { width: 2, depth: 2 }
  zone.components.Ownership = 0
  zone.components.Visibility = 'owner'
  const ally = entity('tree', [-2, 0, 0])
  ally.components.Visibility = 'team'
  ally.components.Ownership = 0
  d.entities = [zone, ally, piece]
  const s = start(d),
    other = project(s, 1)
  expect(other.entities).toHaveLength(2)
  expect(project(s, -1).entities).toHaveLength(1)
  const next = act(d, s, { type: 'move', id: piece.id, position: [2, 0, 1] })
  const projected = project(next, 1)
  expect(projected.entities).toHaveLength(1)
  expect(JSON.stringify(projected)).not.toContain('Pièce cachée')
  expect(projected.events).toHaveLength(0)
  expect(() => act(d, next, { type: 'move', id: piece.id, position: [0, 0, 0] }, 1)).toThrow()
  const patch = difference(other, projected)
  expect(patch.changed).toHaveLength(0)
  expect(patch.removed).toEqual([piece.id])
  expect(applyPatch(other, patch)).toEqual(projected)
  expect(applyPatch(projected, patch)).toBeUndefined()
})
it('lets only the game master reveal an object', () => {
  const d = blank()
  d.settings.gameMaster = true
  const e = entity('chest')
  e.components.Visibility = 'gm'
  d.entities = [e]
  const s = act(d, start(d), { type: 'end' })
  expect(project(s, 1).entities.length).toBe(0)
  expect(() => act(d, s, { type: 'reveal', id: e.id }, 1)).toThrow()
  expect(project(act(d, s, { type: 'reveal', id: e.id }, 0), 1).entities.length).toBe(1)
})
it('deals atomically, discards and resets the phase', () => {
  const d = blank(),
    deck = entity('deck')
  d.entities.push(deck)
  d.settings.phases = ['Pioche', 'Déplacement']
  const s = act(d, start(d), { type: 'deal', id: deck.id })
  expect(s.players.map((p) => p.hand.length)).toEqual([1, 1])
  const next = act(d, act(d, s, { type: 'discard', index: 0 }), { type: 'phase' })
  expect(next.phase).toBe(1)
  expect(next.players[0].hand).toHaveLength(0)
  expect(act(d, next, { type: 'end' }).phase).toBe(0)
  deck.components.Deck!.cards.length = 1
  expect(() => act(d, start(d), { type: 'deal', id: deck.id })).toThrow()
})
