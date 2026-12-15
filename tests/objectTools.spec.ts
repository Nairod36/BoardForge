import { wallLine } from '../packages/editor/src/astra'
import { test, expect, type Page } from '@playwright/test'
import { blank, entity } from '../packages/asset-library/src'
import { openStudio, storedDraft } from './studio'
import { attachBooks } from '../packages/editor/src/workshop'
const draft = async (page: Page) => JSON.parse((await storedDraft(page))!)
const wall = Buffer.from(
  'v 0 0 0\nv 2 0 0\nv 2 0.6 0\nv 0 0.6 0\nv 0 0 0.25\nv 2 0 0.25\nf 1 2 3\nf 1 3 4\nf 1 2 6\nf 1 6 5\n',
)
async function imported(p: Page) {
  await p
    .getByLabel('Fichier 3D')
    .setInputFiles({ name: 'Arcade.obj', mimeType: 'text/plain', buffer: wall })
  await expect(p.getByRole('button', { name: 'Assembler', exact: true })).toBeVisible()
}
test('assemble and scatter a local OBJ directly in 3D objects, preview, apply, undo', async ({
  page,
}, info) => {
  test.setTimeout(120000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await openStudio(page, blank())
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  await imported(page)
  await expect(page.locator('.build-tools')).not.toContainText(/Assemblage|Génération/)
  await expect(btn('Objets 3D')).toHaveAttribute('aria-pressed', 'true')
  await btn('Assembler').click()
  await btn('Étirer').click()
  const handle = btn('Étirer le segment · 2')
  await expect(handle).toBeVisible()
  await page.screenshot({ path: info.outputPath('assembled.png') })
  const h = (await handle.boundingBox())!
  const before = await draft(page)
  const x = h.x + h.width / 2,
    y = h.y + h.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 83, y + 15, { steps: 6 })
  await page.mouse.up()
  await expect
    .poll(async () => (await draft(page)).entities[0].components.Transform.scale[0])
    .toBeGreaterThan(1)
  const enlarged = await draft(page)
  expect(enlarged.entities[0].components.Mesh).toEqual(before.entities[0].components.Mesh)
  await btn('Générer').click()
  await expect(page.getByLabel('Distance min. (cases)')).toBeVisible()
  await btn('Aperçu').click()
  await btn('Relancer').click()
  await expect(page.locator('.object-tools output')).toContainText('Copies')
  expect(await draft(page)).toEqual(enlarged)
  await page.screenshot({ path: info.outputPath('generated.png') })
  await page.locator('.object-tools').getByRole('button', { name: 'Appliquer' }).click()
  await expect.poll(async () => (await draft(page)).entities.length).toBeGreaterThan(1)
  const after = await draft(page)
  expect(after.settings.astra).toBeUndefined()
  for (const q of after.entities) {
    expect(q.components.Mesh).toEqual(before.entities[0].components.Mesh)
    expect(q.components.Transform.scale).toEqual(enlarged.entities[0].components.Transform.scale)
  }
  await page.keyboard.press('Control+z')
  await expect.poll(async () => await draft(page)).toEqual(enlarged)
  expect(errors).toEqual([])
})
test('drag a scale slider in one undo step then unlink the three axes', async ({ page }) => {
  await openStudio(page, blank())
  await imported(page)
  const slide = page.getByRole('slider', { name: 'Ajuster la taille X' })
  const r = (await slide.boundingBox())!
  const scale = async () => (await draft(page)).entities[0].components.Transform.scale
  const initial = await scale()
  await page.mouse.move(r.x + 9, r.y + r.height / 2)
  await page.mouse.down()
  await page.mouse.move(r.x + r.width * 0.5, r.y + r.height / 2, { steps: 7 })
  await page.mouse.up()
  await expect.poll(async () => (await scale())[0]).toBeGreaterThan(2)
  expect(new Set(await scale()).size).toBe(1)
  await page.keyboard.press('Control+z')
  await expect.poll(scale).toEqual(initial)
  await page.getByRole('button', { name: 'Lier les axes' }).click()
  await slide.press('ArrowRight')
  await expect.poll(async () => (await scale())[0]).toBeGreaterThan(initial[0])
  expect((await scale()).slice(1)).toEqual(initial.slice(1))
})
test('route trackpad, mouse, Safari gestures and shortcuts to the board camera', async ({
  page,
}) => {
  await openStudio(page, blank())
  const canvas = page.locator('canvas[data-board-zoom]')
  await expect(canvas).toBeVisible()
  const zoom = async () => parseInt(await page.locator('.camera-bar span').innerText())
  const toolbar = page.locator('.workshop-nav')
  const original = await toolbar.boundingBox()
  await canvas.hover()
  await page.mouse.wheel(0, -130)
  await expect.poll(zoom).toBeGreaterThan(100)
  await page.keyboard.press('0')
  await expect.poll(zoom).toBe(100)
  await page.keyboard.press('Meta+Equal')
  await expect.poll(zoom).toBeGreaterThan(100)
  await page.keyboard.press('Control+Minus')
  await expect.poll(zoom).toBe(100)
  expect(
    await toolbar.evaluate((el) =>
      el.dispatchEvent(
        new WheelEvent('wheel', { ctrlKey: true, deltaY: -12, bubbles: true, cancelable: true }),
      ),
    ),
  ).toBe(false)
  await expect.poll(zoom).toBeGreaterThan(100)
  const initial = await zoom()
  expect(
    await canvas.evaluate((el) =>
      ['gesturestart', 'gesturechange', 'gestureend'].map((type, i) =>
        el.dispatchEvent(
          Object.assign(new Event(type, { bubbles: true, cancelable: true }), {
            scale: i ? 1.5 : 1,
          }),
        ),
      ),
    ),
  ).toEqual([false, false, false])
  await expect.poll(zoom).toBeGreaterThan(initial)
  expect(await toolbar.boundingBox()).toEqual(original)
  expect(await page.evaluate(() => visualViewport?.scale)).toBe(1)
})
test('pinch on a touchscreen zooms the camera without hiding tools or editing the project', async ({
  page,
}) => {
  await openStudio(page, blank())
  const canvas = page.locator('canvas[data-board-zoom]')
  const box = (await canvas.boundingBox())!
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 })
  const fingers = (span: number) => [
    { x: x - span, y, id: 1 },
    { x: x + span, y, id: 2 },
  ]
  const before = await draft(page)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: fingers(50) })
  for (let dx = 60; dx <= 110; dx += 10)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: fingers(dx) })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await expect
    .poll(async () => parseInt(await page.locator('.camera-bar span').innerText()))
    .toBeGreaterThan(120)
  await expect(page.locator('.workshop-nav')).toBeInViewport({ ratio: 1 })
  expect(await page.evaluate(() => visualViewport?.scale)).toBe(1)
  expect(await draft(page)).toEqual(before)
})
test('drag a multi-selection, keep it grouped, then ungroup the two objects without shifting them', async ({
  page,
}, info) => {
  const d = blank()
  Object.assign(d.board, { cols: 9, rows: 7, grid: 'square', cellSize: 1 })
  d.entities = [entity('cube', [0, 0, 0]), entity('cube', [2, 0, 0])]
  await openStudio(page, d)
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  await btn('Perspective').click()
  await btn('Dessus').click()
  const box = (await page.locator('canvas[data-scene-ready="top"]').boundingBox())!
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2,
    u = Math.min(box.width / 9.5, box.height / 7.5) / 1.13
  const pos = async () =>
    (await draft(page)).entities.map((q: any) => q.components.Transform.position)
  async function drag(a: number, b: number, c: number, f: number) {
    await page.mouse.move(x + a * u, y + b * u)
    await page.mouse.down()
    await page.mouse.move(x + c * u, y + f * u, { steps: 6 })
    await page.mouse.up()
  }
  await page.mouse.click(x, y)
  await page.keyboard.down('Shift')
  await page.mouse.click(x + 2 * u, y)
  await page.keyboard.up('Shift')
  await expect(btn('Grouper')).toBeVisible()
  await drag(0, 0, -1, 1)
  await expect.poll(pos).toEqual([
    [-1, 0, 1],
    [1, 0, 1],
  ])
  await btn('Grouper').click()
  await page.mouse.click(x - 3 * u, y - 2 * u)
  await page.mouse.click(x + u, y + u)
  await expect(btn('Dégrouper')).toBeVisible()
  await page.screenshot({ path: info.outputPath('group.png') })
  await drag(1, 1, 2, 2)
  await expect.poll(pos).toEqual([
    [0, 0, 2],
    [2, 0, 2],
  ])
  await page.keyboard.press('Control+z')
  await expect.poll(pos).toEqual([
    [-1, 0, 1],
    [1, 0, 1],
  ])
  await btn('Dégrouper').click()
  await page.mouse.click(x - 3 * u, y - 2 * u)
  await drag(-1, 1, -2, 0)
  await expect.poll(pos).toEqual([
    [-2, 0, 0],
    [1, 0, 1],
  ])
})
test('four ramparts in expert mode on a 24 by 24 hex board keep their spacing and duplicate independently', async ({
  page,
}, info) => {
  const d = attachBooks(blank(), 'skirmish')
  Object.assign(d.board, { grid: 'hex', cols: 24, rows: 24, cellSize: 1 })
  const a = d.settings.astra!,
    wall = a.army.profiles.find((q) => q.id === 'wall')!
  const run = wallLine(d, wall, [-2, 0, 0], [2, 0, 0], false, false)
  expect(run).toHaveLength(4)
  await openStudio(page, d)
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  await btn('Construire').click()
  await btn('Mode expert').click()
  const rows = page.locator('.tree-row > button:first-child')
  await rows.first().click()
  for (let i = 1; i < 4; i++) await rows.nth(i).click({ modifiers: ['Shift'] })
  await expect(btn('Grouper')).toBeVisible()
  await page.screenshot({ path: info.outputPath('group.png') })
  await btn('Grouper').click()
  await expect(page.locator('.group-number')).toHaveCount(4)
  await btn('Cadrer la sélection · F').click()
  await expect
    .poll(async () => parseInt(await page.locator('.camera-bar span').innerText()))
    .toBeGreaterThan(150)
  await page.screenshot({ path: info.outputPath('focused.png') })
  await page.keyboard.press('0')
  await expect(page.locator('.camera-bar span')).toHaveText('100%')
  const center = page.getByLabel('Centre X', { exact: true })
  await center.fill('2')
  await center.press('Enter')
  await expect
    .poll(async () =>
      (await draft(page)).entities.map((q: any) => q.components.Transform.position[0]),
    )
    .toEqual([0.5, 1.5, 2.5, 3.5])
  await expect(btn('Dégrouper')).toBeVisible()
  await btn('Dupliquer').click()
  await expect.poll(async () => (await draft(page)).entities.length).toBe(8)
  const ids = (await draft(page)).entities.map((q: any) => q.components.CustomProperties.bfGroup)
  expect(new Set(ids).size).toBe(2)
  expect(ids.slice(4)).toEqual(Array(4).fill(ids[4]))
  expect(ids[4]).toBeTruthy()
  expect(ids.slice(0, 4)).toEqual(Array(4).fill(ids[0]))
})
test('compact workshop keeps the inspector below the board and supports grouping without Shift', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const d = blank()
  Object.assign(d.board, { grid: 'square', cols: 7, rows: 7 })
  d.entities = [entity('cube', [-1, 0, 0]), entity('cube', [1, 0, 0])]
  await openStudio(page, d)
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  const canvas = page.locator('main canvas').first()
  await btn('Perspective').click()
  await btn('Dessus').click()
  await expect(page.locator('canvas[data-scene-ready="top"]')).toBeVisible()
  await btn('Sélection multiple').click()
  await expect(btn('Sélection multiple')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.right')).toBeVisible()
  const box = (await canvas.boundingBox())!
  const u = Math.min(box.width, box.height) / 7.5 / 1.13
  await page.mouse.click(box.x + box.width / 2 + u, box.y + box.height / 2)
  await expect(btn('Grouper')).toBeVisible()
  await btn('Grouper').click()
  await expect(btn('Dégrouper')).toBeVisible()
  const panel = (await page.locator('.right').boundingBox())!
  expect(panel.y).toBeGreaterThanOrEqual(box.y + box.height - 1)
  expect(box.height).toBeGreaterThan(210)
  await page.screenshot({ path: info.outputPath('mobile.png') })
  await page.locator('footer .mobile-properties').click()
  await expect(page.locator('.dock')).toBeVisible()
  await expect(page.locator('.right')).toBeHidden()
  await page.locator('footer .mobile-properties').click()
  await expect(btn('Dégrouper')).toBeVisible()
  for (const width of [320, 721, 768, 960, 1024, 1131, 1280]) {
    await page.setViewportSize({ width, height: 844 })
    const nav = page.locator('.workshop-nav')
    expect(
      await nav.evaluate((el) => el.scrollWidth - el.clientWidth),
      'nav at ' + width,
    ).toBeLessThanOrEqual(1)
    await expect(btn('Relief')).toBeInViewport({ ratio: 1 })
  }
})

test('save board generation rules on an imported model and recover them after reopening', async ({
  page,
}, info) => {
  test.setTimeout(120000)
  await openStudio(page, blank(), true)
  await imported(page)
  const panel = page.locator('.object-tools')
  const btn = (name: string) => panel.getByRole('button', { name, exact: true })
  await btn('Générer').click()
  await panel.getByLabel('Régénérer à chaque partie').check()
  await panel.getByLabel('Quantité').fill('6')
  await panel.getByLabel('Fréquence %').fill('100')
  await btn('Aperçu').click()
  await page.screenshot({ path: info.outputPath('rules.png') })
  await btn('Appliquer').click()
  await expect.poll(async () => (await draft(page)).settings.scenery?.rules[0]?.count).toBe(6)
  const stored = await draft(page)
  expect(stored.settings.scenery.rules[0].frequency).toBe(100)
  await page.reload()
  await btn('Générer').click()
  await expect(panel.getByLabel('Régénérer à chaque partie')).toBeChecked()
  await expect(panel.getByLabel('Quantité')).toHaveValue('6')
  await panel.getByLabel('Régénérer à chaque partie').uncheck()
  await btn('Aperçu').click()
  await btn('Appliquer').click()
  await expect.poll(async () => (await draft(page)).settings.scenery).toBeUndefined()
  expect((await draft(page)).entities).toHaveLength(stored.entities.length)
})
