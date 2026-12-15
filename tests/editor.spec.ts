import { openStudio, storedDraft } from './studio'
import { assets } from '../packages/asset-library/src'
import { kinds } from '../packages/game-schema/src'
import { test, expect, type Page } from '@playwright/test'
async function saved(p: Page) {
  return JSON.parse((await storedDraft(p))!)
}
test('edit, drag, undo, orbit, play and exchange JSON', async ({ page: p }) => {
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  await openStudio(p)
  const btn = (name: string) => p.getByRole('button', { name, exact: true })
  await expect(p.locator('canvas')).toBeVisible()
  await p.waitForTimeout(1000)
  await p.screenshot({ path: 'test-results/editor.png' })
  await btn('Mode expert').click()
  await btn('Nouveau plateau').click()
  await p.getByRole('dialog').getByPlaceholder('Nouveau plateau').fill('Ma table')
  await p.getByLabel('Type de grille').last().selectOption('square')
  await btn('Créer le plateau').click()
  await btn('Mage').click()
  await p.getByLabel('Rotation Y').fill('72')
  await p.getByLabel('Rotation Y').press('Enter')
  await btn('#e44b50').click()
  const d = await saved(p)
  expect(d.entities[0].components.Mesh.color).toBe('#e44b50')
  expect(d.entities[0].components.Transform.rotation[1]).toBe(72)
  const canvas = p.locator('canvas'),
    box = (await canvas.boundingBox())!,
    x = box.x + box.width / 2,
    y = box.y + box.height / 2
  await p.waitForTimeout(600)
  // For a square grid with even dimensions, center insertion is at (-0.5, -0.5).
  await p.mouse.move(x - 14, y - 44)
  await p.mouse.down()
  await p.mouse.move(x + 110, y - 40, { steps: 5 })
  await p.mouse.up()
  expect((await saved(p)).entities[0].components.Transform.position).not.toEqual(
    d.entities[0].components.Transform.position,
  )
  await p.keyboard.press('Control+z')
  expect((await saved(p)).entities).toEqual(d.entities)
  await p.keyboard.press('Control+Shift+z')
  await btn('Dupliquer').click()
  expect((await saved(p)).entities.length).toBe(2)
  await btn('Supprimer').click()
  expect((await saved(p)).entities.length).toBe(1)
  await p.mouse.move(x, y)
  const old = await p.locator('.axis').innerHTML()
  await p.mouse.down({ button: 'right' })
  await p.mouse.move(x + 50, y + 10, { steps: 5 })
  await p.mouse.up({ button: 'right' })
  expect(await p.locator('.axis').innerHTML()).not.toEqual(old)
  await btn('Dé').click()
  await btn('Paquet').click()
  const before = await saved(p)
  await btn('Tester').click()
  await p.getByText('Lancer D6', { exact: false }).click()
  await p.getByText('Piocher · 6').click()
  await btn('Terminer le tour').click()
  await expect(p.getByText('Joueur 2 joue')).toBeVisible()
  await btn('Quitter le test').click()
  expect(await saved(p)).toEqual(before)
  await p.reload()
  await expect(btn('Ma table')).toBeVisible()
  const download = p.waitForEvent('download')
  await p.getByLabel('Exporter en JSON').click()
  const path = await (await download).path()
  await btn('Mage').click()
  await p.locator('input[accept*=json]').setInputFiles(path!)
  await expect.poll(async () => await saved(p)).toEqual(before)
  expect(errors).toEqual([])
})

test('two browsers join and share authoritative dice and turns', async ({ page: a, browser }) => {
  const b = await browser.newPage()
  await b.addInitScript(() => {
    const sockets: WebSocket[] = []
    window.WebSocket = class extends WebSocket {
      constructor(url: string | URL, protocols?: string | string[]) {
        super(url, protocols)
        sockets.push(this)
      }
    }
    window.addEventListener('breakSocket', () => sockets.at(-1)?.close(4001))
  })
  try {
    await Promise.all([openStudio(a), openStudio(b)])
    await a.getByLabel('Multijoueur').click()
    await a.getByText('Créer une salle').click()
    const code = await a.locator('.invitation code').innerText({ timeout: 10000 })
    await b.getByLabel('Multijoueur').click()
    await b.getByLabel('Code de salle').fill(code)
    await b.getByText('Rejoindre').click()
    await expect(a.getByText('Salle privée · 2/2')).toBeVisible({ timeout: 10000 })
    await expect(b.getByText('Terminer le tour')).toBeDisabled()
    await a.getByText('Lancer D6', { exact: false }).click()
    await expect(b.locator('.banner')).toContainText('D6 →')
    // A server broadcast may be rendered by either tab first.
    await expect(a.locator('.banner')).toHaveText(await b.locator('.banner').innerText())
    await a.getByText('Terminer le tour').click()
    await expect(b.getByText('Terminer le tour')).toBeEnabled()
    const reconnect = b.waitForEvent('websocket', { timeout: 10000 })
    await b.evaluate(() => window.dispatchEvent(new Event('breakSocket')))
    await reconnect
    await expect(a.getByText('Salle privée · 2/2')).toBeVisible()
    await expect(b.getByText('Terminer le tour')).toBeEnabled()
    await b.getByText('Quitter la salle').click()
    await expect(a.getByText('En attente des autres joueurs')).toBeVisible()
    await b.getByLabel('Multijoueur').click()
    await b.locator('.room-row').first().click()
    await expect(b.getByText('Terminer le tour')).toBeEnabled()
    await expect(a.getByText('Salle privée · 2/2')).toBeVisible()
    await b.getByText('Discussion', { exact: false }).click()
    await b.getByPlaceholder('Message…').fill('Bonjour !')
    await b.getByTitle('Envoyer').click()
    await a.getByText('Discussion', { exact: false }).click()
    await expect(a.locator('.chat')).toContainText('Bonjour !')
    await a.getByText('Quitter la salle').click()
    await expect(a.getByRole('button', { name: 'Tester', exact: true })).toBeVisible()
  } finally {
    await b.close()
  }
})
test('a visual rule scores on a die roll', async ({ page: p }) => {
  await openStudio(p)
  await p.getByText('Mode expert').click()
  await p.getByTitle('Éditeur de règles').click()
  await p.getByRole('button', { name: 'Événement', exact: true }).click()
  await p.getByRole('button', { name: 'Action', exact: true }).click()
  await p.getByLabel('Valeur').fill('7')
  await p.getByLabel('Valeur').press('Tab')
  await p.screenshot({ path: 'test-results/rules.png' })
  await p.getByText('Retour à la scène').click()
  await p.getByRole('button', { name: 'Tester', exact: true }).click()
  await p.getByText('Lancer D6', { exact: false }).click()
  await expect(p.getByText(/7 pts/)).toBeVisible()
})

test('register, save and reopen a copy in PostgreSQL', async ({ page: p }) => {
  test.skip(process.env.TEST_DATABASE !== '1', 'Requires an isolated PostgreSQL database')
  await openStudio(p)
  await p.locator('.project').click()
  await p.getByText('Mes projets en ligne').click()
  await p.getByText('Enregistrer une copie').click({ timeout: 7000 })
  await expect(p.locator('.load-project')).toHaveCount(1)
  if (process.env.TEST_S3 === '1' || process.env.MODEL_STORAGE === 'database') {
    await p.getByText('Mes modèles privés', { exact: false }).click()
    await p.getByText('Enregistrer le modèle', { exact: false }).click()
    await p.getByText('Insérer · Mage azur').click()
    await expect.poll(async () => (await saved(p))?.entities.length).toBe(29)
    await p.keyboard.press('Control+z')
    await p.locator('.project').click()
    await p.getByText('Mes projets en ligne').click()
    await p.getByText('Mes modèles privés', { exact: false }).click()
    await p.getByText('Retirer le modèle').click()
    await p.getByText('Confirmer la suppression').click()
    await expect(p.getByText('Mes modèles privés · 0')).toBeVisible()
  }
  await p.getByLabel('Fermer').click()
  await p.getByRole('button', { name: 'Mage', exact: true }).click()
  expect((await saved(p)).entities.length).toBe(29)
  await p.locator('.project').click()
  await p.getByText('Mes projets en ligne').click()
  await p.locator('.load-project').click()
  await expect.poll(async () => (await saved(p)).entities.length).toBe(28)
  await p.getByTitle('Galerie de jeux').click()
  await p.getByRole('button', { name: 'Publier', exact: true }).click()
  await p.getByLabel('Description', { exact: true }).fill('Une aventure à deux')
  await p.getByRole('dialog').getByRole('combobox', { name: 'Visibilité' }).selectOption('public')
  await p.getByText('Publier cette version').click()
  await expect(p.getByText('Jouer en ligne')).toBeVisible()
  await p.screenshot({ path: 'test-results/gallery.png' })
  await p.getByText('Jouer en ligne').click()
  await p.getByText('Créer une salle').click()
  await expect(p.getByText('Salle privée · 1/2')).toBeVisible({ timeout: 9000 })
  await p.getByRole('button', { name: 'Quitter la salle', exact: true }).click()
  await expect(p.locator('.project-panel')).toHaveCount(0)
})

test('tablet layout and drag an asset onto the scene', async ({ page: p }) => {
  await p.setViewportSize({ width: 1024, height: 768 })
  await openStudio(p)
  await p.waitForTimeout(1300)
  await p.screenshot({ path: 'test-results/tablet.png' })
  await p
    .getByRole('button', { name: 'Pion', exact: true })
    .dragTo(p.locator('canvas'), { targetPosition: { x: 195, y: 250 } })
  await expect.poll(async () => (await saved(p))?.entities.length).toBe(29)
  const d = await saved(p)
  expect(d.entities.at(-1).components.Mesh.kind).toBe('pawn')
})
test('portable HTML runs all four examples without a server', async ({ page: p }) => {
  const { pathToFileURL } = await import('node:url')
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  const external: string[] = []
  p.on('request', (r) => {
    if (/^https?:/.test(r.url())) external.push(r.url())
  })
  await p.goto(pathToFileURL(process.cwd() + '/apps/web/portable/index.html').href)
  await expect(p.locator('canvas')).toBeVisible()
  await p.locator('.workshop-nav select').selectOption('fr')
  for (const name of ['Crystal Path', 'Kingdom Tiles', 'Arcane Deck', 'Les Veilleurs d’Éther']) {
    await p.locator('.project').click()
    await p.getByText('Jeux de démonstration').click()
    await p.getByText(name + ' · 2 joueurs').click()
    await p.getByRole('button', { name: 'Tester', exact: true }).click()
    if (name === 'Crystal Path') {
      await p.getByText('Lancer D6', { exact: false }).click()
      await expect(p.locator('.banner')).toContainText('D6 →')
      await p.waitForTimeout(1600)
    } else if (name === 'Kingdom Tiles') {
      await expect(p.getByText(/Sélectionnez un jeton neutre/)).toBeVisible()
    } else if (name === 'Les Veilleurs d’Éther') {
      await expect(p.getByText('Aurore joue')).toBeVisible()
      await p.getByText('Terminer le tour').click()
      await expect(p.getByText('Braise joue')).toBeVisible()
    } else {
      await p.getByText('Piocher · 9').click()
      await expect(p.getByText('Piocher · 8')).toBeVisible()
    }
    await p.screenshot({ path: 'test-results/' + name.split(' ')[0] + '.png' })
    await p.getByText('Quitter le test').click()
  }
  expect(errors).toEqual([])
  expect(external).toEqual([])
})

test('orthographic box selection and a custom playable path', async ({ page: p }) => {
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  const btn = (name: string) => p.getByRole('button', { name, exact: true })
  await openStudio(p)
  await btn('Mode expert').click()
  await btn('Nouveau plateau').click()
  await btn('Créer le plateau').click()
  await btn('Mage').click()
  await btn('Chevalier').click()
  await btn('Perspective').click()
  await btn('Dessus').click()
  await p.waitForTimeout(900)
  const c = p.locator('canvas'),
    box = (await c.boundingBox())!,
    x = box.x + box.width / 2,
    y = box.y + box.height / 2
  await p.mouse.move(x - 220, y - 175)
  await p.mouse.down()
  await p.mouse.move(x + 220, y + 175, { steps: 5 })
  await expect(p.locator('.marquee')).toBeVisible()
  await p.mouse.up()
  await expect(p.getByText('2 objets sélectionnés')).toBeVisible()
  await p.keyboard.press('Delete')
  await p.getByTitle('Tracer un parcours · P').click()
  await p.mouse.click(x - 160, y - 40)
  await p.mouse.click(x - 80, y - 40)
  await p.getByLabel('Bonus 2').fill('8')
  await p.getByLabel('Bonus 2').press('Enter')
  await btn('Configurer la course').click()
  await expect.poll(async () => (await saved(p)).rules.nodes.length).toEqual(4)
  await p.screenshot({ path: 'test-results/path.png' })
  await btn('Tester').click()
  await p.getByText('Lancer D6', { exact: false }).click()
  await expect(p.getByText('8 pts', { exact: true })).toBeVisible()
  expect(errors).toEqual([])
})

import { sampleModel } from './sample'
test('a local GLB and PNG survive reload with no external asset requests', async ({ page: p }) => {
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  await openStudio(p)
  await p
    .getByLabel('Fichier 3D')
    .setInputFiles({ name: 'Fanion.glb', mimeType: 'model/gltf-binary', buffer: sampleModel().glb })
  await expect
    .poll(async () => (await saved(p)).entities.at(-1).components.Mesh.triangles?.length)
    .toBe(9)
  const png = await p.locator('.brand svg').screenshot()
  await p
    .getByLabel('Fichier de texture')
    .setInputFiles({ name: 'Logo.png', mimeType: 'image/png', buffer: png })
  await expect
    .poll(async () => (await saved(p)).entities.at(-1).components.Mesh.texture?.length)
    .toBe(87384)
  await p.getByText('Mode expert').click()
  await p.reload()
  await expect(p.getByText('Fanion', { exact: true })).toBeVisible()
  await p.waitForTimeout(600)
  await p.screenshot({ path: 'test-results/texture.png' })
  expect(errors).toEqual([])
})

test('local physics pauses and replays without changing the project', async ({ page: p }) => {
  await openStudio(p)
  await p.getByText('Mode expert').click()
  await p.getByRole('button', { name: 'Nouveau plateau', exact: true }).click()
  await p.getByText('Créer le plateau', { exact: true }).last().click()
  await p.getByRole('button', { name: 'Pion', exact: true }).click()
  await p.getByLabel('Position Y').fill('4')
  await p.getByLabel('Position Y').press('Enter')
  await p.getByRole('button', { name: 'Physique locale' }).click()
  await p.getByLabel('Corps physique').click()
  const before = await saved(p)
  await p.getByText('Tester', { exact: true }).click()
  await p.getByText('Simuler la physique').click()
  await p.getByText('Rejouer', { exact: true }).click({ timeout: 15000 })
  await p.getByText('Pause', { exact: true }).click()
  await p.getByText('Avancer d’une image').click()
  await p.getByText('Annuler la simulation').click()
  await p.getByText('Quitter le test').click()
  expect(await saved(p)).toEqual(before)
})

test('a command batch is reversible, CSV joins the deck and turns replay', async ({ page: p }) => {
  await openStudio(p)
  await p.locator('.project').click()
  await p.getByText('Commandes du projet', { exact: true }).click()
  await p.getByText('Vérifier les commandes').click()
  await p.getByText('Appliquer le lot').click()
  expect((await saved(p)).entities.at(-1).id).toBe('tour')
  await p.keyboard.press('Control+z')
  expect((await saved(p)).entities.length).toBe(28)
  await p.getByRole('button', { name: 'Paquet', exact: true }).click()
  await p.getByLabel('Importer des cartes').setInputFiles({
    name: 'Test.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('name,cost,power,effect\nEau,0,1,gain'),
  })
  await expect(p.getByText('Paquet · 7')).toBeVisible()
  await p.getByText('Tester', { exact: true }).click()
  await p.getByText('Terminer le tour').click()
  await p.getByText('Scénario de test').click()
  await p.getByText('Action précédente').click()
  await expect(p.getByText('Joueur 1 joue')).toBeVisible()
  await p.getByText('Action suivante').click()
  await expect(p.getByText('Joueur 2 joue')).toBeVisible()
})

test('English studio keeps user content and can switch back', async ({ page: p }) => {
  await openStudio(p)
  await p.locator('.project').click()
  await p.getByRole('button', { name: 'English' }).click()
  await expect(p.getByRole('button', { name: 'Test', exact: true })).toBeVisible({ timeout: 10000 })
  await expect(p.locator('html')).toHaveAttribute('lang', 'en')
  await expect(p.locator('.project')).toContainText('Les Îles d’Astral')
  await p.getByRole('button', { name: 'Knight', exact: true }).click()
  await expect.poll(async () => (await saved(p))?.entities.length).toBe(29)
  await p.screenshot({ path: 'test-results/english.png' })
  await p.locator('.project').click()
  await p.getByRole('button', { name: 'Français' }).click()
  await expect(p.getByText('Tester', { exact: true })).toBeVisible({ timeout: 10000 })
})

test('touch tablet adds and moves a piece with one finger', async ({ browser }) => {
  const p = await browser.newPage({ viewport: { width: 1024, height: 768 }, hasTouch: true })
  try {
    await openStudio(p)
    await p.getByText('Créer un jeu', { exact: true }).tap()
    await p.locator('.template.blank .pick').tap()
    await p.getByLabel('Type de grille').last().selectOption('square')
    await p.getByRole('button', { name: 'Créer mon jeu' }).tap()
    await p.getByRole('button', { name: 'Mage', exact: true }).tap()
    const before = await saved(p)
    await p.waitForTimeout(850)
    const box = (await p.locator('canvas').boundingBox())!
    const x = box.x + box.width / 2 - 14,
      y = box.y + box.height / 2 - 34
    const cdp = await p.context().newCDPSession(p)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
    for (let i = 1; i <= 5; i++)
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: x + 20 * i, y }],
      })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect
      .poll(async () => (await saved(p)).entities[0].components.Transform.position)
      .not.toEqual(before.entities[0].components.Transform.position)
  } finally {
    await p.close()
  }
})

test('find and place new miniatures in both categories', async ({ page: p }) => {
  await openStudio(p)
  const category = p.locator('.library select')
  const search = p.locator('.library input[type=search]')
  const tiles = p.locator('.asset')
  await category.selectOption('Figurines')
  const namesFor = (group: string) =>
    kinds
      .filter((k) => assets[k][2] === group)
      .map((k) => assets[k][0])
      .sort()
  await expect
    .poll(async () => (await tiles.locator('span').allTextContents()).sort())
    .toEqual(namesFor('Figurines'))
  for (const squad of ['azur', 'cendre']) {
    await search.fill(squad)
    await expect(tiles).toHaveCount(6)
  }
  for (const [group, query, kind] of [
    ['Figurines', 'samourai', 'samurai'],
    ['Figurines', 'paladin', 'azurePaladin'],
    ['Figurines', 'behemoth', 'ashJuggernaut'],
    ['Créatures', 'araignee', 'spider'],
  ] as const) {
    await category.selectOption(group)
    if (group === 'Créatures')
      await expect
        .poll(async () => (await tiles.locator('span').allTextContents()).sort())
        .toEqual(namesFor(group))
    await search.fill(query)
    await expect(tiles).toHaveCount(1)
    await expect(tiles.locator('img')).toHaveAttribute('src', /^data:image\/png/)
    await tiles.click()
    await expect.poll(async () => (await saved(p)).entities.at(-1).components.Mesh.kind).toBe(kind)
  }
  await p.reload()
  await expect(p.locator('canvas')).toBeVisible()
  const pieces = (await saved(p)).entities.slice(-4)
  expect(
    pieces.map((e: { components: { Mesh: { kind: string } } }) => e.components.Mesh.kind),
  ).toEqual(['samurai', 'azurePaladin', 'ashJuggernaut', 'spider'])
})

test('starter makes a playable game and lets a beginner browse and recolour Blender pieces', async ({
  page: p,
}) => {
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  await openStudio(p)
  await p.getByText('Créer un jeu', { exact: true }).click()
  await p.locator('.template.battle .pick').click()
  await p.getByLabel('Nom du jeu').fill('Astre')
  await p.getByLabel('Points de victoire').selectOption('0')
  await p.getByLabel('Joueur 1', { exact: true }).fill('Nova')
  await p.getByText('Créer mon jeu').click()
  await expect(p.locator('.project')).toHaveText('Astre')
  const draft = await saved(p)
  expect(draft.players[0].name).toBe('Nova')
  expect(draft.rules.nodes.find((n: { source: string }) => n.source === 'points').value).toBe(3)
  await p.locator('.catalog').click()
  await expect(p.locator('.asset')).toHaveCount(173)
  await p.locator('.library input[type=search]').fill('chene')
  await p.locator('.asset').click()
  await p.getByRole('button', { name: '#e44b50' }).click()
  const downloading = p.waitForEvent('download')
  await p.getByText('Exporter en GLB').click()
  const file = await downloading
  expect(file.suggestedFilename()).toBe('oak.glb')
  const { readFileSync } = await import('node:fs')
  const { triangles } = await import('../packages/asset-library/src/imports')
  const data = readFileSync(await file.path())
  expect(triangles(Uint8Array.from(data).buffer).length).toBeGreaterThan(300)
  await file.saveAs('test-results/oak.glb')
  const oak = (await saved(p)).entities.at(-1)
  expect(oak.components.Mesh).toMatchObject({ kind: 'oak', color: '#e44b50' })
  await p.getByText('Tester', { exact: true }).click()
  await expect(p.getByText('Nova joue')).toBeVisible()
  await p.getByText('Quitter le test').click()
  await p.reload()
  expect((await saved(p)).entities.at(-1)).toEqual(oak)
  expect(errors).toEqual([])
})

test('a demo leaves the draft untouched and syncs movement, pulses and turns with the game panel', async ({
  page: p,
}) => {
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.stack ?? e.message))
  await openStudio(p)
  await p.getByRole('button', { name: 'Renard', exact: true }).click()
  const draft = await saved(p)
  await p.getByText('Démos', { exact: true }).click()
  await p.locator('.template.battle .pick').click()
  await expect(p.getByText('Aurore joue')).toBeVisible()
  await p.getByText('Perspective', { exact: true }).click()
  await p.getByText('Dessus', { exact: true }).click()
  await p.waitForTimeout(900)
  const canvas = p.locator('canvas'),
    box = (await canvas.boundingBox())!
  await p.screenshot({ path: 'test-results/skirmish.png' })
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2
  const step = box.height / 7 / 1.2
  // Exercise a first frame timestamp that is earlier than the input event.
  await p.evaluate(() => {
    const schedule = window.requestAnimationFrame.bind(window)
    const until = performance.now() + 250
    window.requestAnimationFrame = (fn) => schedule((time) => fn(time < until ? time - 50 : time))
  })
  await p.mouse.click(x, y - 2 * step)
  await expect(p.locator('.banner')).toContainText('Déplacement')
  await expect(p.locator('.squad')).toContainText('1 / 2')
  await p.getByText('Terminer le tour').click()
  await expect(p.getByText('Braise joue')).toBeVisible()
  await expect(p.locator('.scores')).toContainText('1 pt')
  await p.mouse.click(x + step, y - 2 * step)
  await p.getByText('Impulsion · Zéphyr').click({ timeout: 5000 })
  await expect(p.locator('.banner')).toContainText('D6 →')
  await expect(p.locator('.squad')).toContainText('0 / 2')
  await p.getByText('Animations activées').click()
  await p.getByText('Quitter le test').click()
  expect(await saved(p)).toEqual(draft)
  await expect(p.locator('.project')).toHaveText(draft.metadata.name)
  expect(errors).toEqual([])
})
