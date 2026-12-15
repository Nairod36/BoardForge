import { communityEditions, collection } from '../packages/game-schema/src'
import { test, expect } from '@playwright/test'
import { blank } from '../packages/asset-library/src'
test('community cards show a creator and a persistent, reversible gem', async ({
  page,
  request,
  baseURL,
}) => {
  test.skip(process.env.TEST_DATABASE !== '1', 'Requires isolated PostgreSQL')
  const headers = { origin: baseURL! }
  const signup = () => ({
    name: 'Tester',
    email: crypto.randomUUID() + '@example.org',
    password: crypto.randomUUID(),
  })
  expect(
    (await request.post('/api/auth/sign-up/email', { headers, data: signup() })).ok(),
  ).toBeTruthy()
  const definition = blank()
  const name = 'Table ' + crypto.randomUUID().slice(0, 8)
  definition.metadata.name = name
  await request.post('/api/profile', { headers, data: { alias: 'Orion', bio: '' } })
  const publication = await request.post('/api/releases', {
    headers,
    data: {
      definition,
      visibility: 'public',
      duration: 8,
      summary: 'Jeu de test',
      tags: [],
      manual: '',
      credits: '',
    },
  })
  expect(publication.ok()).toBeTruthy()
  const { id } = await publication.json()
  try {
    await page.goto('/#/games')
    await expect(page.getByText('Rafale', { exact: true })).toBeVisible()
    for (const id of communityEditions)
      await expect(
        page.locator('.game-shelf').getByText(collection[id].name, { exact: true }),
      ).toHaveCount(0)
    await page.getByRole('button', { name: 'Communauté', exact: true }).click()
    await page.getByLabel('Chercher un jeu').fill(name)
    const tile = page.locator('article.game-release').filter({ hasText: name })
    await expect(tile).toContainText('Orion')
    await tile.getByTitle('Donner une gemme').click()
    await page.getByRole('button', { name: 'Créer un compte', exact: true }).click()
    const voter = signup()
    await page.getByLabel('Adresse e-mail').fill(voter.email)
    await page.getByLabel('Mot de passe').fill(voter.password)
    await page.getByRole('button', { name: 'Créer mon compte' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await tile.getByTitle('Donner une gemme').click()
    await expect(tile.getByTitle('Retirer ma gemme')).toHaveText('1')
    await page.reload()
    await page.getByRole('button', { name: 'Communauté', exact: true }).click()
    await page.getByLabel('Chercher un jeu').fill(name)
    await tile.getByTitle('Retirer ma gemme').click()
    await expect(tile.getByTitle('Donner une gemme')).toHaveText('0')
  } finally {
    await request.post('/api/releases/' + id + '/withdraw', { headers, data: {} })
  }
})
