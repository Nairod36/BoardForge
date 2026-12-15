import { test, expect } from '@playwright/test'
import type { Room } from 'colyseus.js'
import { blank, entity } from '../packages/asset-library/src'
import { tablePlayers, until } from './tablePlayers'

test('a projected board supports real drag, measurement and reset from the far seat', async ({
  page,
}) => {
  test.setTimeout(190000)
  const endpoint =
    process.env.BOARDFORGE_TLS_TEST === '1' ? 'wss://127.0.0.1:8443/rooms' : 'ws://127.0.0.1:2567'
  const rooms: Room[] = []
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const definition = blank()
  const pawn = entity('pawn')
  pawn.components.Ownership = 1
  definition.entities.push(pawn)
  definition.settings.turns = false
  definition.board.grid = 'none'
  try {
    const { a, b, observer, id } = await tablePlayers(endpoint, rooms, definition)
    await b.room.leave()
    await until(() => a.view().connected === 1)
    await page.addInitScript(
      ({ id, token, endpoint }) =>
        localStorage.setItem(
          'tableverse.seats.' + endpoint,
          JSON.stringify([{ id, token, name: 'Orion' }]),
        ),
      { id, token: b.token, endpoint },
    )
    await page.goto('/?room=' + id)
    await page.getByRole('button', { name: 'Rejoindre', exact: true }).click()
    await expect(page.locator('.project-panel')).toBeVisible()
    // The canvas can be visible before the projected board has mounted its controls.
    const el = page.locator('.hall-stage canvas[data-project-ready="true"]')
    await expect(el).toBeVisible()
    const start = (await el.boundingBox())!
    const cx = start.x + start.width / 2,
      cy = start.y + start.height / 2
    await page.mouse.move(cx, cy)
    await page.mouse.down({ button: 'right' })
    await page.mouse.move(cx + 100, cy + 80, { steps: 6 })
    await page.mouse.up({ button: 'right' })
    await page.getByLabel('Vues de la caméra').click()
    await expect(page.locator('.felt-view input[type="range"]').last()).toHaveValue('43')
    await page.keyboard.press('Escape')
    await page.keyboard.press('3')
    await expect(page.locator('.at-table')).toHaveAttribute('data-camera', 'top')
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    )
    const box = (await el.boundingBox())!
    const x = box.x + box.width / 2,
      y = box.y + box.height / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + 105, y - 24, { steps: 3 })
    await page.mouse.up()
    const position = () => observer.view().game.entities[0].components.Transform.position
    await expect.poll(() => position()[0], { timeout: 15000 }).toBeLessThan(-0.25)
    expect(position()[2]).toBeGreaterThan(0)
    await page.getByLabel('Mesurer · M').click()
    await page.mouse.click(x - 104, y)
    await page.mouse.click(x + 78, y + 64)
    await expect(page.locator('.measure-ui output')).toContainText('cm')
    await page.keyboard.press('Escape')
    await expect(page.locator('.measure-ui')).toHaveCount(0)
    expect(observer.view().game.revision).toBe(1)
    expect(errors).toEqual([])
  } finally {
    await Promise.allSettled(rooms.filter((r) => r.connection.isOpen).map((r) => r.leave()))
  }
})
