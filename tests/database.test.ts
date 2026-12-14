import { defaultLook } from '../packages/game-schema/src'
import { it, expect } from 'vitest'
import { island, edition } from '../packages/asset-library/src'
it.skipIf(process.env.TEST_DATABASE !== '1')(
  'isolates saved projects by authenticated user',
  async () => {
    const { createApi } = await import('../apps/api/src/app')
    const app = await createApi()
    const origin = process.env.BETTER_AUTH_URL!
    async function signup(password = crypto.randomUUID()) {
      const r = await app.inject({
        method: 'POST',
        url: '/api/auth/sign-up/email',
        headers: { origin },
        payload: {
          name: 'Tester',
          email: crypto.randomUUID() + '@example.org',
          password,
        },
      })
      expect(r.statusCode, r.body).toBe(200)
      return r.cookies.map((c) => c.name + '=' + c.value).join('; ')
    }
    try {
      const d = island(),
        a = await signup(),
        b = await signup()
      const outfit = {
        name: 'Sacha',
        animal: 'cat',
        look: { ...defaultLook, hat: 'crown', top: '#248afa' },
      }
      const saveAvatar = (cookie: string, payload: object) =>
        app.inject({ method: 'POST', url: '/api/avatar', headers: { origin, cookie }, payload })
      const loadAvatar = async (cookie: string) =>
        (await app.inject({ url: '/api/avatar', headers: { cookie } })).json()
      expect((await saveAvatar('', outfit)).statusCode).toBe(401)
      expect((await saveAvatar(a, { ...outfit, ownerId: 'someone' })).statusCode).toBe(400)
      expect(
        (await saveAvatar(a, { ...outfit, look: { ...outfit.look, hat: 'not-in-catalog' } }))
          .statusCode,
      ).toBe(400)
      expect((await saveAvatar(a, { ...outfit, animal: 'tiger' })).statusCode).toBe(403)
      expect(
        (await saveAvatar(a, { ...outfit, look: { ...outfit.look, hat: 'halo' } })).statusCode,
      ).toBe(403)
      expect(
        (
          await saveAvatar(a, {
            ...outfit,
            animal: 'penguin',
            look: { ...outfit.look, hat: 'headphones' },
          })
        ).statusCode,
      ).toBe(200)
      expect((await saveAvatar(a, outfit)).statusCode).toBe(200)
      expect(await loadAvatar(a)).toEqual({ authenticated: true, profile: outfit })
      expect((await loadAvatar(b)).profile).not.toEqual(outfit)
      expect(await loadAvatar('')).toEqual({ authenticated: false })
      const personal = (cookie: string) =>
        app.inject({
          method: 'POST',
          url: '/api/personal',
          headers: { origin, cookie },
          payload: {},
        })
      expect((await personal('')).statusCode).toBe(401)
      const room = (await personal(a)).json()
      expect(room.id).toMatch(/^[0-9a-f]{18}$/)
      expect((await loadAvatar(a)).personalId).toEqual(room.id)
      expect((await personal(b)).json().id).not.toEqual(room.id)
      const renew = (await personal(a)).json()
      expect(renew.id).toBe(room.id)
      const { homeDecor, spendPass } = await import('../apps/multiplayer/src/personal')
      expect(await homeDecor(room.id, room.pass)).toBeUndefined()
      expect((await homeDecor(room.id, renew.pass))?.listed).toBe(false)
      expect(await spendPass(room.id, renew.pass)).toBe(true)
      expect(await spendPass(room.id, renew.pass)).toBe(false)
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
      const post = async (path: string, payload: object, cookie = a, source = origin) =>
        app.inject({
          url: '/api/' + path,
          method: 'POST',
          headers: { origin: source, cookie },
          payload,
        })
      const get = async (path: string, cookie = '') =>
        app.inject({ url: '/api/' + path, headers: { cookie } })
      const { database } = await import('../packages/database/src')
      expect((await get('workshop')).statusCode).toBe(401)
      const account = (await get('workshop', a)).json().account
      expect(account).toBeTruthy()
      expect(
        (
          await app.inject({
            method: 'POST',
            url: '/api/projects',
            headers: { cookie: b, origin, 'x-workshop-account': account },
            payload: d,
          })
        ).statusCode,
      ).toBe(401)
      const password = crypto.randomUUID()
      const disposable = await signup(password)
      expect((await post('auth/delete-user', {}, disposable)).statusCode).toBe(404)
      expect((await post('account/delete', {}, disposable)).statusCode).toBe(400)
      expect(
        (await post('account/delete', { password }, disposable, 'https://example.org')).statusCode,
      ).toBe(403)
      expect((await post('account/delete', { password: 'wrong' }, disposable)).statusCode).toBe(400)
      expect((await loadAvatar(disposable)).authenticated).toBe(true)
      expect((await post('account/delete', { password }, disposable)).statusCode).toBe(200)
      expect((await loadAvatar(disposable)).authenticated).toBe(false)
      expect((await loadAvatar(a)).profile).toEqual(outfit)
      const codePath = 'avatar/discord-code'
      const scoped = (payload: object) =>
        post('activity-profile', payload, '', 'https://1581695510073315471.discordsays.com')
      expect((await post(codePath, {}, '')).statusCode).toBe(401)
      expect(
        (await post(codePath, {}, a, 'https://1581695510073315471.discordsays.com')).statusCode,
      ).toBe(403)
      const issue = async (cookie = a) => (await post(codePath, {}, cookie)).json().code
      const first = await issue()
      const code = await issue()
      expect((await scoped({ kind: 'redeem', code: first })).statusCode).toBe(401)
      const redeemed = await Promise.all([
        scoped({ kind: 'redeem', code }),
        scoped({ kind: 'redeem', code }),
      ])
      expect(redeemed.map((v) => v.statusCode).sort()).toEqual([200, 401])
      const avatar = redeemed.find((v) => v.statusCode === 200)!.json()
      expect(avatar).not.toHaveProperty('personalId')
      const { token } = avatar
      expect(avatar).toEqual({
        token: expect.stringMatching(/^[a-f0-9]{48}$/),
        authenticated: true,
        profile: outfit,
      })
      expect((await scoped({ kind: 'read', token })).json().profile).toEqual(outfit)
      expect(
        (await scoped({ kind: 'save', token, profile: { ...outfit, ownerId: 'other' } }))
          .statusCode,
      ).toBe(400)
      const updated = {
        ...outfit,
        name: 'Nina',
        animal: 'girl',
        look: { ...outfit.look, skin: '#884426', hair: '#915ada' },
      }
      expect(
        (await saveAvatar(a, { ...updated, look: { ...updated.look, hair: 'red' } })).statusCode,
      ).toBe(400)
      expect((await scoped({ kind: 'save', token, profile: updated })).statusCode).toBe(200)
      expect((await loadAvatar(a)).profile).toEqual(updated)
      expect((await loadAvatar(b)).profile).not.toEqual(updated)
      expect((await scoped({ kind: 'disconnect', token })).statusCode).toBe(200)
      expect((await scoped({ kind: 'read', token })).statusCode).toBe(401)
      const third = await signup()
      const grant = (await scoped({ kind: 'redeem', code: await issue(third) })).json()
      expect((await post('auth/sign-out', {}, third)).statusCode).toBe(200)
      expect((await scoped({ kind: 'read', token: grant.token })).statusCode).toBe(401)
      expect((await post('compile', [{ op: 'validateGame' }], '')).statusCode).toBe(401)
      const expanded = await post('compile', [
        { op: 'repeat', count: 2, commands: [{ op: 'validateGame' }] },
      ])
      expect(expanded.statusCode, expanded.body).toBe(200)
      expect(expanded.json()).toHaveLength(2)
      if (process.env.TEST_S3 === '1' || process.env.MODEL_STORAGE === 'database') {
        expect((await get('models')).statusCode).toBe(401)
        const created = await post('models', d.entities[0])
        expect(created.statusCode, created.body).toBe(201)
        const path = 'models/' + created.json().id
        expect((await get('models', a)).json().items).toHaveLength(1)
        expect((await get(path, b)).statusCode).toBe(404)
        expect((await get(path, a)).json()).toEqual(d.entities[0])
        expect((await post(path + '/delete', {})).statusCode).toBe(200)
        expect((await get(path, a)).statusCode).toBe(404)
      }
      expect((await get('healthz')).json()).toEqual({ ok: true })
      const tag = crypto.randomUUID().slice(0, 18)
      const publish = async (visibility: string) => {
        const response = await post('releases', {
          definition: d,
          visibility,
          duration: 18,
          summary: tag,
          tags: [tag],
          manual: 'Instructions',
          credits: 'Studio',
        })
        expect(response.statusCode, response.body).toBe(201)
        return 'releases/' + response.json().id
      }
      expect((await post('profile', { alias: 'Créateur', bio: 'Jeu de test' })).statusCode).toBe(
        200,
      )
      const priv = await publish('private'),
        unlisted = await publish('unlisted'),
        published = await publish('public')
      expect((await get(priv, b)).statusCode).toBe(404)
      expect((await get(priv, a)).statusCode).toBe(200)
      expect((await get(unlisted)).statusCode).toBe(200)
      const gallery = await get('releases?q=' + tag)
      expect(gallery.json()).toHaveLength(1)
      expect(gallery.body).not.toContain('definition')
      expect(gallery.body).not.toContain('email')
      expect((await get(published + '/source', b)).statusCode).toBe(404)
      expect((await get(published + '/source', a)).json()).toEqual(d)
      const teamTag = crypto.randomUUID()
      const variant = edition('gale', 4)
      variant.settings.variant = { rules: [], values: { hand: 4 }, guide: 'Quatre vents' }
      const result = await post('releases', {
        definition: variant,
        visibility: 'public',
        duration: 15,
        summary: teamTag,
        tags: [],
        manual: '',
        credits: '',
      })
      expect(result.statusCode, result.body).toBe(201)
      const forTeams = await get('releases?teamSize=4&q=' + teamTag)
      expect(forTeams.json().map((r: { id: string }) => r.id)).toEqual([result.json().id])
      expect(forTeams.body).not.toContain('definition')
      expect((await get('releases?teamSize=6&q=' + teamTag)).json()).toHaveLength(0)
      const gem = published + '/gem'
      expect((await post(gem, { active: true }, '')).statusCode).toBe(401)
      expect((await post(gem, { active: true }, a)).statusCode).toBe(403)
      expect((await post(unlisted + '/gem', { active: true }, b)).statusCode).toBe(404)
      expect((await post(gem, { active: true, userId: account }, b)).statusCode).toBe(400)
      const lessPopular = await publish('public')
      for (let n = 0; n < 2; n++)
        expect((await post(gem, { active: true }, b)).json()).toEqual({ gemmed: true, gemCount: 1 })
      const ranking = await get('releases?sort=popular&q=' + tag, b)
      expect(ranking.json()[0]).toMatchObject({
        id: published.split('/')[1],
        gemCount: 1,
        gemmed: true,
      })
      expect(ranking.body).not.toContain(account)
      expect(ranking.body).not.toContain('avatar')
      expect((await get(published)).json()).toMatchObject({ gemCount: 1, gemmed: false })
      expect((await post(gem, { active: false }, b)).json()).toEqual({ gemmed: false, gemCount: 0 })
      expect((await post(lessPopular + '/withdraw', {}, a)).statusCode).toBe(200)
      const id = published.split('/')[1]
      await expect(
        database.release.update({ where: { id }, data: { name: 'Mutated' } }),
      ).rejects.toThrow()
      expect(
        (await post(published + '/review', { rating: 5, favorite: true, comment: 'Merci' }, b))
          .statusCode,
      ).toBe(200)
      expect((await get('releases?tab=favorites', b)).json()).toHaveLength(1)
      expect((await get(published)).json()).toMatchObject({
        owner: { alias: 'Créateur' },
        rating: 5,
        own: null,
      })
      expect((await post(published + '/withdraw', {}, b)).statusCode).toBe(403)
      expect((await post(published + '/withdraw', {}, a, 'https://other.invalid')).statusCode).toBe(
        403,
      )
      expect((await post(published + '/report', { reason: 'Motif privé' }, b)).statusCode).toBe(200)
      expect((await get(published)).body).not.toContain('Motif privé')
      expect((await get('releases?tab=reports', a)).statusCode).toBe(403)
      const old = process.env.MODERATOR_USER_IDS
      try {
        process.env.MODERATOR_USER_IDS = (await get('auth/get-session', b)).json().user.id
        expect((await get('releases?tab=reports&q=' + tag, b)).json()).toHaveLength(1)
        expect((await get(published, b)).body).toContain('Motif privé')
        expect((await post(published + '/withdraw', {}, b)).statusCode).toBe(200)
        expect((await get(published)).statusCode).toBe(404)
      } finally {
        process.env.MODERATOR_USER_IDS = old || ''
      }
    } finally {
      await app.close()
    }
  },
)
