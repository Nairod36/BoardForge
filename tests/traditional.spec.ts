import { test, expect } from '@playwright/test'
import { Client } from 'colyseus.js'
import { collection, communityEditions } from '../packages/game-schema/src'
import type { RoomView } from '../packages/networking/src'
const endpoint =
  process.env.BOARDFORGE_TLS_TEST === '1' ? 'wss://127.0.0.1:8443/rooms' : 'ws://127.0.0.1:2567'
test('six classic games can be played in one salon, including from a phone', async ({
  page,
}, info) => {
  test.setTimeout(700000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  await page.getByText('Créer un salon').click()
  await page.getByLabel('Nom du salon').fill('Les classiques')
  await page.getByText('Ouvrir le salon').click()
  const id = await page.locator('.salon-tools code').innerText()
  const guest = await new Client(endpoint).joinById(id, {
    profile: { name: 'Elio', animal: 'boy' },
  })
  let latest: RoomView | undefined
  guest.onMessage('view', (v: RoomView) => {
    latest = v
  })
  guest.onMessage('*', () => {})
  try {
    await expect(page.locator('.participants .seat')).toHaveCount(2, {
      timeout: 50000,
    })
    for (const key of [
      'mills',
      'boxes',
      'kalah',
      'oldmaid',
      'hearts',
      'gofish',
      'chess',
    ] as const) {
      await page.getByText('Choisir un jeu', { exact: true }).click()
      const shelf = page.locator('.game-shelf')
      if (key === 'mills')
        for (const game of communityEditions)
          await expect(shelf.getByText(collection[game].name, { exact: true })).toHaveCount(0)
      const title = collection[key].name
      await shelf.getByText(title, { exact: true }).click()
      await expect(page.locator('.felt-title b')).toHaveText(title)
      await page.setViewportSize(
        key === 'boxes' || key === 'oldmaid' || key === 'hearts'
          ? { width: 390, height: 844 }
          : { width: 1280, height: 800 },
      )
      const status = page.locator('.felt-status')
      await expect(status).toHaveAttribute('data-turn', 'mine')
      const cell = (i: number) => page.locator('.felt-input [data-cell="' + i + '"]')
      if (key === 'hearts' || key === 'gofish') {
        await status.locator('.open-hand').click()
        await expect(status.locator('.felt-fan canvas').first()).toBeVisible()
        await status.locator('.felt-fan [data-playable=true]').first().click()
        const action = status.getByRole('button', {
          name: key === 'hearts' ? /Transmettre ·/ : /Demander ·/,
        })
        await expect(action).toBeInViewport()
        await action.click()
      } else if (key === 'oldmaid') {
        await expect(status.locator('.blind-fan button').first()).toBeInViewport()
        await page.screenshot({ path: info.outputPath(key + '-draw.png') })
        await status.locator('.blind-fan button').first().click()
      } else {
        if (key === 'chess') {
          await cell(52).click()
          await expect(status.locator('.piece-inspect')).toContainText('Pion e2')
          await expect(status.locator('.piece-inspect button')).toHaveCount(2)
        }
        await cell({ mills: 0, boxes: 3, kalah: 2, chess: 36 }[key]).click()
      }
      await expect
        .poll(() => (latest?.game.match?.id === key ? latest.game.revision : 0))
        .toBeGreaterThan(0)
      await expect(status.locator('small.last-action')).toBeVisible()
      expect(latest?.game.match?.hands[0]).toEqual([])
      await page.screenshot({ path: info.outputPath(key + '.png') })
      await page.setViewportSize({ width: 1280, height: 800 })
      await page.getByRole('button', { name: 'Retour au salon' }).click()
      await page.getByText('Terminer la partie', { exact: true }).click()
      await expect(page.locator('.salon-tools code')).toHaveText(id)
    }
    expect(errors).toEqual([])
  } finally {
    await guest.leave()
  }
})
