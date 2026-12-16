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
  let inRoom = false
  const blocked: string[] = [],
    errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('request', (r) => {
    const url = new URL(r.url())
    // The room door reads the contact list for visits. Authoring and the social feed stay out of the player.
    if (inRoom && r.method() === 'GET' && url.pathname === '/api/social' && !url.search) return
    if (/^\/api\/(workshop|projects|compile|models|social)/.test(url.pathname))
      blocked.push(r.url())
  })
  await p.goto('/?game=ignored#/studio')
  await expect(p.locator('html')).toHaveAttribute('lang', 'en')
  await expect(p.getByText('Create a room', { exact: true })).toBeVisible()
  const picker = p.getByRole('combobox', { name: 'Language' })
  await expect(picker).toBeInViewport()
  await picker.selectOption('fr')
  await expect(p.getByText('Créer un salon', { exact: true })).toBeVisible()
  await p.reload()
  await expect(p.locator('html')).toHaveAttribute('lang', 'fr')
  await p.getByRole('combobox', { name: 'Langue' }).selectOption('en')
  await expect(p.getByText('Create a room', { exact: true })).toBeVisible()
  // Rafale draws its cover in 2D. Opening a studio URL must not mount a 3D viewport.
  const cover = p.getByRole('button', { name: /Rafale/ }).locator('.illustration canvas')
  await expect(cover).toBeVisible()
  expect(await cover.evaluate((el: HTMLCanvasElement) => !!el.getContext('2d'))).toBe(true)
  await expect(p.locator('canvas')).toHaveCount(1)
  await expect(p.getByText(/Studio|My project|Atelier|Mon projet|^Social$/i)).toHaveCount(0)
  await capture(p, 'home')
  await p.getByRole('link', { name: 'Games', exact: true }).tap()
  await expect(p.getByText('Community', { exact: true })).toBeVisible()
  await expect(p.getByText(/Studio|My project|Atelier|Mon projet|^Social$/i)).toHaveCount(0)
  await capture(p, 'games')
  const catalog = p.waitForResponse((r) => r.url().includes('/api/releases?'))
  await p.getByText('Community', { exact: true }).tap()
  const response = await catalog
  expect(response.ok()).toBe(true)
  const data = await response.json()
  if (data.length) await expect(p.locator('.game-release').first()).toBeVisible()
  else await expect(p.getByText('No games on this page.')).toBeVisible()
  await p.getByText('My room', { exact: true }).tap()
  await p.getByText('Create account', { exact: true }).tap()
  const password = crypto.randomUUID()
  await p.getByLabel('Email address').fill(crypto.randomUUID() + '@example.org')
  await p.getByLabel('Password').fill(password)
  await p.getByText('Create my account', { exact: true }).tap()
  await p.getByLabel('Nickname').fill('Nova')
  await p.getByRole('button', { name: 'Girl', exact: true }).tap()
  if (process.env.CAPTURE_STORE) await capture(p, 'avatar')
  await p.getByText('Apply', { exact: true }).tap()
  inRoom = true
  await p.getByText('My room', { exact: true }).tap()
  await expect(p.locator('.salon-name')).toContainText('Private personal room')
  const code = await p.locator('.copy-code code').innerText()
  await expect(p.locator('.name-tag[data-avatar=girl]')).toBeVisible()
  if (process.env.CAPTURE_STORE) {
    await expect(p.getByText('Avatar saved to your account.')).toHaveCount(0)
    await p.locator('.copy-code code').evaluate((el) => (el.textContent = '••••••'))
    await capture(p, 'salon')
  } else await p.screenshot({ path: 'apps/mobile/build/salon.png' })
  await expect(p.getByRole('button', { name: 'My workshop' })).toHaveCount(0)
  await p.locator('.salon-tools').getByRole('button', { name: 'Switch rooms' }).tap()
  const door = p.getByRole('dialog', { name: 'Switch rooms' })
  await door.getByRole('button', { name: 'Friends' }).tap()
  await expect(door).toContainText('Add friends on the BoardForge website.')
  await door.getByRole('button', { name: 'Close', exact: true }).tap()
  await p.getByText('Choose a game', { exact: true }).tap()
  await expect(p.getByText(/Studio|My project|Atelier|Mon projet|^Social$/i)).toHaveCount(0)
  await p.getByRole('button', { name: 'Close', exact: true }).last().tap()
  await p.evaluate(() => (window as any).boardforgeBack())
  await p.getByRole('dialog').getByText('Leave', { exact: true }).tap()
  await p.getByText('My room', { exact: true }).tap()
  await expect(p.locator('.copy-code code')).toHaveText(code)
  await p.getByLabel('Leave room').tap()
  inRoom = false
  await p.getByTitle('My account').first().tap()
  await p.getByText('Delete my account', { exact: true }).tap()
  await p.getByLabel('Current password').fill(password)
  await p.getByText('Confirm deletion', { exact: true }).tap()
  await expect(p.getByTitle('Sign in')).toBeVisible()
  expect(blocked).toEqual([])
  expect(errors).toEqual([])
})
test('create, play over the network and rejoin from an invitation', async ({ page: p }) => {
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto('/')
  await p.getByText('Create a room', { exact: true }).tap()
  await p.getByLabel('Room name').fill('Les explorateurs')
  await p.getByRole('button', { name: 'Public', exact: false }).first().tap()
  await p.getByText('Open room', { exact: true }).tap()
  const code = await p.locator('.copy-code code').innerText()
  const guest = await new Client('ws://127.0.0.1:2567').joinById(code, {
    profile: { name: 'Mira', animal: 'girl' },
  })
  guest.onMessage('*', () => {})
  try {
    await expect(p.locator('.name-tag')).toHaveCount(2)
    await p.getByText('Choose a game', { exact: true }).tap()
    await p.getByText('Chess', { exact: true }).tap()
    await expect(p.locator('.at-table [data-cell="52"]')).toBeVisible()
    await p.locator('[data-cell="52"]').tap()
    await p.locator('[data-cell="36"]').tap()
    await expect(p.locator('.felt-status')).toContainText('Mira')
    await p.getByRole('button', { name: 'Participants', exact: true }).tap()
    const dialog = p.getByRole('dialog')
    const language = dialog.getByRole('combobox', { name: 'Language' })
    await expect(language).toBeInViewport()
    await language.selectOption('fr')
    await expect(p.locator('.felt-title b')).toHaveText('Échecs')
    await dialog.getByRole('combobox', { name: 'Langue' }).selectOption('en')
    await dialog.getByRole('button', { name: 'Close', exact: true }).first().tap()
    await expect(p.locator('.felt-status')).toContainText('Mira')
    await p.getByRole('button', { name: 'Rules', exact: true }).tap()
    await expect(dialog).toContainText('Checkmate the opposing king.')
    await expect(dialog).toContainText(
      'White starts. Select a piece and then a highlighted square.',
    )
    await dialog.getByRole('button', { name: 'Close', exact: true }).first().tap()
    await capture(p, 'chess')
    await p.setViewportSize({ width: 844, height: 390 })
    await expect(p.locator('.score-seat[data-self=true] .mini-face')).toBeInViewport()
    await p.getByRole('button', { name: 'Leave room' }).click()
    await p.goto('/?room=' + code + '#/rules')
    await p.getByRole('dialog').getByText('Join', { exact: true }).click()
    await expect(p.locator('.at-table')).toBeVisible()
    expect(errors).toEqual([])
  } finally {
    await guest.leave()
  }
})
