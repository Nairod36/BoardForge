import { social } from './social'
import { compile } from './macros'
import { models, deleteAccountModels } from './models'
import { activityProfile } from './activityProfile'
import { community } from './community'
import { admin } from './admin'
import { shop } from './shop'
import { progress } from './progress'
import Fastify, { type FastifyRequest } from 'fastify'
import rateLimit from '@fastify/rate-limit'
import { betterAuth } from 'better-auth'
import { prismaAdapter } from 'better-auth/adapters/prisma'
import { fromNodeHeaders } from 'better-auth/node'
import { database } from '@tableverse/database'
import { GameDefinition, maxBytes } from '@tableverse/game-schema'
import { z } from 'zod'

export async function createApi() {
  const secret = process.env.BETTER_AUTH_SECRET,
    baseURL = process.env.BETTER_AUTH_URL
  if (!secret || secret.length < 32 || !baseURL || !process.env.DATABASE_URL)
    throw Error(
      'Configurez DATABASE_URL, BETTER_AUTH_URL et un secret BETTER_AUTH_SECRET de 32 caractères minimum',
    )
  const auth = betterAuth({
    database: prismaAdapter(database, { provider: 'postgresql' }),
    baseURL,
    secret,
    emailAndPassword: { enabled: true, minPasswordLength: 10 },
    user: { deleteUser: { enabled: true, beforeDelete: deleteAccountModels } },
    // The public route below requires the current password even on a fresh session.
    disabledPaths: ['/delete-user', '/delete-user/callback'],
    trustedOrigins: [new URL(baseURL).origin],
  })
  const app = Fastify({
    routerOptions: { maxParamLength: 440 },
    trustProxy: process.env.BEHIND_PROXY === '1' ? (_address, hop) => hop === 0 : false,
    logController: new Fastify.LogController({
      disableRequestLogging: process.env.NODE_ENV === 'production',
    }),
    logger: process.env.NODE_ENV !== 'test',
    bodyLimit: maxBytes,
  })
  await app.register(rateLimit, { max: 90, timeWindow: '1 minute' })
  app.get('/api/healthz', { config: { rateLimit: false } }, async (_req, reply) => {
    reply.header('Cache-Control', 'no-store')
    try {
      await database.$queryRaw`SELECT 1`
      return { ok: true }
    } catch {
      return reply.code(503).send({ ok: false })
    }
  })
  app.route({
    method: ['GET', 'POST'],
    url: '/api/auth/*',
    config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
    handler: async (req, reply) => {
      const url = new URL(req.url, baseURL)
      if (url.origin !== new URL(baseURL).origin) return reply.code(400).send()
      const response = await auth.handler(
        new Request(url, {
          method: req.method,
          headers: fromNodeHeaders(req.headers),
          body: req.body === undefined ? undefined : JSON.stringify(req.body),
        }),
      )
      reply.code(response.status)
      response.headers.forEach((value, key) => {
        if (key !== 'set-cookie' && key !== 'content-length') reply.header(key, value)
      })
      for (const cookie of response.headers.getSetCookie()) reply.header('set-cookie', cookie)
      return reply.send(response.body ? await response.text() : undefined)
    },
  })
  const owner = async (req: FastifyRequest) => {
    const id = (await auth.api.getSession({ headers: fromNodeHeaders(req.headers) }))?.user.id
    // A tab left open during an account switch must never write as the new user.
    const expected = req.headers['x-workshop-account']
    return expected !== undefined && expected !== id ? undefined : id
  }
  app.post(
    '/api/account/delete',
    { bodyLimit: 2048, config: { rateLimit: { max: 5, timeWindow: '1 minute' } } },
    async (req, rep) => {
      if (req.headers.origin !== new URL(baseURL).origin) return rep.code(403).send()
      const data = z.strictObject({ password: z.string().min(1).max(128) }).safeParse(req.body)
      if (!data.success) return rep.code(400).send()
      const response = await auth.api.deleteUser({
        headers: fromNodeHeaders(req.headers),
        body: data.data,
        asResponse: true,
      })
      if (!response.ok) return rep.code(response.status).send({ ok: false })
      for (const cookie of response.headers.getSetCookie()) rep.header('set-cookie', cookie)
      return { ok: true }
    },
  )
  app.get('/api/workshop', async (req, rep) => {
    rep.header('Cache-Control', 'private, no-store')
    const account = await owner(req)
    if (!account) return rep.code(401).send()
    return { account }
  })
  app.post(
    '/api/compile',
    { bodyLimit: 64000, config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (req, rep) => {
      if (req.headers.origin !== new URL(baseURL).origin) return rep.code(403).send()
      if (!(await owner(req))) return rep.code(401).send()
      try {
        return await compile(req.body)
      } catch {
        return rep.code(400).send({ message: 'Macro invalide ou limite atteinte' })
      }
    },
  )
  models(app, owner, new URL(baseURL).origin)
  community(app, owner, new URL(baseURL).origin)
  social(app, owner, new URL(baseURL).origin)
  admin(app, owner, new URL(baseURL).origin)
  shop(app, owner, new URL(baseURL).origin)
  progress(app, owner, new URL(baseURL).origin)
  activityProfile(
    app,
    new URL(baseURL).origin,
    async (req) =>
      (await auth.api.getSession({ headers: fromNodeHeaders(req.headers) }))?.session.id,
  )
  app.get('/api/projects', async (req, reply) => {
    const ownerId = await owner(req)
    if (!ownerId) return reply.code(401).send()
    return database.project.findMany({
      where: { ownerId },
      select: { id: true, name: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
      take: 100,
    })
  })
  app.post('/api/projects', async (req, reply) => {
    if (req.headers.origin !== new URL(baseURL).origin) return reply.code(403).send()
    const ownerId = await owner(req)
    if (!ownerId) return reply.code(401).send()
    const parsed = GameDefinition.safeParse(req.body)
    if (!parsed.success) return reply.code(400).send({ message: 'Projet invalide' })
    const data = await database.project.create({
      data: { ownerId, name: parsed.data.metadata.name, definition: parsed.data },
      select: { id: true, createdAt: true },
    })
    return reply.code(201).send(data)
  })
  app.get<{ Params: { id: string } }>('/api/projects/:id', async (req, reply) => {
    const ownerId = await owner(req)
    if (!ownerId) return reply.code(401).send()
    if (!z.uuid().safeParse(req.params.id).success) return reply.code(400).send()
    const data = await database.project.findFirst({
      where: { ownerId, id: req.params.id },
      select: { definition: true },
    })
    if (!data) return reply.code(404).send()
    return data.definition
  })
  app.addHook('onClose', async () => {
    await database.$disconnect()
  })
  return app
}
