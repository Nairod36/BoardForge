import { test, expect } from '@playwright/test'
import { Client } from 'colyseus.js'
import { astraKit, edition } from '../packages/asset-library/src'
import type { RoomView } from '../packages/networking/src'

const endpoint =
  process.env.BOARDFORGE_TLS_TEST === '1' ? 'wss://127.0.0.1:8443/rooms' : 'ws://127.0.0.1:2567'

for (const mobile of [false, true])
  test(
    mobile
      ? 'invite and mix bots with guests on mobile'
      : 'invite or play a bot on the Twin banners board',
    async ({ page, context }, info) => {
      test.setTimeout(280000)
      const errors: string[] = []
      page.on('pageerror', (e) => errors.push(e.message))
      await page.setViewportSize(
        mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 },
      )
      await context.grantPermissions(['clipboard-write', 'clipboard-read'])
      const definition = mobile ? edition('gale', 4) : astraKit('wargame')
      const observer = await new Client(endpoint).create('table', {
        definition,
        salon: 'Soirée',
        spectate: true,
      })
      let latest: RoomView | undefined
      observer.onMessage('view', (v: RoomView) => (latest = v))
      observer.onMessage('*', () => {})
      try {
        await page.goto('/?room=' + observer.roomId)
        await page.getByRole('button', { name: 'Rejoindre', exact: true }).click()
        const actions = page.locator('.table-join-actions')
        const invite = actions.getByRole('button', { name: 'Inviter', exact: true })
        const bot = actions.getByRole('button', { name: 'Ajouter un robot', exact: true })
        await expect(invite).toBeInViewport({ ratio: 1, timeout: 60000 })
        await expect(bot).toBeInViewport({ ratio: 1 })
        await expect(page.locator('.hall-stage canvas').first()).toBeVisible({ timeout: 60000 })
        await page.screenshot({ path: info.outputPath('waiting.png') })
        await invite.click()
        const url = new URL(await page.evaluate(() => navigator.clipboard.readText()))
        expect(url.search).toBe('?room=' + observer.roomId)
        await bot.click()
        const dialog = page.getByRole('dialog', { name: 'Jouer avec des robots' })
        if (mobile) await dialog.getByLabel('Nombre de robots').selectOption('2')
        await dialog.getByRole('button', { name: 'Difficile' }).click()
        await dialog.getByRole('button', { name: /Ajouter ·/ }).click()
        await expect.poll(() => latest?.presence[1]?.bot, { timeout: 30000 }).toBe('hard')
        if (mobile) {
          await expect(actions).toBeVisible()
          const guest = await new Client(endpoint).joinById(url.searchParams.get('room')!)
          guest.onMessage('*', () => {})
          try {
            await expect(actions).toHaveCount(0, { timeout: 45000 })
          } finally {
            await guest.leave()
          }
        } else await expect(actions).toHaveCount(0, { timeout: 45000 })
        expect(errors).toEqual([])
      } finally {
        await observer.leave()
      }
    },
  )

test('one host can reserve a team table, invite allies and complete it with bots', async ({
  page,
}, info) => {
  test.setTimeout(280000)
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/')
  await page.getByText('Créer un salon', { exact: true }).first().click()
  await page.getByLabel('Nom du salon').fill('Table par équipes')
  await page.getByText('Ouvrir le salon').click()
  await page.getByText('Choisir un jeu', { exact: true }).click()
  await page.getByLabel('Places à table').selectOption('4')
  await page.getByRole('button', { name: '2 contre 2' }).click()
  await expect(page.locator('.team-members select')).toHaveCount(4)
  await page.screenshot({ path: info.outputPath('team-setup.png') })
  await page.locator('.game-shelf').getByText('Rafale', { exact: true }).click()
  const wait = page.locator('.table-waiting')
  await expect(wait).toContainText('1/4')
  await expect(wait.getByRole('button', { name: 'Inviter' })).toBeVisible()
  await wait.getByRole('button', { name: 'Ajouter un robot' }).click()
  const dialog = page.getByRole('dialog', { name: 'Jouer avec des robots' })
  await expect(dialog.getByLabel('Nombre de robots')).toHaveValue('3')
  await dialog.getByRole('button', { name: 'Facile' }).click()
  await dialog.getByRole('button', { name: 'Ajouter · 3' }).click()
  await expect(wait).toHaveCount(0, { timeout: 60000 })
  await page.getByRole('button', { name: 'Équipe · Azur' }).click()
  const panel = page.getByRole('region', { name: 'Mains de mon équipe' })
  await expect(panel.locator('.team-row')).toHaveCount(2)
  await expect(panel).toContainText('Bot')
})
