import { test, expect } from '@playwright/test'
import { Client, type Room } from 'colyseus.js'
import type { RoomView, Line } from '../packages/networking/src'
const endpoint =
  process.env.BOARDFORGE_TLS_TEST === '1' ? 'wss://127.0.0.1:8443/rooms' : 'ws://127.0.0.1:2567'

test('host picks sides, checks all allied cards and signals privately without playing', async ({
  page,
}, info) => {
  test.setTimeout(240000)
  const rooms: Room[] = []
  const guests: RoomView[] = []
  const lines: string[][] = [[], [], []]
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  try {
    await page.goto('/')
    await page.getByText('Créer un salon').click()
    await page.getByLabel('Nom du salon').fill('Camp des étoiles')
    await page.getByText('Ouvrir le salon').click()
    const id = await page.locator('.salon-tools code').innerText()
    for (const [i, name] of ['Elio', 'Luna', 'Orion'].entries()) {
      const r = await new Client(endpoint).joinById(id, { profile: { animal: 'fox', name } })
      rooms.push(r)
      r.onMessage('view', (v: RoomView) => {
        guests[i] = v
      })
      r.onMessage('teamChat', (l: Line) => lines[i].push(l.text))
      r.onMessage('*', () => {})
    }
    await expect(page.locator('.participants .seat')).toHaveCount(4, { timeout: 50000 })
    await page.getByText('Choisir un jeu', { exact: true }).click()
    await page.getByRole('button', { name: '2 contre 2' }).click()
    const shelf = page.locator('.game-shelf')
    await expect(shelf.getByText('Échecs', { exact: true })).toHaveCount(0)
    await page.getByLabel('Équipe de Luna').selectOption('Corail')
    await expect(shelf.locator('.game-tile').first()).toBeDisabled()
    await page.getByLabel('Équipe de Orion').selectOption('Azur')
    await expect(shelf.locator('.game-tile').first()).toBeEnabled()
    await page.screenshot({ path: info.outputPath('formation.png') })
    await shelf.getByText('Rafale', { exact: true }).click()
    await page.getByRole('button', { name: 'Équipe · Azur' }).click()
    const panel = page.getByRole('region', { name: 'Mains de mon équipe' })
    await expect(panel.locator('.team-row')).toHaveCount(2)
    const ally = panel.getByRole('group', { name: 'Cartes de Orion' })
    await expect(ally.locator('button')).toHaveCount(6)
    await expect(panel.locator('button')).toHaveCount(12)
    await expect(panel).not.toContainText('Luna')
    await page.screenshot({ path: info.outputPath('mains.png') })
    const revision = guests[2].game.revision
    await ally.locator('button').first().click()
    await panel.getByRole('button', { name: /Suggérer à l’équipe/ }).click()
    await expect.poll(() => lines[2].length).toBe(1)
    expect(lines[2][0]).toMatch(/^Orion, je te suggère /)
    expect(guests[2].game.revision).toBe(revision)
    await page.getByRole('button', { name: 'Discussion', exact: true }).click()
    await page
      .locator('.chat-channels')
      .getByRole('button', { name: /Équipe/ })
      .click()
    await expect(page.getByRole('log')).toContainText(lines[2][0])
    await page.getByLabel('Message…').fill('Reste sur le bleu')
    await page.getByRole('button', { name: 'Envoyer' }).click()
    await expect.poll(() => lines[2].length).toBe(2)
    expect(lines[2][1]).toBe('Reste sur le bleu')
    expect(lines.slice(0, 2)).toEqual([[], []])
    await page.screenshot({ path: info.outputPath('team-chat.png') })
    await page.locator('.chat-panel').getByRole('button', { name: 'Fermer' }).click()
    await page.setViewportSize({ width: 390, height: 844 })
    await expect(panel).toBeInViewport({ ratio: 0.99 })
    await page.screenshot({ path: info.outputPath('team-mobile.png') })
    expect(errors).toEqual([])
  } finally {
    await Promise.allSettled(rooms.map((r) => r.leave()))
  }
})
