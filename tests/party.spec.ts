import { test, expect } from '@playwright/test'
import { Client } from 'colyseus.js'
import { type RoomView } from '../packages/networking/src'
import { until } from './tablePlayers'

const endpoint =
  process.env.BOARDFORGE_TLS_TEST === '1' ? 'wss://127.0.0.1:8443/rooms' : 'ws://127.0.0.1:2567'
test('the salon handles bets and a party game without leaving the table', async ({
  page,
}, info) => {
  test.setTimeout(300000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  await page.getByText('Créer un salon').click()
  await page.getByLabel('Nom du salon').fill('Table de soirée')
  await page.getByText('Ouvrir le salon').click()
  const id = await page.locator('.salon-tools code').innerText()
  const guest = await new Client(endpoint).joinById(id, {
    profile: { name: 'Elio', animal: 'boy' },
  })
  let view: RoomView
  guest.onMessage('view', (v: RoomView) => {
    view = v
  })
  guest.onMessage('*', () => {})
  async function reply(label: string) {
    await until(
      () => view?.game?.active === 1 && !!view.game.match?.choices.some((o) => o.label === label),
    )
    const { match, revision } = view.game
    guest.send('intent', {
      revision,
      action: { type: 'choose', index: match!.choices.findIndex((o) => o.label === label) },
    })
  }
  const status = page.locator('.felt-status')
  try {
    await expect(page.locator('.participants .seat')).toHaveCount(2, { timeout: 50000 })
    for (const title of [
      'Blackjack',
      'Poker fermé',
      'Pyramide',
      'Palmier',
      'Archipel',
      'Cap treize',
    ]) {
      await page.getByText('Choisir un jeu', { exact: true }).click()
      if (title === 'Pyramide' || title === 'Palmier')
        await page.locator('.ed-filters').getByText('Soirée', { exact: true }).click()
      await page.locator('.game-shelf').getByText(title, { exact: true }).click()
      await expect(page.locator('.felt-title b')).toHaveText(title)
      if (title === 'Blackjack') {
        await expect(status).toContainText('500 ◉')
        await page.setViewportSize({ width: 390, height: 844 })
        const amount = status.getByLabel('Montant en jetons')
        await expect(amount).toBeInViewport({ ratio: 1 })
        await amount.fill('23')
        const place = status.getByRole('button', { name: 'Miser', exact: true })
        await expect(place).toBeDisabled()
        await amount.fill('42')
        await expect(place).toBeInViewport({ ratio: 1 })
        await page.screenshot({ path: info.outputPath('mobile-chips.png') })
        await place.click()
        await expect(status).toContainText('458 ◉')
        await expect(status).toContainText('Mise 42')
        await page.setViewportSize({ width: 1280, height: 800 })
      } else if (title === 'Poker fermé') {
        await status.getByRole('button', { name: 'Valider', exact: true }).click()
        await reply('Valider')
        await status.getByLabel('Montant en jetons').fill('65')
        await status.getByRole('button', { name: 'Miser au total' }).click()
        await expect(status).toContainText('Pot · 75')
        await reply('Se coucher')
        await expect(status).toContainText('510 ◉')
        await expect(status).toContainText('Sans abattage')
        await status.locator('.chip-wallet').click()
        await expect(page.locator('.chip-ledger')).toContainText('510')
        await expect(page.locator('.chip-ledger')).toContainText('490')
        await page.getByRole('dialog').getByRole('button', { name: 'Fermer' }).click()
      } else if (title === 'Pyramide') {
        await status.getByRole('button', { name: 'Cartes mémorisées' }).click()
        await reply('Cartes mémorisées')
        await status.getByRole('button', { name: 'Défier Elio' }).click()
        await reply('Contester')
        await expect(status.getByRole('button', { name: 'Carte 1' })).toBeVisible()
        await page.screenshot({ path: info.outputPath('pyramid.png') })
        await status.getByRole('button', { name: 'Carte 2' }).click()
        await expect(status).toContainText('Carte mémorisée')
      } else if (title === 'Palmier') {
        await status.getByRole('button', { name: '←', exact: true }).click()
        await status.getByRole('button', { name: 'Passer le défi' }).click()
        await status.getByRole('button', { name: '→ +3' }).click()
        await expect(status).toContainText('Pile · 1')
        await page.screenshot({ path: info.outputPath('palm.png') })
      } else if (title === 'Archipel') {
        await expect(status).toContainText('Perle +3')
        await page.screenshot({ path: info.outputPath('atolls.png') })
      } else {
        await status.getByRole('button', { name: 'Ma main · 5' }).click()
        await status.locator('.felt-fan button').first().click()
        await status.getByRole('button', { name: /Jouer ·/ }).click()
        await expect(status).toContainText('Elio joue')
      }
      await page.getByRole('button', { name: 'Retour au salon' }).click()
      await page.getByText('Terminer la partie', { exact: true }).click()
      await expect(page.locator('.salon-tools code')).toHaveText(id)
    }
    expect(errors).toEqual([])
  } finally {
    await guest.leave()
  }
})
