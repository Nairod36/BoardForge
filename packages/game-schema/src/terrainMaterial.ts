import { z } from 'zod'

// Fixed raster dimensions bound GPU memory and keep external URLs out of projects.
export const terrainChannels = ['albedo', 'normal', 'rough', 'metal'] as const
export type TerrainChannel = (typeof terrainChannels)[number]
export const mapSize = (slot: TerrainChannel) => (slot === 'albedo' ? 256 : 128)
export const mapChannels = (slot: TerrainChannel) =>
  slot === 'albedo' || slot === 'normal' ? 3 : 1
function raster(slot: TerrainChannel) {
  const bytes = mapSize(slot) ** 2 * mapChannels(slot)
  return z
    .string()
    .length(Math.ceil(bytes / 3) * 4)
    .regex(bytes % 3 === 1 ? /^[a-zA-Z0-9+/]+==$/ : /^[a-zA-Z0-9+/]+$/)
}
const unit = z.number().min(0).max(1)
export const TerrainFinish = z
  .object({
    name: z.string().trim().min(1).max(80),
    albedo: raster('albedo').optional(),
    normal: raster('normal').optional(),
    rough: raster('rough').optional(),
    metal: raster('metal').optional(),
    roughness: unit,
    metalness: unit,
    strength: z.number().min(0).max(3),
  })
  .strict()
export type TerrainFinish = z.infer<typeof TerrainFinish>
export const TerrainSwatch = z
  .object({
    finish: TerrainFinish,
    tint: z.string().regex(/^#[0-9a-f]{6}$/i),
    repeat: z.number().min(0.1).max(12),
  })
  .strict()
export type TerrainSwatch = z.infer<typeof TerrainSwatch>
