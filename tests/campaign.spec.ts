import type { Room } from 'colyseus.js'
import { tablePlayers, until } from './tablePlayers'
import { edition } from '../packages/asset-library/src'
import { test, expect } from '@playwright/test'
import { openStudio, storedDraft } from './studio'

test('a designer can paint a scenario, change a hero, test, rewind and reopen it', async ({
  page,
}, info) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await openStudio(page)
  await page.getByRole('button', { name: 'Créer un jeu', exact: true }).click()
  await page.getByRole('button', { name: /Les Veilleurs de Roncelune/ }).click()
  const grid = page.locator('.atlas-map')
  await expect(grid.locator('button')).toHaveCount(81)
  await grid.locator('button').first().click()
  await expect(grid.locator('button').first()).toHaveAccessibleName('A1 · Ruines')
  await page.getByLabel('Annuler', { exact: true }).click()
  await expect(grid.locator('button').first()).toHaveAccessibleName('A1 · Plaine')
  await page.getByText('Figurines', { exact: true }).click()
  const name = page.getByLabel('Nom de la figurine')
  await name.fill('Iris')
  await name.press('Enter')
  await expect
    .poll(async () => JSON.parse((await storedDraft(page))!).settings.campaign.roster[0].name)
    .toBe('Iris')
  await page.screenshot({ path: info.outputPath('atelier.png') })
  await page.getByText('Tester', { exact: true }).click()
  await page.getByRole('button', { name: 'Iris', exact: true }).click()
  await page.getByRole('button', { name: 'Brune', exact: true }).click()
  await grid.locator('button:enabled').first().click()
  await page.getByLabel('Coup précédent').click()
  await expect(page.getByLabel('Coup suivant')).toBeEnabled()
  await page.getByText('Quitter le test').click()
  await page.reload()
  await expect(grid.locator('button')).toHaveCount(81)
  await page.getByText('Figurines', { exact: true }).click()
  await expect(name).toHaveValue('Iris')
  expect(errors).toEqual([])
})
test('both guests select roles and see moves on the same adventure table', async ({
  page: a,
  browser,
}, info) => {
  test.setTimeout(300000)
  const b = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
  })
  const errors: string[] = []
  for (const p of [a, b]) p.on('pageerror', (e) => errors.push(e.message))
  try {
    await a.goto('/')
    await a.getByText('Créer un salon').click()
    await a.getByLabel('Nom du salon').fill('Les Veilleurs')
    await a.getByText('Ouvrir le salon').click()
    const code = await a.locator('.salon-tools code').innerText()
    await b.goto('/?room=' + code)
    await b.getByRole('dialog').getByText('Rejoindre', { exact: true }).click()
    await expect(a.locator('.participants .seat')).toHaveCount(2, { timeout: 50000 })
    await expect(b.getByRole('button', { name: 'Proposer un jeu', exact: true })).toBeVisible({
      timeout: 50000,
    })
    await a.getByText('Choisir un jeu', { exact: true }).click()
    await a.getByRole('button', { name: 'Jeu de guerre', exact: true }).click()
    await expect(a.locator('.game-shelf')).toContainText('Les Bastions d’ambre')
    await expect(a.locator('.game-shelf')).toContainText('Les Passeurs du Vide')
    await a.getByRole('button', { name: 'JDR', exact: true }).click()
    await expect(a.locator('.game-tile')).toHaveCount(2)
    await a.getByText('Les Veilleurs de Roncelune', { exact: true }).click()
    await expect(b.locator('.mission-status')).toContainText('Choisissez votre héros', {
      timeout: 50000,
    })
    await a.getByRole('button', { name: 'Sylve', exact: true }).click()
    await b.getByRole('button', { name: 'Brune', exact: true }).click({ timeout: 50000 })
    for (const p of [a, b])
      await expect(p.locator('.mission-status')).toContainText('Sceaux 0/3', { timeout: 50000 })
    const turn = (await a.locator('.mission-status').innerText()).includes('À vous de jouer')
      ? a
      : b
    await expect(turn.locator('.felt-input [aria-label*="Aller en"]').first()).toBeVisible()
    await a.screenshot({ path: info.outputPath('table.png') })
    await b.screenshot({ path: info.outputPath('mobile.png') })
    await turn.locator('.felt-input [aria-label*="Aller en"]').first().click({ timeout: 25000 })
    for (const p of [a, b]) {
      await expect(p.locator('.mission-status small')).toContainText(/(Sylve|Brune) · [A-I][1-9]/)
      await p.getByRole('button', { name: 'Dossier', exact: true }).click({ timeout: 25000 })
      await expect(p.locator('.quest-paper')).toContainText('La fontaine sans reflet')
    }
    expect(errors).toEqual([])
  } finally {
    await b.close()
  }
})

test('an active commander rejoins, activates and moves a miniature in front of a spectator', async ({
  page,
}, info) => {
  test.setTimeout(160000)
  const rooms: Room[] = []
  const endpoint =
    process.env.BOARDFORGE_TLS_TEST === '1' ? 'wss://127.0.0.1:8443/rooms' : 'ws://127.0.0.1:2567'
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  try {
    const { a, b, id, observer } = await tablePlayers(endpoint, rooms, edition('citadels', 2))
    for (const p of [a, b]) {
      const { revision } = p.view().game
      p.room.send('intent', { revision, action: { type: 'choose', index: 0 } })
      await until(() => [a, b, observer].every((x) => x.view().game.revision === revision + 1))
    }
    const owner = [a, b][a.view().game.active]
    const before = observer.view().game
    const token = owner.token
    await owner.room.leave()
    await until(() => observer.view().connected === 1)
    await page.addInitScript(
      ({ endpoint, id, token }) =>
        localStorage.setItem(
          'tableverse.seats.' + endpoint,
          JSON.stringify([{ id, token, name: 'Bastions' }]),
        ),
      { endpoint, id, token },
    )
    await page.goto('/?room=' + id)
    await page.getByRole('button', { name: 'Rejoindre', exact: true }).click()
    await page.locator('.felt-input [aria-label*="Activer"]').first().click()
    const option = page.locator('.felt-input [aria-label*="Aller en"]').first()
    await expect(option).toBeVisible()
    await page.screenshot({ path: info.outputPath('bastions.png') })
    const target = Number(await option.getAttribute('data-cell'))
    await option.click()
    await expect
      .poll(() => observer.view().game.revision, { timeout: 20000 })
      .toBe(before.revision + 2)
    const m = observer.view().game.match!
    expect(m.figures[m.mission!.selected].cell).toBe(target)
    expect(m.choices).toEqual([])
    await page.locator('.quest-actions').getByText('Garde', { exact: true }).click()
    await expect.poll(() => observer.view().game.active, { timeout: 20000 }).not.toBe(before.active)
    expect(errors).toEqual([])
  } finally {
    await Promise.allSettled(rooms.filter((r) => r.connection.isOpen).map((r) => r.leave()))
  }
})

test('a mobile investigator can cross out suspects in a private register', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openStudio(page, edition('masque', 2))
  await page.getByText('Tester', { exact: true }).click()
  await page.getByRole('button', { name: 'La Souffleuse', exact: true }).click()
  await page.getByRole('button', { name: 'Le Machiniste', exact: true }).click()
  await page.getByText('Dossier', { exact: true }).click()
  const book = page.locator('.casebook')
  await expect(book.locator('button')).toHaveCount(6)
  const suspect = book.getByRole('button', { name: 'Écarter Ariane' })
  await suspect.click()
  await expect(suspect).toHaveAttribute('aria-pressed', 'true')
  await book.scrollIntoViewIfNeeded()
  expect(await book.evaluate((b) => b.scrollWidth <= b.clientWidth)).toBe(true)
  await page.screenshot({ path: info.outputPath('hypotheses.png') })
  await suspect.click()
  await expect(suspect).toHaveAttribute('aria-pressed', 'false')
})
