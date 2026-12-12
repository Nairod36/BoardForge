import { expect, it } from 'vitest'
import { prepare, propose } from '../packages/editor/src/commands'
import { blank } from '../packages/asset-library/src'
import { Graph } from '../packages/game-schema/src'
import { node } from '../packages/rules-engine/src'
it('validates a complete batch before simulation and keeps the source untouched', async () => {
  const d = blank()
  const ops = [
    { op: 'createEntity', kind: 'die', name: 'D6', id: 'dice' },
    { op: 'createVictoryCondition', id: 'finish', trigger: 'roll', source: 'die', value: 1 },
    { op: 'simulateGame', seed: 3, actions: [{ type: 'roll', id: 'dice' }] },
  ]
  const res = await propose({ propose: async () => ops }, 'Un dé', d, new AbortController().signal)
  expect(res.next.entities).toHaveLength(1)
  expect(res.log[0]).toContain('victoire de Joueur 1')
  expect(() => prepare(d, [...ops, { op: 'createTeam', name: 'A', seats: [4] }])).toThrow()
  expect(() => prepare(d, [{ op: 'run', code: 'noop' }])).toThrow()
  expect(d).toEqual(blank())
})
it('rejects a long path even when the deepest nodes were visited first', () => {
  const nodes = Array.from({ length: 34 }, (_, i) => node('effect', 'a' + i, 0, 0))
  const edges = nodes.slice(1).map((n, i) => ({ source: n.id, target: nodes[i].id }))
  expect(Graph.safeParse({ nodes, edges }).success).toBe(false)
})
import { deckFile } from '../packages/asset-library/src'
it('validates every batch card before appending it', () => {
  const cards = deckFile('name,cost,power,effect\r\n"Joie, été",1,2,heal')
  expect(cards[0].name).toBe('Joie, été')
  expect(deckFile(JSON.stringify(cards))).toEqual(cards)
  expect(() => deckFile('name,cost,power,effect\na,2,4,other')).toThrow()
})
