import { test, expect, type Page } from '@playwright/test'
import { defaultLook } from '../packages/game-schema/src'
import { island } from '../packages/asset-library/src'
test('social tab on desktop and mobile connects friends, messages and game discussions', async ({
  page,
  browser,
  baseURL,
}, info) => {
  const mobile = await browser.newPage({ baseURL, viewport: { width: 390, height: 844 } })
  const origin = new URL(baseURL!).origin
  const errors: string[] = []
  const post = async (page: Page, path: string, data: object) => {
    const r = await page.request.post('/api/' + path, { headers: { origin }, data })
    expect(r.ok(), await r.text()).toBeTruthy()
    return r.json()
  }
  const member = async (page: Page, name: string) => {
    page.on('pageerror', (e) => errors.push(e.message))
    await post(page, 'auth/sign-up/email', {
      name,
      email: crypto.randomUUID() + '@example.org',
      password: crypto.randomUUID(),
    })
    await post(page, 'avatar', {
      name,
      animal: name === 'Orion' ? 'fox' : 'cat',
      look: defaultLook,
    })
    await page.goto('/#/social')
    await expect(page.locator('.hub-id')).toContainText(name)
  }
  try {
    await member(page, 'Orion')
    await post(page, 'releases', {
      definition: island(),
      duration: 20,
      visibility: 'public',
      summary: 'Un archipel à explorer entre amis.',
      tags: [],
      manual: '',
      credits: '',
    })
    await member(mobile, 'Luna')
    await page.getByRole('button', { name: 'Ajouter un ami' }).click()
    await page.getByLabel('Chercher un joueur').fill('Luna')
    await page.getByRole('button', { name: 'Ajouter', exact: true }).click()
    await expect(page.getByText('Annuler la demande')).toBeVisible()
    await mobile.reload()
    await mobile.locator('.hub-heading').getByText('Amis').click()
    await mobile.getByText('Accepter', { exact: true }).click()
    await mobile.getByText('Écrire', { exact: true }).click()
    await mobile.getByLabel('Message privé').fill('Une partie ce soir ?')
    await mobile.getByRole('button', { name: 'Envoyer' }).click()
    await expect(mobile.getByRole('log')).toContainText('Une partie ce soir ?')
    await mobile.screenshot({ path: info.outputPath('messages.png') })
    await page.reload()
    await page.locator('.hub-heading').getByText('Messages').click()
    await page.locator('main').getByText('Luna', { exact: true }).click()
    await expect(page.getByRole('log')).toContainText('Une partie ce soir ?')
    await page.locator('.hub-heading').getByText('Fil', { exact: true }).click()
    await page.getByLabel('Nouvelle publication').fill('On teste ma nouvelle carte ce soir ?')
    await page.getByText('Joindre un jeu').click()
    await page.getByLabel('Jeu à partager').selectOption({ index: 1 })
    await page.getByText('Publier', { exact: true }).click()
    await expect(page.locator('article')).toContainText('Un archipel à explorer')
    await mobile.reload()
    await mobile.getByRole('button', { name: 'J’aime' }).click()
    await expect(mobile.getByRole('button', { name: 'J’aime' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await mobile.getByText('Commenter', { exact: true }).click()
    await mobile.getByLabel('Votre commentaire').fill('Avec plaisir !')
    await mobile.locator('.hub-reply button').click()
    await expect(mobile.locator('.hub-comment')).toContainText('Avec plaisir !')
    await mobile.screenshot({ path: info.outputPath('feed.png'), fullPage: true })
    await page.getByRole('button', { name: 'Actualiser le fil' }).click()
    await page.getByText('1 commentaire', { exact: true }).click()
    await expect(page.locator('.hub-comment')).toContainText('Avec plaisir !')
    await page.locator('.community').evaluate((el) => el.scrollTo(0, 0))
    await page.setViewportSize({ width: 1280, height: 930 })
    await page.screenshot({ path: info.outputPath('desktop.png'), fullPage: true })
    for (const p of [page, mobile])
      expect(
        await p.locator('.community').evaluate((el) => el.scrollWidth - el.clientWidth),
      ).toBeLessThan(2)
    expect(errors).toEqual([])
  } finally {
    await mobile.close()
  }
})

import type { Room } from 'colyseus.js'
import { tablePlayers, until } from './tablePlayers'
test('sharing a real result is optional and excludes other players and private data', async ({
  page,
  baseURL,
}) => {
  const endpoint =
    process.env.BOARDFORGE_TLS_TEST === '1' ? 'wss://127.0.0.1:8443/rooms' : 'ws://127.0.0.1:2567'
  const rooms: Room[] = []
  try {
    const { a, b, observer, id, play } = await tablePlayers(endpoint, rooms, 'noughts')
    await play([0, 3, 1, 4, 2])
    await a.room.leave()
    await until(() => observer.view().connected === 1)
    const origin = new URL(baseURL!).origin
    const signup = await page.request.post('/api/auth/sign-up/email', {
      headers: { origin },
      data: {
        name: 'Nova',
        email: crypto.randomUUID() + '@example.org',
        password: crypto.randomUUID(),
      },
    })
    expect(signup.ok()).toBe(true)
    await page.addInitScript(
      ({ endpoint, id, token }) => {
        localStorage.setItem(
          'tableverse.seats.' + endpoint,
          JSON.stringify([{ id, token, name: 'Morpion' }]),
        )
      },
      { endpoint, id, token: a.token },
    )
    await page.goto('/?room=' + id)
    await page.getByRole('button', { name: 'Rejoindre', exact: true }).click()
    const dialog = page.locator('dialog.result-dialog')
    await dialog.getByText('Partager le résultat').click()
    await expect(dialog.getByLabel('Visibilité')).toHaveValue('friends')
    const feed = async () => (await page.request.get('/api/social?page=feed&friends=1')).json()
    expect((await feed()).items).toHaveLength(0)
    await dialog.getByText('Publier', { exact: true }).click()
    await expect(dialog).toContainText('Résultat partagé')
    const items = (await feed()).items
    expect(items).toHaveLength(1)
    expect(items[0].result).toMatchObject({
      game: 'Morpion',
      players: 2,
      outcome: 'victory',
      turns: 5,
    })
    expect(JSON.stringify(items)).not.toContain('Orion')
    expect(items[0].friendsOnly).toBe(true)
    expect(b.view().game.winner).toBe(0)
  } finally {
    await Promise.allSettled(rooms.filter((r) => r.connection.isOpen).map((r) => r.leave()))
  }
})
