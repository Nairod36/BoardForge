import { test, expect } from '@playwright/test'
import { openStudio, storedDraft } from './studio'
import { blank } from '../packages/asset-library/src'
import { attachBooks } from '../packages/editor/src/workshop'
test('shape a blank grid with a block and a free stroke without turning on books', async ({
  page,
}, info) => {
  await openStudio(page, blank())
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  const d = async () => JSON.parse((await storedDraft(page))!)
  await btn('Relief').click()
  await expect(btn('Colline')).toBeDisabled()
  await page.screenshot({ path: info.outputPath('terrain.png') })
  const box = (await page.locator('main canvas').first().boundingBox())!
  async function drag(a: number, b: number, c: number, f: number) {
    await page.mouse.move(box.x + a * box.width, box.y + b * box.height)
    await page.mouse.down()
    await page.mouse.move(box.x + c * box.width, box.y + f * box.height, { steps: 5 })
    await page.mouse.up()
  }
  await drag(0.4, 0.46, 0.57, 0.56)
  await btn('Monter').click()
  await expect.poll(async () => Object.keys((await d()).board.terrain).length).toBeGreaterThan(1)
  await btn('Abaisser').click()
  await expect
    .poll(async () => Object.values((await d()).board.terrain).every((c: any) => c.height === 0))
    .toBe(true)
  await page.getByRole('button', { name: /^Incliner/ }).click()
  await expect
    .poll(async () =>
      Object.values((await d()).board.terrain).some(
        (c: any) => c.slope?.angle > 0 && c.slope.split === 'foot' && c.height === 0,
      ),
    )
    .toBe(true)
  await btn('Tester avec une bille').click()
  for (const [label, split] of [
    ['Bas de pente', 'foot'],
    ['Haut de pente', 'crest'],
  ]) {
    await btn(label).click()
    await expect
      .poll(async () =>
        Object.values((await d()).board.terrain).some((c: any) => c.slope?.split === split),
      )
      .toBe(true)
  }
  await btn('Aplanir').click()
  await btn('Désélectionner').click()
  await btn('Zone libre').click()
  await drag(0.37, 0.5, 0.5, 0.5)
  await drag(0.5, 0.5, 0.55, 0.43)
  const summit = page.getByRole('slider', { name: 'Hauteur du sommet' })
  await summit.press('End')
  await expect(summit).toHaveValue('3')
  await page.getByLabel('Hauteur', { exact: true }).fill('2')
  await page.getByLabel('Rayon', { exact: true }).fill('6')
  await page.getByLabel('Rayon', { exact: true }).press('Enter')
  await expect(summit).toHaveValue('2')
  await expect(page.locator('.terrain-controls output')).toHaveText('0,333 / case')
  await expect(page.getByRole('spinbutton', { name: 'Pente' })).toHaveCount(0)
  await btn('Colline').click()
  await expect
    .poll(
      async () => new Set(Object.values((await d()).board.terrain).map((c: any) => c.height)).size,
    )
    .toBeGreaterThan(1)
  expect((await d()).settings.astra).toBeUndefined()
  await btn('Désélectionner').click()
  const add = page.getByRole('button', { name: /^Ajouter la piste/ })
  await add.click()
  await expect.poll(async () => (await d()).board.tracks?.[0]?.kind).toBe('loop')
  await btn('Grand huit').click()
  await btn('Remplacer').click()
  await expect.poll(async () => (await d()).board.tracks?.[0]?.kind).toBe('eight')
  await btn('Retirer').click()
  await expect.poll(async () => (await d()).board.tracks).toEqual([])
  await btn('Objets 3D').click()
  await expect(btn('Mage')).toBeVisible()
})
test('drag a visible wall handle, preview two generation seeds and retouch', async ({
  page,
}, info) => {
  test.setTimeout(140000)
  await openStudio(page, attachBooks(blank(), 'skirmish'))
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  const d = async () => JSON.parse((await storedDraft(page))!)
  await btn('Armées').click()
  await btn('Décors').click()
  await btn('Rempart').click()
  await expect(btn('Répéter')).toHaveAttribute('aria-pressed', 'true')
  await btn('Perspective').click()
  await btn('Dessus').click()
  const canvas = page.locator('canvas[data-scene-ready="top"]')
  await expect(canvas).toBeVisible()
  const box = (await canvas.boundingBox())!
  await page.mouse.move(box.x + box.width * 0.38, box.y + box.height * 0.55)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * 0.54, box.y + box.height * 0.55, { steps: 4 })
  await page.mouse.up()
  await expect.poll(async () => (await d()).entities.length).toBeGreaterThan(0)
  await btn('Étirer').click()
  const handle = btn('Étirer le segment · 2')
  await expect(handle).toBeVisible()
  await page.screenshot({ path: info.outputPath('handles.png') })
  const h = (await handle.boundingBox())!
  const before = await d()
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2)
  await page.mouse.down()
  await page.mouse.move(h.x + 105, h.y + h.height / 2, { steps: 5 })
  await page.mouse.up()
  await expect
    .poll(async () => (await d()).entities.at(-1).components.Astra.span)
    .toBeGreaterThan(1)
  expect((await d()).entities.length).toBe(before.entities.length)
  await page.getByLabel('Ce modèle peut servir de support').check()
  const base = (await d()).entities.at(-1)
  const left = (await btn('Étirer le segment · 1').boundingBox())!
  const right = (await handle.boundingBox())!
  await btn('Sapin').click()
  await page.getByLabel('Empiler', { exact: true }).check()
  await page.mouse.click((left.x + right.x + left.width) / 2, (left.y + right.y + left.height) / 2)
  await expect.poll(async () => (await d()).entities.at(-1).components.Astra.support).toBe(base.id)
  expect((await d()).entities.at(-1).components.Transform.position[1]).toBeGreaterThan(
    base.components.Transform.position[1],
  )
  await btn('Construire').click()
  await btn('Générer').click()
  await expect(page.getByLabel('Distance min. (cases)')).toBeVisible()
  const configured = await d()
  await btn('Aperçu').click()
  await btn('Relancer').click()
  await btn('Relancer').click()
  await expect(page.locator('.object-tools').getByLabel('Graine')).toHaveValue(
    String(configured.settings.seed + 2),
  )
  expect(await d()).toEqual(configured)
  await page.screenshot({ path: info.outputPath('generator.png') })
  await btn('Appliquer').click()
  await expect(btn('Objets 3D')).toHaveAttribute('aria-pressed', 'true')
  await expect
    .poll(async () => (await d()).entities.length)
    .toBeGreaterThan(configured.entities.length)
  expect(
    (await d()).entities.find((q: { id: string }) => q.id === configured.entities.at(-1).id)
      .components.Astra.support,
  ).toBe(base.id)
})
test('shape a blank grid with editable 3D terrain and rotate a solid on the table', async ({
  page,
}) => {
  test.setTimeout(140000)
  await openStudio(page, blank())
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const saved = async () => JSON.parse((await storedDraft(page))!).board.tracks?.[0]
  await button('Relief').click()
  await button('Rectangle').click()
  await expect.poll(async () => (await saved())?.kind).toBe('area')
  await button('Bois').click()
  await expect.poll(async () => (await saved())?.texture).toBe('wood')
  const handle = page.locator('main .segment-handle[data-grip="↻"]')
  await expect(handle).toBeVisible()
  const box = (await handle.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + 85, box.y + 35, { steps: 6 })
  await page.mouse.up()
  await expect.poll(async () => (await saved())?.direction).toBeGreaterThan(0)
  await button('Sommets').click()
  await button('＋ Insérer').click()
  await expect.poll(async () => (await saved())?.points.length).toBe(5)
  await button('Hauteurs').click()
  const height = page.getByRole('spinbutton', { name: 'Y', exact: true })
  await height.fill('1.25')
  await height.press('Enter')
  await expect.poll(async () => (await saved())?.points[1][1]).toBeCloseTo(0.93)
})

test('shape a blank grid with imported terrain images and a portable material', async ({
  page,
}) => {
  test.setTimeout(140000)
  await openStudio(page, blank())
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  const saved = async () => JSON.parse((await storedDraft(page))!).board.tracks?.[0]
  await btn('Relief').click()
  await btn('Rectangle').click()
  const input = page.getByLabel('Importer une matière', { exact: true })
  const pixel = await page.evaluate(() => {
    const c = document.createElement('canvas')
    c.height = c.width = 8
    const ctx = c.getContext('2d')!
    ctx.fillStyle = '#ce8136'
    ctx.fillRect(0, 0, 8, 8)
    return c.toDataURL().split(',')[1]
  })
  const image = { name: 'stone.png', mimeType: 'image/png', buffer: Buffer.from(pixel, 'base64') }
  await input.setInputFiles(image)
  await expect.poll(async () => (await saved())?.finish?.albedo?.length).toBe(262144)
  await input.setInputFiles([
    {
      name: 'stone.mtl',
      mimeType: 'text/plain',
      buffer: Buffer.from('newmtl Granite\nmap_Kd stone.png\nPm 0.25\nPr 0.65'),
    },
    image,
  ])
  await expect.poll(async () => (await saved())?.finish?.name).toBe('Granite')
  const t = await saved()
  expect(t.finish.metalness).toBe(0.25)
  expect(t.finish.roughness).toBe(0.65)
  await btn('Bois').click()
  await expect.poll(async () => (await saved())?.finish).toBeUndefined()
  await input.setInputFiles({
    name: 'stone.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ finish: t.finish, tint: t.tint, repeat: 2 })),
  })
  await expect.poll(async () => (await saved())?.repeat).toBe(2)
  expect((await saved()).finish.albedo).toEqual(t.finish.albedo)
})

test('shape a blank grid with isolated undo and redo for terrain edits and unfinished strokes', async ({
  page,
}) => {
  test.setTimeout(140000)
  await openStudio(page, blank())
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  const saved = async () => JSON.parse((await storedDraft(page))!)
  await btn('Mage').click()
  await expect.poll(async () => (await saved()).entities.length).toBeGreaterThan(0)
  const count = (await saved()).entities.length
  await btn('Relief').click()
  await page.keyboard.press('Control+z')
  await btn('Rectangle').click()
  await btn('Bois').click()
  await expect.poll(async () => (await saved()).board.tracks?.[0]?.texture).toBe('wood')
  await page.keyboard.press('Control+z')
  await expect.poll(async () => (await saved()).board.tracks?.[0]?.texture).toBe('grass')
  await page.keyboard.press('Meta+Shift+z')
  await expect.poll(async () => (await saved()).board.tracks?.[0]?.texture).toBe('wood')
  await btn('＋ Chemin').click()
  const box = (await page.locator('main canvas').first().boundingBox())!
  await page.mouse.move(box.x + box.width * 0.35, box.y + box.height * 0.5)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.5, { steps: 8 })
  await page.mouse.up()
  await expect(btn('Créer le terrain')).toBeEnabled()
  await page.keyboard.press('Meta+z')
  await expect(btn('Créer le terrain')).toBeDisabled()
  await page.keyboard.press('Control+z')
  await page.keyboard.press('Control+y')
  await expect(btn('Créer le terrain')).toBeEnabled()
  await btn('Créer le terrain').click()
  await expect.poll(async () => (await saved()).board.tracks?.length).toBe(2)
  await page.keyboard.press('Control+z')
  await expect.poll(async () => (await saved()).board.tracks?.length).toBe(1)
  expect((await saved()).board.tracks[0].texture).toBe('wood')
  expect((await saved()).entities.length).toBe(count)
})
