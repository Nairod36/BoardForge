import { test, expect } from '@playwright/test'
import { tablePlayers, until } from './tablePlayers'
import type { Room } from 'colyseus.js'

test('Rafale shows the final hand sizes, lets both seats agree and returns to the same table', async ({
  page,
  browser,
}) => {
  test.setTimeout(200_000)
  const rooms: Room[] = []
  const endpoint =
    process.env.BOARDFORGE_TLS_TEST === '1' ? 'wss://127.0.0.1:8443/rooms' : 'ws://127.0.0.1:2567'
  const other = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
  })
  const errors: string[] = []
  try {
    const { a, b, id, play, observer } = await tablePlayers(endpoint, rooms, 'gale')
    await play()
    const winner = a.view().game.winner!
    const seats = [a, b]
    // The spectator keeps the actual room alive while both seats resume in browsers.
    await Promise.all(seats.map((s) => s.room.leave()))
    await until(() => observer.view().connected === 0)
    const pages = [page, other]
    for (const [idx, p] of pages.entries()) {
      p.on('pageerror', (e) => errors.push(e.message))
      const seat = idx ? 1 - winner : winner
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
      const dialog = p.locator('dialog.result-dialog')
      await expect(dialog).toBeVisible()
      await expect(dialog.locator('h1')).toHaveText(idx ? 'Belle partie !' : 'Victoire !')
      await expect(dialog.locator('li')).toHaveCount(2)
      await expect(dialog).toContainText('Nova')
      await expect(dialog).toContainText('Orion')
    }
    await expect(page.getByRole('button', { name: 'Recommencer' })).toBeEnabled()
    await page.screenshot({ path: 'test-results/rafale.png' })
    await other.screenshot({ path: 'test-results/rafale-mobile.png' })
    await page.getByRole('button', { name: 'Voir le plateau' }).click()
    await page.getByRole('button', { name: 'Résultats' }).click()
    await page.getByRole('button', { name: 'Recommencer' }).click()
    await expect(other.locator('dialog')).toContainText('1/2')
    await other.getByRole('button', { name: 'Accepter la revanche' }).click()
    for (const p of pages) await expect(p.locator('dialog.result-dialog')).toHaveCount(0)
    expect(observer.view().game.match!.handSizes).toEqual([6, 6])
    expect(errors).toEqual([])
  } finally {
    await other.close()
    await Promise.allSettled(rooms.filter((r) => r.connection.isOpen).map((r) => r.leave()))
  }
})
