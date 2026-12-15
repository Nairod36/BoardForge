import { test, expect } from '@playwright/test'
import { openStudio, storedDraft } from './studio'
import { astraKit, refit } from '../packages/asset-library/src'
import { newKeywordBook, keywordRule } from '../packages/game-schema/src'

test('browse the workbook, compose a prohibition and see its name at the table', async ({
  page,
}, info) => {
  test.setTimeout(160000)
  const d = astraKit('skirmish')
  d.entities = d.entities.filter((e) => e.components.Unit)
  d.entities[2].components.Astra!.at = 49
  refit(d)
  await openStudio(page, d)
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  await btn('Mots-clés').click()
  await btn('Lexique').click()
  await expect(page.locator('.kw-index button')).toHaveCount(138)
  await page.getByLabel('Test v1 uniquement').check()
  await expect(page.locator('.kw-index button')).toHaveCount(86)
  await page.getByLabel('Rechercher un mot-clé').fill('heavy')
  await page.locator('.kw-index button').filter({ hasText: 'ARM03' }).click()
  await expect(page.locator('.kw-definition')).toContainText('A BOUGÉ')
  await page.screenshot({ path: info.outputPath('glossary.png') })
  await btn('Composer').click()
  await btn('Activer dans ce jeu').click()
  await btn('Exemple · après un tir').click()
  await expect(page.locator('.kw-rule')).toContainText('A FAIT [TIR]')
  await page.getByLabel('Nom affiché au joueur').fill('Ancrage')
  await page.getByLabel('Nom affiché au joueur').blur()
  await btn('+ SAUF SI').click()
  await page.getByLabel('Référence', { exact: true }).last().selectOption('PRO04')
  await btn('Terminé').click()
  await expect(page.locator('.kw-rule')).toContainText('VOLANT')
  await expect
    .poll(
      async () =>
        JSON.parse((await storedDraft(page))!).settings.astra.rules.language?.rules[0]?.name,
    )
    .toBe('Ancrage')
  await page.screenshot({ path: info.outputPath('builder.png') })
  await btn('Tester').click()
  await page.getByRole('button', { name: /Éclaireur ·/ }).click()
  await page.getByText('Cibles et portes').click()
  await btn('Éclaireur 50').click()
  await expect(page.locator('.kw-preview')).toContainText('JET DE BLESSURE')
  await page.getByRole('button', { name: /Lancer 2d6/ }).click()
  await expect(page.locator('.as-error')).toContainText('Ancrage')
  await expect(page.locator('.kw-history')).toContainText('A FAIT [TIR]')
  await page.screenshot({ path: info.outputPath('prohibition.png') })
})

test('choose the defending miniature and return control to the active side', async ({
  page,
}, info) => {
  test.setTimeout(120000)
  const d = astraKit('wargame')
  d.entities = d.entities.filter((e) => e.components.Unit)
  d.entities[3].components.Astra!.at = 49
  const a = d.settings.astra!
  a.rules.language = newKeywordBook()
  for (const key of ['JET01', 'JET02'])
    a.rules.language.rules.push(
      keywordRule.parse({
        name: 'Auto',
        verb: 'EFF07',
        key,
        by: 'all',
        who: '',
        priority: 0,
        enabled: true,
        conditions: [],
        except: [],
      }),
    )
  a.army.profiles[0].gear[0].traits = { STA11: 10 }
  refit(d)
  await openStudio(page, d)
  await page.getByRole('button', { name: 'Tester', exact: true }).click()
  await page.getByRole('button', { name: /Éclaireur ·/ }).click()
  await page.getByText('Cibles et portes').click()
  await page.getByRole('button', { name: 'Éclaireur 50' }).click()
  await page.getByRole('button', { name: /Lancer 2d6/ }).click()
  const panel = page.locator('.as-power').filter({ hasText: 'Allocation' })
  await expect(panel.locator('button')).toHaveCount(2)
  await expect(page.getByRole('button', { name: /Fin du tour/ })).toBeDisabled()
  await page.screenshot({ path: info.outputPath('allocation.png') })
  await panel.getByRole('button', { name: /Oracle/ }).click()
  await expect(panel).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Fin du tour/ })).toBeEnabled()
  await expect(page.locator('.as-rolls')).toContainText("JET D'ARMURE")
})

test('First light is playable from the template picker and allows free moves before turn one', async ({
  page,
}, info) => {
  test.setTimeout(120000)
  await openStudio(page)
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  await btn('Créer un jeu').click()
  await page.getByRole('button', { name: /^Première lueur/ }).click()
  await btn('Mots-clés').click()
  await expect(page.locator('.kw-rule')).toHaveCount(2)
  await btn('Tester').click()
  await expect(page.getByText(/Éclaireurs · avant/)).toBeVisible()
  await page.getByRole('button', { name: /Éclaireur ·/ }).click()
  await expect(page.locator('.kw-history')).toContainText('Déplacement gratuit')
  await page.screenshot({ path: info.outputPath('first-light.png') })
  for (let i = 0; i < 2; i++)
    await page.getByRole('button', { name: /Passer les éclaireurs/ }).click()
  await expect(page.getByRole('button', { name: /Fin du tour/ })).toBeEnabled()
  await page.getByRole('button', { name: /Gardien ·/ }).click()
  await expect(page.getByText(/Pas lourd/)).toBeVisible()
})
