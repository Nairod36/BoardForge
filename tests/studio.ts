import type { Page } from '@playwright/test'
import type { GameDefinition } from '../packages/game-schema/src'
// Editor interaction tests can run against the static preview without a database.
// The database suite exercises the real gate and cross-account isolation.
export async function openStudio(page: Page, initial?: GameDefinition, preserveDraft = false) {
  let id = 'editor-fixture'
  if (process.env.TEST_DATABASE === '1') {
    const url =
      process.env.BOARDFORGE_TLS_TEST === '1' ? 'https://127.0.0.1:8443' : 'http://127.0.0.1:4173'
    const signup = await page.request.post(url + '/api/auth/sign-up/email', {
      headers: { origin: url },
      data: {
        name: 'Tester',
        email: crypto.randomUUID() + '@example.org',
        password: crypto.randomUUID(),
      },
    })
    if (!signup.ok()) throw Error('Test account creation failed ' + signup.status())
    id = (await signup.json()).user.id
  } else await page.route('**/api/workshop', (route) => route.fulfill({ json: { account: id } }))
  if (initial)
    await page.addInitScript(
      ({ id, initial, preserveDraft }) => {
        const key = 'tableverse.studio.v1.' + id
        if (!preserveDraft || !localStorage.getItem(key))
          localStorage.setItem(key, JSON.stringify(initial))
      },
      { id, initial, preserveDraft },
    )
  return page.goto('/#/studio')
}
export function storedDraft(p: Page) {
  return p.evaluate(() =>
    localStorage.getItem(
      Object.keys(localStorage).find((k) => k.startsWith('tableverse.studio.v1.')) ??
        'tableverse.studio.v1',
    ),
  )
}
