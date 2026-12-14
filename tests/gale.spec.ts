import { test, expect } from '@playwright/test'
import { Client, type Room } from 'colyseus.js'
import { tablePlayers, until, missedCall } from './tablePlayers'
const endpoint =
  process.env.BOARDFORGE_TLS_TEST === '1' ? 'wss://127.0.0.1:8443/rooms' : 'ws://127.0.0.1:2567'
test('a mobile player can counter a missed call in overview after both players reconnect', async ({
  page,
  browser,
}, info) => {
  test.setTimeout(220000)
  const rooms: Room[] = []
  const mobile = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    reducedMotion: 'reduce',
  })
  const errors: string[] = []
  try {
    const table = await tablePlayers(endpoint, rooms, 'gale')
    const { a, b, id, observer } = table
    const target = await missedCall(table)
    const seats = [a, b]
    const { active, revision } = observer.view().game
    await Promise.all(seats.map((p) => p.room.leave()))
    await until(() => observer.view().connected === 0)
    for (const [p, seat] of [
      [page, target],
      [mobile, 1 - target],
    ] as const) {
      p.on('pageerror', (e) => errors.push(e.message))
      await p.addInitScript(
        ({ endpoint, id, token, name }) => {
          localStorage.setItem(
            'tableverse.seats.' + endpoint,
            JSON.stringify([{ id, token, name: 'Rafale' }]),
          )
          localStorage.setItem('boardforge.avatar', JSON.stringify({ animal: 'fox', name }))
        },
        { endpoint, id, token: seats[seat].token, name: seat ? 'Orion' : 'Nova' },
      )
      await p.goto('/?room=' + id)
      await p.getByRole('button', { name: 'Rejoindre', exact: true }).click()
    }
    const challenge = mobile.getByRole('button', { name: 'Contre-Rafale !', exact: true })
    await expect(page.getByRole('button', { name: 'Rafale !', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Contre-Rafale !', exact: true })).toHaveCount(0)
    await expect(challenge).toBeInViewport({ ratio: 1 })
    await mobile.getByRole('button', { name: /Ma main ·/ }).click()
    await expect(mobile.locator('.felt-fan button')).toHaveCount(
      observer.view().game.match!.handSizes[1 - target],
    )
    await mobile.locator('.felt-fan button').first().click()
    await expect(mobile.locator('.felt-help')).toBeVisible()
    await expect(challenge).toBeInViewport({ ratio: 1 })
    await mobile.screenshot({ path: info.outputPath('contre-mobile.png') })
    await page.screenshot({ path: info.outputPath('rattrapage.png') })
    await mobile.getByRole('button', { name: 'Voir tout le salon' }).click()
    await expect(challenge).toBeVisible()
    await challenge.click()
    for (const p of [page, mobile])
      await expect(p.locator('.gale-signal .gale-challenge')).toHaveCount(0)
    await expect(page.locator('.gale-report')).toContainText('Contre-Rafale !')
    await expect(page.getByRole('button', { name: 'Ma main · 3' })).toBeVisible()
    await until(() => observer.view().game.revision === revision + 1)
    expect(observer.view().game.active).toBe(active)
    expect(observer.view().game.match!.hands.flat()).toEqual([])
    expect(observer.view().game.match!.handSizes[target]).toBe(3)
    expect(errors).toEqual([])
  } finally {
    await mobile.close()
    await Promise.allSettled(rooms.filter((r) => r.connection.isOpen).map((r) => r.leave()))
  }
})

test('the same salon can discard, exchange, count flips and preview the score before a second pass', async ({
  page,
}, info) => {
  test.setTimeout(300000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  await page.getByText('Créer un salon').click()
  await page.getByLabel('Nom du salon').fill('Essai des classiques')
  await page.getByText('Ouvrir le salon').click()
  const id = await page.locator('.salon-tools code').innerText()
  const guest = await new Client(endpoint).joinById(id, {
    profile: { name: 'Elio', animal: 'boy' },
  })
  guest.onMessage('*', () => {})
  const status = page.locator('.felt-status')
  try {
    await expect(page.locator('.participants .seat')).toHaveCount(2, { timeout: 50000 })
    for (const title of ['Rami · 7 cartes', 'Poker fermé', 'Reversi', 'Go · 9 × 9']) {
      await page.getByText('Choisir un jeu', { exact: true }).click()
      await page.locator('.game-shelf').getByText(title, { exact: true }).click()
      await expect(page.locator('.felt-title b')).toHaveText(title)
      if (title.startsWith('Rami')) {
        await expect(status).toContainText('/ 7 cartes combinées')
        await status.getByRole('button', { name: 'Piocher une carte' }).click()
        await status.getByRole('button', { name: 'Ma main · 8' }).click()
        await expect(status.locator('[data-playable=true]')).toHaveCount(8)
        await status.locator('.felt-fan button').first().click()
        await status.getByRole('button', { name: /Défausser ·/ }).click()
        await expect(status).toContainText('Elio joue')
      } else if (title.startsWith('Poker')) {
        await expect(status).toContainText('0 / 3 échanges')
        await status.getByRole('button', { name: 'Ma main · 5' }).click()
        await status.locator('.felt-fan button').first().click()
        await status.getByRole('button', { name: /Échanger ·/ }).click()
        await expect(status).toContainText('1 / 3 échanges')
        await expect(status.locator('[data-playable=true]')).toHaveCount(4)
        await status.getByRole('button', { name: '4 cartes jouables' }).click()
        await expect(status.locator('.felt-fan button')).toHaveCount(4)
        await page.screenshot({ path: info.outputPath('poker.png') })
      } else if (title === 'Reversi') {
        await expect(status).toContainText('4 coups possibles')
      } else {
        await status.getByRole('button', { name: 'Passer', exact: true }).click()
        await expect(status).toContainText('Noir 0 / Blanc 6,5')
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
