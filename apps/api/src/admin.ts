import type { FastifyInstance, FastifyRequest } from 'fastify'
import { database as db } from '@tableverse/database'
import { z } from 'zod'
import { deleteAccountModels } from './models'
import { Profile } from '@tableverse/game-schema'
import { adminShop } from './adminShop'
import { adminProgress } from './progress'
import { levelOf } from '@tableverse/game-schema'
import { gradeBadge } from './shop'

// Administrators come from the database role. ADMIN_USER_IDS is a recovery path for operators.
export async function isAdmin(id?: string) {
  if (!id) return false
  if ((process.env.ADMIN_USER_IDS || '').split(',').includes(id)) return true
  const user = await db.user.findUnique({
    where: { id },
    select: { role: true },
  })
  return user?.role === 'admin'
}

const list = z.object({
  q: z.string().trim().max(100).default(''),
  page: z.coerce.number().int().min(0).max(1000).default(0),
})
const size = 25
type ById = { Params: { id: string } }
const uuid = z.uuid()
const userId = z.string().min(1).max(200)

export function admin(
  app: FastifyInstance,
  owner: (req: FastifyRequest) => Promise<string | undefined>,
  origin: string,
) {
  app.register(
    async (api) => {
      api.decorateRequest('adminId', '')
      api.addHook('onRequest', async (req, rep) => {
        rep.header('Cache-Control', 'private, no-store')
        if (req.method !== 'GET' && req.headers.origin !== origin) return rep.code(403).send()
        if (req.url.endsWith('/admin/me')) return
        const id = await owner(req)
        if (!id) return rep.code(401).send()
        if (!(await isAdmin(id))) return rep.code(403).send()
        ;(req as FastifyRequest & { adminId: string }).adminId = id
      })
      const me = (req: FastifyRequest) => (req as FastifyRequest & { adminId: string }).adminId
      adminShop(api, me)
      adminProgress(api)

      api.get('/me', async (req) => {
        const id = await owner(req)
        return { admin: await isAdmin(id) }
      })

      api.get('/stats', async () => {
        const day = new Date(Date.now() - 86400000)
        const [
          users,
          newUsers,
          admins,
          projects,
          releases,
          hidden,
          reports,
          flags,
          posts,
          messages,
        ] = await Promise.all([
          db.user.count(),
          db.user.count({ where: { createdAt: { gte: day } } }),
          db.user.count({ where: { role: 'admin' } }),
          db.project.count(),
          db.release.count(),
          db.release.count({ where: { hidden: true } }),
          db.report.count(),
          db.socialReport.count(),
          db.socialPost.count(),
          db.directMessage.count(),
        ])
        return {
          users,
          newUsers,
          admins,
          projects,
          releases,
          hidden,
          reports,
          flags,
          posts,
          messages,
        }
      })

      api.get('/users', async (req, rep) => {
        const query = list.safeParse(req.query)
        if (!query.success) return rep.code(400).send()
        const { q, page } = query.data
        const where = q
          ? {
              OR: [
                { name: { contains: q, mode: 'insensitive' as const } },
                { email: { contains: q, mode: 'insensitive' as const } },
                { alias: { contains: q, mode: 'insensitive' as const } },
                { id: q },
              ],
            }
          : {}
        const [total, users] = await Promise.all([
          db.user.count({ where }),
          db.user.findMany({
            where,
            orderBy: { createdAt: 'desc' },
            skip: page * size,
            take: size,
            select: {
              id: true,
              name: true,
              email: true,
              alias: true,
              avatar: true,
              role: true,
              points: true,
              xp: true,
              gradeExpires: true,
              grade: { select: { name: true, color: true } },
              createdAt: true,
              _count: {
                select: { projects: true, releases: true, sessions: true },
              },
            },
          }),
        ])
        return {
          total,
          size,
          users: users.map(({ avatar, grade, gradeExpires, ...user }) => ({
            ...user,
            grade: gradeBadge({ grade, gradeExpires }) ?? null,
            level: levelOf(user.xp).level,
            display: user.alias || Profile.safeParse(avatar).data?.name || user.name,
          })),
        }
      })

      api.post<ById>('/users/:id/role', { bodyLimit: 256 }, async (req, rep) => {
        const id = userId.safeParse(req.params.id)
        const body = z.strictObject({ role: z.enum(['user', 'admin']) }).safeParse(req.body)
        if (!id.success || !body.success) return rep.code(400).send()
        // Keep at least the current administrator: nobody can demote themselves by mistake.
        if (id.data === me(req) && body.data.role !== 'admin') return rep.code(409).send()
        const found = await db.user.updateMany({
          where: { id: id.data },
          data: body.data,
        })
        if (!found.count) return rep.code(404).send()
        req.log.info({ admin: me(req), user: id.data, role: body.data.role }, 'admin role change')
        return { ok: true }
      })

      api.post<ById>('/users/:id/sessions/revoke', { bodyLimit: 64 }, async (req, rep) => {
        const id = userId.safeParse(req.params.id)
        if (!id.success) return rep.code(400).send()
        if (id.data === me(req)) return rep.code(409).send()
        const { count } = await db.session.deleteMany({
          where: { userId: id.data },
        })
        req.log.info({ admin: me(req), user: id.data }, 'admin revoked sessions')
        return { ok: true, count }
      })

      api.post<ById>('/users/:id/delete', { bodyLimit: 256 }, async (req, rep) => {
        const id = userId.safeParse(req.params.id)
        const body = z.strictObject({ confirm: z.string().max(200) }).safeParse(req.body)
        if (!id.success || !body.success) return rep.code(400).send()
        if (id.data === me(req)) return rep.code(409).send()
        const user = await db.user.findUnique({
          where: { id: id.data },
          select: { id: true, email: true, role: true },
        })
        if (!user) return rep.code(404).send()
        if (user.role === 'admin') return rep.code(409).send()
        if (body.data.confirm !== user.email) return rep.code(400).send()
        await deleteAccountModels(user)
        await db.user.delete({ where: { id: user.id } })
        req.log.info({ admin: me(req), user: user.id }, 'admin deleted account')
        return { ok: true }
      })

      api.get('/releases', async (req, rep) => {
        const query = list.safeParse(req.query)
        if (!query.success) return rep.code(400).send()
        const { q, page } = query.data
        const where = q
          ? {
              OR: [
                { name: { contains: q, mode: 'insensitive' as const } },
                {
                  owner: {
                    name: { contains: q, mode: 'insensitive' as const },
                  },
                },
                {
                  owner: {
                    alias: { contains: q, mode: 'insensitive' as const },
                  },
                },
              ],
            }
          : {}
        const [total, releases] = await Promise.all([
          db.release.count({ where }),
          db.release.findMany({
            where,
            orderBy: { createdAt: 'desc' },
            skip: page * size,
            take: size,
            select: {
              id: true,
              name: true,
              visibility: true,
              hidden: true,
              catalogEdition: true,
              createdAt: true,
              owner: { select: { id: true, name: true, alias: true } },
              _count: { select: { reports: true, gems: true, reviews: true } },
            },
          }),
        ])
        return { total, size, releases }
      })

      api.post<ById>('/releases/:id/hidden', { bodyLimit: 128 }, async (req, rep) => {
        const id = uuid.safeParse(req.params.id)
        const body = z.strictObject({ hidden: z.boolean() }).safeParse(req.body)
        if (!id.success || !body.success) return rep.code(400).send()
        // The immutability trigger only allows this column to change.
        const found = await db.release.updateMany({
          where: { id: id.data },
          data: body.data,
        })
        if (!found.count) return rep.code(404).send()
        req.log.info({ admin: me(req), release: id.data, ...body.data }, 'admin release visibility')
        return { ok: true }
      })

      api.get('/reports', async () => {
        const [games, social] = await Promise.all([
          db.report.findMany({
            orderBy: { createdAt: 'desc' },
            take: 100,
            select: {
              reason: true,
              createdAt: true,
              user: { select: { id: true, name: true, alias: true } },
              release: { select: { id: true, name: true, hidden: true } },
            },
          }),
          db.socialReport.findMany({
            orderBy: { createdAt: 'desc' },
            take: 100,
            select: {
              id: true,
              reason: true,
              createdAt: true,
              reporter: { select: { id: true, name: true, alias: true } },
              post: {
                select: {
                  id: true,
                  body: true,
                  author: { select: { id: true, name: true, alias: true } },
                },
              },
              message: {
                select: {
                  id: true,
                  body: true,
                  sender: { select: { id: true, name: true, alias: true } },
                },
              },
            },
          }),
        ])
        return {
          games: games.map(({ user, ...r }) => ({ ...r, reporter: user })),
          social,
        }
      })

      api.post('/reports/dismiss', { bodyLimit: 512 }, async (req, rep) => {
        const body = z
          .union([
            z.strictObject({ releaseId: uuid, userId }),
            z.strictObject({ socialReportId: uuid }),
          ])
          .safeParse(req.body)
        if (!body.success) return rep.code(400).send()
        const data = body.data
        if ('socialReportId' in data)
          await db.socialReport.deleteMany({
            where: { id: data.socialReportId },
          })
        else
          await db.report.deleteMany({
            where: { releaseId: data.releaseId, userId: data.userId },
          })
        return { ok: true }
      })

      api.post<ById>('/posts/:id/delete', { bodyLimit: 64 }, async (req, rep) => {
        const id = uuid.safeParse(req.params.id)
        if (!id.success) return rep.code(400).send()
        const { count } = await db.socialPost.deleteMany({
          where: { id: id.data },
        })
        if (!count) return rep.code(404).send()
        req.log.info({ admin: me(req), post: id.data }, 'admin deleted post')
        return { ok: true }
      })

      api.post<ById>('/messages/:id/delete', { bodyLimit: 64 }, async (req, rep) => {
        const id = uuid.safeParse(req.params.id)
        if (!id.success) return rep.code(400).send()
        const { count } = await db.directMessage.deleteMany({
          where: { id: id.data },
        })
        if (!count) return rep.code(404).send()
        req.log.info({ admin: me(req), message: id.data }, 'admin deleted message')
        return { ok: true }
      })
    },
    { prefix: '/api/admin' },
  )
}
