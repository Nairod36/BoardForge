import { defaultLook } from '../packages/game-schema/src'
import { it, expect } from 'vitest'
import type { Contacts } from '../packages/game-schema/src'
import { island } from '../packages/asset-library/src'

it.skipIf(process.env.TEST_DATABASE !== '1')(
  'protects social profiles, friendship transitions, private threads and shared games',
  async () => {
    const { createApi } = await import('../apps/api/src/app')
    const app = await createApi()
    const origin = process.env.BETTER_AUTH_URL!
    async function member(name: string) {
      const signup = await app.inject({
        method: 'POST',
        url: '/api/auth/sign-up/email',
        headers: { origin },
        payload: {
          name: 'Private name',
          email: crypto.randomUUID() + '@example.org',
          password: crypto.randomUUID(),
        },
      })
      const cookie = signup.cookies.map((c) => c.name + '=' + c.value).join('; ')
      const headers = { origin, cookie }
      const post = (route: string, payload: object) =>
        app.inject({ method: 'POST', url: '/api/' + route, headers, payload })
      const get = (q = '') => app.inject({ url: '/api/social?' + q, headers })
      expect((await post('avatar', { animal: 'cat', name, look: defaultLook })).statusCode).toBe(
        200,
      )
      const viewer = (await get()).json<Contacts>().me.id
      const send = (action: object) => post('social', { viewer, action })
      const run = async (action: object) => {
        const r = await send(action)
        expect(r.statusCode, JSON.stringify(action) + r.body).toBe(200)
      }
      const feed = async () => (await get('page=feed')).json().items
      return { viewer, send, run, get, feed, post, headers }
    }
    try {
      const a = await member('Orion'),
        b = await member('Luna'),
        c = await member('Astra')
      expect((await app.inject({ url: '/api/social' })).statusCode).toBe(401)
      expect((await a.get('page=people&q=Private')).json()).toEqual([])
      const search = await a.get('page=people&q=Luna')
      expect(search.body).not.toContain('example.org')
      expect(search.json()[0]?.id, search.body).toBe(b.viewer)
      const invite = { kind: 'contact', target: b.viewer, action: 'invite' }
      const message = { kind: 'message', target: b.viewer, body: 'Rendez-vous à la table !' }
      expect((await a.post('social', { viewer: b.viewer, action: message })).statusCode).toBe(403)
      expect(
        (
          await app.inject({
            method: 'POST',
            url: '/api/social',
            headers: { ...a.headers, origin: 'https://example.org' },
            payload: { viewer: a.viewer, action: invite },
          })
        ).statusCode,
      ).toBe(403)
      await a.run(invite)
      expect((await b.get()).json().incoming[0].id).toBe(a.viewer)
      expect((await a.send({ ...invite, action: 'accept' })).statusCode).toBe(403)
      expect((await a.send(message)).statusCode).toBe(403)
      await b.run({ ...invite, target: a.viewer, action: 'accept' })
      await a.run(message)
      expect((await b.get()).json().friends[0].unread).toBe(1)
      const inbox = 'page=messages&target=' + a.viewer
      const pm = (await b.get(inbox)).json().items[0]
      expect(pm.body).toBe(message.body)
      expect((await c.get(inbox)).statusCode).toBe(403)
      await b.run({ kind: 'read', target: a.viewer, last: pm.id })
      expect((await b.get()).json().friends[0].unread).toBe(0)
      await b.run({ kind: 'report', type: 'message', id: pm.id, reason: 'Test' })
      const result = { game: 'Rafale', players: 4, turns: 10, outcome: 'victory' }
      await a.run({ kind: 'post', body: 'Quel final !', result, friendsOnly: true })
      const item = (await b.feed())[0]
      expect(item.result).toEqual(result)
      expect((await c.feed()).some((x: { id: string }) => x.id === item.id)).toBe(false)
      const comment = { kind: 'comment', postId: item.id, body: 'Bravo !' }
      expect((await c.send(comment)).statusCode).toBe(403)
      await b.run(comment)
      const thread = 'page=thread&target=' + item.id
      expect((await c.get(thread)).statusCode).toBe(404)
      expect((await a.get(thread)).json().items[0].body).toBe('Bravo !')
      await b.run({ kind: 'like', postId: item.id, active: true })
      expect((await a.feed())[0].likes).toBe(1)
      const release = {
        definition: island(),
        duration: 16,
        summary: 'Mon jeu',
        tags: [],
        manual: '',
        credits: '',
      }
      const hidden = (await a.post('releases', { ...release, visibility: 'private' })).json()
      const shared = (await a.post('releases', { ...release, visibility: 'public' })).json()
      const share = { kind: 'post', body: 'Venez jouer', friendsOnly: false, releaseId: shared.id }
      expect((await a.send({ ...share, releaseId: hidden.id })).statusCode).toBe(403)
      expect((await b.send(share)).statusCode).toBe(403)
      await a.run(share)
      const pub = (await c.feed())[0]
      expect(pub.release.id).toBe(shared.id)
      expect((await c.send({ kind: 'delete', type: 'post', id: pub.id })).statusCode).toBe(403)
      await b.run({ kind: 'contact', target: a.viewer, action: 'block' })
      expect((await b.get(inbox)).statusCode).toBe(403)
      expect((await a.send(message)).statusCode).toBe(403)
      expect((await a.send(invite)).statusCode).toBe(403)
      expect(
        (await b.feed()).some((x: { author: { id: string } }) => x.author.id === a.viewer),
      ).toBe(false)
      expect((await a.get(thread)).json().items).toEqual([])
      await a.run({ kind: 'delete', type: 'post', id: pub.id })
      await a.run({ kind: 'delete', type: 'post', id: item.id })
      expect((await a.get(thread)).statusCode).toBe(404)
    } finally {
      await app.close()
    }
  },
  35000,
)
