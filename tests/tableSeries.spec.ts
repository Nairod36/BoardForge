import { test, expect } from '@playwright/test'
import { Client } from 'colyseus.js'
const endpoint =
  process.env.BOARDFORGE_TLS_TEST === '1' ? 'wss://127.0.0.1:8443/rooms' : 'ws://127.0.0.1:2567'
test('one race for all seat counts, and distinct missions in the public shelf', async ({
  page: p,
}, info) => {
  await p.goto('/#/games')
  const shelf = p.locator('.game-shelf')
  const race = shelf.getByText('Crystal Path', { exact: true })
  await expect(race).toHaveCount(1)
  await expect(shelf.getByText('Première lueur', { exact: true })).toBeVisible()
  await shelf.getByText('Kingdom Tiles', { exact: true }).scrollIntoViewIfNeeded()
  await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await p.screenshot({ path: info.outputPath('shelf.png') })
  await race.click()
  const players = p.getByLabel('Places à remplir pour commencer')
  await expect(players.locator('option')).toHaveCount(3)
  await players.selectOption('4')
  await expect(p.locator('.member-form')).toContainText('4 joueurs')
})
test('race, territory and relay actions on a shared salon table', async ({ page: p }, info) => {
  test.setTimeout(270000)
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto('/')
  await p.getByText('Créer un salon').click()
  await p.getByLabel('Nom du salon').fill('Les trois défis')
  await p.getByText('Ouvrir le salon').click()
  const id = await p.locator('.salon-tools code').innerText()
  const guest = await new Client(endpoint).joinById(id, {
    profile: { animal: 'boy', name: 'Elio' },
  })
  guest.onMessage('*', () => {})
  try {
    const panel = p.locator('.project-panel')
    for (const title of ['Crystal Path', 'Kingdom Tiles', 'Les Veilleurs d’Éther', 'Arcane Deck']) {
      await p.getByText('Choisir un jeu', { exact: true }).click()
      await p.getByText(title, { exact: true }).click()
      await expect(p.locator('.felt-title b')).toHaveText(title)
      if (title === 'Crystal Path') {
        await p.setViewportSize({ width: 390, height: 844 })
        const hud = p.locator('.project-hud')
        await hud.getByRole('button', { name: 'Lancer', exact: true }).click()
        await expect(hud.getByRole('button', { name: 'Garder' })).toBeInViewport()
        await p.screenshot({ path: info.outputPath('race.png') })
        await hud.getByRole('button', { name: 'Sprint +2' }).click()
        await expect(hud.getByRole('button', { name: 'Relancer' })).toHaveCount(0)
        await p.setViewportSize({ width: 1440, height: 900 })
      } else if (title === 'Kingdom Tiles') {
        await panel.locator('.realm-map button[data-legal=true]').first().click()
        await panel.getByRole('button', { name: /Annexer/ }).click()
        await expect(panel.locator('.series-track')).toContainText('1 pt')
        await p.screenshot({ path: info.outputPath('kingdom.png') })
      } else if (title === 'Les Veilleurs d’Éther') {
        await expect(panel.locator('.relay-strip [data-hot=true]')).toContainText('Centre')
        await p.screenshot({ path: info.outputPath('ether.png') })
      } else {
        await expect(panel.locator('.series-spell')).toHaveCount(3)
        await p.screenshot({ path: info.outputPath('arcane.png') })
        await p.setViewportSize({ width: 390, height: 844 })
        await p
          .locator('.arcane-bar')
          .getByRole('button', { name: /Piocher/ })
          .click()
        await expect(p.locator('.arcane-face')).toHaveCount(4)
        await p.screenshot({ path: info.outputPath('arcane-mobile.png') })
        await p.setViewportSize({ width: 1440, height: 900 })
      }
      await p.getByRole('button', { name: 'Retour au salon' }).click()
      await p.getByText('Terminer la partie', { exact: true }).click()
      await expect(p.locator('.salon-tools code')).toHaveText(id)
    }
    expect(errors).toEqual([])
  } finally {
    await guest.leave()
  }
})
