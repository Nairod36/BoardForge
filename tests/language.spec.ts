import { test, expect } from '@playwright/test'
import { edition } from '../packages/asset-library/src'
import { openStudio, storedDraft } from './studio'

test.use({ storageState: { cookies: [], origins: [] }, locale: 'fr-FR' })

test('English on first visit, including narrow screens, with a persistent French preference', async ({
  page,
}, info) => {
  test.setTimeout(180000)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/#/games')
  const html = page.locator('html')
  await expect(html).toHaveAttribute('lang', 'en')
  const control = page.getByRole('combobox', { name: 'Language', exact: true })
  await expect(control).toHaveValue('en')
  await expect(page.getByText('Chess', { exact: true })).toBeVisible()
  for (const width of [320, 390, 768, 820, 1280]) {
    await page.setViewportSize({ width, height: 844 })
    await expect(control).toBeInViewport({ ratio: 1 })
    const box = await control.boundingBox()
    expect(box!.width).toBeGreaterThanOrEqual(44)
    expect(
      await control.evaluate((el) => {
        const box = el.getBoundingClientRect()
        return document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2) === el
      }),
    ).toBe(true)
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Classics', exact: true }).click()
  await control.selectOption('fr')
  await expect(html).toHaveAttribute('lang', 'fr')
  await expect(page.getByRole('button', { name: 'Classiques', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.getByText('Échecs', { exact: true })).toBeVisible()
  await page.reload()
  await expect(html).toHaveAttribute('lang', 'fr')
  await page
    .getByRole('combobox', { name: 'Langue', exact: true })
    .selectOption({ label: '日本語' })
  await expect(html).toHaveAttribute('lang', 'ja')
  await expect(page.getByText('チェス', { exact: true })).toBeVisible()
  await page.reload()
  await expect(html).toHaveAttribute('lang', 'ja')
  await expect(page.getByRole('button', { name: '定番', exact: true })).toBeVisible()
  const japanese = page.getByRole('combobox', { name: '言語', exact: true })
  await expect(japanese).toBeInViewport({ ratio: 1 })
  await japanese.selectOption('en')
  await page.reload()
  await expect(control).toHaveValue('en')
  await page.screenshot({ path: info.outputPath('english.png') })
})

test('blocked language storage does not prevent changing language', async ({ page }) => {
  await page.addInitScript(() => {
    for (const method of ['getItem', 'setItem'] as const) {
      const previous = Storage.prototype[method]
      Object.defineProperty(Storage.prototype, method, {
        value: function (this: Storage, ...args: string[]) {
          if (args[0] === 'tableverse.locale') throw new DOMException('Blocked', 'SecurityError')
          return Reflect.apply(previous, this, args)
        },
      })
    }
  })
  await page.goto('/#/social')
  await page.getByRole('combobox', { name: 'Language' }).selectOption('fr')
  await expect(page.getByRole('link', { name: 'Salons', exact: true })).toBeVisible()
  await page.getByRole('combobox', { name: 'Langue' }).selectOption('ja')
  await expect(page.getByRole('link', { name: 'ルーム', exact: true })).toBeVisible()
  await page.getByRole('combobox', { name: '言語' }).selectOption('en')
  await expect(page.getByRole('link', { name: 'Rooms', exact: true })).toBeVisible()
})

test('English studio labels preserve creator text', async ({ page }) => {
  const d = edition('go', 2)
  d.metadata.name = 'Les Îles du Vent'
  await openStudio(page, d)
  await page.getByRole('button', { name: 'Mechanics', exact: true }).click()
  const panel = page.getByRole('dialog', { name: 'Mechanics' })
  await panel.getByText('Go board', { exact: true }).click()
  await panel.getByLabel('Scoring', { exact: true }).selectOption({ label: 'Stones only' })
  await expect
    .poll(async () => JSON.parse((await storedDraft(page))!).settings.variant?.values.scoring)
    .toBe(2)
  expect(JSON.parse((await storedDraft(page))!).metadata.name).toBe('Les Îles du Vent')
})

test('administrator menus and store settings follow the selected language in place', async ({
  page,
}) => {
  const writes: string[] = []
  await page.route('**/api/admin/**', async (route) => {
    const request = route.request()
    if (request.method() !== 'GET') writes.push(request.url())
    const endpoint = new URL(request.url()).pathname.split('/api/admin/')[1]
    const json =
      endpoint === 'me'
        ? { admin: true }
        : endpoint === 'shop/settings'
          ? { enabled: false, payments: false, dailyPoints: 12 }
          : endpoint === 'stats'
            ? {}
            : []
    await route.fulfill({ json })
  })
  await page.goto('/#/admin')
  await expect(page.getByRole('button', { name: 'Overview', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Shop', exact: true }).click()
  await expect(page.getByText('Shop closed', { exact: true })).toBeVisible()
  await page.getByRole('combobox', { name: 'Language' }).selectOption('fr')
  await expect(page.getByText('Boutique fermée', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Vue d’ensemble', exact: true })).toBeVisible()
  expect(writes).toEqual([])
})

test('built-in encounters, terrain and party sheets follow the workshop language without editing the campaign', async ({
  page,
}) => {
  const d = edition('briar', 2)
  d.settings.campaign!.roster[0].name = 'Rose de nuit'
  await openStudio(page, d)
  const select = page.locator('.atlas header select')
  const first = page.locator('.atlas-map button').first()
  await expect(first).toHaveAccessibleName('A1 · Plain')
  const before = await storedDraft(page)
  await page.getByRole('button', { name: 'Story', exact: true }).click()
  await expect(page.getByLabel('Location', { exact: true })).toHaveValue(
    'The Reflectionless Fountain',
  )
  await select.selectOption('fr')
  await expect(page.getByLabel('Lieu', { exact: true })).toHaveValue('La fontaine sans reflet')
  await expect(first).toHaveAccessibleName('A1 · Plaine')
  await page.getByText('Figurines', { exact: true }).click()
  await expect(page.getByLabel('Nom de la figurine')).toHaveValue('Rose de nuit')
  await select.selectOption('en')
  await expect(page.locator('.quest-profile')).toContainText('Rose de nuit')
  await expect(page.locator('.quest-profile')).toContainText('Vigor')
  expect(await storedDraft(page)).toEqual(before)
})
