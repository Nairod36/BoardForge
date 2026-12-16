import { it, expect } from 'vitest'
import { Client, type Room } from 'colyseus.js'
import { createServer } from '../apps/multiplayer/src/server'
import { astraKit } from '../packages/asset-library/src'

it.skipIf(process.env.TEST_DATABASE !== '1')(
  'checks friendship, consent, real room ownership, expiry and shelf permissions',
  async () => {
    const { createApi } = await import('../apps/api/src/app')
    const api = await createApi()
    const server = createServer()
    const origin = process.env.BETTER_AUTH_URL!
    const member = async () => {
      const signup = await api.inject({
        method: 'POST',
        url: '/api/auth/sign-up/email',
        headers: { origin },
        payload: {
          name: 'Viewer',
          email: crypto.randomUUID() + '@example.org',
          password: crypto.randomUUID(),
        },
      })
      const headers = {
        origin,
        cookie: signup.cookies.map((c) => c.name + '=' + c.value).join('; '),
      }
      const get = (path = 'social') => api.inject({ url: '/api/' + path, headers })
      const post = (path: string, payload: object) =>
        api.inject({ method: 'POST', url: '/api/' + path, headers, payload })
      const viewer = (await get()).json().me.id
      const send = (action: object) => post('social', { viewer, action })
      return {
        get,
        post,
        send,
        viewer,
        visit: (target: string, action: string) => send({ kind: 'visit', target, action }),
      }
    }
    const rooms: Room[] = []
    try {
      await server.listen(26719, '127.0.0.1')
      const host = await member(),
        guest = await member(),
        other = await member()
      const personal = (await host.post('personal', {})).json()
      const shelf = 'shelf/' + personal.id
      const book = astraKit('skirmish').settings.astra!.rules
      expect((await guest.post(shelf, [book])).statusCode).toBe(403)
      expect((await host.post(shelf, [book])).statusCode).toBe(200)
      const shared = await guest.get(shelf)
      expect(shared.json().books[0]).toEqual(book)
      expect(shared.body).not.toContain('ownerId')
      expect((await host.post(shelf, [{ ...book, draft: 'secret' }])).statusCode).toBe(400)
      const ticket = (await host.post('play-ticket', {})).json().ticket
      const home = await new Client('ws://127.0.0.1:26719').create('table', {
        personal: personal.id,
        pass: personal.pass,
        salon: 'Mon salon',
        account: ticket,
      })
      rooms.push(home)
      home.onMessage('*', () => {})
      const visit = (action: string) => guest.visit(host.viewer, action)
      expect((await visit('close')).statusCode).toBe(403)
      await host.send({ kind: 'contact', target: guest.viewer, action: 'invite' })
      await guest.send({ kind: 'contact', target: host.viewer, action: 'accept' })
      const friend = async () => (await guest.get()).json().friends[0]
      await expect
        .poll(async () => (await friend()).room?.name, { timeout: 10000 })
        .toBe('Mon salon')
      expect((await guest.get()).body).not.toContain(personal.id)
      expect((await other.visit(host.viewer, 'enter')).statusCode).toBe(403)
      expect((await visit('enter')).statusCode).toBe(403)
      await visit('close')
      expect((await visit('enter')).statusCode).toBe(403)
      expect((await visit('ask')).statusCode).toBe(200)
      expect((await host.get()).json().friends[0].asks).toBe(true)
      expect((await host.visit(guest.viewer, 'deny')).statusCode).toBe(200)
      expect((await visit('enter')).statusCode).toBe(403)
      await visit('ask')
      await host.visit(guest.viewer, 'accept')
      expect((await visit('enter')).json().ok.id).toBe(personal.id)
      await host.visit(guest.viewer, 'close')
      expect((await visit('enter')).json().ok.id).toBe(personal.id)
      await host.send({ kind: 'privacy', privateRoom: true })
      expect((await friend()).room).toBeUndefined()
      expect((await friend()).online).toBeUndefined()
      expect((await visit('enter')).statusCode).toBe(403)
      await host.send({ kind: 'privacy', privateRoom: false })
      expect((await visit('enter')).json().ok.id).toBe(personal.id)
      await host.visit(guest.viewer, 'regular')
      expect((await visit('enter')).statusCode).toBe(403)
      await home.leave()
      await expect.poll(async () => (await friend()).room).toBeUndefined()
      await host.send({ kind: 'contact', target: guest.viewer, action: 'block' })
      expect((await visit('ask')).statusCode).toBe(403)
    } finally {
      await Promise.allSettled(rooms.filter((r) => r.connection.isOpen).map((r) => r.leave()))
      await server.gracefullyShutdown(false)
      await api.close()
    }
  },
  60000,
)
