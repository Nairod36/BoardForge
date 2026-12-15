import { test, expect } from '@playwright/test'
import { openStudio, storedDraft } from './studio'
import { astraKit, zone } from '../packages/asset-library/src'
import { cell, dimensions } from '../packages/shared/src'

test('save a formation, place it, undo the whole deployment and keep the template', async ({
  page,
}, info) => {
  test.setTimeout(130000)
  const d = astraKit('wargame')
  await openStudio(page)
  await page.getByRole('button', { name: 'Créer un jeu', exact: true }).click()
  await page.getByRole('button', { name: /Jeu de guerre.*Bannières jumelles/ }).click()
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  await btn('Armées').click()
  await page.getByLabel('Sélection', { exact: true }).selectOption('scout-0')
  await btn('Enregistrer l’escadron').click()
  await expect(page.getByLabel('Formation à déployer')).toHaveValue('1')
  await btn('Perspective').click()
  await btn('Dessus').click()
  const canvas = page.locator('main canvas[data-scene-ready="top"]')
  await expect(canvas).toBeVisible()
  const rect = (await canvas.boundingBox())!
  const [width, depth] = dimensions(d.board)
  const zoom = Math.min(rect.width / (width + 0.5), rect.height / (depth + 0.5)) / 1.13
  const [x, , z] = cell(d.board, 6, 4)
  const px = rect.x + rect.width / 2 + x * zoom,
    py = rect.y + rect.height / 2 + z * zoom
  await page.mouse.move(px, py)
  await page.mouse.click(px, py)
  const draft = async () => JSON.parse((await storedDraft(page))!)
  await expect.poll(async () => (await draft()).entities.length).toBe(d.entities.length + 3)
  await page.screenshot({ path: info.outputPath('formations.png') })
  await page.getByLabel('Annuler', { exact: true }).click()
  await expect.poll(async () => (await draft()).entities.length).toBe(d.entities.length)
  expect((await draft()).settings.astra.army.formations).toHaveLength(2)
  await page.reload()
  await btn('Livre d’armée').click()
  await expect(page.getByText(/Formations enregistrées · 2/)).toBeVisible()
})

test('configure a control zone and an ability, then inspect a concealed miniature as each viewer', async ({
  page,
}, info) => {
  test.setTimeout(130000)
  const d = astraKit('wargame')
  d.settings.astra!.field.zones.unshift({
    ...zone('Signal', '#658844', [45, 23]),
    tags: ['Forest'],
  })
  await openStudio(page, d)
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  await btn('Livre de plateau').click()
  await page.getByLabel('Objectif de contrôle').check()
  await page.getByLabel('Contrôle', { exact: true }).selectOption('majority')
  await expect(page.locator('.as-marker')).toContainText('+1')
  await btn('Livre de règles').click()
  await page.getByRole('button', { name: /Créer une capacité/ }).click()
  await page.getByRole('combobox', { name: 'Alors' }).selectOption('inspire')
  await btn('Tester').click()
  await expect(page.locator('.as-objective')).toContainText('Signal')
  await page.getByRole('button', { name: /Éclaireur ·/ }).click()
  await btn('Activer · 1 PA').click()
  await expect(page.locator('.as-power')).toContainText('Déjà utilisée')
  await expect(page.locator('.as-badge')).toHaveAttribute('title', /Camouflage/)
  for (const seat of ['1', '-1']) {
    await page.getByLabel('Vue de', { exact: true }).selectOption(seat)
    await expect(page.locator('.as-badge')).toHaveCount(0)
    await expect(page.getByText('Aperçu en lecture seule')).toBeVisible()
    await expect(page.getByRole('button', { name: /Fin du tour/ })).toBeDisabled()
  }
  await btn('Reprendre la partie').click()
  await expect(page.locator('.as-badge')).toHaveAttribute('title', /Second souffle/)
  await page.screenshot({ path: info.outputPath('control.png') })
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: /Fin du tour/ }).click()
  await expect(page.getByText('Signal · Joueur 1 +1', { exact: true }).first()).toBeVisible()
})

test('open Beacon run from the workshop and activate a power on the live map', async ({
  page,
}, info) => {
  test.setTimeout(120000)
  await openStudio(page)
  await page.getByRole('button', { name: 'Créer un jeu', exact: true }).click()
  await page.getByRole('button', { name: /^Course aux balises/ }).click()
  await page.getByRole('button', { name: 'Tester', exact: true }).click()
  await expect(page.locator('.as-marker')).toHaveCount(3)
  await page.getByRole('button', { name: /Éclaireur ·/ }).click()
  await page.getByRole('button', { name: 'Unité', exact: true }).click()
  await page.getByRole('button', { name: 'Activer · 1 PA' }).click()
  await expect(page.locator('.as-badge')).toHaveCount(2)
  await expect(page.locator('.as-power button')).toBeDisabled()
  await page.screenshot({ path: info.outputPath('beacon.png') })
})

for (const teams of [false, true]) {
  test(
    'Astra result shows ' + (teams ? 'both allied winners' : 'a draw with no individual winner'),
    async ({ page }) => {
      test.setTimeout(120000)
      const d = astraKit('skirmish')
      d.settings.astra!.rules.rounds = 1
      if (teams) {
        d.players[0].team = 'Sky'
        d.players.push({ ...d.players[0], name: 'Third' })
        d.entities[1].components.Ownership = 2
        d.settings.astra!.field.zones = [
          { ...zone('Signal', '#7766aa', [45]), objective: { mode: 'exclusive', points: 2 } },
        ]
      }
      await openStudio(page, d)
      await page.getByRole('button', { name: 'Tester', exact: true }).click()
      for (let i = 0; i < d.players.length; i++)
        await page.getByRole('button', { name: /Fin du tour/ }).click()
      const result = page.locator('dialog.result-dialog')
      await expect(result).toBeVisible()
      await expect(result.locator('li[data-victor=true]')).toHaveCount(teams ? 2 : 0)
      if (teams) {
        await expect(result).toContainText('Sky · 2 pts')
        await expect(result.locator('header')).toContainText('Third')
      } else {
        await expect(result.locator('h1')).toContainText('Égalité')
        await expect(result.locator('header')).not.toContainText('remporte la partie')
      }
    },
  )
}
