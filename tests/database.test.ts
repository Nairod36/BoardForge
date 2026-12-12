import { it, expect } from 'vitest'
import { island } from '../packages/asset-library/src'
it.skipIf(process.env.TEST_DATABASE !== '1')(
  'isolates saved projects by authenticated user',
  async () => {
    const { createApi } = await import('../apps/api/src/app')
    const app = await createApi()
    const origin = process.env.BETTER_AUTH_URL!
    async function signup() {
      const r = await app.inject({
        method: 'POST',
        url: '/api/auth/sign-up/email',
        headers: { origin },
        payload: {
          name: 'Tester',
          email: crypto.randomUUID() + '@example.org',
          password: crypto.randomUUID(),
        },
      })
      expect(r.statusCode, r.body).toBe(200)
      return r.cookies.map((c) => c.name + '=' + c.value).join('; ')
    }
    try {
      const d = island(),
        a = await signup(),
        b = await signup()
      expect((await app.inject('/api/projects')).statusCode).toBe(401)
      const r = await app.inject({
        url: '/api/projects',
        method: 'POST',
        headers: { cookie: a, origin },
        payload: d,
      })
      expect(r.statusCode, r.body).toBe(201)
      const url = '/api/projects/' + r.json().id
      expect((await app.inject({ url, headers: { cookie: b } })).statusCode).toBe(404)
      expect((await app.inject({ url, headers: { cookie: a } })).json()).toEqual(d)
      expect(
        (await app.inject({ url: '/api/projects', headers: { cookie: b } })).json(),
      ).toHaveLength(0)
      expect(
        (
          await app.inject({
            url: '/api/projects',
            method: 'POST',
            headers: { cookie: a, origin },
            payload: { invalid: true },
          })
        ).statusCode,
      ).toBe(400)
      expect(
        (
          await app.inject({
            url: '/api/projects',
            method: 'POST',
            headers: { cookie: a, origin: 'http://other.invalid' },
            payload: d,
          })
        ).statusCode,
      ).toBe(403)
    } finally {
      await app.close()
    }
  },
)
