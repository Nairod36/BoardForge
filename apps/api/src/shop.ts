import type { FastifyInstance, FastifyRequest } from 'fastify'
import { database as db, type Prisma } from '@tableverse/database'
import {
  Profile,
  ShopSettings,
  defaultShopSettings,
  wornCosmetics,
  type ShopState,
} from '@tableverse/game-schema'
import { z } from 'zod'
import { isAdmin } from './admin'

type Tx = Prisma.TransactionClient
export type PointsReason = 'admin' | 'daily' | 'play' | 'purchase' | 'shop' | 'refund'

// No payment provider is configured yet. Point packs stay visible but cannot be bought.
export const paymentsEnabled = () => false

export async function shopSettings(tx: Tx = db): Promise<ShopSettings> {
  const row = await tx.setting.findUnique({ where: { key: 'shop' } })
  return ShopSettings.safeParse(row?.value).data ?? defaultShopSettings
}
export async function saveShopSettings(value: ShopSettings) {
  await db.setting.upsert({
    where: { key: 'shop' },
    create: { key: 'shop', value },
    update: { value },
  })
}

/** Changes a balance atomically and records it. Returns undefined if the balance is too low. */
export async function addPoints(
  tx: Tx,
  userId: string,
  delta: number,
  reason: PointsReason,
  note = '',
  actorId?: string,
) {
  const changed = await tx.user.updateMany({
    where: { id: userId, ...(delta < 0 ? { points: { gte: -delta } } : {}) },
    data: { points: { increment: delta } },
  })
  if (!changed.count) return undefined
  const { points } = await tx.user.findUniqueOrThrow({
    where: { id: userId },
    select: { points: true },
  })
  await tx.pointsEntry.create({
    data: { userId, delta, balance: points, reason, note: note.slice(0, 200), actorId },
  })
  return points
}

const gradeSelect = {
  id: true,
  name: true,
  color: true,
  rank: true,
  bonusPercent: true,
  dailyBonus: true,
} as const
export const activeGrade = <G>(user: { grade: G | null; gradeExpires: Date | null }) =>
  user.grade && (!user.gradeExpires || user.gradeExpires > new Date()) ? user.grade : null

/** Badge shown next to a name, or nothing when the grade has expired. */
export const gradeBadge = (user: {
  grade: { name: string; color: string } | null
  gradeExpires: Date | null
}) => {
  const grade = activeGrade(user)
  return grade ? { name: grade.name, color: grade.color } : undefined
}

const sameDay = (a: Date, b: Date) => a.toISOString().slice(0, 10) === b.toISOString().slice(0, 10)

async function account(id: string) {
  return db.user.findUniqueOrThrow({
    where: { id },
    select: {
      points: true,
      role: true,
      gradeExpires: true,
      dailyClaimedAt: true,
      grade: { select: gradeSelect },
      cosmetics: { select: { key: true } },
    },
  })
}

/** Cosmetics the profile wears that this account may not use. Administrators can wear anything. */
export async function forbiddenCosmetics(userId: string, profile: Profile) {
  const keys = wornCosmetics(profile)
  const locked = await db.lockedCosmetic.findMany({ where: { key: { in: keys } } })
  if (!locked.length) return []
  const user = await account(userId)
  if (user.role === 'admin') return []
  const owned = new Set(user.cosmetics.map((c) => c.key))
  const grade = activeGrade(user)?.id
  return locked
    .filter((l) => !owned.has(l.key) && !(grade && l.gradeIds.includes(grade)))
    .map((l) => l.key)
}

function dailyAmount(
  settings: ShopSettings,
  grade: { bonusPercent: number; dailyBonus: number } | null,
) {
  const base = settings.dailyPoints + (grade?.dailyBonus ?? 0)
  return Math.floor((base * (100 + (grade?.bonusPercent ?? 0))) / 100)
}

export async function shopState(userId: string): Promise<ShopState> {
  const [user, settings, locked, admin] = await Promise.all([
    account(userId),
    shopSettings(),
    db.lockedCosmetic.findMany({ select: { key: true, gradeIds: true }, orderBy: { key: 'asc' } }),
    isAdmin(userId),
  ])
  const visible = settings.enabled || admin
  const items = visible
    ? await db.shopItem.findMany({
        where: { active: true },
        orderBy: [{ sort: 'asc' }, { createdAt: 'asc' }],
        include: { grade: { select: { name: true, color: true } } },
      })
    : []
  const grade = activeGrade(user)
  const daily = dailyAmount(settings, grade)
  return {
    enabled: settings.enabled,
    preview: !settings.enabled && admin,
    admin,
    points: user.points,
    grade: grade ? { ...grade, expires: user.gradeExpires?.toISOString() ?? null } : null,
    owned: user.cosmetics.map((c) => c.key),
    locked,
    items: items.map(({ createdAt: _, ...item }) => item as ShopState['items'][number]),
    daily: {
      points: daily,
      available: daily > 0 && (!user.dailyClaimedAt || !sameDay(user.dailyClaimedAt, new Date())),
    },
    payments: paymentsEnabled(),
  }
}

export function shop(
  app: FastifyInstance,
  owner: (req: FastifyRequest) => Promise<string | undefined>,
  origin: string,
) {
  app.register(
    async (api) => {
      api.addHook('onRequest', async (req, rep) => {
        rep.header('Cache-Control', 'private, no-store')
        if (req.method === 'POST' && req.headers.origin !== origin) return rep.code(403).send()
      })
      // Public: guests see which cosmetics are reserved, never who owns them.
      api.get('/locks', async () => {
        const locks = await db.lockedCosmetic.findMany({
          select: { key: true, gradeIds: true },
          orderBy: { key: 'asc' },
        })
        if (!(await shopSettings()).enabled) return locks
        const offers = await db.shopItem.findMany({
          where: { active: true, kind: 'cosmetic' },
          select: { cosmeticKey: true, pricePoints: true },
          orderBy: { pricePoints: 'asc' },
        })
        return locks.map((lock) => ({
          ...lock,
          pricePoints: offers.find((i) => i.cosmeticKey === lock.key)?.pricePoints ?? undefined,
        }))
      })
      api.get('/', async (req, rep) => {
        const id = await owner(req)
        if (!id) return rep.code(401).send()
        return shopState(id)
      })

      api.post('/daily', { bodyLimit: 64 }, async (req, rep) => {
        const id = await owner(req)
        if (!id) return rep.code(401).send()
        const settings = await shopSettings()
        if (!settings.enabled && !(await isAdmin(id))) return rep.code(403).send()
        const result = await db.$transaction(async (tx) => {
          const user = await tx.user.findUniqueOrThrow({
            where: { id },
            select: { dailyClaimedAt: true, gradeExpires: true, grade: { select: gradeSelect } },
          })
          const now = new Date()
          if (user.dailyClaimedAt && sameDay(user.dailyClaimedAt, now)) return undefined
          const amount = dailyAmount(settings, activeGrade(user))
          if (amount <= 0) return undefined
          // The conditional update makes a double click claim only once.
          const claimed = await tx.user.updateMany({
            where: { id, dailyClaimedAt: user.dailyClaimedAt },
            data: { dailyClaimedAt: now },
          })
          if (!claimed.count) return undefined
          return addPoints(tx, id, amount, 'daily')
        })
        if (result === undefined) return rep.code(409).send()
        return shopState(id)
      })

      api.post('/buy', { bodyLimit: 256 }, async (req, rep) => {
        const id = await owner(req)
        if (!id) return rep.code(401).send()
        const body = z.strictObject({ itemId: z.uuid() }).safeParse(req.body)
        if (!body.success) return rep.code(400).send()
        const settings = await shopSettings()
        if (!settings.enabled && !(await isAdmin(id))) return rep.code(403).send()
        const item = await db.shopItem.findFirst({ where: { id: body.data.itemId, active: true } })
        if (!item) return rep.code(404).send()
        if (item.kind === 'points') {
          // Real-money packs need a payment provider (Stripe…) and its webhook before they can be sold.
          if (!paymentsEnabled()) return rep.code(501).send({ message: 'Paiement indisponible' })
          return rep.code(501).send()
        }
        const price = item.pricePoints ?? 0
        const outcome = await db.$transaction(async (tx) => {
          if (item.kind === 'cosmetic' && item.cosmeticKey) {
            // A shop listing can outlive an admin making its cosmetic free.
            if (!(await tx.lockedCosmetic.findUnique({ where: { key: item.cosmeticKey } })))
              return 'owned'
            const has = await tx.ownedCosmetic.findUnique({
              where: { userId_key: { userId: id, key: item.cosmeticKey } },
            })
            if (has) return 'owned'
            if ((await addPoints(tx, id, -price, 'shop', item.name)) === undefined) return 'funds'
            await tx.ownedCosmetic.create({
              data: { userId: id, key: item.cosmeticKey, source: 'shop' },
            })
            return 'ok'
          }
          if (item.kind === 'grade' && item.gradeId) {
            const user = await tx.user.findUniqueOrThrow({
              where: { id },
              select: { gradeId: true, gradeExpires: true, grade: { select: { rank: true } } },
            })
            const target = await tx.grade.findUniqueOrThrow({ where: { id: item.gradeId } })
            const current = activeGrade(user)
            // Never replace a higher grade, and never shorten a permanent one.
            if (current && user.gradeId !== target.id && current.rank > target.rank) return 'lower'
            if (current && user.gradeId === target.id && !user.gradeExpires) return 'owned'
            if ((await addPoints(tx, id, -price, 'shop', item.name)) === undefined) return 'funds'
            const start =
              current && user.gradeId === target.id && user.gradeExpires
                ? user.gradeExpires
                : new Date()
            await tx.user.update({
              where: { id },
              data: {
                gradeId: target.id,
                gradeExpires: item.durationDays
                  ? new Date(start.getTime() + item.durationDays * 86400000)
                  : null,
              },
            })
            return 'ok'
          }
          return 'invalid'
        })
        if (outcome === 'funds') return rep.code(402).send({ message: 'Points insuffisants' })
        if (outcome === 'owned') return rep.code(409).send({ message: 'Déjà possédé' })
        if (outcome === 'lower')
          return rep.code(409).send({ message: 'Vous avez déjà un grade supérieur' })
        if (outcome !== 'ok') return rep.code(400).send()
        req.log.info({ user: id, item: item.id }, 'shop purchase')
        return shopState(id)
      })
    },
    { prefix: '/api/shop' },
  )
}
