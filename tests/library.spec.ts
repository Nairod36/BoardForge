import { openStudio, storedDraft } from './studio'
import { test, expect, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { triangles } from '../packages/asset-library/src/imports'
async function last(p: Page) {
  return JSON.parse((await storedDraft(p)) ?? '{"entities":[]}').entities.at(-1)
}
test('browse, favorite, insert, persist and export a library mesh', async ({ page: p }) => {
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  const requests: string[] = []
  p.on('request', (r) => requests.push(r.url()))
  await openStudio(p)
  const open = p.getByRole('button', { name: 'Bibliothèques 3D', exact: true })
  await open.click()
  const dialog = p.getByRole('dialog')
  await expect(dialog.locator('.kit-place img').first()).toBeVisible()
  await expect(dialog.locator('.kit-place')).toHaveCount(33)
  expect(requests.some((url) => url.includes('/assets/food-'))).toBe(false)
  await p.screenshot({ path: 'test-results/kits.png' })
  const search = dialog.getByPlaceholder('Rechercher dans toutes les collections…')
  await search.fill('canape')
  await expect(dialog.locator('.kit-place img').first()).toBeVisible()
  await search.fill('car taxi')
  await expect(dialog.locator('.kit-place')).toBeEnabled()
  await dialog.locator('.kit-like').click()
  await dialog.getByText('Favoris').click()
  await expect(dialog.locator('.kit-place')).toHaveCount(1)
  await dialog.locator('.kit-place').click()
  await expect(p.locator('.identity img')).toBeVisible()
  await expect.poll(async () => (await last(p))?.components.Mesh.kit).toBe('town:car_taxi')
  expect((await last(p)).components.Mesh.triangles).toBeUndefined()
  const downloading = p.waitForEvent('download')
  await p.getByText('Exporter en GLB').click()
  const download = await downloading
  expect(download.suggestedFilename()).toBe('town-car_taxi.glb')
  expect(
    triangles(Uint8Array.from(readFileSync(await download.path())).buffer).length,
  ).toBeGreaterThan(300)
  await p.screenshot({ path: 'test-results/placed.png' })
  await p.keyboard.press('Control+z')
  expect((await last(p)).components.Mesh.kit).toBeUndefined()
  await p.keyboard.press('Control+Shift+z')
  await p.reload()
  await expect(p.locator('canvas')).toBeVisible()
  expect((await last(p)).components.Mesh.kit).toBe('town:car_taxi')
  await p.setViewportSize({ width: 820, height: 900 })
  await open.click()
  await dialog.getByText('Favoris').click()
  await expect(dialog.locator('.kit-place img')).toBeVisible()
  await dialog.getByText('Moyen Âge').click()
  await expect(dialog.locator('.kit-place img').first()).toBeVisible()
  await p.screenshot({ path: 'test-results/kits-tablet.png' })
  await dialog.getByText('Autres sources').click()
  await expect(dialog.locator('.kit-portals a')).toHaveCount(6)
  await p.screenshot({ path: 'test-results/sources.png' })
  await dialog.getByLabel('Lien brut GitHub').fill('https://example.com/file.obj')
  await dialog.getByText('Importer le lien').click()
  await expect(dialog.getByRole('alert')).toBeVisible()
  expect(requests.some((url) => url.includes('example.com'))).toBe(false)
  const file = 'https://raw.githubusercontent.com/test/example/main/House.obj'
  await p.route(file, (r) =>
    r.fulfill({
      body: 'v 0 0 0\nv 0 1 0\nv 1 1 0\nf 1 2 3',
      headers: { 'Access-Control-Allow-Origin': '*' },
    }),
  )
  await dialog.getByLabel('Lien brut GitHub').fill(file)
  await dialog.getByText('Importer le lien').click()
  await expect.poll(async () => (await last(p))?.name).toBe('House')
  expect((await last(p)).components.Mesh.triangles).toHaveLength(9)
  expect(errors).toEqual([])
})
test('place the new Blender pieces by category in creation and expert modes', async ({
  page: p,
}) => {
  await openStudio(p)
  const select = p.locator('.dock select')
  await p.locator('.catalog').click()
  await select.selectOption('Océan')
  await expect(p.locator('.asset img')).toHaveCount(6)
  await p.screenshot({ path: 'test-results/ocean.png' })
  await expect(p.locator('.asset')).toHaveCount(6)
  await p.locator('.asset').getByText('Poulpe').click()
  await expect.poll(async () => (await last(p))?.components.Mesh.kind).toBe('octopus')
  await p.getByRole('button', { name: 'Mode expert' }).click()
  await select.selectOption('Cosmos')
  await p.locator('.asset').getByText('Fusée').click()
  await expect.poll(async () => (await last(p))?.components.Mesh.kind).toBe('rocket')
  await p.getByRole('button', { name: 'Bibliothèques 3D' }).click()
  await expect(p.getByRole('dialog').locator('.kit-place img').first()).toBeVisible()
})

test('the portable edition places a model with networking disabled', async ({
  page: p,
  context,
}) => {
  const { pathToFileURL } = await import('node:url')
  await context.setOffline(true)
  await p.goto(pathToFileURL(process.cwd() + '/apps/web/portable/index.html').href)
  // A local file has no access to the test server's French language preference.
  await expect(p.locator('.workshop-nav select')).toHaveValue('en')
  await p.getByRole('button', { name: '3D libraries', exact: true }).click()
  const dialog = p.getByRole('dialog')
  await dialog.getByText('Space base').click()
  await dialog.locator('.kit-place').first().click()
  await expect(p.locator('.identity img')).toBeVisible()
  expect((await last(p)).components.Mesh.kit).toBe('orbit:spacetruck')
})
