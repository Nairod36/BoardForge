import { expect, it } from 'vitest'
import {
  desks,
  dimensions,
  fitTable,
  gameChair,
  hallSize,
  insideDesk,
  parseProject,
  rail,
  seatAngles,
} from '../packages/game-schema/src'
import { duel } from '../packages/asset-library/src'
import kingdom from '../apps/web/src/examples/kingdom.json'
import arcane from '../apps/web/src/examples/arcane.json'
import ether from '../apps/web/src/examples/ether.json'
import { feltBasis, frameSize } from '../packages/renderer/src/tableCamera'
it('fits rectangular and hex boards inside the felt without distortion', () => {
  for (const game of [duel(), ...[kingdom, arcane, ether].map((d) => parseProject(d))]) {
    const b = game.board
    const fit = fitTable(undefined, b)
    const [w, d] = dimensions(b)
    expect((w + 0.38) * fit.scale).toBeLessThan(fit.width)
    expect((d + 0.38) * fit.scale).toBeLessThan(fit.depth)
    expect(fit.width).toBeLessThanOrEqual(7.73)
    expect(fit.depth).toBeLessThanOrEqual(4.15)
    for (const yaw of [0, Math.PI / 2, Math.PI]) {
      const frame = frameSize('top', fit.width + 0.24, Math.PI / 2, yaw, fit)
      expect(frame.w).toBeGreaterThan(yaw === Math.PI / 2 ? fit.depth : fit.width)
    }
  }
})
it('seats each player at their own edge with their starting pieces in front of them', () => {
  for (const game of [duel(), ...[kingdom, arcane, ether].map((d) => parseProject(d))]) {
    const angles = seatAngles(2, undefined, game.entities)
    angles.forEach((a, i) => {
      const { b, d } = feltBasis((a * Math.PI) / 180, Math.PI / 2)
      const units = game.entities.filter((e) => e.components.Ownership === i)
      for (const unit of units) {
        const [x, , z] = unit.components.Transform.position
        expect(b * x + d * z).toBeGreaterThan(0)
      }
    })
  }
  for (const n of [1, 2, 3] as const) {
    for (const desk of desks(n)) {
      for (const angles of [[0, 180], [-90, 90], [-135, 45, 135, -45], seatAngles(6)]) {
        for (let seat = -8; seat < angles.length; seat++) {
          const point = gameChair(desk, seat, angles, fitTable())
          expect(desks(n).some((d) => insideDesk(point, d))).toBe(false)
          expect(Math.abs(point.x)).toBeLessThanOrEqual(hallSize.x)
          expect(Math.abs(point.z)).toBeLessThanOrEqual(hallSize.z)
        }
      }
    }
  }
  for (const n of [2, 3, 4, 5, 6]) {
    const places = seatAngles(n).map((_, i) => rail(i, n))
    expect(new Set(places.map((p) => [p.sign, p.x].join(','))).size).toBe(n)
  }
})
