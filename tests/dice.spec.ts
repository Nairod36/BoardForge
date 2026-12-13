import { test, expect } from '@playwright/test'
import { blank, entity } from '../packages/asset-library/src'

test('set custom sides in both editors, roll a D100 and respect reduced motion', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(
    (game) => localStorage.setItem('tableverse.studio.v1', JSON.stringify(game)),
    blank(),
  )
  await page.goto('/')
  await page.getByRole('button', { name: 'Dé', exact: true }).click()
  const pick = (n: number) => page.getByRole('button', { name: 'D' + n, exact: true })
  await pick(20).click()
  const input = page.getByLabel('Faces du dé', { exact: true })
  await expect(input).toHaveValue('20')
  await input.fill('37')
  await input.press('Enter')
  await expect(input).toHaveValue('37')
  await page.getByRole('button', { name: 'Mode expert', exact: true }).first().click()
  const field = page.getByLabel('Faces', { exact: true })
  await expect(field).toHaveValue('37')
  await field.fill('101')
  await field.press('Enter')
  await expect(pick(100)).toHaveAttribute('aria-pressed', 'true')
  await page
    .locator('.die-fields')
    .screenshot({ path: 'test-results/dice-picker.jpg', type: 'jpeg', quality: 90 })
  await page.getByRole('button', { name: 'Tester', exact: true }).click()
  const roll = page.getByRole('button', { name: /Lancer D100/ })
  await roll.click()
  await expect(page.locator('.banner')).toHaveText(/^D100 → \d+$/)
  const value = async () => (await page.locator('.banner').innerText()).split(' → ')[1]
  await expect(page.locator('.die-result b')).toHaveText(await value(), { timeout: 10000 })
  await page
    .locator('main')
    .screenshot({ path: 'test-results/dice-roll.jpg', type: 'jpeg', quality: 85 })
  await page.getByText('Animations activées', { exact: true }).click()
  await roll.click()
  await expect(page.locator('.die-result b')).toHaveText(await value())
  await expect(page.locator('.die-result')).toHaveCount(0)
  expect(errors).toEqual([])
})
