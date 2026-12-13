import { it, expect } from 'vitest'
import { createRequire } from 'node:module'
const { OrthographicCamera, Vector3 } = createRequire(
  new URL('../packages/renderer/package.json', import.meta.url),
)('three') as typeof import('three')
import {
  clampLens,
  frameSize,
  preset,
  presets,
  unproject,
  feltBasis,
  radians,
  zoomAt,
  shortAngle,
  type Shot,
} from '../packages/renderer/src/tableCamera'
import { Walking } from '../apps/multiplayer/src/walking'
import { desks, distance, insideDesk, hallSize } from '../packages/game-schema/src'
it('maps screen drags back to local tables through tilt, rotation, zoom and viewport sizes', () => {
  for (const { scale, x, z } of [...desks(1), ...desks(2), ...desks(3)])
    for (const [width, height] of [
      [412, 795],
      [1192, 693],
    ]) {
      for (const [pitch, yaw] of [
        [24, -165],
        [33, 90],
        [62, 222],
        [90, 0],
        [90, -90],
        [82, 55],
      ]) {
        const p = pitch * radians,
          a = yaw * radians
        const c = new OrthographicCamera(-width / 2, width / 2, height / 2, -height / 2, 0.1, 240)
        c.zoom = 79.3
        c.rotation.set(-p, a, 0, 'YXZ')
        c.position.set(x + 8, 40, z + 4)
        c.updateProjectionMatrix()
        c.updateMatrixWorld()
        const middle = new Vector3(x, 2.089, z).project(c)
        for (const [ox, oz] of [
          [-3, 1.23],
          [0.78, -1.89],
          [0, 0.7],
          [2.1, 1.9],
        ]) {
          const pos = new Vector3(x + ox * scale, 2.089, z + oz * scale).project(c)
          const v = unproject(
            ((pos.x - middle.x) * width) / 2,
            ((middle.y - pos.y) * height) / 2,
            c.zoom * scale,
            feltBasis(a, p),
          )
          expect(v.x).toBeCloseTo(ox, 6)
          expect(v.z).toBeCloseTo(oz, 6)
        }
      }
    }
})
it('keeps the pointed position fixed while zooming and handles wraparound', () => {
  const lens = preset('iso')
  const z = zoomAt(lens, 2, { x: 1, z: -1 })
  expect([z.x, z.z, z.zoom]).toEqual([0.5, -0.5, 2])
  expect(clampLens({ ...z, zoom: 55, pitch: 0 }).pitch).toBe(24)
  expect(shortAngle(358 * radians) / radians).toBeCloseTo(-2)
  for (const mode of Object.keys(presets) as Shot[]) {
    const { pitch, yaw } = presets[mode]
    const fit = frameSize(mode, 4.85, pitch * radians, yaw * radians)
    expect(fit.w).toBeGreaterThan(4)
    expect(fit.h).toBeGreaterThan(2)
  }
})
it('moves continuously at a constant speed between keyboard updates and stops on release or timeout', () => {
  const h = new Walking(2)
  h.enter(0)
  expect(h.drive(0, { x: 2, z: 0 }, 0)).toBe(false)
  expect(h.drive(0, { x: 1, z: 0 }, 0)).toBe(true)
  for (let i = 1; i <= 38; i++) {
    const before = h.positions[0]
    if (i === 14 || i === 28) h.drive(0, { x: 1, z: 0 }, i * 50)
    expect(h.step(0.4, i * 50)).toBe(true)
    expect(h.positions[0].x - before.x).toBeCloseTo(0.4, 8)
    expect(h.positions[0].velocity?.x).toBeCloseTo(8)
  }
  const end = h.positions[0]
  h.drive(0, null, 1901)
  expect(h.step(0.4, 1950)).toBe(true)
  expect(h.positions[0]).toEqual({ x: end.x, z: end.z })
  expect(h.step(0.4, 2000)).toBe(false)
  h.drive(0, { x: -1, z: 1 }, 2100)
  h.step(0.4, 2150)
  expect(distance(end, h.positions[0])).toBeCloseTo(0.4)
  h.step(0.4, 3200)
  expect(h.positions[0].velocity).toBeUndefined()
  expect(h.step(0.4, 3300)).toBe(false)
  const stalled = h.positions[0]
  h.drive(0, { x: -1, z: 1 }, 3400)
  h.step(0.4, 3450)
  expect(distance(stalled, h.positions[0])).toBeCloseTo(0.4)
})
it('slides along edges, never crosses furniture, handles quick taps and click-to-walk takeover', () => {
  const h = new Walking()
  h.enter(0)
  const initial = h.positions[0]
  h.drive(0, { x: 0, z: 1 }, 100)
  h.drive(0, null, 110)
  h.step(0.4, 150)
  expect(distance(initial, h.positions[0])).toBeCloseTo(0.4)
  h.drive(0, { x: 1, z: -1 }, 150)
  for (let i = 0; i < 70; i++) {
    if (i % 8 === 0) h.drive(0, { x: 1, z: -1 }, 200 + i * 50)
    h.step(0.4, 200 + i * 50)
    expect(insideDesk(h.positions[0], desks()[0])).toBe(false)
    expect(Math.abs(h.positions[0].z)).toBeLessThanOrEqual(hallSize.z)
  }
  expect(h.positions[0].z).toBe(-hallSize.z)
  expect(h.move(0, initial)).toBe(true)
  for (let i = 0; i < 120; i++) h.step(0.4)
  expect(h.positions[0]).toEqual(initial)
  h.leave(0)
  expect(h.step()).toBe(false)
})
