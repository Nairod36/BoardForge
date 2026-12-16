import { z } from 'zod'
import { atelierKinds } from './atelier'

export const hallSize = { x: 18, z: 12 }
export const tableEdge = { x: 6.7675, z: 4.375 }
export const Walk = z.strictObject({
  x: z.number().min(-hallSize.x).max(hallSize.x),
  z: z.number().min(-hallSize.z).max(hallSize.z),
})
export type Point = z.infer<typeof Walk>
export type Location = Point & { velocity?: Point }
export type Positions = Record<number, Location>
export const direction = z
  .strictObject({ x: z.int().min(-1).max(1), z: z.int().min(-1).max(1) })
  .refine((p) => p.x !== 0 || p.z !== 0)
export const tickSeconds = 0.05
export const walkSpeed = 8
// Clip each axis independently to slide along a table or wall.
export function advanceWalker(point: Point, delta: Point, tables: Desk[]): Point {
  const next = { x: point.x, z: point.z }
  for (const k of ['x', 'z'] as const) {
    next[k] = Math.min(hallSize[k], Math.max(-hallSize[k], next[k] + delta[k]))
    for (const desk of tables)
      if (insideDesk(next, desk)) {
        const edge = k === 'x' ? desk.xEdge : desk.zEdge
        next[k] = desk[k] + (point[k] < desk[k] ? -edge : edge)
      }
  }
  return next
}
export function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.z - b.z)
}
export function proximity(positions: Positions | undefined, listener: number, speaker: number) {
  if (!positions) return 1
  const a = positions[listener],
    b = positions[speaker]
  if (!a || !b) return 0
  return 1 / (1 + (Math.max(0, distance(a, b) - 3) / 4.8) ** 2)
}

export const LayoutSize = z.union([z.literal(1), z.literal(2), z.literal(3)])
export type LayoutSize = z.infer<typeof LayoutSize>
export const themes = ['twilight', 'garden', 'neon'] as const
const dye = z.string().regex(/^#[a-f0-9]{6}$/i)
export const Ornament = z.strictObject({
  kind: z.enum(atelierKinds),
  color: dye,
  angle: z.int().min(0).max(359),
  scale: z.number().min(0.55).max(1.5),
})
export type Ornament = z.infer<typeof Ornament>
export const Interior = z.strictObject({
  wall: dye.optional(),
  wood: dye.optional(),
  trim: dye.optional(),
  cloth: dye.optional(),
  sofa: dye.optional(),
  rug: dye.optional(),
  lights: z.enum(['candle', 'day', 'moon']).optional(),
  floor: z.enum(['wood', 'tile', 'marble']).optional(),
  pattern: z.enum(['stars', 'sun', 'plain', 'none']).optional(),
  plants: z.boolean().optional(),
  garland: z.boolean().optional(),
  collection: z.array(Ornament.nullable()).length(6).optional(),
})
export type Interior = z.infer<typeof Interior>
export const ScreenPosition = z.strictObject({
  x: z.number().min(-3.5).max(3.5),
  y: z.number().min(2.4).max(3.45),
  scale: z.number().min(0.6).max(1.25),
})
export type ScreenPosition = z.infer<typeof ScreenPosition>
export const screenDefault: ScreenPosition = { x: 0, y: 3, scale: 1 }
export const Decor = z
  .strictObject({
    display: ScreenPosition.optional(),
    positions: z.array(Walk).min(1).max(3).optional(),
    interior: Interior.optional(),
    listed: z.boolean().optional(),
    theme: z.enum(themes),
    layout: LayoutSize,
    screen: z.boolean(),
    name: z
      .string()
      .trim()
      .min(1)
      .max(48)
      .regex(/^[^\p{C}]*$/u),
  })
  .refine(
    (value) =>
      fitsRoom(value.layout, value.positions, value.screen ? (value.display?.x ?? 0) : undefined),
    'Emplacement indisponible',
  )
export type Decor = z.infer<typeof Decor>
export type Desk = Point & { scale: number; xEdge: number; zEdge: number }
export function desks(size: LayoutSize = 1, points?: Point[]): Desk[] {
  const coords =
    size === 1
      ? [[0, 0, 1.45]]
      : size === 2
        ? [
            [-8.75, 0, 1.37],
            [8.75, 0, 1.37],
          ]
        : [
            [-8.8, -3.2, 1.14],
            [8.8, -3.2, 1.14],
            [0, 6.35, 1.14],
          ]
  return coords.map(([x, z, scale], i) => ({
    x: points?.[i]?.x ?? x,
    z: points?.[i]?.z ?? z,
    scale,
    xEdge: 4.15 * scale + 0.75,
    zEdge: 2.5 * scale + 0.75,
  }))
}
// Keep a walkway around the furniture, the cinema and the back-wall attractions.
export function fitsRoom(layout: LayoutSize, positions?: Point[], cinema?: number) {
  if (positions && positions.length !== layout) return false
  const plan = desks(layout, positions)
  return plan.every(
    (d, i) =>
      Math.abs(d.x) + d.xEdge <= 17.6 &&
      d.z + d.zEdge <= 11.55 &&
      d.z - d.zEdge >= -10.55 &&
      (cinema === undefined ||
        Math.abs(d.x - cinema) >= d.xEdge + 4.65 ||
        d.z - d.zEdge >= -7.95) &&
      plan
        .slice(0, i)
        .every(
          (q) =>
            Math.abs(q.x - d.x) >= q.xEdge + d.xEdge + 0.2 ||
            Math.abs(q.z - d.z) >= q.zEdge + d.zEdge + 0.2,
        ),
  )
}
export function insideDesk(p: Point, d: Desk) {
  return Math.abs(p.x - d.x) < d.xEdge - 1e-6 && Math.abs(p.z - d.z) < d.zEdge - 1e-6
}
export function chair(d: Desk, n: number): Point {
  const side = n % 2 ? 1 : -1
  if (n < 4) return { x: d.x + side * (d.xEdge + 0.12), z: d.z + (n < 2 ? 1.08 : -1.1) }
  const pair = Math.floor((n - 4) / 2)
  return {
    x: d.x + side * (1.08 + (pair % 3) * 1.9),
    z: d.z + (pair < 3 ? -1 : 1) * (d.zEdge + 0.1),
  }
}

// Coordinates are in the same world as the desks and the avatars.
export const tvWall = { x: 0, z: -13.3 }
export const sofaZ = -9.32
export function onSofa(p?: Point, x = 0) {
  return !!p && Math.abs(p.z - sofaZ) < 1.08 && Math.abs(p.x - x) <= 4.48
}
export function televisionGain(p?: Point, x = 0) {
  if (!p) return 0
  const d = Math.max(0, distance(p, { ...tvWall, x }) - 5)
  const fade = Math.min(1, d / 9)
  return 1 - fade * fade * (3 - 2 * fade)
}
export function sofaPlace(positions: Positions, seat: number, offset = 0) {
  const places = [-1, 1, -3, 3].map((x) => ({ x: x + offset, z: sofaZ }))
  const other = Object.entries(positions).filter(([i]) => +i !== seat)
  return (
    places.find((p) => other.every(([, q]) => distance(p, q) > 1.4)) ?? places[Math.abs(seat) % 4]
  )
}

export const galleryDefaults: Ornament[] = [
  { kind: 'drake', color: '#83c5b6', scale: 1.18, angle: 30 },
  { kind: 'rocket', color: '#ed6258', scale: 1, angle: 325 },
  { kind: 'pagoda', color: '#f38267', scale: 1, angle: 30 },
  { kind: 'planet', color: '#7da8ff', scale: 1, angle: 335 },
  { kind: 'fox', color: '#ffab53', scale: 1.17, angle: 45 },
  { kind: 'trophy', color: '#ffb732', scale: 1.14, angle: 315 },
]
export const finishes = {
  twilight: {
    wood: '#673944',
    trim: '#f8bb76',
    wall: '#484070',
    cloth: '#146a71',
    sofa: '#ab4863',
    rug: '#40315e',
  },
  garden: {
    wood: '#6c4337',
    trim: '#ffd18f',
    wall: '#346a61',
    cloth: '#3c7958',
    sofa: '#25766c',
    rug: '#255352',
  },
  neon: {
    wood: '#3b2763',
    trim: '#5decf5',
    wall: '#342376',
    cloth: '#563591',
    sofa: '#7950ba',
    rug: '#402d6b',
  },
}
