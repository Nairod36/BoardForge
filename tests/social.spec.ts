import { openStudio } from './studio'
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
  await a.addInitScript(() => {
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
  })
  try {
    await Promise.all([openStudio(a, d), openStudio(b)])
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
    await expect(b.getByRole('button', { name: 'Table', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(a.locator('.name-tag')).toHaveCount(2)
    await a.getByRole('button', { name: 'Plateau', exact: true }).click()
    await expect(a.locator('.felt-scores .mini-face')).toHaveCount(2)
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
    await expect(wheel.locator('.emote-choice')).toHaveCount(9)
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
    await openStudio(page)
    await page.getByLabel('Multijoueur').click()
    await page.getByText('Créer une salle').click()
    await page.getByRole('button', { name: 'Plateau', exact: true }).click()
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

test('a spectator watches from the rail, reacts and chats without seeing player messages', async ({
  page: a,
  browser,
}) => {
  const b = await browser.newPage()
  const d = blank()
  d.entities = [entity('pawn')]
  const errors: string[] = []
  for (const p of [a, b]) p.on('pageerror', (e) => errors.push(e.message))
  try {
    await Promise.all([openStudio(a, d), openStudio(b)])
    await a.getByLabel('Multijoueur').click()
    await a.getByText('Créer une salle').click()
    const code = await a.locator('.invitation code').innerText()
    await a.getByRole('button', { name: 'Table', exact: true }).click()
    await a.getByTitle('Discussion').click()
    const input = a.getByLabel('Message…')
    await input.fill('Réservé aux joueurs')
    await input.press('Enter')
    await expect(a.getByRole('log')).toContainText('Réservé aux joueurs')
    await input.fill('Brouillon privé')
    await b.getByLabel('Multijoueur').click()
    await b.getByLabel('Code de salle').fill(code)
    await b.getByText('Observer', { exact: true }).click()
    await expect(b.getByText('Mode spectateur')).toBeVisible()
    await expect(b.getByLabel('Rejoindre le vocal en écoute')).toHaveCount(0)
    const watcher = '.name-tag[data-spectator="true"]'
    await expect(b.locator(watcher)).toBeVisible()
    await b.getByTitle('Mon avatar').click()
    await b.getByLabel('Pseudo de jeu').fill('Lune')
    await b.getByRole('button', { name: 'Appliquer' }).click()
    await expect(a.locator(watcher)).toContainText('Lune')
    await expect(a.locator('.name-tag[data-spectator="false"]')).toHaveCount(1)
    await b.getByRole('button', { name: 'Émotes', exact: true }).click()
    await b.getByRole('button', { name: 'Célébrer' }).click()
    await expect(a.locator(watcher)).toHaveAttribute('data-emote', 'cheer')
    await b
      .locator('main')
      .screenshot({ path: 'test-results/spectator-table.jpg', type: 'jpeg', quality: 80 })
    await b.getByTitle('Discussion').click()
    await expect(b.locator('.chat-channels button')).toHaveCount(1)
    await expect(b.getByRole('log')).not.toContainText('Réservé aux joueurs')
    await b.getByLabel('Message…').fill('Bien joué !')
    await b.getByLabel('Message…').press('Enter')
    const shared = a.locator('.chat-channels button').filter({ hasText: 'Spectateurs' })
    await expect(shared.locator('.unread')).toHaveText('1')
    await shared.click()
    await expect(input).toHaveValue('')
    await expect(a.getByRole('log')).toContainText('Bien joué !')
    await input.fill('Merci !')
    await input.press('Enter')
    await expect(b.getByRole('log')).toContainText('Merci !')
    await a
      .locator('.chat-panel')
      .screenshot({ path: 'test-results/spectator-chat.jpg', type: 'jpeg', quality: 85 })
    await a.locator('.chat-channels button').filter({ hasText: 'Joueurs' }).click()
    await expect(input).toHaveValue('Brouillon privé')
    await expect(a.getByRole('log')).not.toContainText('Bien joué !')
    await b.getByText('Quitter la salle').click()
    await expect(a.locator(watcher)).toHaveCount(0)
    expect(errors).toEqual([])
  } finally {
    await b.close()
  }
})
