import { test, expect } from '@playwright/test'
import { Client } from 'colyseus.js'
import type { Page } from '@playwright/test'
const capture = async (page: Page, name: string) => {
  const format = process.env.CAPTURE_STORE
  if (format && !['iphone', 'android'].includes(format)) throw Error('Invalid store format')
  await page.evaluate(() => document.fonts.ready)
  if (format) {
    await page.waitForTimeout(1500)
    await page.screenshot({
      path: 'apps/mobile/build/captures/' + format + '/' + name + '.png',
      animations: 'disabled',
    })
  } else await page.screenshot({ path: 'apps/mobile/build/' + name + '.png' })
}
test('player navigation, account, private room and no authoring routes', async ({ page: p }) => {
  const blocked: string[] = [],
    errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('request', (r) => {
    if (/\/api\/(workshop|projects|compile|models|social)/.test(r.url())) blocked.push(r.url())
  })
  await p.goto('/?game=ignored#/studio')
  await expect(p.getByText('Créer un salon', { exact: true })).toBeVisible()
  await expect(p.locator('canvas')).toHaveCount(0)
  await expect(p.getByText(/Atelier|Mon projet|^Social$/i)).toHaveCount(0)
  await capture(p, 'home')
  await p.getByRole('link', { name: 'Jeux', exact: true }).tap()
  await expect(p.getByText('Communauté', { exact: true })).toBeVisible()
  await expect(p.getByText(/Atelier|Mon projet|^Social$/i)).toHaveCount(0)
  await capture(p, 'games')
  const catalog = p.waitForResponse((r) => r.url().includes('/api/releases?'))
  await p.getByText('Communauté', { exact: true }).tap()
  const response = await catalog
  expect(response.ok()).toBe(true)
  const data = await response.json()
  if (data.length) await expect(p.locator('.game-release').first()).toBeVisible()
  else await expect(p.getByText('Aucun jeu sur cette page.')).toBeVisible()
  await p.getByText('Mon salon', { exact: true }).tap()
  await p.getByText('Créer un compte', { exact: true }).tap()
  const password = crypto.randomUUID()
  await p.getByLabel('Adresse e-mail').fill(crypto.randomUUID() + '@example.org')
  await p.getByLabel('Mot de passe').fill(password)
  await p.getByText('Créer mon compte', { exact: true }).tap()
  await p.getByLabel('Pseudo de jeu').fill('Nova')
  await p.getByRole('button', { name: 'Fille', exact: true }).tap()
  if (process.env.CAPTURE_STORE) await capture(p, 'avatar')
  await p.getByText('Appliquer', { exact: true }).tap()
  await p.getByText('Mon salon', { exact: true }).tap()
  await expect(p.locator('.salon-name')).toContainText('Salon personnel privé')
  const code = await p.locator('.copy-code code').innerText()
  await expect(p.locator('.name-tag[data-avatar=girl]')).toBeVisible()
  if (process.env.CAPTURE_STORE) {
    await expect(p.getByText('Avatar enregistré sur votre compte.')).toHaveCount(0)
    await p.locator('.copy-code code').evaluate((el) => (el.textContent = '••••••'))
    await capture(p, 'salon')
  } else await p.screenshot({ path: 'apps/mobile/build/salon.png' })
  await p.getByText('Choisir un jeu', { exact: true }).tap()
  await expect(p.getByText(/Atelier|Mon projet|^Social$/i)).toHaveCount(0)
  await p.getByRole('button', { name: 'Fermer', exact: true }).last().tap()
  await p.evaluate(() => (window as any).boardforgeBack())
  await p.getByRole('dialog').getByText('Quitter', { exact: true }).tap()
  await p.getByText('Mon salon', { exact: true }).tap()
  await expect(p.locator('.copy-code code')).toHaveText(code)
  await p.getByLabel('Quitter le salon').tap()
  await p.getByTitle('Mon compte').first().tap()
  await p.getByText('Supprimer mon compte', { exact: true }).tap()
  await p.getByLabel('Mot de passe actuel').fill(password)
  await p.getByText('Confirmer la suppression', { exact: true }).tap()
  await expect(p.getByTitle('Se connecter')).toBeVisible()
  expect(blocked).toEqual([])
  expect(errors).toEqual([])
})
test('create, play over the network and rejoin from an invitation', async ({ page: p }) => {
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto('/')
  await p.getByText('Créer un salon', { exact: true }).tap()
  await p.getByLabel('Nom du salon').fill('Les explorateurs')
  await p.getByRole('button', { name: 'Public', exact: false }).first().tap()
  await p.getByText('Ouvrir le salon', { exact: true }).tap()
  const code = await p.locator('.copy-code code').innerText()
  const guest = await new Client('ws://127.0.0.1:2567').joinById(code, {
    profile: { name: 'Mira', animal: 'girl' },
  })
  guest.onMessage('*', () => {})
  try {
    await expect(p.locator('.name-tag')).toHaveCount(2)
    await p.getByText('Choisir un jeu', { exact: true }).tap()
    await p.getByText('Échecs', { exact: true }).tap()
    await expect(p.locator('.at-table [data-cell="52"]')).toBeVisible()
    await p.locator('[data-cell="52"]').tap()
    await p.locator('[data-cell="36"]').tap()
    await expect(p.locator('.felt-status')).toContainText('Mira')
    await capture(p, 'chess')
    await p.setViewportSize({ width: 844, height: 390 })
    await expect(p.locator('.score-seat[data-self=true] .mini-face')).toBeInViewport()
    await p.getByRole('button', { name: 'Quitter la salle' }).click()
    await p.goto('/?room=' + code + '#/rules')
    await p.getByRole('dialog').getByText('Rejoindre', { exact: true }).click()
    await expect(p.locator('.at-table')).toBeVisible()
    expect(errors).toEqual([])
  } finally {
    await guest.leave()
  }
})
