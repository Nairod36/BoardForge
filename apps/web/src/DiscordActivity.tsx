import { useState, useEffect } from 'react'
import type { DiscordSDK } from '@discord/embedded-app-sdk'
import { Gamepad2, RefreshCcw } from 'lucide-react'
import { connect, useRoom } from './Rooms'
import { LanguagePicker } from './LanguagePicker'
import { Logo } from './Logo'
import { Button } from './controls'
import { translate as t } from './i18n'

const application = '1581695510073315471'
export const inDiscord =
  location.hostname === application + '.discordsays.com' ||
  location.hostname === application + '.discordsez.com'
let connection: Promise<string> | undefined
let activity: DiscordSDK | undefined
export async function inviteToActivity() {
  if (!activity) throw Error('Activity unavailable')
  await activity.commands.openInviteDialog()
}
export async function showDocument(page: 'conditions' | 'confidentialite') {
  if (!activity) throw Error('Activity unavailable')
  return activity.commands.openExternalLink({
    url: 'https://boardforge.duckdns.org/' + page + '.html',
  })
}
export async function openProfile() {
  if (!activity) throw Error('Activity unavailable')
  const result = await activity.commands.openExternalLink({
    url: 'https://boardforge.duckdns.org/#/discord-profile',
  })
  if (!result.opened) throw Error('Ouverture refusée')
}
export async function openCompanion(key: string) {
  if (!activity || !/^[a-f0-9]{48}$/.test(key)) throw Error('Lien indisponible')
  const result = await activity.commands.openExternalLink({
    url: 'https://boardforge.duckdns.org/#/companion/' + key,
  })
  if (!result.opened) throw Error('Ouverture refusée')
}
async function ready() {
  const { DiscordSDK } = await import('@discord/embedded-app-sdk')
  const sdk = new DiscordSDK(application, { disableConsoleLogOverride: true })
  await sdk.ready()
  activity = sdk
  if (!sdk.instanceId) throw Error('Missing instance')
  // Instance routing only. Do not infer identity or account privileges from the Discord frame.
  const bytes = new TextEncoder().encode(application + '/' + sdk.instanceId)
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (v) =>
    v.toString(16).padStart(2, '0'),
  ).join('')
}
let opened = false
export function DiscordActivity() {
  const [state, set] = useState(opened ? 'left' : 'loading')
  const [attempt, retry] = useState(0)
  useEffect(() => {
    if (opened && !attempt) return
    let active = true
    const timeout = window.setTimeout(() => {
      active = false
      connection = undefined
      set('error')
    }, 22000)
    connection ??= ready()
    void connection
      .then(async (instance) => {
        if (!active) return
        const id = useRoom.getState().room?.roomId
        if (!id) await connect({ instance })
        opened = true
      })
      .catch(() => {
        connection = undefined
        if (active) set('error')
      })
    return () => {
      active = false
      clearTimeout(timeout)
    }
  }, [attempt])
  return (
    <div className="community activity-join">
      <Logo />
      <LanguagePicker />
      <Gamepad2 />
      <h1>{t('Club Discord')}</h1>
      <p>
        {t(
          state === 'loading'
            ? 'Connexion au salon de votre canal…'
            : state === 'left'
              ? 'Vous avez quitté la table.'
              : 'Connexion impossible. Relancez l’activité depuis Discord.',
        )}
      </p>
      {state !== 'loading' && (
        <Button
          variant="default"
          onClick={() => {
            set('loading')
            retry((n) => n + 1)
          }}
        >
          <RefreshCcw />
          {t('Rejoindre le salon')}
        </Button>
      )}
    </div>
  )
}
