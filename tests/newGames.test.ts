import { describe, it, expect } from 'vitest'
import { edition } from '../packages/asset-library/src'
import { start, act, project, decide } from '../packages/engine/src'
import { parlorIds, collection } from '../packages/game-schema/src'
import { captures, playable } from '../packages/engine/src/parlorCards'
describe('Jeux de salon', () => {
  for (const id of parlorIds)
    for (let n = 2; n <= collection[id].max; n++) {
      it(id + ' · ' + n + ' joueurs', () => {
        for (const seed of [13, 21, 46]) {
          const definition = edition(id, n)
          let state = start(definition, seed)
          for (let step = 0; step < 180 && state.winner === null; step++) {
            const seat = state.active
            const observer = project(state, -1).match!
            expect(observer.hands.flat()).toEqual([])
            expect(observer.choices).toEqual([])
            expect(observer.parlor?.secret).toBeUndefined()
            expect(observer.parlor?.votes).toBeUndefined()
            expect(observer.sealed.every((v) => v < 0)).toBe(true)
            if (id === 'tarot') expect(observer.sets.flat()).toEqual([])
            const move = decide(
              { definition, state, seat, level: seed === 13 ? 'easy' : 'medium' },
              () => ((step * 19 + seed) % 97) / 97,
            )
            expect(move?.type).toBe('choose')
            state = act(definition, state, move!, seat)
          }
          expect(state.winner).not.toBeNull()
          expect(state.match!.victors).toContain(state.winner)
          expect(state.players.every((p) => Number.isFinite(p.points))).toBe(true)
          if (id === 'tarot' || id === 'scopa') {
            const cards = state.match!.sets.flat()
            expect(cards.length).toBe(id === 'tarot' ? 78 : 40)
            expect(new Set(cards).size).toBe(cards.length)
          }
        }
      })
    }
  it('Scopa • priorité aux prises simples, puis toutes les sommes', () => {
    expect(captures([0, 1, 2, 12], 3)).toEqual([[2], [12]])
    expect(captures([0, 1, 10], 3)).toEqual([
      [0, 1],
      [1, 10],
    ])
  })
  it('Tarot • fourniture, surcoupe et Excuse', () => {
    expect(playable([2, 56, 77], [3, 60])).toEqual([2, 77])
    expect(playable([16, 56, 61, 77], [3, 60])).toEqual([61, 77])
    expect(playable([16, 56, 77], [3, 60])).toEqual([56, 77])
  })
})
