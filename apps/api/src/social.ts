import type { FastifyInstance, FastifyRequest } from 'fastify'
import { database as db, type Prisma } from '@tableverse/database'
import { Profile } from '@tableverse/game-schema'
import { SocialAction } from '@tableverse/game-schema'
import { z } from 'zod'
import { access, visit, visitFields } from './visits'
import { gradeBadge } from './shop'
import { levelOf } from '@tableverse/game-schema'

const projection = { socialId: true, alias: true, avatar: true } as const
type PublicUser = { socialId: string; alias: string | null; avatar: unknown }
const person = (u: PublicUser) => {
  // Never fall back to the session's name (which may contain part of an email).
  const avatar = Profile.safeParse(u.avatar).data
  return {
    id: u.socialId,
    animal: avatar?.animal ?? 'fox',
    look: avatar?.look,
    name: avatar?.name || u.alias || 'Joueur',
  }
}
const query = z.object({
  page: z.enum(['contacts', 'people', 'feed', 'thread', 'messages', 'games']).default('contacts'),
  friends: z.enum(['0', '1']).default('0'),
  q: z.string().trim().max(32).default(''),
  target: z.string().uuid().optional(),
  before: z.string().uuid().optional(),
  viewer: z.string().uuid().optional(),
})
const game = {
  id: true,
  name: true,
  summary: true,
  players: true,
  duration: true,
  catalogEdition: true,
} as const
const pair = (a: string, b: string) => [a, b].sort().join(':')
const publicGame = { hidden: false, visibility: 'public' }
const order = [{ createdAt: 'desc' as const }, { id: 'desc' as const }]
const takePage = <T extends { id: string }>(data: T[], limit: number) => ({
  items: data.slice(0, limit),
  next: data.length > limit ? data[limit - 1].id : undefined,
})
const both = (a: string, b: string) => ({
  OR: [
    { senderId: a, recipientId: b },
    { senderId: b, recipientId: a },
  ],
})
async function network(tx: Prisma.TransactionClient, me: string) {
  const [friends, blocks] = await Promise.all([
    tx.friendship.findMany({
      where: { accepted: true, OR: [{ senderId: me }, { recipientId: me }] },
      select: { senderId: true, recipientId: true },
    }),
    tx.socialBlock.findMany({ where: { OR: [{ blockerId: me }, { blockedId: me }] } }),
  ])
  const hidden = blocks.map((x) => (x.blockerId === me ? x.blockedId : x.blockerId))
  const friendIds = friends
    .map((x) => (x.senderId === me ? x.recipientId : x.senderId))
    .filter((id) => !hidden.includes(id))
  const visible: Prisma.SocialPostWhereInput = {
    parentId: null,
    authorId: { notIn: hidden },
    OR: [{ friendsOnly: false }, { authorId: { in: [me, ...friendIds] } }],
  }
  return { hidden, friendIds, visible }
}
export function social(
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
      async function current(req: FastifyRequest) {
        const id = await owner(req)
        return id ? db.user.findUnique({ where: { id }, select: projection }) : null
      }
      api.post('/presence', { bodyLimit: 80 }, async (req, rep) => {
        const id = await owner(req)
        if (!id) return rep.code(401).send()
        await db.user.update({
          where: { id },
          data: { lastSeen: new Date() },
          select: { id: true },
        })
        return { ok: true }
      })
      api.get('/social', async (req, rep) => {
        const user = await current(req)
        if (!user) return rep.code(401).send()
        const input = query.safeParse(req.query)
        if (!input.success) return rep.code(400).send()
        const me = user.socialId
        const { page, target, before, viewer, q, friends } = input.data
        if (viewer && viewer !== me) return rep.code(403).send()
        const cursor: { cursor?: { id: string }; skip?: number } = before
          ? { cursor: { id: before }, skip: 1 }
          : {}
        if (page === 'contacts') {
          const now = new Date()
          const fields = { ...projection, ...visitFields(now) }
          const [edges, blocked, unread, privacy] = await Promise.all([
            db.friendship.findMany({
              where: { OR: [{ senderId: me }, { recipientId: me }] },
              orderBy: { updatedAt: 'desc' },
              include: {
                sender: { select: fields },
                recipient: { select: fields },
                requests: true,
              },
            }),
            db.socialBlock.findMany({
              where: { blockerId: me },
              select: { blocked: { select: projection } },
            }),
            db.directMessage.groupBy({
              by: ['senderId'],
              where: { recipientId: me, readAt: null },
              _count: { _all: true },
            }),
            db.user.findUnique({ where: { socialId: me }, select: { privateRoom: true } }),
          ])
          const counts = new Map(unread.map((x) => [x.senderId, x._count._all]))
          const list = edges.map((e) => ({
            visit: access(e, me, now),
            accepted: e.accepted,
            sent: e.senderId === me,
            user: person(e.senderId === me ? e.recipient : e.sender),
          }))
          return {
            privateRoom: privacy?.privateRoom,
            me: person(user),
            friends: list
              .filter((e) => e.accepted)
              .map((e) => ({ ...e.user, ...e.visit, unread: counts.get(e.user.id) ?? 0 }))
              .sort((a, b) => b.unread - a.unread),
            incoming: list.filter((e) => !e.accepted && !e.sent).map((e) => e.user),
            outgoing: list.filter((e) => !e.accepted && e.sent).map((e) => e.user),
            blocked: blocked.map((e) => person(e.blocked)),
          }
        }
        if (page === 'games') {
          return db.release.findMany({
            where: {
              ...publicGame,
              owner: { socialId: me },
              name: { contains: q, mode: 'insensitive' },
            },
            select: game,
            orderBy: order,
            take: 30,
          })
        }
        const { hidden, friendIds, visible } = await network(db, me)
        if (page === 'people') {
          const key = q.replace(/^#/, '')
          if (key.length < 2) return []
          const code = /^[a-f0-9]{8}$/i.test(key)
          const users = await db.user.findMany({
            where: {
              socialId: { notIn: [me, ...hidden] },
              OR: [
                ...(code ? [{ socialId: { startsWith: key.toLowerCase() } }] : []),
                { alias: { contains: key, mode: 'insensitive' } },
                { avatar: { path: ['name'], string_contains: key, mode: 'insensitive' } },
              ],
            },
            select: projection,
            orderBy: { socialId: 'asc' },
            take: 24,
          })
          return users.map(person)
        }
        if (page === 'messages') {
          if (!target || !friendIds.includes(target)) return rep.code(403).send()
          return takePage(
            await db.directMessage.findMany({
              where: both(me, target),
              select: { id: true, senderId: true, body: true, createdAt: true },
              ...cursor,
              orderBy: order,
              take: 41,
            }),
            40,
          )
        }
        const thread = page === 'thread'
        if (
          thread &&
          (!target ||
            !(await db.socialPost.findFirst({
              where: { ...visible, id: target },
              select: { id: true },
            })))
        )
          return rep.code(404).send()
        const where: Prisma.SocialPostWhereInput = thread
          ? { parentId: target, authorId: { notIn: hidden } }
          : friends === '1'
            ? { ...visible, authorId: { in: [me, ...friendIds] } }
            : visible
        const rows = await db.socialPost.findMany({
          where,
          ...cursor,
          orderBy: order,
          take: 13,
          select: {
            id: true,
            author: {
              select: {
                ...projection,
                role: true,
                xp: true,
                gradeExpires: true,
                grade: { select: { name: true, color: true } },
              },
            },
            body: true,
            createdAt: true,
            result: true,
            friendsOnly: true,
            release: {
              select: {
                ...game,
                hidden: true,
                visibility: true,
                owner: { select: { socialId: true } },
              },
            },
            _count: {
              select: {
                comments: { where: { authorId: { notIn: hidden } } },
                likes: { where: { userId: { notIn: hidden } } },
              },
            },
            likes: { where: { userId: me }, select: { userId: true } },
          },
        })
        return takePage(
          rows.map(({ author, release, likes, _count, ...post }) => {
            const shared =
              release &&
              !release.hidden &&
              release.visibility === 'public' &&
              !hidden.includes(release.owner.socialId)
            return {
              ...post,
              author: person(author),
              level: levelOf(author.xp).level,
              ...(author.role === 'admin' ? { admin: true } : {}),
              ...(gradeBadge(author) ? { grade: gradeBadge(author) } : {}),
              likes: _count.likes,
              liked: !!likes.length,
              replies: _count.comments,
              release: shared
                ? {
                    id: release.id,
                    name: release.name,
                    summary: release.summary,
                    duration: release.duration,
                    players: release.players,
                    catalogEdition: release.catalogEdition,
                  }
                : null,
            }
          }),
          12,
        )
      })
      api.post(
        '/social',
        { bodyLimit: 10000, config: { rateLimit: { max: 60, timeWindow: '1 minute' } } },
        async (req, rep) => {
          const user = await current(req)
          if (!user) return rep.code(401).send()
          const me = user.socialId
          const input = z
            .strictObject({ viewer: z.string().uuid(), action: SocialAction })
            .safeParse(req.body)
          if (!input.success) return rep.code(400).send()
          if (input.data.viewer !== me) return rep.code(403).send()
          const a = input.data.action
          const run = () =>
            db.$transaction(
              async (tx) => {
                if (a.kind === 'visit') return visit(tx, me, a)
                if (a.kind === 'privacy') {
                  await tx.user.update({
                    where: { socialId: me },
                    data: { privateRoom: a.privateRoom },
                    select: { socialId: true },
                  })
                  if (a.privateRoom)
                    await tx.roomRequest.deleteMany({
                      where: { current: { user: { socialId: me } } },
                    })
                  return true
                }
                if (a.kind === 'contact') {
                  const other = a.target,
                    key = pair(me, other)
                  if (
                    other === me ||
                    !(await tx.user.findUnique({
                      where: { socialId: other },
                      select: { socialId: true },
                    }))
                  )
                    return false
                  const block = { blockerId: me, blockedId: other }
                  if (a.action === 'unblock') {
                    await tx.socialBlock.deleteMany({ where: block })
                    return true
                  }
                  if (a.action === 'block') {
                    await tx.socialBlock.upsert({
                      where: { blockerId_blockedId: block },
                      create: block,
                      update: {},
                    })
                    await tx.friendship.deleteMany({ where: { pair: key } })
                    return true
                  }
                  if (
                    await tx.socialBlock.findFirst({
                      where: { OR: [block, { blockerId: other, blockedId: me }] },
                    })
                  )
                    return false
                  if (a.action === 'invite') {
                    await tx.friendship.create({
                      data: { pair: key, senderId: me, recipientId: other },
                    })
                  } else if (a.action === 'accept') {
                    return !!(
                      await tx.friendship.updateMany({
                        where: { pair: key, recipientId: me, accepted: false },
                        data: { accepted: true },
                      })
                    ).count
                  } else await tx.friendship.deleteMany({ where: { pair: key } })
                  return true
                }
                if (a.kind === 'post') {
                  if ((!a.releaseId && !a.result && !a.body) || (a.releaseId && a.result))
                    return false
                  if (
                    a.releaseId &&
                    !(await tx.release.findFirst({
                      where: { id: a.releaseId, ...publicGame, owner: { socialId: me } },
                      select: { id: true },
                    }))
                  )
                    return false
                  await tx.socialPost.create({
                    data: {
                      authorId: me,
                      body: a.body,
                      friendsOnly: a.friendsOnly,
                      releaseId: a.releaseId,
                      result: a.result,
                    },
                  })
                  return true
                }
                if (a.kind === 'delete') {
                  if (a.type === 'message')
                    return !!(
                      await tx.directMessage.deleteMany({ where: { id: a.id, senderId: me } })
                    ).count
                  return !!(
                    await tx.socialPost.deleteMany({
                      where: { id: a.id, OR: [{ authorId: me }, { parent: { authorId: me } }] },
                    })
                  ).count
                }
                const { hidden, friendIds, visible } = await network(tx, me)
                if (a.kind === 'read' || a.kind === 'message') {
                  if (!friendIds.includes(a.target)) return false
                  if (a.kind === 'message') {
                    await tx.directMessage.create({
                      data: { senderId: me, recipientId: a.target, body: a.body },
                    })
                  } else {
                    const filter = { senderId: a.target, recipientId: me }
                    const last = await tx.directMessage.findFirst({
                      where: { ...filter, id: a.last },
                    })
                    if (!last) return false
                    await tx.directMessage.updateMany({
                      where: { ...filter, readAt: null, createdAt: { lte: last.createdAt } },
                      data: { readAt: new Date() },
                    })
                  }
                  return true
                }
                if (a.kind === 'report') {
                  if (a.type === 'message') {
                    if (
                      !(await tx.directMessage.findFirst({ where: { id: a.id, recipientId: me } }))
                    )
                      return false
                    await tx.socialReport.create({
                      data: { reporterId: me, messageId: a.id, reason: a.reason },
                    })
                  } else {
                    if (
                      !(await tx.socialPost.findFirst({
                        where: {
                          id: a.id,
                          authorId: { not: me, notIn: hidden },
                          OR: [{ AND: [visible] }, { parent: visible }],
                        },
                      }))
                    )
                      return false
                    await tx.socialReport.create({
                      data: { reporterId: me, postId: a.id, reason: a.reason },
                    })
                  }
                  return true
                }
                const parent = await tx.socialPost.findFirst({
                  where: { ...visible, id: a.postId },
                  select: { friendsOnly: true },
                })
                if (!parent) return false
                if (a.kind === 'comment') {
                  await tx.socialPost.create({
                    data: {
                      parentId: a.postId,
                      body: a.body,
                      friendsOnly: parent.friendsOnly,
                      authorId: me,
                    },
                  })
                } else {
                  const key = { postId: a.postId, userId: me }
                  if (a.active)
                    await tx.socialLike.upsert({
                      where: { postId_userId: key },
                      create: key,
                      update: {},
                    })
                  else await tx.socialLike.deleteMany({ where: key })
                }
                return true
              },
              { isolationLevel: 'Serializable' },
            )
          for (let attempt = 0; ; attempt++) {
            try {
              const ok = await run()
              return ok ? { ok } : rep.code(403).send()
            } catch (err) {
              const code = (err as { code?: string }).code
              if (code === 'P2034' && attempt < 2) continue
              if (['P2002', 'P2003', 'P2034'].includes(code ?? '')) return rep.code(409).send()
              throw err
            }
          }
        },
      )
    },
    { prefix: '/api' },
  )
}
