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
    // React while sending audio, without posting another chat message.
    await a.getByRole('button', { name: 'Émotes', exact: true }).click()
    const wheel = a.getByRole('dialog', { name: 'Roue des émotes' })
    await expect(wheel.locator('.emote-choice')).toHaveCount(8)
    await wheel.getByRole('button', { name: 'Applaudir' }).hover()
    await wheel.screenshot({ path: 'test-results/emote-desktop.png' })
    await wheel.getByRole('button', { name: 'Applaudir' }).click()
    await expect(avatar).toHaveAttribute('data-emote', 'clap')
    await expect(avatar).toContainText('👏')
    await expect(b.locator('.unread')).toHaveText('1')
    expect(await micState()).toBe('live')
    await expect(avatar.locator('.avatar-emote')).toHaveCount(0)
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

test('emote wheel supports touch and keyboard without intercepting chat', async ({ browser }) => {
  const page = await browser.newPage({
    hasTouch: true,
    viewport: { width: 1024, height: 768 },
    reducedMotion: 'reduce',
  })
  try {
    await page.goto('/')
    await page.getByLabel('Multijoueur').click()
    await page.getByText('Créer une salle').click()
    const trigger = page.getByRole('button', { name: 'Émotes', exact: true })
    const wheel = page.getByRole('dialog', { name: 'Roue des émotes' })
    await expect(trigger).toBeVisible()
    await page.setViewportSize({ width: 390, height: 844 })
    await trigger.tap()
    await expect(wheel).toBeVisible()
    await expect(wheel).toBeInViewport({ ratio: 0.99 })
    for (const button of await wheel.getByRole('button').all()) {
      await button.tap({ trial: true })
    }
    await wheel.screenshot({ path: 'test-results/emote-wheel.png' })
    await wheel.getByRole('button', { name: 'Envoyer un cœur' }).tap()
    await expect(page.locator('.reaction-feed')).toContainText('❤️')
    await expect(trigger).toBeEnabled()
    await page.keyboard.press('e')
    await expect(wheel).toBeVisible()
    await page.keyboard.press('ArrowRight')
    await expect(wheel.locator('.emote-choice:focus')).toHaveCount(1)
    await page.keyboard.press('Escape')
    await expect(wheel).not.toBeVisible()
    await page.keyboard.press('e')
    await wheel.dispatchEvent('keydown', { key: '"', code: 'Digit3', bubbles: true })
    await expect(page.locator('.reaction-feed')).toContainText('😂')
    await expect(trigger).toBeEnabled()
    await page.getByTitle('Discussion').click()
    const input = page.getByLabel('Message…')
    await input.pressSequentially('e123')
    await expect(input).toHaveValue('e123')
    await expect(wheel).not.toBeVisible()
    await expect(page.locator('.unread')).toHaveCount(0)
  } finally {
    await page.close()
  }
})
