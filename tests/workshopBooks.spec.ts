import { test, expect } from '@playwright/test'
import { openStudio, storedDraft } from './studio'
import { blank, entity } from '../packages/asset-library/src'

test('attach books to the current hex board, edit both ways and play after reloading', async ({
  page,
}, info) => {
  test.setTimeout(150000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const read = async () => JSON.parse((await storedDraft(page))!)
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  await openStudio(page)
  await btn('Mode expert').click()
  await btn('Nouveau plateau').click()
  await page.getByRole('dialog').getByPlaceholder('Nouveau plateau').fill('Les hauteurs')
  await btn('Créer le plateau').click()
  await expect(btn('Livre de règles')).toBeVisible()
  await page.screenshot({ path: info.outputPath('board.png') })
  const before = await read()
  await expect(btn('Déployer')).toHaveCount(0)
  await btn('Armées').click()
  await expect(page.getByRole('dialog')).toContainText('cases de départ des figurines')
  await expect(btn('Activer et ouvrir Armées')).toBeEnabled()
  await btn('Annuler').click()
  await btn('Livre d’armée').click()
  await btn('Annuler').click()
  expect(await read()).toEqual(before)
  await btn('Livre de règles').click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /Jeu de guerre/ })
    .click()
  await page.screenshot({ path: info.outputPath('enable.png') })
  await btn('Activer et ouvrir Livre de règles').click()
  await expect(page.getByText('Phases et actions', { exact: true })).toBeVisible()
  expect((await read()).board).toEqual(before.board)
  expect((await read()).entities).toEqual([])
  await btn('Annuler').click()
  await expect(btn('Construire')).toHaveAttribute('aria-pressed', 'true')
  expect(await read()).toEqual(before)
  await btn('Rétablir · Ctrl Shift Z').click()
  await btn('Livre de règles').click()
  const name = page.locator('.as-panel').getByLabel('Nom', { exact: true }).first()
  await name.fill('Éclaireurs')
  await name.press('Enter')
  await page.screenshot({ path: info.outputPath('rule.png') })
  await btn('Livre de plateau').click()
  await expect(page.locator('.as-panel h3').first()).toHaveText('Les hauteurs')
  await btn('Mots-clés').click()
  await expect(btn('Mots-clés')).toHaveAttribute('aria-pressed', 'true')
  await btn('Livres').click()
  await btn('Enregistrer une copie').click()
  await btn('Construire').click()
  await btn('Tester').click()
  await expect(btn('Armées')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.as-panel')).toContainText('Pour changer une position de départ')
  await btn('Construire').click()
  await btn('Mage').click()
  await page.getByLabel('Position X', { exact: true }).fill('-2.25')
  await page.getByLabel('Position X', { exact: true }).press('Enter')
  await btn('Chevalier').click()
  await page.getByLabel('Position X', { exact: true }).fill('2.25')
  await page.getByLabel('Position X', { exact: true }).press('Enter')
  await expect(page.getByLabel('Camp', { exact: true })).toHaveValue('1')
  await expect(page.locator('.workshop-nav')).toHaveCount(1)
  await page.screenshot({ path: info.outputPath('layout.png') })
  await btn('Modifier le profil').click()
  await expect(btn('Livre d’armée')).toHaveAttribute('aria-pressed', 'true')
  const d = await read()
  expect(d.settings.astra.mode).toBe('wargame')
  expect(d.settings.astra.rules.phases[0].name).toBe('Éclaireurs')
  expect(d.entities).toHaveLength(2)
  expect(d.entities[0].components.Astra.at).not.toBe(d.entities[1].components.Astra.at)
  await page.reload()
  await expect(btn('Tester')).toBeEnabled()
  await btn('Tester').click()
  await expect(page.locator('.astra > header')).toContainText('Les hauteurs')
  await btn('Retour à l’atelier').click()
  expect(await read()).toEqual(d)
  expect(errors).toEqual([])
})

test('explain blocked projects and keep the draft intact on a small display', async ({
  page,
}, info) => {
  const d = blank()
  d.entities = [entity('deck')]
  await page.setViewportSize({ width: 390, height: 844 })
  await openStudio(page, d)
  const tab = page.getByRole('button', { name: 'Livre de plateau', exact: true })
  await expect(tab).toBeInViewport()
  await tab.click()
  await expect(page.getByRole('alert')).toContainText(d.entities[0].name)
  await page.screenshot({ path: info.outputPath('blocked.png') })
  await page.getByRole('button', { name: 'Retour au plateau' }).click()
  expect(JSON.parse((await storedDraft(page))!)).toEqual(d)
})

test('change language inside a book without translating authored content or restarting the draft', async ({
  page,
}, info) => {
  const d = blank()
  d.metadata.name = 'Maison du dragon'
  d.players[0].name = 'Camille'
  await openStudio(page, d)
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  const selector = page.locator('.workshop-nav select')
  await selector.selectOption('en')
  await expect(btn('Build').locator('small')).toHaveText('Board and armies')
  await expect(btn('Deploy')).toHaveCount(0)
  await expect(btn('Armies')).toBeVisible()
  await btn('Army Book').click()
  await btn('Enable and open Army Book').click()
  const before = await storedDraft(page)
  await expect(page.locator('.as-panel')).toContainText('Player 2')
  await expect(page.locator('.as-panel')).toContainText('Camille')
  await expect(page.locator('.as-panel')).not.toContainText(/Joueur|Éclaireur|Profil et/)
  await page.screenshot({ path: info.outputPath('english.png') })
  await selector.selectOption('fr')
  await expect(page.locator('.as-panel')).toContainText('Joueur 2')
  await expect(page.locator('.as-panel')).not.toContainText(
    /Army Book|Scout|Guardian|Maneuver|Player 2/,
  )
  await expect(page.locator('.astra > header input').first()).toHaveValue('Maison du dragon')
  await page.screenshot({ path: info.outputPath('french.png') })
  await btn('Livre de règles').click()
  await expect(page.locator('.as-panel')).toContainText('Manœuvre')
  const nav = page.locator('.workshop-nav')
  for (const width of [1131, 961, 768, 721, 320, 390]) {
    await page.setViewportSize({ width, height: 844 })
    await expect(btn('Construire').getByText('Plateau et armées')).toBeInViewport({ ratio: 1 })
    await expect(btn('Déployer')).toHaveCount(0)
    expect(
      await nav.evaluate((el) => el.scrollWidth - el.clientWidth),
      'width ' + width,
    ).toBeLessThanOrEqual(1)
  }
  for (const name of [
    'Livre de règles',
    'Livre de plateau',
    'Livre d’armée',
    'Mots-clés',
    'Livres',
    'Construire',
  ]) {
    await expect(btn(name)).toBeInViewport({ ratio: 1 })
  }
  await page.screenshot({ path: info.outputPath('mobile.png') })
  await selector.selectOption('en')
  await btn('Build').click()
  await btn('Armies').click()
  await expect(btn('Build')).toHaveAttribute('aria-pressed', 'true')
  await expect(btn('Armies')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByLabel('Player deployment')).toBeInViewport()
  await btn('Build').click()
  await expect(btn('Board Book')).toBeInViewport()
  expect(await storedDraft(page)).toBe(before)
})
