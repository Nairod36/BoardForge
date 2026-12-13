import { test, expect } from '@playwright/test'

test('duel is playable locally from demos and leaves the current draft intact', async ({
  page,
}) => {
  await page.goto('/#/studio')
  const draft = () => page.evaluate(() => localStorage.getItem('tableverse.studio.v1'))
  const before = await draft()
  await page.getByText('Démos', { exact: true }).click()
  await page.getByText('Jouer en local').click()
  await expect(page.locator('.duel-score')).toBeVisible()
  await page.getByRole('button', { name: /Attaquer/ }).click()
  await expect(page.locator('.duel-controls')).toContainText('Joueur 2 joue')
  await page.getByText('Quitter le test').click()
  expect(await draft()).toEqual(before)
})

test('duel invitation, two players, final blow and rematch in the same private room', async ({
  page: a,
  browser,
}) => {
  test.setTimeout(120000)
  const b = await browser.newPage({ viewport: { width: 390, height: 810 } })
  const errors: string[] = []
  for (const p of [a, b]) p.on('pageerror', (e) => errors.push(e.message))
  try {
    await a.goto('/?duel=1')
    await expect(a.getByLabel('Jeu de la salle')).toHaveValue('duel')
    await a.getByText('Créer une salle').click()
    await expect(a.getByText('Copier le lien d’invitation')).toBeVisible()
    const code = await a.locator('.invitation code').innerText()
    await b.goto('/?room=' + code)
    await b.getByText('Rejoindre', { exact: true }).click()
    await a.getByText('Salle privée · 2/2').waitFor()
    const players = [a, b]
    const retry = b.getByRole('button', { name: 'Revanche' })
    for (let turn = 0; turn < 30; turn++) {
      const active = players[turn % 2],
        other = players[1 - (turn % 2)]
      const attack = active.getByRole('button', { name: /Attaquer/ })
      await expect(other.getByRole('button', { name: /Attaquer/ })).toBeDisabled()
      await attack.click()
      await expect(other.locator('.duel-controls')).toContainText(/À vous de jouer|a gagné/)
      if ((await other.locator('.duel-controls').innerText()).includes('a gagné')) break
    }
    await expect(a.locator('.duel-controls')).toContainText('a gagné')
    await expect(retry).toBeEnabled()
    const result = await a.locator('.duel-controls strong').innerText()
    await expect(b.locator('.duel-controls strong')).toHaveText(result)
    await retry.click()
    await expect(a.locator('.right h2')).toHaveText('Partie · Tour 1')
    await expect(a.locator('.invitation code')).toHaveText(code)
    await expect(b.locator('.duel-controls')).toContainText('Recharger · 2/2')
    expect(errors).toEqual([])
  } finally {
    await b.close()
  }
})
