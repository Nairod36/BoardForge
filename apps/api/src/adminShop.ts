import type { FastifyInstance, FastifyRequest } from 'fastify'
import { database as db } from '@tableverse/database'
import {
  CosmeticKey,
  GradeInput,
  ShopItemInput,
  ShopSettings,
  cosmeticCatalog,
} from '@tableverse/game-schema'
import { z } from 'zod'
import { activeGrade, addPoints, paymentsEnabled, saveShopSettings, shopSettings } from './shop'

type ById = { Params: { id: string } }
const userId = z.string().min(1).max(200)

// Registered inside the /api/admin scope, behind its administrator check.
export function adminShop(api: FastifyInstance, me: (req: FastifyRequest) => string) {
  api.get('/shop/settings', async () => ({
    ...(await shopSettings()),
    payments: paymentsEnabled(),
  }))
  api.post('/shop/settings', { bodyLimit: 256 }, async (req, rep) => {
    const body = ShopSettings.safeParse(req.body)
    if (!body.success) return rep.code(400).send()
    await saveShopSettings(body.data)
    req.log.info({ admin: me(req), ...body.data }, 'admin shop settings')
    return body.data
  })

  // Grades
  api.get('/grades', async () =>
    db.grade.findMany({
      orderBy: [{ rank: 'desc' }, { name: 'asc' }],
      include: { _count: { select: { users: true } } },
    }),
  )
  api.post('/grades', { bodyLimit: 512 }, async (req, rep) => {
    const body = GradeInput.safeParse(req.body)
    if (!body.success) return rep.code(400).send({ message: body.error.issues[0]?.message })
    const { id, ...data } = body.data
    await db.grade.upsert({ where: { id }, create: body.data, update: data })
    return { ok: true }
  })
  api.post<ById>('/grades/:id/delete', { bodyLimit: 64 }, async (req, rep) => {
    const { count } = await db.grade.deleteMany({ where: { id: req.params.id } })
    if (!count) return rep.code(404).send()
    // Cosmetics reserved for this grade lose the reference; members keep their account.
    const rows = await db.lockedCosmetic.findMany({ where: { gradeIds: { has: req.params.id } } })
    for (const row of rows)
      await db.lockedCosmetic.update({
        where: { key: row.key },
        data: { gradeIds: row.gradeIds.filter((g) => g !== req.params.id) },
      })
    req.log.info({ admin: me(req), grade: req.params.id }, 'admin deleted grade')
    return { ok: true }
  })

  // Shop items
  api.get('/shop/items', async () =>
    db.shopItem.findMany({
      orderBy: [{ sort: 'asc' }, { createdAt: 'asc' }],
      include: { grade: { select: { name: true, color: true } } },
    }),
  )
  api.post('/shop/items', { bodyLimit: 2048 }, async (req, rep) => {
    const body = ShopItemInput.safeParse(req.body)
    if (!body.success) return rep.code(400).send({ message: body.error.issues[0]?.message })
    const { id, ...item } = body.data
    // Keep only the fields that belong to the kind so the database check stays meaningful.
    const data = {
      ...item,
      gradeId: item.kind === 'grade' ? item.gradeId : null,
      durationDays: item.kind === 'grade' ? item.durationDays : null,
      cosmeticKey: item.kind === 'cosmetic' ? item.cosmeticKey : null,
      points: item.kind === 'points' ? item.points : null,
      priceCents: item.kind === 'points' ? item.priceCents : null,
      pricePoints: item.kind === 'points' ? null : item.pricePoints,
    }
    if (data.gradeId && !(await db.grade.findUnique({ where: { id: data.gradeId } })))
      return rep.code(400).send({ message: 'Grade inconnu' })
    if (data.cosmeticKey && !cosmeticCatalog.includes(data.cosmeticKey))
      return rep.code(400).send({ message: 'Skin inconnu' })
    const saved = id
      ? await db.shopItem.update({ where: { id }, data })
      : await db.shopItem.create({ data })
    return { id: saved.id }
  })
  api.post<ById>('/shop/items/:id/delete', { bodyLimit: 64 }, async (req, rep) => {
    if (!z.uuid().safeParse(req.params.id).success) return rep.code(400).send()
    const { count } = await db.shopItem.deleteMany({ where: { id: req.params.id } })
    if (!count) return rep.code(404).send()
    return { ok: true }
  })

  // Cosmetic locks
  api.get('/cosmetics', async () => {
    const [locked, owners] = await Promise.all([
      db.lockedCosmetic.findMany(),
      db.ownedCosmetic.groupBy({ by: ['key'], _count: { _all: true } }),
    ])
    const lock = new Map(locked.map((l) => [l.key, l.gradeIds]))
    const count = new Map(owners.map((o) => [o.key, o._count._all]))
    return cosmeticCatalog.map((key) => ({
      key,
      locked: lock.has(key),
      gradeIds: lock.get(key) ?? [],
      owners: count.get(key) ?? 0,
    }))
  })
  api.post('/cosmetics', { bodyLimit: 1024 }, async (req, rep) => {
    const body = z
      .strictObject({
        key: CosmeticKey,
        locked: z.boolean(),
        gradeIds: z.array(z.string().max(32)).max(50),
      })
      .safeParse(req.body)
    if (!body.success || !cosmeticCatalog.includes(body.data.key)) return rep.code(400).send()
    const { key, locked, gradeIds } = body.data
    if (!locked) await db.lockedCosmetic.deleteMany({ where: { key } })
    else
      await db.lockedCosmetic.upsert({
        where: { key },
        create: { key, gradeIds },
        update: { gradeIds },
      })
    return { ok: true }
  })

  // One account: points, grade and cosmetics
  api.get<ById>('/users/:id', async (req, rep) => {
    const id = userId.safeParse(req.params.id)
    if (!id.success) return rep.code(400).send()
    const user = await db.user.findUnique({
      where: { id: id.data },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        points: true,
        xp: true,
        progress: {
          orderBy: { xp: 'desc' },
          select: { gameKey: true, name: true, xp: true, played: true, won: true },
        },
        gradeId: true,
        gradeExpires: true,
        grade: { select: { id: true, name: true, color: true } },
        cosmetics: { select: { key: true, source: true, createdAt: true } },
        pointsLog: {
          orderBy: { createdAt: 'desc' },
          take: 30,
          select: {
            id: true,
            delta: true,
            balance: true,
            reason: true,
            note: true,
            createdAt: true,
          },
        },
      },
    })
    if (!user) return rep.code(404).send()
    return { ...user, activeGrade: !!activeGrade(user) }
  })
  api.post<ById>('/users/:id/points', { bodyLimit: 512 }, async (req, rep) => {
    const id = userId.safeParse(req.params.id)
    const body = z
      .strictObject({
        delta: z
          .int()
          .min(-10_000_000)
          .max(10_000_000)
          .refine((n) => n !== 0),
        note: z.string().trim().max(200),
      })
      .safeParse(req.body)
    if (!id.success || !body.success) return rep.code(400).send()
    const balance = await db.$transaction((tx) =>
      addPoints(tx, id.data, body.data.delta, 'admin', body.data.note, me(req)),
    )
    if (balance === undefined) return rep.code(409).send({ message: 'Solde insuffisant' })
    req.log.info({ admin: me(req), user: id.data, delta: body.data.delta }, 'admin points')
    return { points: balance }
  })
  api.post<ById>('/users/:id/grade', { bodyLimit: 256 }, async (req, rep) => {
    const id = userId.safeParse(req.params.id)
    const body = z
      .strictObject({
        gradeId: z.string().max(32).nullable(),
        days: z.int().min(1).max(3650).nullable(),
      })
      .safeParse(req.body)
    if (!id.success || !body.success) return rep.code(400).send()
    const { gradeId, days } = body.data
    if (gradeId && !(await db.grade.findUnique({ where: { id: gradeId } })))
      return rep.code(400).send()
    const { count } = await db.user.updateMany({
      where: { id: id.data },
      data: {
        gradeId,
        gradeExpires: gradeId && days ? new Date(Date.now() + days * 86400000) : null,
      },
    })
    if (!count) return rep.code(404).send()
    req.log.info({ admin: me(req), user: id.data, gradeId, days }, 'admin grade')
    return { ok: true }
  })
  api.post<ById>('/users/:id/cosmetics', { bodyLimit: 256 }, async (req, rep) => {
    const id = userId.safeParse(req.params.id)
    const body = z.strictObject({ key: CosmeticKey, owned: z.boolean() }).safeParse(req.body)
    if (!id.success || !body.success || !cosmeticCatalog.includes(body.data.key))
      return rep.code(400).send()
    const where = { userId_key: { userId: id.data, key: body.data.key } }
    if (body.data.owned)
      await db.ownedCosmetic.upsert({
        where,
        create: { userId: id.data, key: body.data.key, source: 'admin' },
        update: {},
      })
    else await db.ownedCosmetic.deleteMany({ where: { userId: id.data, key: body.data.key } })
    return { ok: true }
  })
}
