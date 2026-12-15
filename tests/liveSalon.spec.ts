import { test, expect, type Page } from '@playwright/test'
import { parseProject } from '../packages/game-schema/src'
import arcane from '../apps/web/src/examples/arcane.json' with { type: 'json' }
import { Client, type Room } from 'colyseus.js'
import { tablePlayers, until } from './tablePlayers'

const endpoint =
  process.env.BOARDFORGE_TLS_TEST === '1' ? 'wss://127.0.0.1:8443/rooms' : 'ws://127.0.0.1:2567'
test.use({ contextOptions: { reducedMotion: 'reduce' } })
test('one salon, one canvas and one consented YouTube frame through different games', async ({
  page: p,
}) => {
  test.setTimeout(420000)
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  // Verify the lifetime of our real projection document without contacting YouTube in CI.
  await p.route('https://www.youtube.com/**', (route) => route.abort())
  await p.addInitScript(() =>
    localStorage.setItem('boardforge.avatar', JSON.stringify({ animal: 'girl', name: 'Mira' })),
  )
  await p.goto('/')
  await p.getByText('Créer un salon').click()
  await p.getByLabel('Nom du salon').fill('Partie musicale')
  await p.getByText('Ouvrir le salon').click()
  const id = await p.locator('.salon-tools code').innerText()
  const guest = await new Client(endpoint).joinById(id, {
    profile: { animal: 'boy', name: 'Elio' },
  })
  guest.onMessage('*', () => {})
  try {
    await p.getByLabel('Musique et vidéo').click()
    await p.getByLabel('Lien vidéo').fill('https://youtu.be/M7lc1UVf-VE')
    await p.getByRole('button', { name: 'Projeter', exact: true }).click()
    await p.getByText('Afficher sur la télé', { exact: true }).click()
    const frame = p.locator('iframe[title="Projection YouTube"]')
    await expect(frame).toBeVisible()
    await expect(
      p.frameLocator('iframe[title="Projection YouTube"]').locator('body'),
    ).toBeAttached()
    const original = await frame.elementHandle()
    const canvas = await p.locator('.hall-stage canvas').elementHandle()
    const epoch = () =>
      frame.evaluate((el) => (el as HTMLIFrameElement).contentWindow!.performance.timeOrigin)
    const mounted = await epoch()
    for (const title of ['Duel des remparts', 'Arcane Deck', 'Échecs']) {
      await p.getByText('Choisir un jeu', { exact: true }).click()
      await p.getByText(title, { exact: true }).click()
      await expect(p.locator('.at-table .felt-title b')).toHaveText(title)
      await expect(p.locator('.at-table')).toHaveAttribute('data-camera', 'table')
      for (const avatar of ['boy', 'girl']) {
        await expect(
          p.locator('.hall-stage .name-tag[data-avatar="' + avatar + '"]'),
        ).toBeInViewport({ ratio: 0.95 })
        await expect(
          p.locator('.felt-scores .mini-face[data-avatar="' + avatar + '"]'),
        ).toBeInViewport()
      }
      await expect(p.locator('.at-table .media-open')).toHaveAttribute('data-live', 'true')
      await expect(frame).toBeInViewport({ ratio: 0.98 })
      expect(await original!.evaluate((el) => el.isConnected)).toBe(true)
      expect(await canvas!.evaluate((el) => el.isConnected)).toBe(true)
      expect(await epoch()).toBe(mounted)
      if (title === 'Duel des remparts') {
        await p.getByRole('button', { name: /Attaquer/ }).click()
        await expect(p.locator('.duel-controls')).toContainText('joue')
      }
      if (title === 'Arcane Deck') {
        await p
          .locator('.project-panel')
          .getByRole('button', { name: /Piocher/ })
          .first()
          .click()
        await expect(p.locator('.card-rack .hand-card')).toHaveCount(4)
        const spell = p.locator('.card-rack .hand-card').first()
        const replacesItself =
          (await spell.locator('.arcane-face').getAttribute('data-spell')) === 'echo'
        await spell.click()
        await expect(p.locator('.project-panel .series-last')).toContainText(/♥|PV|◇/)
        await expect(p.locator('.project-panel .hand-card')).toHaveCount(replacesItself ? 4 : 3)
        await p.keyboard.press('2')
        await expect(p.locator('.at-table')).toHaveAttribute('data-camera', 'close')
        await expect(p.locator('.hall-stage .name-tag')).toHaveCount(2)
        await expect(p.locator('.score-seat[data-self=true] .mini-face')).toBeInViewport()
        await p.keyboard.press('1')
        await expect(p.locator('.at-table')).toHaveAttribute('data-camera', 'table')
      }
      if (title === 'Échecs') await expect(p.locator('[data-cell="52"]')).toBeVisible()
      await p.screenshot({ path: 'test-results/table-' + title.split(' ')[0] + '.png' })
      await p.getByRole('button', { name: 'Retour au salon' }).click()
      await p.getByText('Terminer la partie', { exact: true }).click()
      await expect(p.locator('.salon-tools code')).toHaveText(id)
      expect(await epoch()).toBe(mounted)
    }
    expect(errors).toEqual([])
  } finally {
    await guest.leave()
  }
})

async function rejoinSecondSeat(
  page: Page,
  { a, b, id }: Pick<Awaited<ReturnType<typeof tablePlayers>>, 'a' | 'b' | 'id'>,
) {
  await b.room.leave()
  await until(() => a.view().connected === 1)
  await page.addInitScript(
    ({ id, token, endpoint }) =>
      localStorage.setItem(
        'tableverse.seats.' + endpoint,
        JSON.stringify([{ id, token, name: 'Orion' }]),
      ),
    { id, token: b.token, endpoint },
  )
  await page.goto('/?room=' + id)
  await page.getByRole('button', { name: 'Rejoindre', exact: true }).click()
  await expect(page.locator('.at-table')).toBeVisible()
  await expect(page.locator('.watching .mini-face')).toBeInViewport()
  const people = page.locator('.hall-stage .name-tag')
  await expect(people).toHaveCount(3)
  for (const person of await people.all()) await expect(person).toBeInViewport()
}

test('Arcane Deck keeps both players and the watcher above the private hand on a phone', async ({
  page,
}) => {
  test.setTimeout(130000)
  const rooms: Room[] = []
  try {
    await page.setViewportSize({ width: 390, height: 844 })
    const table = await tablePlayers(endpoint, rooms, parseProject(arcane))
    table.a.room.send('profile', { name: 'Elio', animal: 'boy' })
    await page.addInitScript(() =>
      localStorage.setItem('boardforge.avatar', JSON.stringify({ name: 'Mira', animal: 'girl' })),
    )
    await rejoinSecondSeat(page, table)
    await expect(page.locator('.at-table')).toHaveAttribute('data-camera', 'table')
    const me = page.locator('.hall-stage .name-tag[data-avatar=girl]')
    await expect(me).toHaveText('Vous')
    await expect(page.locator('.hall-stage .name-tag[data-avatar=boy]')).toContainText('Elio')
    await expect(page.locator('.card-rack .hand-card')).toHaveCount(3)
    await expect(page.locator('.project-panel')).toHaveCount(0)
    await expect
      .poll(() =>
        page.locator('.at-table').evaluate((root) => {
          const top = root.querySelector('.felt-scores')!.getBoundingClientRect().bottom
          const bottom = root.querySelector('.hand-actions')!.getBoundingClientRect().top
          const people = Array.from(root.querySelectorAll('.hall-stage .name-tag'), (node) =>
            node.getBoundingClientRect(),
          )
          return people.filter((r) => r.top >= top && r.bottom <= bottom && r.height > 0).length
        }),
      )
      .toBe(3)
    await page.setViewportSize({ width: 844, height: 390 })
    const portraits = page.locator('.felt-scores .mini-face')
    await expect(portraits).toHaveCount(3)
    for (const person of await portraits.all()) {
      await expect(person).toBeVisible()
      await expect(person).toBeInViewport()
    }
  } finally {
    await Promise.allSettled(rooms.filter((r) => r.connection.isOpen).map((r) => r.leave()))
  }
})

test('the black player faces rank eight and plays a legal reply on the same board', async ({
  page,
}) => {
  test.setTimeout(160000)
  const rooms: Room[] = []
  try {
    const { a, b, observer, id } = await tablePlayers(endpoint, rooms, 'chess')
    await rejoinSecondSeat(page, { a, b, id })
    const { revision, match } = a.view().game
    const index = match!.choices.findIndex((m) => m.from === 52 && m.cell === 36)
    expect(index).toBeGreaterThanOrEqual(0)
    a.room.send('intent', { revision, action: { type: 'choose', index } })
    const from = page.locator('[data-cell="12"]')
    await expect(from).toBeVisible({ timeout: 60000 })
    await expect
      .poll(() => from.evaluate((el) => el.getBoundingClientRect().top - window.innerHeight / 2), {
        timeout: 60000,
      })
      .toBeGreaterThan(0)
    await page.screenshot({ path: 'test-results/black.png' })
    await from.click()
    await page.locator('[data-cell="28"]').click()
    await until(() => observer.view().game.revision === revision + 2)
    expect(observer.view().game.match?.tiles[28]).toBe(-1)
  } finally {
    await Promise.all(rooms.filter((r) => r.connection.isOpen).map((r) => r.leave()))
  }
})
