import { z } from 'zod'

export const hallSize = { x: 18, z: 12 }
export const tableEdge = { x: 6.7675, z: 4.375 }
export const Walk = z.strictObject({
  x: z.number().min(-hallSize.x).max(hallSize.x),
  z: z.number().min(-hallSize.z).max(hallSize.z),
})
export type Point = z.infer<typeof Walk>
export type Positions = Record<number, Point>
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
export const Decor = z.strictObject({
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
export type Decor = z.infer<typeof Decor>
export type Desk = Point & { scale: number; xEdge: number; zEdge: number }
export function desks(size: LayoutSize = 1): Desk[] {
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
  return coords.map(([x, z, scale]) => ({
    x,
    z,
    scale,
    xEdge: 4.15 * scale + 0.75,
    zEdge: 2.5 * scale + 0.75,
  }))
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
