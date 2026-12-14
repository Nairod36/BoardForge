import { randomBytes } from 'node:crypto'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { z } from 'zod'
import { database } from '@tableverse/database'
import { Profile } from '@tableverse/game-schema'
import { avatarFor } from './community'
import { forbiddenCosmetics } from './shop'

const token = z.string().regex(/^[a-f0-9]{48}$/)
const action = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('redeem'), code: z.string().regex(/^[A-F0-9]{16}$/) }),
  z.strictObject({ kind: z.literal('read'), token }),
  z.strictObject({ kind: z.literal('save'), token, profile: Profile.refine((p) => !!p.look) }),
  z.strictObject({ kind: z.literal('disconnect'), token }),
])
type Grant = { sessionId: string; expires: number }

// Only the website can issue a code. Neither the web cookie nor a Discord ID
// is accepted as a credential on the route exposed through the Activity proxy.
export function activityProfile(
  app: FastifyInstance,
  origin: string,
  session: (req: FastifyRequest) => Promise<string | undefined>,
) {
  const codes = new Map<string, Grant>()
  const access = new Map<string, Grant>()
  const clean = (grants: Map<string, Grant>, replacing?: string) => {
    const now = Date.now()
    for (const [key, v] of grants)
      if (v.expires <= now || v.sessionId === replacing) grants.delete(key)
  }
  const options = { bodyLimit: 2048, config: { rateLimit: { max: 20, timeWindow: '1 minute' } } }
  app.post('/api/avatar/discord-code', options, async (req, rep) => {
    rep.header('Cache-Control', 'private, no-store')
    if (req.headers.origin !== origin) return rep.code(403).send()
    const sessionId = await session(req)
    if (!sessionId) return rep.code(401).send()
    clean(codes, sessionId)
    if (codes.size >= 4096) return rep.code(429).send()
    const code = randomBytes(8).toString('hex').toUpperCase()
    codes.set(code, { sessionId, expires: Date.now() + 180000 })
    return { code }
  })
  app.post('/api/activity-profile', options, async (req, rep) => {
    rep.header('Cache-Control', 'private, no-store')
    const parsed = action.safeParse(req.body)
    if (!parsed.success) return rep.code(400).send()
    const data = parsed.data
    const grant = data.kind === 'redeem' ? codes.get(data.code) : access.get(data.token)
    // Consume before any await so concurrent requests cannot redeem the same code.
    if (data.kind === 'redeem') codes.delete(data.code)
    else if (data.kind === 'disconnect') {
      access.delete(data.token)
      return { authenticated: false }
    }
    if (!grant || grant.expires <= Date.now()) return rep.code(401).send()
    const current = await database.session.findUnique({
      where: { id: grant.sessionId },
      select: { userId: true, expiresAt: true },
    })
    if (!current || current.expiresAt.getTime() <= Date.now()) return rep.code(401).send()
    if (data.kind === 'redeem') {
      const avatar = await avatarFor(current.userId)
      clean(access, grant.sessionId)
      if (access.size >= 4096) return rep.code(429).send()
      const key = randomBytes(24).toString('hex')
      access.set(key, { sessionId: grant.sessionId, expires: Date.now() + 8 * 3600000 })
      return { ...avatar, token: key }
    }
    if (access.get(data.token) !== grant) return rep.code(401).send()
    if (data.kind === 'read') return avatarFor(current.userId)
    const forbidden = await forbiddenCosmetics(current.userId, data.profile)
    if (forbidden.length) return rep.code(403).send({ forbidden })
    await database.user.update({ where: { id: current.userId }, data: { avatar: data.profile } })
    return { authenticated: true, profile: data.profile }
  })
}
