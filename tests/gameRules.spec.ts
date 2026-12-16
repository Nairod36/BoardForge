import { test, expect } from '@playwright/test'
import { Client } from 'colyseus.js'
import type { RoomView } from '../packages/networking/src'

const endpoint =
  process.env.BOARDFORGE_TLS_TEST === '1' ? 'wss://127.0.0.1:8443/rooms' : 'ws://127.0.0.1:2567'

test('read the mill example in either language without selecting a game', async ({ page }) => {
  test.setTimeout(155000)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/#/games')
  const opener = page.getByRole('button', { name: 'Règles · Jeu du moulin', exact: true })
  await opener.click()
  const guide = page.getByRole('dialog', { name: 'Règles', exact: true })
  await expect(guide.locator('.mill-definition')).toContainText('3 pions de votre couleur')
  await expect(guide.getByRole('img', { name: /Trois pions dorés/ })).toBeInViewport()
  await expect(guide).toContainText('hors moulin')
  await guide.locator('summary').click()
  await expect(guide.getByText(/60 déplacements/)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(guide).toHaveCount(0)
  await expect(opener).toBeFocused()
  await page.evaluate(() => localStorage.setItem('tableverse.locale', 'en'))
  await page.reload()
  await page.getByRole('button', { name: 'Rules · Nine Men’s Morris', exact: true }).click()
  const english = page.getByRole('dialog', { name: 'Rules', exact: true })
  await expect(english.locator('.mill-definition')).toContainText('3 of your stones')
  await english.getByRole('button', { name: 'Close', exact: true }).click()
  await page.getByRole('button', { name: 'Rules · Chess', exact: true }).click()
  await expect(english.locator('summary')).toHaveText([
    'How the pieces move',
    'Castling, en passant and draws',
  ])
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/#\/games$/)
})

test('the rules can be read before and during a salon game without playing a move', async ({
  page,
}) => {
  test.setTimeout(280000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.getByText('Créer un salon').press('Enter')
  await page.getByLabel('Nom du salon').fill('Moulins')
  await page.getByText('Ouvrir le salon').press('Enter')
  const id = await page.locator('.salon-tools code').innerText()
  const guest = await new Client(endpoint).joinById(id, {
    profile: { name: 'Elio', animal: 'boy' },
  })
  let view: RoomView | undefined
  guest.onMessage('view', (next: RoomView) => {
    view = next
  })
  guest.onMessage('*', () => {})
  try {
    await expect(page.locator('.participants .seat')).toHaveCount(2, { timeout: 50000 })
    await page.getByText('Choisir un jeu', { exact: true }).press('Enter')
    const shelf = page.locator('.game-shelf')
    await shelf.getByRole('button', { name: 'Règles · Jeu du moulin', exact: true }).press('Enter')
    const guide = page.getByRole('dialog', { name: 'Règles', exact: true })
    await expect(guide.locator('.mill-definition')).toContainText('3 pions de votre couleur')
    await guide.getByRole('button', { name: 'Fermer', exact: true }).press('Enter')
    await shelf
      .locator('button.game-tile')
      .filter({ has: page.getByText('Jeu du moulin', { exact: true }) })
      .press('Enter')
    await expect(page.locator('.felt-title b')).toHaveText('Jeu du moulin')
    await expect(page.locator('.felt-status')).toContainText('Alignez-en 3')
    await page
      .locator('.felt-bar')
      .getByRole('button', { name: 'Règles', exact: true })
      .press('Enter')
    await expect(guide.locator('.mill-definition')).toContainText('3 pions de votre couleur')
    await guide.getByRole('button', { name: 'Fermer', exact: true }).press('Enter')
    await expect(page.locator('.felt-status')).toHaveAttribute('data-turn', 'mine')
    await page.locator('.felt-input [data-cell="0"]').press('Enter')
    await expect
      .poll(() => (view?.game.match?.id === 'mills' ? view.game.revision : 0))
      .toBeGreaterThan(0)
  } finally {
    await guest.leave()
  }
})
