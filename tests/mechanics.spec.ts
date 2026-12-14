import { test, expect } from '@playwright/test'
import { openStudio, storedDraft } from './studio'
import { blank, edition, entity } from '../packages/asset-library/src'
test('design a complete rule and play a branching quest at the table', async ({ page }, info) => {
  test.setTimeout(240000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const d = edition('gale', 3)
  d.settings.variant = { guide: '', values: {}, rules: [] }
  await openStudio(page, d)
  await page.getByRole('button', { name: 'Mécaniques', exact: true }).click()
  const panel = page.getByRole('dialog', { name: 'Mécaniques' })
  await panel.getByText('Gagner à 10 points').click()
  await panel.getByLabel('Seuil').fill('3')
  await panel.getByLabel('Seuil').blur()
  await panel.getByText('Ajouter une condition').click()
  await panel.getByLabel('Critère').last().selectOption('xp')
  await panel.getByLabel('Conditions à remplir').selectOption('any')
  await page.screenshot({ path: info.outputPath('rules.png') })
  await panel.getByText('Cartes', { exact: true }).click()
  await panel.getByLabel('Multiplicateur du renvoi').fill('2')
  await panel.getByLabel('Multiplicateur du renvoi').blur()
  await panel.getByLabel('Nom de carte').fill('Vortex')
  await panel.getByLabel('Nom de carte').blur()
  await panel.getByLabel('Pouvoir').selectOption('skip')
  await expect(panel.getByLabel('Nom de carte')).toHaveValue('Vortex')
  await panel.getByText('Classes', { exact: true }).click()
  await panel.getByText('Ajouter une classe').click()
  await panel.getByLabel('Classe', { exact: true }).fill('Oracle')
  await panel.getByLabel('Classe', { exact: true }).blur()
  await panel.getByText('Compétences', { exact: true }).click()
  await panel.getByText('Nouveau talent').click()
  await panel.getByText('Prolonger cette branche').click()
  await expect(panel.getByLabel('Talent requis')).not.toHaveValue('')
  await panel.getByText('Dialogues', { exact: true }).click()
  await panel.getByText('Nouvelle scène').click()
  await panel.getByText('Créer la suite').click()
  await page.setViewportSize({ width: 390, height: 844 })
  await expect
    .poll(() =>
      panel.evaluate(
        (el) =>
          el.querySelector('.mk-page')!.scrollWidth - el.querySelector('.mk-page')!.clientWidth,
      ),
    )
    .toBeLessThanOrEqual(1)
  await page.screenshot({ path: info.outputPath('mobile-dialogue.png') })
  await page.setViewportSize({ width: 1000, height: 720 })
  await expect
    .poll(async () => JSON.parse((await storedDraft(page))!).settings.workshop?.stories?.length)
    .toBe(2)
  await panel.getByRole('button', { name: 'Tester le jeu' }).click()
  await page
    .locator('.mk-live')
    .getByRole('button', { name: /Oracle/ })
    .click()
  await page.locator('.mk-live').getByText('Continuer').click()
  await page.locator('.mk-live').getByText('Continuer').click()
  await expect(page.locator('.mk-live')).toContainText('2 pts')
  await page.getByText('Quitter le test').click()
  expect(errors).toEqual([])
})
test('custom movement grid, cards and phases on a free board', async ({ page }, info) => {
  test.setTimeout(210000)
  const d = blank()
  const unit = entity('pawn')
  unit.components.Unit = { steps: 2, health: 5, power: 2, threshold: 3, range: 2 }
  unit.components.Ownership = 0
  d.entities = [unit, entity('deck')]
  await openStudio(page, d)
  await page.getByRole('button', { name: 'Mécaniques', exact: true }).click()
  const panel = page.locator('dialog.mk')
  await panel.getByText('Déplacements', { exact: true }).click()
  await panel.getByLabel('Déplacements dessinés').check()
  await panel.getByText('Cavalier').click()
  await expect(panel.locator('.mk-grid button[aria-pressed="true"]')).toHaveCount(8)
  await page.screenshot({ path: info.outputPath('pattern.png') })
  await panel.getByText('Cartes', { exact: true }).click()
  await panel.getByText('Miroir ×2', { exact: true }).click()
  await expect(panel.getByLabel('Réponses hors tour aux dégâts et pénalités')).toBeChecked()
  await panel.getByText('Phases', { exact: true }).click()
  await panel.getByText('Organiser les phases de ce projet').click()
  await panel.getByText('Ajouter une phase').click()
  await panel.getByLabel('Phase 2', { exact: true }).fill('Conquête')
  await panel.getByLabel('Phase 2', { exact: true }).blur()
  await expect
    .poll(async () => JSON.parse((await storedDraft(page))!).settings.phases?.[1])
    .toBe('Conquête')
  await page.screenshot({ path: info.outputPath('phases.png') })
})
test('configure the Go board and its scoring from the same panel on a narrow screen', async ({
  page,
}, info) => {
  const d = edition('go', 2)
  await openStudio(page, d)
  await page.getByRole('button', { name: 'Mécaniques', exact: true }).click()
  const panel = page.locator('dialog.mk')
  await page.setViewportSize({ width: 390, height: 844 })
  await panel.getByText('Goban', { exact: true }).click()
  await panel.getByLabel('Dimensions', { exact: true }).selectOption({ label: '19 × 19' })
  await panel
    .getByLabel('Décompte', { exact: true })
    .selectOption({ label: 'Territoire et captures' })
  await panel
    .getByLabel('Capture', { exact: true })
    .selectOption({ label: 'Première prise gagnante' })
  await expect
    .poll(async () => JSON.parse((await storedDraft(page))!).settings.variant?.values)
    .toMatchObject({ size: 4, scoring: 1, capture: 2 })
  await expect
    .poll(() =>
      panel.evaluate(
        (el) =>
          el.querySelector('.mk-page')!.scrollWidth - el.querySelector('.mk-page')!.clientWidth,
      ),
    )
    .toBeLessThanOrEqual(1)
  await expect
    .poll(() => panel.getByLabel('Capture', { exact: true }).evaluate((el) => el.clientWidth))
    .toBeGreaterThan(280)
  await page.screenshot({ path: info.outputPath('goban.png') })
  await page.keyboard.press('Escape')
  await expect(panel).toHaveCount(0)
})
