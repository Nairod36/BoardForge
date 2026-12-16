import { readFileSync } from 'node:fs'
import { test, expect as check } from '@playwright/test'

// Both 3D clients use software rendering on CI. Keep CSS viewport sizes unchanged.
const expect = check.configure({ timeout: 25000 })
test.use({ deviceScaleFactor: 0.75 })

test('two visitors share the screen and watch a live game from another table', async ({
  page: a,
  browser,
}) => {
  test.setTimeout(390000)
  const b = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
    deviceScaleFactor: 0.75,
  })
  const errors: string[] = []
  for (const p of [a, b]) p.on('pageerror', (e) => errors.push(e.message))
  try {
    await a.goto('/')
    await a.getByText('Créer un salon').click()
    await a.getByLabel('Nom du salon').fill('Le ciné-club')
    await a.getByRole('button', { name: /Grand club/ }).click()
    await a.getByRole('button', { name: 'Jardin' }).click()
    await a.getByText('Ouvrir le salon').click()
    await expect(a.locator('.desk-marker')).toHaveCount(3, { timeout: 50000 })
    const code = await a.locator('.salon-tools code').innerText()
    await b.goto('/?room=' + code)
    await b.getByRole('dialog').getByText('Rejoindre', { exact: true }).click()
    await expect(b.locator('.salon-name')).toContainText('Le ciné-club', { timeout: 45000 })
    await a.getByLabel('Modifier le salon').click()
    await a.getByRole('button', { name: 'Néon' }).click()
    await expect(a.getByRole('button', { name: 'Néon' })).toHaveAttribute('aria-pressed', 'true')
    await a.getByText('Appliquer', { exact: true }).click()
    await expect(a.locator('.salon-page')).toHaveAttribute('data-theme', 'neon')
    await expect(b.locator('.salon-page')).toHaveAttribute('data-theme', 'neon')
    await a.getByLabel('Musique et vidéo').click()
    await a.getByText('Café velours').click()
    await b.getByLabel('Musique et vidéo').click()
    await expect(b.locator('.media-panel')).toContainText('Café velours')
    await b.getByText('Activer le son', { exact: true }).click()
    await a.getByText('Pause', { exact: true }).click()
    await expect(b.locator('.media-panel')).toContainText('En pause')
    // Starting the first ambience enables sound for its initiator. The host
    // explicitly mutes it while the visitor keeps listening across the switch.
    await a.getByText('Couper le son', { exact: true }).click()
    await expect(b.locator('.upload-media input')).toHaveAttribute(
      'accept',
      'audio/mpeg,audio/ogg,audio/mp4',
    )
    await b.getByLabel('Lien vidéo').fill('https://youtu.be/M7lc1UVf-VE')
    await b.getByLabel('Titre de la proposition').fill('Clip invité')
    await b.getByRole('button', { name: 'Ajouter', exact: true }).click()
    await expect(a.locator('.salon-queue')).toContainText('Clip invité')
    await expect(b.locator('.salon-queue button')).toHaveCount(0)
    await a.getByLabel('Retirer Clip invité de la file').click()
    await expect(b.locator('.salon-queue li')).toHaveCount(0)
    const clip = process.env.CLUB_TEST_VIDEO
      ? readFileSync(process.env.CLUB_TEST_VIDEO)
      : await recordClip(a)
    await a
      .locator('.upload-media input')
      .setInputFiles({ name: 'test.webm', mimeType: 'video/webm', buffer: Buffer.from(clip) })
    await expect(b.locator('.salon-queue')).toContainText('test')
    await a.locator('.salon-queue').getByText('Suivant').click()
    await expect(b.locator('.now-media')).toContainText('test')
    for (const p of [a, b]) {
      await p.getByRole('dialog').getByLabel('Fermer').click()
      await expect(p.locator('video.wall-screen')).toHaveJSProperty('videoWidth', 128, {
        timeout: 25000,
      })
    }
    // Both viewers are away from the sofa. Image and sound are local choices.
    const hostTV = a.locator('video.wall-screen')
    const guestTV = b.locator('video.wall-screen')
    await expect(hostTV).toBeVisible()
    await expect(guestTV).toBeVisible()
    for (const tv of [hostTV, guestTV]) {
      await expect.poll(() => tv.evaluate((el) => el.clientWidth)).toBeGreaterThan(35)
      await expect(tv).toHaveJSProperty('paused', false)
    }
    await expect(hostTV).toHaveAttribute('data-picture', 'true')
    await expect(guestTV).toHaveAttribute('data-picture', 'true')
    await expect(hostTV).toHaveJSProperty('muted', true)
    await expect(guestTV).toHaveJSProperty('muted', false)
    // Chromium exposes a cumulative count of the audio bytes actually decoded.
    const decoded = () =>
      guestTV.evaluate(
        (el) =>
          (el as HTMLVideoElement & { webkitAudioDecodedByteCount: number })
            .webkitAudioDecodedByteCount,
      )
    const guestVideo = await guestTV.elementHandle()
    await b.getByRole('button', { name: 'Masquer l’image' }).click()
    await expect(guestTV).toHaveAttribute('data-picture', 'false')
    await expect(guestTV).toHaveJSProperty('paused', false)
    await expect(guestTV).toHaveJSProperty('muted', false)
    await expect(hostTV).toHaveAttribute('data-picture', 'true')
    const whileHidden = await decoded()
    await expect.poll(decoded).toBeGreaterThan(whileHidden)
    await b.getByRole('button', { name: 'Afficher l’image' }).click()
    expect(await guestVideo!.evaluate((el) => el.isConnected)).toBe(true)
    await b.getByLabel('Musique et vidéo').click()
    await b.getByText('Masquer l’image').click()
    await expect(guestTV).toHaveAttribute('data-picture', 'false')
    await expect(guestTV).toHaveJSProperty('muted', false)
    await expect(guestTV).toHaveJSProperty('volume', 0.45)
    await expect(hostTV).toHaveJSProperty('muted', true)
    await expect(hostTV).toHaveAttribute('data-picture', 'true')
    await b.getByText('Couper le son', { exact: true }).click()
    await expect(guestTV).toHaveJSProperty('muted', true)
    await b.getByText('Afficher l’image').click()
    await expect(guestTV).toHaveAttribute('data-picture', 'true')
    await b.getByText('Activer le son', { exact: true }).click()
    await b.getByRole('dialog').getByLabel('Fermer').click()
    const before = await hostTV.elementHandle()
    await expect.poll(decoded).toBeGreaterThan(0)
    await a.locator('.desk-marker').first().click()
    await a.locator('.table-list article').first().getByText('Rejoindre').click()
    await a.getByText('Choisir un jeu', { exact: true }).click()
    await a.getByText('Duel des remparts', { exact: true }).click()
    await expect(b.locator('.desk-marker').first()).toHaveAttribute('data-game', 'true', {
      timeout: 40000,
    })
    await expect(b.locator('.desk-marker').first()).toHaveAttribute('data-surface', 'duel')
    expect(await before!.evaluate((el) => el.isConnected)).toBe(true)
    await expect(hostTV).toHaveJSProperty('paused', false)
    await b.getByRole('button', { name: 'Tables du salon' }).click()
    await b.getByText('Observer', { exact: true }).click()
    await expect(b.locator('.at-table')).toBeVisible({ timeout: 50000 })
    await expect(guestTV).toHaveJSProperty('muted', false)
    await expect(guestTV).toHaveJSProperty('paused', false)
    await expect(guestTV).toHaveJSProperty('volume', 0.45)
    await expect(b.locator('.watching [data-self=true] .mini-face')).toBeInViewport()
    for (const page of [a, b])
      await expect(page.locator('.hall-stage .name-tag[data-spectator=true]')).toBeInViewport()
    const atTable = await decoded()
    await expect.poll(decoded, { timeout: 20000 }).toBeGreaterThan(atTable)
    await b.getByLabel('Retour au salon').click({ timeout: 50000 })
    await expect(b.locator('video.wall-screen')).toHaveJSProperty('videoWidth', 128, {
      timeout: 35000,
    })
    await a.getByLabel('Retour au salon').click()
    const confirmation = a.getByRole('dialog', { name: 'Retour au salon' })
    await expect(confirmation).toBeInViewport({ ratio: 1 })
    const finish = confirmation.getByRole('button', { name: 'Terminer la partie' })
    expect(await finish.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
    await finish.click()
    await expect(a.locator('.desk-marker').first()).toHaveAttribute('data-game', 'false', {
      timeout: 50000,
    })
    expect(errors).toEqual([])
  } finally {
    await b.close()
  }
})

test('the lounge player moves and resizes locally without reloading the embed', async ({
  page,
}) => {
  test.setTimeout(120000)
  await page.route('**/cinema.html*', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<body>Video</body>' }),
  )
  await page.goto('/')
  await page.getByText('Créer un salon').click()
  await page.getByLabel('Nom du salon').fill('Cinéma')
  await page.getByText('Ouvrir le salon').click()
  await expect(page.locator('.salon-tools code')).toBeVisible({ timeout: 45000 })
  await page.getByLabel('Musique et vidéo').click()
  await page.getByLabel('Lien vidéo').fill('https://youtu.be/M7lc1UVf-VE')
  await page.getByRole('button', { name: 'Projeter', exact: true }).click()
  await page.getByText('Afficher sur la télé').click()
  const frame = page.locator('iframe.projection-image')
  await expect(frame).toBeVisible()
  const original = await frame.elementHandle()
  const start = (await frame.boundingBox())!
  const move = page.getByRole('button', { name: 'Déplacer l’écran' })
  const handle = (await move.boundingBox())!
  await page.mouse.move(handle.x + 12, handle.y + 12)
  await page.mouse.down()
  await page.mouse.move(handle.x + 92, handle.y + 90, { steps: 5 })
  await page.mouse.up()
  await expect.poll(async () => (await frame.boundingBox())!.x).toBeGreaterThan(start.x + 50)
  await page.getByRole('button', { name: 'Redimensionner l’écran' }).press('ArrowRight')
  await expect.poll(async () => (await frame.boundingBox())!.width).toBeGreaterThan(start.width)
  await page.getByRole('button', { name: 'Réduire le lecteur' }).click()
  await expect(frame).toHaveCSS('width', '240px')
  await expect(frame).toHaveCSS('height', '200px')
  await page.setViewportSize({ width: 390, height: 844 })
  await move.press('ArrowLeft')
  await expect(frame).toBeInViewport({ ratio: 1 })
  await page.getByRole('button', { name: 'Réinitialiser l’écran' }).click()
  await expect(page.locator('.cinema-youtube')).toHaveAttribute('data-floating', 'false')
  expect(await original!.evaluate((el) => el.isConnected)).toBe(true)
})

// Local runs can create a WebM without an external encoder. In CI, use a known
// two-track clip so recording does not compete with two software 3D renderers.
async function recordClip(a: import('@playwright/test').Page) {
  // Include a real soundtrack so a silent video cannot pass the playback check.
  return a.evaluate(async () => {
    const canvas = document.createElement('canvas')
    canvas.width = 128
    canvas.height = 72
    const stream = canvas.captureStream(10)
    const context = new AudioContext()
    const tone = context.createOscillator()
    const gain = context.createGain()
    gain.gain.value = 0.04
    const sound = context.createMediaStreamDestination()
    tone.connect(gain).connect(sound)
    stream.addTrack(sound.stream.getAudioTracks()[0])
    await context.resume()
    tone.start()
    const r = new MediaRecorder(stream, { mimeType: 'video/webm' })
    const blob = new Promise<Blob>((resolve) => (r.ondataavailable = (e) => resolve(e.data)))
    const ctx = canvas.getContext('2d')!
    r.start()
    for (const color of ['red', 'blue', 'green', 'yellow']) {
      ctx.fillStyle = color
      ctx.fillRect(0, 0, 128, 72)
      await new Promise((resolve) => setTimeout(resolve, 160))
    }
    r.stop()
    const data = await blob
    tone.stop()
    stream.getTracks().forEach((t) => t.stop())
    await context.close()
    return Array.from(new Uint8Array(await data.arrayBuffer()))
  })
}
