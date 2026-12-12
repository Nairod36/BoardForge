import { test, expect } from '@playwright/test'
import { blank, entity } from '../packages/asset-library/src'

test('two players see a live grab, choose views independently and opt into voice', async ({
  page: a,
  browser,
}) => {
  const b = await browser.newPage()
  const d = blank()
  d.entities = [entity('pawn')]
  const errors: string[] = []
  for (const p of [a, b]) p.on('pageerror', (e) => errors.push(e.message))
  // Supply a real audio stream without hardware or OS permission dialogs.
  await a.addInitScript((game) => {
    localStorage.setItem('tableverse.studio.v1', JSON.stringify(game))
    navigator.mediaDevices.getUserMedia = async () => {
      const context = new AudioContext()
      const source = context.createOscillator()
      const sink = context.createMediaStreamDestination()
      source.connect(sink)
      source.start()
      await context.resume()
      Object.assign(window, { testMic: sink.stream.getAudioTracks()[0] })
      return sink.stream
    }
  }, d)
  try {
    await Promise.all([a.goto('/'), b.goto('/')])
    await a.getByLabel('Multijoueur').click()
    await a.getByText('Créer une salle').click()
    const code = await a.locator('.invitation code').innerText()
    await b.getByLabel('Multijoueur').click()
    await b.getByLabel('Code de salle').fill(code)
    await b.getByText('Rejoindre', { exact: true }).click()
    await a.getByText('Salle privée · 2/2').waitFor()
    await a.getByTitle('Mon avatar').click()
    await a.getByRole('button', { name: 'Lapin' }).click()
    await a.getByLabel('Pseudo de jeu').fill('Iris')
    await a.getByRole('button', { name: 'Appliquer' }).click()
    await b.getByRole('button', { name: 'Table', exact: true }).click()
    const avatar = b.locator('.name-tag').filter({ hasText: 'Iris' })
    await expect(avatar).toBeVisible()
    await expect(a.locator('.name-tag')).toHaveCount(0)
    await a.getByTitle('Saluer la table').click()
    await expect(avatar).toContainText('👋')
    await expect(b.locator('.unread')).toHaveText('1')
    const rect = (await a.locator('main canvas').boundingBox())!
    const x = rect.x + rect.width / 2,
      y = rect.y + rect.height / 2 - 10
    await a.mouse.move(x, y)
    await a.mouse.down()
    await a.mouse.move(x + 110, y - 20, { steps: 4 })
    await expect(avatar).toHaveAttribute('data-holding', 'true')
    await a.mouse.up()
    await expect(avatar).toHaveAttribute('data-holding', 'false')
    await expect(b.locator('.banner')).toContainText('Déplacement')
    const micState = () =>
      a.evaluate(() => (window as Window & { testMic?: MediaStreamTrack }).testMic?.readyState)
    for (const p of [a, b]) await p.getByLabel('Rejoindre le vocal en écoute').click()
    expect(await micState()).toBeUndefined()
    await a.getByLabel('Activer le micro').click()
    await expect(avatar).toHaveAttribute('data-speaking', 'true', { timeout: 10000 })
    await b.getByTitle('Couper le son de Iris').click()
    await expect(avatar).toHaveAttribute('data-speaking', 'false')
    await b.getByTitle('Rétablir le son de Iris').click()
    await expect(avatar).toHaveAttribute('data-speaking', 'true')
    await a.getByLabel('Couper le micro').click()
    await expect.poll(micState).toBe('ended')
    await expect(avatar).toHaveAttribute('data-speaking', 'false')
    await b.getByRole('button', { name: 'Plateau', exact: true }).click()
    await expect(b.locator('.name-tag')).toHaveCount(0)
    await a.getByLabel('Activer le micro').click()
    await expect.poll(micState).toBe('live')
    await a.getByText('Quitter la salle').click()
    await expect.poll(micState).toBe('ended')
    await expect(b.getByText('En attente des autres joueurs')).toBeVisible()
    expect(errors).toEqual([])
  } finally {
    await b.close()
  }
})
