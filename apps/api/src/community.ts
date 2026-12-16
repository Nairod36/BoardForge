import { randomBytes, createHash } from 'node:crypto'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { database as db } from '@tableverse/database'
import {
  GameDefinition,
  Astra,
  Profile,
  defaultLook,
  titles,
  supportsTeams,
} from '@tableverse/game-schema'
import { z } from 'zod'
import { isAdmin } from './admin'
import { forbiddenCosmetics } from './shop'

const profile = z
  .object({ alias: z.string().trim().min(2).max(32), bio: z.string().trim().max(240) })
  .strict()
const post = z
  .object({
    definition: GameDefinition,
    visibility: z.enum(['private', 'unlisted', 'public']),
    duration: z.int().min(1).max(1440),
    summary: z.string().trim().min(1).max(600),
    tags: z.array(z.string().trim().min(1).max(24)).max(8),
    manual: z.string().max(4000),
    credits: z.string().max(500),
  })
  .strict()
const review = z
  .object({
    favorite: z.boolean(),
    rating: z.int().min(1).max(5).nullable(),
    comment: z.string().trim().max(600),
  })
  .strict()
const filter = z.object({
  q: z.string().trim().max(100).default(''),
  tab: z.enum(['public', 'mine', 'favorites', 'reports']).default('public'),
  catalog: z.literal('1').optional(),
  teamSize: z.enum(['4', '6']).optional(),
  sort: z.enum(['popular', 'new']).default('new'),
  page: z.coerce.number().int().min(0).max(500).default(0),
})
const card = {
  id: true,
  catalogEdition: true,
  name: true,
  visibility: true,
  summary: true,
  tags: true,
  duration: true,
  players: true,
  color: true,
  createdAt: true,
  owner: { select: { alias: true, avatar: true } },
  _count: { select: { gems: true } },
} as const
function creator(user: { alias: string | null; avatar: unknown }, catalogEdition: string | null) {
  const alias =
    user.alias || Profile.safeParse(user.avatar).data?.name || (catalogEdition ? 'Dodo' : null)
  return { alias }
}
const moderator = async (id?: string) =>
  !!id && ((process.env.MODERATOR_USER_IDS || '').split(',').includes(id) || (await isAdmin(id)))
type ById = { Params: { id: string } }
export async function avatarFor(id: string, includeSalon = false) {
  const user = await db.user.findUniqueOrThrow({
    where: { id },
    select: { alias: true, avatar: true, personalSalon: includeSalon && { select: { id: true } } },
  })
  const profile = Profile.safeParse(user.avatar)
  return {
    authenticated: true,
    ...(includeSalon && user.personalSalon ? { personalId: user.personalSalon.id } : {}),
    profile: profile.success
      ? profile.data
      : {
          name: Array.from(user.alias ?? '')
            .slice(0, 20)
            .join(''),
          animal: 'fox',
          look: defaultLook,
        },
  }
}
export function community(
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
      api.get('/avatar', async (req) => {
        const id = await owner(req)
        if (!id) return { authenticated: false }
        return avatarFor(id, true)
      })
      // Only an authenticated session can mint the short-lived, single-use owner pass.
      // A public invitation, seat key or display name is never an ownership credential.
      api.post('/personal', { bodyLimit: 128 }, async (req, rep) => {
        const ownerId = await owner(req)
        if (!ownerId) return rep.code(401).send()
        const pass = randomBytes(32).toString('hex')
        const ticket = {
          passHash: createHash('sha256').update(pass).digest('hex'),
          expires: new Date(Date.now() + 90000),
        }
        const room = await db.personalSalon.upsert({
          where: { ownerId },
          create: {
            id: randomBytes(9).toString('hex'),
            ownerId,
            ...ticket,
            decor: { name: 'Mon salon', theme: 'twilight', layout: 1, screen: true, listed: false },
          },
          update: ticket,
          select: { id: true },
        })
        return { id: room.id, pass }
      })
      // Only public manuals and rule books explicitly placed on the shelf. No game definitions,
      // private projects, workshop identifiers or ownership credentials in the response.
      const shelf = z.array(Astra.shape.rules).max(12)
      api.get<ById>('/shelf/:id', async (req, rep) => {
        if (!/^[a-f0-9]{18}$/.test(req.params.id)) return rep.code(404).send()
        const room = await db.personalSalon.findUnique({
          where: { id: req.params.id },
          select: { ownerId: true, shelf: true },
        })
        if (!room) return rep.code(404).send()
        const manuals = await db.release.findMany({
          where: {
            ownerId: room.ownerId,
            visibility: 'public',
            hidden: false,
            manual: { not: '' },
          },
          select: { name: true, manual: true },
          take: 48,
          orderBy: { createdAt: 'desc' },
        })
        return { books: shelf.safeParse(room.shelf).data ?? [], manuals }
      })
      api.post<ById>('/shelf/:id', { bodyLimit: 196608 }, async (req, rep) => {
        const id = await owner(req)
        if (!id) return rep.code(401).send()
        const input = shelf.safeParse(req.body)
        if (!input.success) return rep.code(400).send()
        const updated = await db.personalSalon.updateMany({
          where: { id: req.params.id, ownerId: id },
          data: { shelf: input.data },
        })
        return updated.count ? { ok: true } : rep.code(403).send()
      })
      api.post('/avatar', { bodyLimit: 2048 }, async (req, rep) => {
        const id = await owner(req)
        if (!id) return rep.code(401).send()
        const profile = Profile.safeParse(req.body)
        if (!profile.success || !profile.data.look) return rep.code(400).send()
        const forbidden = await forbiddenCosmetics(id, profile.data)
        if (forbidden.length) return rep.code(403).send({ forbidden })
        await db.user.update({ where: { id }, data: { avatar: profile.data } })
        return { authenticated: true, profile: profile.data }
      })
      api.get('/profile', async (req) => {
        const id = await owner(req)
        if (!id) return { authenticated: false }
        const user = await db.user.findUnique({ where: { id }, select: { alias: true, bio: true } })
        const admin = await isAdmin(id)
        return { authenticated: true, moderator: admin || (await moderator(id)), admin, ...user }
      })
      api.post('/profile', async (req, rep) => {
        const id = await owner(req)
        if (!id) return rep.code(401).send()
        const data = profile.safeParse(req.body)
        if (!data.success) return rep.code(400).send()
        await db.user.update({ where: { id }, data: data.data })
        return { ok: true }
      })
      api.post('/releases', async (req, rep) => {
        const ownerId = await owner(req)
        if (!ownerId) return rep.code(401).send()
        const parsed = post.safeParse(req.body)
        if (!parsed.success) return rep.code(400).send()
        const { definition, ...fields } = parsed.data
        if (Buffer.byteLength(JSON.stringify(definition)) > 256000) return rep.code(413).send()
        const data = await db.release.create({
          data: {
            ...fields,
            ownerId,
            definition,
            name: definition.metadata.name,
            players: definition.players.length,
            color: definition.board.color,
          },
          select: card,
        })
        return rep.code(201).send({ ...data, owner: creator(data.owner, data.catalogEdition) })
      })
      api.get('/releases', async (req, rep) => {
        const query = filter.safeParse(req.query)
        if (!query.success) return rep.code(400).send()
        const { tab, q, page } = query.data,
          id = await owner(req)
        if (tab !== 'public' && !id) return rep.code(401).send()
        if (tab === 'reports' && !(await moderator(id))) return rep.code(403).send()
        const size = Number(query.data.teamSize)
        const compatible = titles.filter((id) => supportsTeams(id, size))
        const releases = await db.release.findMany({
          where: {
            hidden: false,
            // Filter before pagination without sending a creator's project source to the browser.
            ...(size
              ? {
                  AND: [
                    {
                      OR: [
                        { catalogEdition: { in: compatible } },
                        ...compatible.map((edition) => ({
                          catalogEdition: null,
                          players: size,
                          definition: { path: ['settings', 'edition'], equals: edition },
                        })),
                      ],
                    },
                  ],
                }
              : {}),
            ...(query.data.catalog ? { catalogEdition: { not: null } } : {}),
            ...(tab === 'mine'
              ? { ownerId: id }
              : tab === 'reports'
                ? { reports: { some: {} } }
                : tab === 'favorites'
                  ? { reviews: { some: { userId: id, favorite: true } } }
                  : { visibility: 'public' }),
            OR: [
              { name: { contains: q, mode: 'insensitive' } },
              { summary: { contains: q, mode: 'insensitive' } },
              { tags: { has: q } },
              ...(q
                ? [
                    {
                      owner: {
                        avatar: {
                          path: ['name'],
                          string_contains: q,
                          mode: 'insensitive' as const,
                        },
                      },
                    },
                  ]
                : []),
              { owner: { alias: { contains: q, mode: 'insensitive' } } },
            ],
          },
          orderBy: [
            ...(query.data.sort === 'popular' ? [{ gems: { _count: 'desc' as const } }] : []),
            { createdAt: 'desc' },
            { id: 'asc' },
          ],
          take: 12,
          skip: page * 12,
          select: {
            ...card,
            ownerId: true,
            ...(id ? { gems: { where: { userId: id }, select: { releaseId: true } } } : {}),
          },
        })
        return releases.map(({ owner, ownerId, gems, _count, ...data }) => ({
          ...data,
          owner: creator(owner, data.catalogEdition),
          mine: ownerId === id,
          gemmed: !!gems?.length,
          gemCount: _count.gems,
        }))
      })
      async function access(req: FastifyRequest<ById>) {
        const userId = await owner(req),
          id = req.params.id
        if (!z.uuid().safeParse(id).success) return
        const item = await db.release.findFirst({
          where: { id, hidden: false },
          select: {
            ...card,
            ownerId: true,
            manual: true,
            credits: true,
            owner: { select: { alias: true, bio: true, avatar: true } },
          },
        })
        if (!item || (item.visibility === 'private' && item.ownerId !== userId)) return
        const { ownerId, owner: author, _count, ...details } = item
        const info = {
          ...details,
          owner: { ...creator(author, item.catalogEdition), bio: author.bio },
          gemCount: _count.gems,
        }
        return { userId, info, mine: userId === ownerId }
      }
      api.post<ById>('/releases/:id/gem', { bodyLimit: 128 }, async (req, rep) => {
        const vote = z.strictObject({ active: z.boolean() }).safeParse(req.body)
        if (!vote.success) return rep.code(400).send()
        const result = await access(req)
        if (!result || result.info.visibility !== 'public') return rep.code(404).send()
        if (!result.userId) return rep.code(401).send()
        if (result.mine) return rep.code(403).send()
        const where = { releaseId: result.info.id, userId: result.userId }
        if (vote.data.active) await db.gem.createMany({ data: [where], skipDuplicates: true })
        else await db.gem.deleteMany({ where })
        return {
          gemmed: vote.data.active,
          gemCount: await db.gem.count({ where: { releaseId: where.releaseId } }),
        }
      })
      api.get<ById>('/releases/:id', async (req, rep) => {
        const result = await access(req)
        if (!result) return rep.code(404).send()
        const { info, mine, userId } = result,
          releaseId = info.id
        const [reviews, stats, own, reports, gem] = await Promise.all([
          db.review.findMany({
            where: { releaseId, comment: { not: '' } },
            orderBy: { updatedAt: 'desc' },
            take: 30,
            select: { user: { select: { alias: true } }, comment: true, rating: true },
          }),
          db.review.aggregate({
            where: { releaseId },
            _avg: { rating: true },
            _count: { rating: true },
          }),
          userId
            ? db.review.findUnique({
                where: { releaseId_userId: { releaseId, userId } },
                select: { favorite: true, rating: true, comment: true },
              })
            : null,
          (await moderator(userId))
            ? db.report.findMany({ where: { releaseId }, select: { reason: true }, take: 30 })
            : [],
          userId ? db.gem.findUnique({ where: { releaseId_userId: { releaseId, userId } } }) : null,
        ])
        return {
          ...info,
          gemmed: !!gem,
          mine,
          reviews,
          own,
          reports,
          rating: stats._avg.rating,
          votes: stats._count.rating,
        }
      })
      api.get<ById>('/releases/:id/source', async (req, rep) => {
        const ownerId = await owner(req)
        if (!ownerId) return rep.code(401).send()
        const id = req.params.id
        if (!z.uuid().safeParse(id).success) return rep.code(400).send()
        const release = await db.release.findFirst({
          where: { ownerId, id },
          select: { definition: true },
        })
        if (!release) return rep.code(404).send()
        return release.definition
      })
      api.post<ById>('/releases/:id/review', async (req, rep) => {
        const result = await access(req)
        if (!result) return rep.code(404).send()
        const { userId, info, mine } = result,
          releaseId = info.id
        if (!userId) return rep.code(401).send()
        const check = review.safeParse(req.body)
        if (!check.success || (mine && check.data.rating !== null)) return rep.code(400).send()
        const data = check.data
        await db.review.upsert({
          where: { releaseId_userId: { releaseId, userId } },
          create: { releaseId, userId, ...data },
          update: data,
        })
        return { ok: true }
      })
      api.post<ById>('/releases/:id/report', async (req, rep) => {
        const result = await access(req)
        if (!result) return rep.code(404).send()
        const { userId, info } = result,
          releaseId = info.id
        if (!userId) return rep.code(401).send()
        const check = z.object({ reason: z.string().trim().min(3).max(500) }).safeParse(req.body)
        if (!check.success) return rep.code(400).send()
        await db.report.upsert({
          where: { releaseId_userId: { releaseId, userId } },
          create: { releaseId, userId, ...check.data },
          update: check.data,
        })
        return { ok: true }
      })
      api.post<ById>('/releases/:id/withdraw', async (req, rep) => {
        const result = await access(req)
        if (!result) return rep.code(404).send()
        if (!result.mine && !(await moderator(result.userId))) return rep.code(403).send()
        await db.release.update({ where: { id: result.info.id }, data: { hidden: true } })
        return { ok: true }
      })
    },
    { prefix: '/api' },
  )
}
