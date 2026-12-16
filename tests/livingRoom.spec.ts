import { test, expect } from '@playwright/test'
import { Client } from 'colyseus.js'
import { astraKit } from '../packages/asset-library/src'
test('a personal room has a working door, bookcase, workbench and saved layout', async ({
  page,
  baseURL,
}, info) => {
  test.skip(process.env.TEST_DATABASE !== '1', 'Requires isolated PostgreSQL')
  test.setTimeout(400000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const origin = new URL(baseURL!).origin
  const response = await page.request.post('/api/auth/sign-up/email', {
    headers: { origin },
    data: {
      name: 'Alice',
      email: crypto.randomUUID() + '@example.org',
      password: crypto.randomUUID(),
    },
  })
  expect(response.ok()).toBe(true)
  const account = (await (await page.request.get('/api/workshop')).json()).account
  const sample = astraKit('skirmish').settings.astra!.rules
  await page.addInitScript(
    ({ account, sample }) => {
      localStorage.setItem(
        'astra.books.' + account,
        JSON.stringify([{ kind: 'rules', content: { ...sample, name: 'Monts de brume' } }]),
      )
    },
    { account, sample },
  )
  await page.setViewportSize({ width: 1200, height: 800 })
  await page.goto('/')
  const home = page.locator('.my-space')
  await expect(home).toContainText('Retrouvez')
  await home.press('Enter')
  const code = await page.locator('.salon-tools code').innerText()
  const spots = page.locator('.table-view .hall-place')
  await expect(spots).toHaveCount(3, { timeout: 60000 })
  await page.screenshot({ path: info.outputPath('room.png') })
  await spots.filter({ hasText: 'Mon atelier' }).press('Enter')
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Exposer', exact: true }).press('Enter')
  await expect(dialog.locator('summary')).toContainText('Monts de brume')
  const close = () => dialog.getByRole('button', { name: 'Fermer', exact: true }).press('Enter')
  await close()
  await spots.filter({ hasText: 'Bibliothèque' }).press('Enter')
  await dialog.locator('summary').press('Enter')
  await expect(dialog.getByText('Déroulement du tour')).toBeVisible()
  await close()
  const edit = page.getByLabel('Modifier le salon', { exact: true })
  await edit.press('Enter')
  await dialog.locator('.room-plan summary').press('Enter')
  await dialog
    .getByRole('slider', { name: 'Position horizontale', exact: true })
    .press('ArrowRight')
  await dialog.locator('.plan-screen').press('Enter')
  await dialog.getByRole('slider', { name: 'Taille de l’écran' }).press('ArrowRight')
  await page.screenshot({ path: info.outputPath('plan.png') })
  await dialog.getByRole('button', { name: 'Enregistrer le salon' }).press('Enter')
  await expect(dialog).toHaveCount(0)
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(spots).toHaveCount(3)
  await expect
    .poll(() =>
      spots.evaluateAll((buttons) => {
        const sorted = buttons.map((b) => b.getBoundingClientRect()).sort((a, b) => a.x - b.x)
        return sorted.every(
          (r, i) =>
            r.width > 0 &&
            r.left >= 0 &&
            r.right <= innerWidth &&
            (!i || r.left >= sorted[i - 1].right),
        )
      }),
    )
    .toBe(true)
  await page.screenshot({ path: info.outputPath('mobile.png') })
  await edit.press('Enter')
  await dialog.locator('.room-plan summary').press('Enter')
  await expect(
    dialog.getByRole('slider', { name: 'Position horizontale', exact: true }),
  ).toHaveValue('0.1')
  await dialog.locator('.plan-screen').press('Enter')
  await expect(dialog.getByRole('slider', { name: 'Taille de l’écran' })).toHaveValue('105')
  await close()
  const endpoint =
    process.env.BOARDFORGE_TLS_TEST === '1' ? 'wss://127.0.0.1:8443/rooms' : 'ws://127.0.0.1:2567'
  const friend = await new Client(endpoint).create('table', { salon: 'Salle voisine', open: true })
  friend.onMessage('*', () => {})
  try {
    await spots.filter({ hasText: 'Changer de salon' }).click()
    await dialog
      .locator('article')
      .filter({ hasText: 'Salle voisine' })
      .getByRole('button')
      .press('Enter')
    await expect(page.locator('.salon-tools code')).toHaveText(friend.roomId, { timeout: 40000 })
    expect(code).not.toBe(friend.roomId)
    await expect(page.locator('.table-view .hall-place')).toHaveCount(1)
    expect(errors).toEqual([])
  } finally {
    await friend.leave()
  }
})
