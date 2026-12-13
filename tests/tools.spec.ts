import { openStudio, storedDraft } from './studio'
import { expect, test, type Page } from '@playwright/test'

async function draft(p: Page) {
  return JSON.parse((await storedDraft(p))!)
}

test('built-in cards, custom count, editable rules and play from simple mode', async ({
  page: p,
}) => {
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  const btn = (name: string) => p.getByRole('button', { name, exact: true })
  await openStudio(p)
  await btn('Paquet').click()
  await btn('Remplacer par 52').click()
  await expect(btn('Paquet · 52')).toBeVisible()
  await p.getByLabel('Jeu de cartes').selectOption('numbered')
  await btn('Remplacer par 50').click()
  await expect(btn('Paquet · 50')).toBeVisible()
  await p.getByLabel('Nombre de cartes').fill('106')
  await p.getByLabel('Nombre de cartes').press('Enter')
  await btn('Remplacer par 106').click()
  await p.getByLabel('Cartes au départ').fill('1')
  await p.getByLabel('Cartes au départ').press('Enter')
  await p.getByLabel('Chercher une carte').fill('105')
  await expect(p.getByLabel('Titre', { exact: true })).toHaveValue('105')
  await p.screenshot({ path: 'test-results/cards-view.png' })
  const saved = await draft(p)
  expect(saved.entities.at(-1).components.Deck.cards.length).toBe(106)
  await p.getByTitle('Éditeur de règles').click()
  await p.getByLabel('Modèle de règle').selectOption('tricks')
  await p.getByLabel('Score à atteindre').fill('1')
  await p.getByLabel('Score à atteindre').press('Tab')
  await btn('Ajouter la règle').click()
  await expect(p.locator('.react-flow__node')).toHaveCount(saved.rules.nodes.length + 4)
  await p.waitForTimeout(400)
  await p.screenshot({ path: 'test-results/rules-view.png' })
  await btn('Retour à la scène').click()
  await btn('Tester').click()
  await expect(btn('Piocher · 104')).toBeVisible()
  await p.locator('.hand-card .btn-text').first().click()
  await expect(p.locator('.table-cards .card-face')).toHaveCount(1)
  await expect(p.getByText(/a gagné !/)).toBeVisible()
  await p.getByRole('dialog').getByRole('button', { name: 'Quitter', exact: true }).click()
  expect((await draft(p)).entities).toEqual(saved.entities)
  expect(errors).toEqual([])
})

test('ruler measures by dragging or two clicks in the editor and in play without moving pieces', async ({
  page: p,
}) => {
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  await openStudio(p)
  const canvas = p.locator('canvas')
  await expect(canvas).toBeVisible()
  await p.waitForTimeout(900)
  const before = await draft(p)
  for (const play of [false, true]) {
    if (play) await p.getByRole('button', { name: 'Tester', exact: true }).click()
    await p.getByTitle('Mesurer · M').click()
    const b = (await canvas.boundingBox())!,
      x = b.x + b.width / 2,
      y = b.y + b.height / 2
    if (play) {
      await p.mouse.click(x - 90, y - 40)
      await p.mouse.move(x + 80, y + 50, { steps: 4 })
      await p.mouse.click(x + 80, y + 50)
    } else {
      await p.mouse.move(x - 90, y)
      await p.mouse.down()
      await p.mouse.move(x + 120, y + 60, { steps: 4 })
      await p.mouse.up()
    }
    await expect(p.locator('.measure-ui output')).toContainText('cm')
    await expect(p.locator('.measure-ui small')).toContainText('à nouveau')
    await p.getByTitle('Disque', { exact: true }).click()
    await expect(p.locator('.measure-ui output')).toContainText('Rayon')
    await p.waitForTimeout(450)
    await p.screenshot({ path: 'test-results/ruler-' + play + '.png' })
    await p.getByTitle('Cône à 60°').click()
    await p.getByTitle('Effacer la mesure').click()
    await expect(p.locator('.measure-ui output')).toHaveCount(0)
    await p.keyboard.press('Escape')
    await expect(p.locator('.measure-ui')).toHaveCount(0)
    expect(await draft(p)).toEqual(before)
  }
  expect(errors).toEqual([])
})

test('starts a fifty card table with private hands and displays the played face', async ({
  page: p,
}) => {
  const btn = (name: string) => p.getByRole('button', { name, exact: true })
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  await openStudio(p)
  await btn('Créer un jeu').click()
  await p.locator('.template.table .pick').click()
  await btn('Créer mon jeu').click()
  const initial = await draft(p)
  expect(initial.entities[0].components.Deck.cards).toHaveLength(50)
  await btn('Tester').click()
  await expect(btn('Piocher · 40')).toBeVisible()
  const hand = p.locator('.hand-card .card-face')
  await expect(hand).toHaveCount(5)
  const title = await hand.first().locator('b').textContent()
  await expect(btn('Distribuer à tous')).toHaveCount(0)
  await expect(p.getByTitle('Défausser')).toHaveCount(0)
  await hand.first().click()
  await expect(hand).toHaveCount(4)
  await expect(p.locator('.table-cards .card-face')).toHaveText(title!)
  await p.waitForTimeout(850)
  await p.screenshot({ path: 'test-results/playing-cards.png' })
  await btn('Terminer le tour').click()
  await expect(hand).toHaveCount(5)
  await btn('Quitter le test').click()
  expect(await draft(p)).toEqual(initial)
  expect(errors).toEqual([])
})

test('two browsers keep separate hands and share only the card placed on the table', async ({
  page: a,
  browser,
}) => {
  const b = await browser.newPage()
  try {
    await Promise.all([openStudio(a), openStudio(b)])
    await a.getByRole('button', { name: 'Créer un jeu', exact: true }).click()
    await a.locator('.template.table .pick').click()
    await a.getByRole('button', { name: 'Créer mon jeu' }).click()
    await a.getByLabel('Multijoueur').click()
    await a.getByText('Créer une salle').click()
    const code = await a.locator('.invitation code').innerText({ timeout: 10000 })
    await b.getByLabel('Multijoueur').click()
    await b.getByLabel('Code de salle').fill(code)
    await b.getByText('Rejoindre').click()
    const hand = (p: Page) => p.locator('.card-rack .card-face b')
    await expect(hand(a)).toHaveCount(5)
    await expect(hand(b)).toHaveCount(5)
    const mine = await hand(a).allTextContents()
    const other = await hand(b).allTextContents()
    expect(new Set([...mine, ...other]).size).toBe(10)
    await expect(b.locator('.card-rack button').first()).toBeDisabled()
    await hand(a).first().click()
    await expect(b.locator('.table-cards .card-face')).toHaveText(mine[0])
    await expect(hand(b)).toHaveText(other)
    await expect(hand(a)).toHaveText(mine.slice(1))
    await a.getByRole('button', { name: 'Terminer le tour' }).click()
    await expect(b.locator('.card-rack button').first()).toBeEnabled()
    await b.getByRole('button', { name: 'Piocher · 40' }).click()
    await expect(hand(b)).toHaveCount(6)
    await expect(hand(a)).toHaveText(mine.slice(1))
    await expect(a.getByRole('button', { name: 'Piocher · 39' })).toBeVisible()
  } finally {
    await b.close()
  }
})
