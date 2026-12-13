import { z } from 'zod'

export const hallSize = { x: 12, z: 8 }
export const tableEdge = { x: 4.9, z: 3.25 }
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
