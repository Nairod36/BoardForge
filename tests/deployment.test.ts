import { describe, it, expect } from 'vitest'
import { astraKit, zone, blank, refit, beaconRun, firstLight } from '../packages/asset-library/src'
import { builder } from '../packages/editor/src'
import { act, astra as A, decide, project, start } from '../packages/engine/src'
import { applyPatch, difference } from '../packages/networking/src'
import type { GameState, GameAction } from '../packages/game-schema/src'

function scenario() {
  const d = astraKit('skirmish')
  d.entities = d.entities.filter((e) => e.id.startsWith('scout'))
  const field = d.settings.astra!.field
  field.starts = [
    [45, 46, 47],
    [53, 52, 51],
  ]
  field.zones = [{ ...zone('Marsh', '#112233', [47]), deny: ['deploy'] }]
  return d
}
type Action = Extract<GameAction, { type: 'deployment' }>
const order = (s: GameState, kind: Action['kind'], id?: string, dest?: number): Action => ({
  type: 'deployment',
  kind,
  revision: s.revision,
  id,
  dest,
})
describe('starting areas', () => {
  it('keeps existing scenarios fixed, handles hex and square boards and remaps painted areas', () => {
    for (const grid of ['hex', 'square'] as const) {
      const d = astraKit('wargame')
      d.board.grid = grid
      refit(d)
      expect(start(d).astra?.deployment).toBeUndefined()
      d.settings.astra!.field.starts = builder.startingAreas(d)
      const before = d.settings.astra!.field.starts.flat()
      expect(new Set(before).size).toBe(before.length)
      expect(builder.deployment(d)).toEqual([])
      expect(start(d).entities.every((q) => !A.live(q))).toBe(true)
      const old = d.board.cols
      builder.resize(d, { cols: old + 1 })
      expect(d.settings.astra!.field.starts.flat()).toEqual(
        before.map((n) => n + Math.floor(n / old)),
      )
    }
  })
  it('rejects incomplete, overlapping and out of range scenarios before opening a room', () => {
    const d = scenario()
    const f = d.settings.astra!.field
    f.starts = [[46], [53]]
    expect(() => start(d)).toThrow(/Outside starting area/)
    f.starts = [
      [45, 46],
      [46, 53],
    ]
    expect(() => start(d)).toThrow(/Invalid starting areas/)
    f.starts = [[45], [53, 200]]
    expect(() => start(d)).toThrow(/Invalid starting areas/)
  })
  it('enforces seats, deployment permissions and readiness and permits edits without charging actions', () => {
    const d = scenario()
    let s = start(d)
    expect(start(d, d.settings.seed, true).entities.length).toBe(2)
    expect(() => act(d, s, { type: 'end' })).toThrow(/Deployment/)
    expect(() => act(d, s, order(s, 'ready'))).toThrow(/Incomplete/)
    expect(() => act(d, s, order(s, 'default'), 1)).toThrow(/Inactive/)
    expect(() => act(d, s, order(s, 'place', 'scout-1', 45))).toThrow(/Not your/)
    expect(() => act(d, s, order(s, 'place', 'scout-0', 52))).toThrow(/Outside/)
    expect(() => act(d, s, order(s, 'place', 'scout-0', 47))).toThrow(/Marsh/)
    expect(() => act(d, s, order(s, 'place', 'scout-0', 45 + 99))).toThrow(/No surface/)
    const first = order(s, 'place', 'scout-0', 45)
    s = act(d, s, first)
    expect(() => act(d, s, first)).toThrow(/Stale/)
    s = act(d, s, order(s, 'reserve', 'scout-0'))
    expect(s.entities).toEqual([])
    s = act(d, s, order(s, 'default'))
    s = act(d, s, order(s, 'place', 'scout-0', 46))
    expect(s.entities).toHaveLength(1)
    expect(s.entities[0].components.Transform.position).toEqual(A.center(d.board, 46))
    expect(JSON.stringify(project(s, 1))).not.toContain('scout-0')
    expect(JSON.stringify(project(s, -1))).not.toContain('scout-0')
    s = act(d, s, order(s, 'ready'))
    expect(s.active).toBe(1)
    expect(() => act(d, s, order(s, 'default'), 0)).toThrow(/Inactive/)
    s = act(d, s, order(s, 'place', 'scout-1', 52))
    const after = act(d, s, order(s, 'ready'))
    for (const seat of [0, 1, -1]) {
      const from = project(s, seat),
        to = project(after, seat)
      expect(applyPatch(from, difference(from, to))).toEqual(to)
    }
    expect(after.astra?.deployment).toBeUndefined()
    expect([after.turn, after.active, after.phase]).toEqual([1, 0, 0])
    expect(after.astra?.stats['scout-0'].individual).toBe(0)
    expect(after.players.map((p) => p.points)).toEqual([0, 0])
    expect(() => act(d, after, order(after, 'default'))).toThrow()
    expect(
      act(d, after, {
        type: 'astra',
        kind: 'move',
        id: 'scout-0',
        dest: 45,
        group: 'individual',
        revision: after.revision,
      }).turn,
    ).toBe(1)
  })
  it('checks occupied spaces, keeps formation membership and lets computer seats finish', () => {
    const d = astraKit('wargame')
    d.settings.astra!.field.starts = builder.startingAreas(d)
    let s = start(d)
    s = act(d, s, order(s, 'place', 'scout-0', 45))
    expect(() => act(d, s, order(s, 'place', 'mystic-0', 45))).toThrow(/Occupied/)
    for (let i = 0; i < 4; i++) {
      const choice = decide({
        definition: d,
        state: s,
        seat: s.active,
        level: 'hard',
        turnActions: 20,
      })!
      expect(choice.type).toBe('deployment')
      s = act(d, s, choice)
    }
    expect(s.astra?.deployment).toBeUndefined()
    expect(A.formation(s, s.entities.find((e) => e.id === 'scout-0')!, 'squad')).toHaveLength(3)
  })
})
it('shapes a flat summit and a linear falloff on either grid, including a previously high rim', () => {
  for (const grid of ['square', 'hex'] as const) {
    const d = blank()
    d.board.grid = grid
    const row = 3 * d.board.cols
    builder.terrain(d, [row + 7], 'flat', 2, 1)
    builder.terrain(d, [row, row + 1], 'hill', 2, 6)
    for (const [i, h] of [2, 2, 5 / 3, 4 / 3, 1, 2 / 3, 1 / 3, 0, 0].entries())
      expect(A.center(d.board, row + i)[1]).toBeCloseTo(h)
    builder.terrain(d, [row + 2], 'hill', 1, 1)
    expect(A.center(d.board, row + 2)[1]).toBe(1)
    expect(A.center(d.board, row + 3)[1]).toBe(0)
  }
})

it('initializes the four built-in scenarios only after placement, including pre-turn scouts', () => {
  for (const d of [astraKit('skirmish'), astraKit('wargame'), beaconRun(), firstLight()]) {
    const fixed = start(d)
    d.settings.astra!.field.starts = builder.startingAreas(d)
    let s = start(d)
    expect(s.astra!.scouting).toBeUndefined()
    for (const _ of d.players) {
      s = act(d, s, order(s, 'default'))
      s = act(d, s, order(s, 'ready'))
    }
    expect(s.active).toBe(fixed.active)
    expect(s.astra!.scouting).toBe(fixed.astra!.scouting)
    expect(s.astra!.stats).toEqual(fixed.astra!.stats)
    expect(s.turn).toBe(1)
    expect(s.seed).toBe(fixed.seed)
  }
})
