import { test, expect } from '@playwright/test'
import { openStudio, storedDraft } from './studio'
import { astraKit, refit, zone } from '../packages/asset-library/src'
import { cell, dimensions } from '../packages/shared/src'
import type { Room } from 'colyseus.js'
import { tablePlayers, until } from './tablePlayers'

test('create both miniature game kits, save a book, regenerate scenery and reopen the draft', async ({
  page,
}) => {
  test.setTimeout(150000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await openStudio(page)
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('Créer un jeu').click()
  const templates = page.locator('.as-templates')
  await expect(templates.getByRole('button')).toHaveCount(4)
  await expect(templates).not.toContainText(/\bastra\b/i)
  await templates.getByRole('button', { name: /Escarmouche.*Traversée des brumes/ }).click()
  await expect(page.locator('.astra > header .brand')).toHaveText('BoardForge')
  await expect(page.locator('.astra > header label input')).toHaveValue('Traversée des brumes')
  await expect(button('Tester')).toBeEnabled()
  await button('Livres').click()
  await button('Enregistrer une copie').click()
  const [book] = await Promise.all([page.waitForEvent('download'), button('Exporter').click()])
  expect(book.suggestedFilename()).toMatch(/\.boardforge\.json$/)
  await page.getByLabel('Nouveau projet', { exact: true }).click()
  await page.getByRole('button', { name: /Jeu de guerre.*Bannières jumelles/ }).click()
  await expect(button('Construire')).toHaveAttribute('aria-pressed', 'true')
  await button('Livre d’armée').click()
  await page.getByLabel('Taille (%)').fill('110')
  await page.getByLabel('Taille (%)').press('Enter')
  await expect
    .poll(async () => JSON.parse((await storedDraft(page))!).settings.astra.army.profiles[0].scale)
    .toBe(1.1)
  await button('Livres').click()
  await button('Utiliser').click()
  await expect
    .poll(async () => JSON.parse((await storedDraft(page))!).settings.astra.army.profiles[0].scale)
    .toBe(1)
  await button('Livre d’armée').click()
  await page.getByText('Formation et cohésion').click()
  await page.getByRole('combobox', { name: 'Activation', exact: true }).selectOption('choice')
  await button('Livre de plateau').click()
  await page.getByText('Générateur de décors').click()
  await button('Aperçu').click()
  await button('Appliquer').click()
  await page.getByLabel('Annuler', { exact: true }).click()
  await button('Construire').click()
  await button('Armées').click()
  await button('Décors').click()
  await button('Donjon · Barrière').click()
  const canvas = page.locator('main canvas[data-scene-ready="perspective"]')
  const box = (await canvas.boundingBox())!
  const count = async () => JSON.parse((await storedDraft(page))!).entities.length
  const before = await count()
  await page.mouse.move(box.x + box.width * 0.33, box.y + box.height * 0.6)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * 0.55, box.y + box.height * 0.6, {
    steps: 6,
  })
  await page.mouse.up()
  await expect.poll(count).toBeGreaterThan(before + 1)
  await page.getByLabel('Annuler', { exact: true }).click()
  await expect.poll(count).toBe(before)
  await page.reload()
  await expect(button('Objets 3D')).toHaveAttribute('aria-pressed', 'true')
  expect(JSON.parse((await storedDraft(page))!).settings.astra.field.name).toBe('Shrouded pass')
  await expect(page.locator('.astra > header label input')).toHaveValue('Bannières jumelles')
  expect(errors).toEqual([])
})
test('move a formation on the board, show the forest effect and rewind', async ({ page }, info) => {
  const d = astraKit('wargame')
  d.settings.astra!.field.zones.push({ ...zone('Grove', '#336644', [46]), tags: ['Forest'] })
  await openStudio(page, d)
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('Tester').click()
  await page.getByRole('button', { name: /Éclaireur ·/ }).click()
  await button('Unité').click()
  await expect(page.locator('.as-panel output')).toContainText('Survolez')
  await button('Plan').click()
  await expect(button('Plan')).toHaveAttribute('aria-pressed', 'true')
  const board = d.board
  const [width, depth] = dimensions(board)
  const canvas = page.locator('.as-world canvas[data-scene-ready="top"]')
  await expect(canvas).toBeVisible()
  const top = (await canvas.boundingBox())!
  const zoom = Math.min(top.width / (width + 0.5), top.height / (depth + 0.5)) / 1.13
  const [x, , z] = cell(board, 2, 4)
  const px = top.x + top.width / 2 + x * zoom,
    py = top.y + top.height / 2 + z * zoom
  await page.mouse.move(px, py, { steps: 4 })
  await expect(page.locator('.as-panel output')).toContainText('1 pas')
  await page.screenshot({ path: info.outputPath('astra.png') })
  await page.mouse.click(px, py)
  await expect(page.getByRole('complementary')).toContainText('Actions restantes · 1')
  await expect(page.locator('.as-badge')).toHaveAttribute('title', /Camouflage/)
  await page.getByLabel('Reculer', { exact: true }).click()
  await expect(page.locator('.as-badge')).toHaveCount(0)
  await page.getByRole('button', { name: /Éclaireur ·/ }).click()
  await expect(page.getByRole('complementary')).toContainText('Actions restantes · 2')
  await button('Retour à l’atelier').click()
})
test('review a mixed pool and roll it on a separate tray', async ({ page }, info) => {
  const d = astraKit('wargame')
  d.metadata.name = 'Astra · Twin banners'
  d.entities = d.entities.filter((e) => e.components.Unit)
  d.entities[3].components.Astra!.at = 49
  refit(d)
  await openStudio(page, d)
  await page.getByRole('button', { name: 'Tester', exact: true }).click()
  await expect(page.locator('.astra > header')).toContainText('Bannières jumelles')
  await expect(page.locator('.astra > header')).not.toContainText(/\bastra\b/i)
  await page.getByRole('button', { name: /Éclaireur ·/ }).click()
  await page.getByRole('button', { name: 'Escadron', exact: true }).click()
  await page.getByText('Cibles et portes').click()
  await page.getByRole('button', { name: 'Éclaireur 50' }).click()
  await expect(page.getByText(/Hors de portée/)).toBeVisible()
  await page.getByRole('button', { name: /Lancer 2d6 \+ 1d8/ }).click()
  await expect(page.locator('.as-rolls canvas')).toBeVisible()
  await expect(page.locator('.as-world canvas')).toBeVisible()
  await expect(page.locator('.as-rolls p')).toHaveCount(2)
  await expect(page.locator('.as-rolls .die-result')).toHaveCount(3)
  await page.screenshot({ path: info.outputPath('dice.png') })
})
test('a multiplayer volley is visible once on the real room table', async ({ page }, info) => {
  const endpoint =
    process.env.BOARDFORGE_TLS_TEST === '1' ? 'wss://127.0.0.1:8443/rooms' : 'ws://127.0.0.1:2567'
  const rooms: Room[] = [],
    errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const d = astraKit('wargame')
  d.entities = d.entities.filter((e) => e.components.Unit)
  d.entities[3].components.Astra!.at = 49
  refit(d)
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
    await expect(panel).toBeVisible()
    await panel.getByRole('button', { name: /Éclaireur ·/ }).click()
    await panel.getByRole('button', { name: 'Escadron', exact: true }).click()
    await panel.getByText('Cibles et portes').click()
    await panel.getByRole('button', { name: 'Éclaireur 50' }).click()
    // The roll labels fade out after 2.2 s. Watch them as the throw starts,
    // before checking the persistent log and the other clients' revisions.
    await Promise.all([
      expect(panel.locator('.as-rolls .die-result')).toHaveCount(3, { timeout: 16000 }),
      panel.getByRole('button', { name: /Lancer 2d6 \+ 1d8/ }).click(),
    ])
    await expect.poll(() => b.view().game.revision).toBe(1)
    await expect.poll(() => observer.view().game.revision).toBe(1)
    const rolls = b.view().game.events[0].rolls!
    expect(rolls).toEqual(observer.view().game.events[0].rolls)
    await expect(panel.locator('.as-rolls p')).toHaveCount(2)
    for (const [i, roll] of rolls.entries())
      await expect(panel.locator('.as-rolls p').nth(i)).toContainText(roll.values.join(' / '))
    await expect(page.locator('.hall-stage canvas')).toBeVisible()
    await page.screenshot({ path: info.outputPath('salon.png') })
    expect(errors).toEqual([])
  } finally {
    await Promise.allSettled(rooms.filter((r) => r.connection.isOpen).map((r) => r.leave()))
  }
})
