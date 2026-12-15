import { test, expect } from '@playwright/test'
import { openStudio, storedDraft } from './studio'
import { astraKit } from '../packages/asset-library/src'
import { cell, dimensions } from '../packages/shared/src'
import { Client, type Room } from 'colyseus.js'
import { tablePlayers, until } from './tablePlayers'

test('paint starting areas on the same canvas, pick up a miniature, lock each side and rewind', async ({
  page,
}, info) => {
  const d = astraKit('skirmish')
  d.entities = d.entities.filter((e) => e.id.startsWith('scout'))
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  await openStudio(page, d)
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  const draft = async () => JSON.parse((await storedDraft(page))!)
  await expect(btn('Déployer')).toHaveCount(0)
  await expect(btn('Construire')).toHaveAttribute('aria-pressed', 'true')
  const editor = page.locator('main canvas').first()
  await expect(editor).toBeVisible()
  await editor.evaluate((el) => el.setAttribute('data-same-board', '1'))
  await btn('Armées').click()
  await expect(editor).toHaveAttribute('data-same-board', '1')
  await page.getByLabel('Placement par les joueurs').check()
  await expect(btn('Zones de départ')).toHaveAttribute('aria-pressed', 'true')
  await page.screenshot({ path: info.outputPath('areas.png') })
  const before = await draft()
  expect(before.settings.astra.field.starts[0]).toContain(46)
  await btn('Gomme').click()
  const box = (await editor.boundingBox())!
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await btn('Peindre').click()
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await expect
    .poll(async () => (await draft()).settings.astra.field.starts[0].length)
    .toBeGreaterThan(before.settings.astra.field.starts[0].length)
  await btn('Recalculer autour des figurines').click()
  await expect.poll(draft).toEqual(before)
  await btn('Tester').click()
  const ready = btn('Valider mon déploiement')
  await expect(ready).toBeDisabled()
  await btn('Plan').click()
  const board = page.locator('.as-world canvas[data-scene-ready="top"]')
  await expect(board).toBeVisible()
  const rect = (await board.boundingBox())!
  const [width, depth] = dimensions(d.board)
  const zoom = Math.min(rect.width / (width + 0.5), rect.height / (depth + 0.5)) / 1.13
  async function clickCell(i: number) {
    const [x, , z] = cell(d.board, i, 4)
    await page.mouse.click(rect.x + rect.width / 2 + x * zoom, rect.y + rect.height / 2 + z * zoom)
  }
  await clickCell(8)
  await expect(page.getByRole('alert')).toContainText('Hors de la zone')
  await clickCell(2)
  await expect(ready).toBeEnabled()
  await page.locator('.deployment-roster button').first().click()
  await btn('Remettre en réserve').click()
  await expect(ready).toBeDisabled()
  await clickCell(2)
  await ready.click()
  await expect(page.locator('.deployment-panel')).toContainText('2/2')
  await expect(ready).toBeDisabled()
  await page.screenshot({ path: info.outputPath('army.png') })
  await btn('Placement par défaut').click()
  await ready.click()
  await expect(page.locator('.deployment-panel')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Éclaireur ·/ })).toBeVisible()
  await btn('Reculer').click()
  await expect(ready).toBeEnabled()
  await btn('Retour à l’atelier').click()
  await expect(btn('Construire')).toHaveAttribute('aria-pressed', 'true')
  expect(await draft()).toEqual(before)
  expect(errors).toEqual([])
})

test('confirm a deployment on the live room table and receive turn one', async ({ page }, info) => {
  const endpoint =
    process.env.BOARDFORGE_TLS_TEST === '1' ? 'wss://127.0.0.1:8443/rooms' : 'ws://127.0.0.1:2567'
  const rooms: Room[] = []
  const d = astraKit('skirmish')
  d.entities = d.entities.filter((e) => e.id.startsWith('scout'))
  d.settings.astra!.field.starts = [
    [45, 46],
    [52, 53],
  ]
  try {
    const { a, b, observer, id } = await tablePlayers(endpoint, rooms, d)
    await a.room.leave()
    await until(() => b.view().connected === 1)
    await page.addInitScript(
      ({ id, token, endpoint }) =>
        localStorage.setItem(
          'tableverse.seats.' + endpoint,
          JSON.stringify([{ id, token, name: 'Nova' }]),
        ),
      { id, token: a.token, endpoint },
    )
    await page.goto('/?room=' + id)
    await page.getByRole('button', { name: 'Rejoindre', exact: true }).click()
    const panel = page.locator('.project-panel')
    await panel.getByRole('button', { name: 'Placement par défaut' }).click()
    await panel.getByRole('button', { name: 'Valider mon déploiement' }).click()
    await expect.poll(() => b.view().game.active).toBe(1)
    await expect(panel).toContainText('Ce camp place ses figurines')
    await page.screenshot({ path: info.outputPath('room.png') })
    expect(observer.view().game.entities).toHaveLength(0)
    for (const kind of ['default', 'ready']) {
      const revision = b.view().game.revision
      b.room.send('intent', { revision, action: { type: 'deployment', kind, revision } })
      await until(() => b.view().game.revision > revision)
    }
    await expect(panel.getByRole('button', { name: /Éclaireur ·/ })).toBeVisible()
    await expect.poll(() => observer.view().game.entities.length).toBe(2)
  } finally {
    await Promise.allSettled(rooms.filter((r) => r.connection.isOpen).map((r) => r.leave()))
  }
})

test('offer the host both starting modes at a salon table with a guest', async ({ page }, info) => {
  const endpoint =
    process.env.BOARDFORGE_TLS_TEST === '1' ? 'wss://127.0.0.1:8443/rooms' : 'ws://127.0.0.1:2567'
  await page.goto('/')
  await page.getByText('Créer un salon').click()
  await page.getByLabel('Nom du salon').fill('Les bannières')
  await page.getByText('Ouvrir le salon').click()
  const id = await page.locator('.salon-tools code').innerText()
  const guest = await new Client(endpoint).joinById(id, {
    profile: { animal: 'fox', name: 'Milo' },
  })
  guest.onMessage('*', () => {})
  try {
    await page.getByText('Choisir un jeu', { exact: true }).click()
    await page.locator('.game-shelf').getByText('Bannières jumelles', { exact: true }).click()
    await expect(page.getByRole('button', { name: 'Positions fixes' })).toBeVisible()
    await page.getByRole('button', { name: 'Placement par les joueurs' }).click()
    await expect(page.locator('.project-panel .deployment-roster button')).toHaveCount(3, {
      timeout: 45000,
    })
    await expect(page.getByRole('button', { name: 'Valider mon déploiement' })).toBeDisabled()
    await expect(page.locator('.felt-title')).toContainText('Bannières jumelles')
    await expect(page.locator('.felt-title')).toContainText('Déploiement')
    await expect(page.locator('.felt-title')).not.toContainText('Tour 1')
    await page.screenshot({ path: info.outputPath('host.png') })
  } finally {
    await guest.leave()
  }
})

test('save just the selected miniatures as a formation from the standard inspector', async ({
  page,
}) => {
  const d = astraKit('wargame')
  d.entities = d.entities.filter((e) => e.components.Unit)
  await openStudio(page, d)
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  await btn('Mode expert').click()
  const rows = page.locator('.tree-row > button:first-child')
  await rows.first().click()
  await rows.nth(1).click({ modifiers: ['Shift'] })
  const side = page.getByRole('combobox', { name: 'Camp', exact: true })
  await side.selectOption('0')
  await btn('Enregistrer la formation').click()
  const draft = async () => JSON.parse((await storedDraft(page))!)
  await expect.poll(async () => (await draft()).settings.astra.army.formations.length).toBe(2)
  expect((await draft()).settings.astra.army.formations[1].members.length).toBe(2)
  await btn('Armées').click()
  await btn('Formations').click()
  await expect(page.getByLabel('Formation à déployer')).toContainText('Formation 2 · 2')
})

test('choose player placement from the English catalog on a phone without changing the original preset', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript(() => localStorage.setItem('tableverse.locale', 'en'))
  await page.goto('/#/games')
  const banners = page.locator('.game-shelf').getByText('Twin banners', { exact: true })
  await banners.click()
  const placement = page.getByRole('combobox', { name: 'Army placement' })
  await expect(placement).toHaveValue('fixed')
  await placement.selectOption('players')
  await expect(placement).toBeInViewport()
  await expect(placement).toHaveValue('players')
  await page.screenshot({ path: info.outputPath('phone.png') })
  await page.keyboard.press('Escape')
  await banners.click()
  await expect(placement).toHaveValue('fixed')
})
