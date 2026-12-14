import { createHash, randomBytes } from 'node:crypto'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { database as db } from '@tableverse/database'
import { ProgressSettings, defaultProgress, levelOf, type Progress } from '@tableverse/game-schema'
import { z } from 'zod'

export async function progressSettings(): Promise<ProgressSettings> {
  const row = await db.setting.findUnique({ where: { key: 'progress' } })
  return ProgressSettings.safeParse(row?.value).data ?? defaultProgress
}
const startOfDay = () => {
  const d = new Date()
  d.setUTCHours(0, 0, 0, 0)
  return d
}

export async function progressOf(userId: string): Promise<Progress> {
  const [user, games, today, settings] = await Promise.all([
    db.user.findUniqueOrThrow({ where: { id: userId }, select: { xp: true } }),
    db.gameProgress.findMany({
      where: { userId },
      orderBy: { xp: 'desc' },
      take: 50,
      select: { gameKey: true, name: true, xp: true, played: true, won: true },
    }),
    db.playRecord.count({ where: { userId, rewarded: true, createdAt: { gte: startOfDay() } } }),
    progressSettings(),
  ])
  return { xp: user.xp, games, today, settings }
}

export function progress(
  app: FastifyInstance,
  owner: (req: FastifyRequest) => Promise<string | undefined>,
  origin: string,
) {
  // A room connection proves its account with this single-use ticket, valid two minutes.
  app.post(
    '/api/play-ticket',
    { bodyLimit: 64, config: { rateLimit: { max: 30, timeWindow: '1 minute' } } },
    async (req, rep) => {
      rep.header('Cache-Control', 'private, no-store')
      if (req.headers.origin !== origin) return rep.code(403).send()
      const userId = await owner(req)
      if (!userId) return rep.code(401).send()
      const ticket = randomBytes(32).toString('hex')
      await db.playTicket.create({
        data: {
          hash: createHash('sha256').update(ticket).digest('hex'),
          userId,
          expires: new Date(Date.now() + 120000),
        },
      })
      return { ticket }
    },
  )
  app.get('/api/progress', async (req, rep) => {
    rep.header('Cache-Control', 'private, no-store')
    const userId = await owner(req)
    if (!userId) return rep.code(401).send()
    return progressOf(userId)
  })
}

// Registered inside the /api/admin scope, behind its administrator check.
export function adminProgress(api: FastifyInstance) {
  api.get('/progress/settings', async () => progressSettings())
  api.post('/progress/settings', { bodyLimit: 512 }, async (req, rep) => {
    const body = ProgressSettings.safeParse(req.body)
    if (!body.success) return rep.code(400).send()
    await db.setting.upsert({
      where: { key: 'progress' },
      create: { key: 'progress', value: body.data },
      update: { value: body.data },
    })
    return body.data
  })
  api.get('/progress/leaderboard', async (req, rep) => {
    const query = z.object({ game: z.string().max(64).optional() }).safeParse(req.query)
    if (!query.success) return rep.code(400).send()
    const game = query.data.game
    const [rows, games] = await Promise.all([
      game
        ? db.gameProgress
            .findMany({
              where: { gameKey: game },
              orderBy: { xp: 'desc' },
              take: 25,
              select: {
                xp: true,
                played: true,
                won: true,
                user: { select: { id: true, name: true, alias: true } },
              },
            })
            .then((r) => r.map(({ user, ...p }) => ({ ...p, ...user })))
        : db.user.findMany({
            where: { xp: { gt: 0 } },
            orderBy: { xp: 'desc' },
            take: 25,
            select: { id: true, name: true, alias: true, xp: true },
          }),
      db.gameProgress.groupBy({
        by: ['gameKey', 'name'],
        _count: { _all: true },
        _sum: { played: true },
        orderBy: { _sum: { played: 'desc' } },
        take: 50,
      }),
    ])
    return {
      rows: rows.map((r) => ({ ...r, level: levelOf(r.xp).level })),
      games: games.map((g) => ({
        gameKey: g.gameKey,
        name: g.name,
        players: g._count._all,
        played: g._sum.played ?? 0,
      })),
    }
  })
}
