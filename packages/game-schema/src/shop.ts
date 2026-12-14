import { z } from 'zod'
import { avatars, cosmetics, type Profile } from './avatar'

// A cosmetic key is "slot:option". Avatars use the "animal" slot.
export const cosmeticSlots = ['animal', ...Object.keys(cosmetics)] as (
  | 'animal'
  | keyof typeof cosmetics
)[]
export const cosmeticCatalog: string[] = [
  ...avatars.map((a) => 'animal:' + a),
  ...Object.entries(cosmetics).flatMap(([slot, options]) => options.map((o) => slot + ':' + o)),
]
export const CosmeticKey = z
  .string()
  .regex(/^[a-z]+:[a-z0-9-]+$/)
  .max(64)

/** Every cosmetic key a profile wears. Colours are never locked. */
export function wornCosmetics(profile: Profile) {
  const keys = ['animal:' + profile.animal]
  if (profile.look)
    for (const slot of Object.keys(cosmetics) as (keyof typeof cosmetics)[])
      keys.push(slot + ':' + profile.look[slot])
  return keys
}

export type GradeBadge = { name: string; color: string }
export type Grade = GradeBadge & {
  id: string
  rank: number
  bonusPercent: number
  dailyBonus: number
}
export const GradeInput = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]{2,32}$/),
  name: z.string().trim().min(1).max(24),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  rank: z.int().min(0).max(1000),
  bonusPercent: z.int().min(0).max(1000),
  dailyBonus: z.int().min(0).max(100000),
})

export const shopKinds = ['grade', 'cosmetic', 'points'] as const
export const ShopItemInput = z
  .strictObject({
    id: z.uuid().optional(),
    kind: z.enum(shopKinds),
    name: z.string().trim().min(1).max(60),
    description: z.string().trim().max(400),
    pricePoints: z.int().min(0).max(10_000_000).nullable(),
    priceCents: z.int().min(1).max(1_000_000).nullable(),
    currency: z.enum(['EUR', 'USD']),
    gradeId: z.string().max(32).nullable(),
    durationDays: z.int().min(1).max(3650).nullable(),
    cosmeticKey: CosmeticKey.nullable(),
    points: z.int().min(1).max(10_000_000).nullable(),
    active: z.boolean(),
    sort: z.int().min(0).max(10000),
  })
  .superRefine((item, ctx) => {
    const ok =
      item.kind === 'grade'
        ? item.gradeId !== null && item.pricePoints !== null
        : item.kind === 'cosmetic'
          ? item.cosmeticKey !== null && item.pricePoints !== null
          : item.points !== null && item.priceCents !== null
    if (!ok) ctx.addIssue({ code: 'custom', message: 'Champs manquants pour ce type d’article' })
  })
export type ShopItemInput = z.infer<typeof ShopItemInput>
export type ShopItem = Omit<ShopItemInput, 'id'> & { id: string }

export const ShopSettings = z.strictObject({
  enabled: z.boolean(),
  dailyPoints: z.int().min(0).max(100000),
})
export type ShopSettings = z.infer<typeof ShopSettings>
export const defaultShopSettings: ShopSettings = { enabled: false, dailyPoints: 0 }

/** What the shop and the wardrobe need to know about the signed-in account. */
export type ShopState = {
  enabled: boolean
  preview: boolean
  admin: boolean
  points: number
  grade: (Grade & { expires: string | null }) | null
  owned: string[]
  locked: { key: string; gradeIds: string[]; pricePoints?: number }[]
  items: (ShopItem & { grade?: GradeBadge | null })[]
  daily: { points: number; available: boolean }
  payments: boolean
}
