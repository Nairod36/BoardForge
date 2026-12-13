import { expect, test, type Page } from '@playwright/test'

async function openSalon(page: Page, name: string, open = false) {
  await page.getByRole('button', { name: 'Créer un salon' }).click()
  await page.getByLabel('Nom du salon').fill(name)
  if (open) await page.getByText('Public', { exact: true }).click()
  await page.getByRole('button', { name: 'Ouvrir le salon' }).click()
  await expect(page.locator('.salon-name')).toContainText(name, { timeout: 20000 })
}

test('the social home connects a public table and the group can switch games', async ({
  page: a,
  browser,
}) => {
  test.setTimeout(420000)
  const b = await browser.newPage({ viewport: { width: 390, height: 844 } })
  const errors: string[] = []
  for (const p of [a, b]) p.on('pageerror', (e) => errors.push(e.message))
  try {
    // Send a tone through the real voice pipeline and inspect the listener's Web Audio gain.
    await a.addInitScript(() => {
      navigator.mediaDevices.getUserMedia = async () => {
        const context = new AudioContext(),
          sound = context.createOscillator(),
          sink = context.createMediaStreamDestination()
        sound.connect(sink)
        sound.start()
        await context.resume()
        return sink.stream
      }
    })
    await b.addInitScript(() => {
      const gain = AudioContext.prototype.createGain
      AudioContext.prototype.createGain = function () {
        const node = gain.call(this)
        Object.assign(window, { speakerGain: node.gain })
        return node
      }
    })
    await a.goto('/')
    await expect(a.getByRole('link', { name: 'Atelier' })).toBeVisible()
    const name = 'Club ' + crypto.randomUUID().slice(0, 6)
    await openSalon(a, name, true)
    const code = await a.locator('.salon-tools code').innerText()
    await b.goto('/')
    await b.locator('.lounge-row').filter({ hasText: name }).getByText('Rejoindre').click()
    await expect(a.locator('.participants .seat')).toHaveCount(2, { timeout: 12000 })
    await expect(b.getByText('Choisir un jeu', { exact: true })).toHaveCount(0)
    await b.getByRole('button', { name: 'Proposer un jeu' }).click()
    await b.getByText('Duel des remparts', { exact: true }).click()
    await expect(a.locator('.suggestion')).toContainText('Duel des remparts', { timeout: 20000 })
    await expect(a.locator('.ready-count')).toContainText('1/2')
    await b.getByLabel('Message…').fill('Bonjour !')
    await b.getByLabel('Envoyer').click()
    await expect(a.getByRole('log')).toContainText('Bonjour !')
    await expect(a.locator('.table-view .speech')).toHaveText('Bonjour !')
    const gain = () =>
      b.evaluate(() => (window as Window & { speakerGain?: AudioParam }).speakerGain?.value ?? -1)
    const floor = a.locator('.table-view canvas')
    await expect(floor).toBeVisible()
    const label = a.locator('.table-view .name-tag').filter({ hasText: '(vous)' })
    const where = async () => (await label.boundingBox())!.x
    await expect(label).toBeVisible()
    const before = await where()
    await a.keyboard.press('ArrowLeft')
    await expect.poll(where, { timeout: 15000 }).toBeLessThan(before - 8)
    for (const p of [b, a]) await p.getByLabel('Rejoindre le vocal en écoute').click()
    await a.getByLabel('Activer le micro').click()
    await expect.poll(gain, { timeout: 25000 }).toBeGreaterThan(0)
    expect(await gain()).toBeLessThan(0.25)
    const size = (await floor.boundingBox())!
    const zoom = Math.min(size.width / 27.7, size.height / 17.9)
    await floor.click({
      position: { x: size.width / 2 + 7.5 * zoom, y: size.height / 2 + 2.6 * zoom },
    })
    await expect.poll(gain, { timeout: 30000 }).toBeGreaterThan(0.8)
    await floor.click({
      position: { x: size.width / 2 - 9 * zoom, y: size.height / 2 + 3.6 * zoom },
    })
    await expect.poll(gain, { timeout: 30000 }).toBeLessThan(0.18)
    await a.getByLabel('Couper le micro').click()
    await a.getByText('Choisir un jeu', { exact: true }).click()
    await a.getByText('Duel des remparts', { exact: true }).click()
    await a.getByRole('button', { name: /Attaquer/ }).click()
    await expect(b.locator('.duel-controls')).toContainText('À vous de jouer', { timeout: 16000 })
    await a.getByRole('button', { name: 'Retour au salon' }).click()
    await a.getByText('Terminer la partie', { exact: true }).click()
    await expect(b.getByRole('log')).toContainText('Bonjour !', { timeout: 16000 })
    await expect(b.locator('.salon-tools code')).toHaveText(code)
    await expect(a.locator('.suggestion')).toContainText('Rejouer')
    await a.getByText('Choisir un jeu', { exact: true }).click()
    await a.getByText('Kingdom Tiles', { exact: true }).click()
    await expect(b.locator('.project')).toHaveText('Kingdom Tiles', { timeout: 16000 })
    expect(errors).toEqual([])
  } finally {
    await b.close()
  }
})

test('an account keeps its 3D outfit across browsers, private salons and the studio', async ({
  page: a,
  browser,
}) => {
  test.skip(process.env.TEST_DATABASE !== '1', 'Requires isolated PostgreSQL')
  test.setTimeout(420000)
  const b = await browser.newPage()
  const email = crypto.randomUUID() + '@example.org',
    password = crypto.randomUUID()
  async function login(p: Page, create = false) {
    await p.goto('/')
    await p.getByTitle('Se connecter').click()
    if (create) await p.getByText('Créer un compte', { exact: true }).click()
    await p.getByLabel('Adresse e-mail').fill(email)
    await p.getByLabel('Mot de passe').fill(password)
    await p
      .getByRole('dialog')
      .getByRole('button', { name: create ? 'Créer mon compte' : 'Se connecter', exact: true })
      .click()
  }
  try {
    await login(a, true)
    await a.getByLabel('Pseudo de jeu').fill('Iris')
    await a.getByRole('button', { name: 'Lapin' }).click()
    await a.getByText('Tenue', { exact: true }).click()
    await a.getByText('Blouson').click()
    await a.getByText('Accessoires', { exact: true }).click()
    await a.getByText('Couronne').click()
    await a.getByText('Couleurs', { exact: true }).click()
    await a.getByLabel('Tissu', { exact: true }).fill('#ce92aa')
    await a.getByText('Appliquer', { exact: true }).click()
    await expect(a.getByTitle('Mon compte')).toContainText('Iris')
    await openSalon(a, 'Table privée Iris')
    await expect(a.locator('.seat')).toContainText('Iris')
    await login(b)
    await expect(b.getByTitle('Mon compte')).toContainText('Iris', { timeout: 12000 })
    await expect(b.locator('.lounge-row').filter({ hasText: 'Table privée Iris' })).toHaveCount(0)
    await openSalon(b, 'Deuxième salon')
    await b.getByTitle('Mon avatar').click()
    await expect(b.getByRole('button', { name: 'Lapin' })).toHaveAttribute('aria-pressed', 'true')
    await b.getByText('Tenue', { exact: true }).click()
    await expect(b.getByText('Blouson')).toHaveAttribute('aria-pressed', 'true')
    await b.getByText('Accessoires', { exact: true }).click()
    await expect(b.getByText('Couronne')).toHaveAttribute('aria-pressed', 'true')
    await b.getByText('Couleurs', { exact: true }).click()
    await expect(b.getByLabel('Tissu', { exact: true })).toHaveValue('#ce92aa')
    await b.getByRole('dialog').getByLabel('Fermer', { exact: true }).click()
    await b.getByLabel('Quitter le salon').click()
    await b.getByRole('link', { name: 'Atelier' }).click()
    await expect(b.getByText('Créer un jeu', { exact: true })).toBeVisible()
  } finally {
    await b.close()
  }
})
