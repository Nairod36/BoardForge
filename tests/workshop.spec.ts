import { test, expect } from '@playwright/test'
test('guests must sign in before opening the workshop, rules and saved drafts', async ({
  page,
}) => {
  test.skip(process.env.TEST_DATABASE !== '1', 'Needs a running API and isolated PostgreSQL')
  test.setTimeout(160_000)
  await page.goto('/#/rules')
  await expect(page.getByRole('dialog', { name: 'Se connecter' })).toBeVisible()
  await expect(page.locator('.project')).toHaveCount(0)
  await page.getByRole('button', { name: 'Fermer' }).click()
  await page.getByRole('link', { name: 'Atelier' }).click()
  await expect(page.locator('.project')).toHaveCount(0)
  const signup = async () => {
    await page.getByRole('button', { name: 'Créer un compte', exact: true }).click()
    await page.getByLabel('Adresse e-mail').fill(crypto.randomUUID() + '@example.org')
    await page.getByLabel('Mot de passe').fill(crypto.randomUUID())
    await page.getByRole('button', { name: 'Créer mon compte' }).click()
    await expect(page.locator('.project')).toBeVisible()
  }
  await signup()
  await page.getByRole('button', { name: 'Mage', exact: true }).click()
  await page.locator('.project').click()
  await page.getByText('Mes projets en ligne').click()
  await page.getByRole('button', { name: 'Déconnexion' }).click()
  await expect(page.getByRole('dialog', { name: 'Se connecter' })).toBeVisible()
  await expect(page.locator('.project')).toHaveCount(0)
  await signup()
  await page.getByRole('button', { name: 'Mage', exact: true }).click()
  expect(
    await page.evaluate(() =>
      Object.keys(localStorage)
        .filter((x) => x.startsWith('tableverse.studio.v1.'))
        .map((x) => JSON.parse(localStorage[x]).entities.length),
    ),
  ).toEqual([29, 29])
  await page.context().clearCookies()
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(page.getByRole('dialog', { name: 'Se connecter' })).toBeVisible()
  await expect(page.locator('.project')).toHaveCount(0)
})
