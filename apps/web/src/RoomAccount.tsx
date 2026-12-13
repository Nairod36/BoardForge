import { useEffect, useState } from 'react'
import { Check, Copy, ExternalLink, LogOut, Shirt, UserRound, UserRoundCheck } from 'lucide-react'
import { inDiscord, openProfile } from './DiscordActivity'
import { Button, Modal } from './controls'
import { translate as t } from './i18n'
import { MemberDialog, PortraitEditor } from './Wardrobe'
import { disconnectActivity, readIdentity, redeemAccountCode, useIdentity } from './identity'
import { request } from './Projects'
import { updateProfile, useRoom } from './Rooms'
import { Logo } from './Logo'

export function RoomAccount({ compact = false }: { compact?: boolean }) {
  const { profile, authenticated } = useIdentity()
  const me = useRoom((s) => s.view?.presence[s.view.seat])
  const [dialog, show] = useState<'account' | 'dress'>()
  const title = t(authenticated ? 'Mon compte' : 'Se connecter')
  const close = () => show(undefined)
  const dress = () => show('dress')
  return (
    <>
      <Button
        variant={compact ? 'ghost' : 'outline'}
        size={compact ? 'icon' : undefined}
        className="room-account"
        title={title}
        aria-label={title}
        onClick={() => show('account')}
      >
        {authenticated ? <UserRoundCheck /> : <UserRound />}
        {!compact && (
          <span>
            {title}
            {authenticated && profile?.name ? ' · ' + profile.name : ''}
          </span>
        )}
      </Button>
      {dialog === 'account' &&
        (inDiscord ? (
          <ActivityAccount close={close} dress={dress} />
        ) : (
          <MemberDialog close={close} dress={dress} />
        ))}
      {dialog === 'dress' && (
        <PortraitEditor current={profile ?? me ?? { name: '', animal: 'fox' }} close={close} />
      )}
    </>
  )
}

function ActivityAccount({ close, dress }: { close: () => void; dress: () => void }) {
  const { authenticated, profile } = useIdentity()
  const [code, enter] = useState('')
  const [busy, start] = useState(false)
  const [error, fail] = useState('')
  const cleaned = code.replace(/[\s-]/g, '').toUpperCase()
  const [linked, confirm] = useState(false)
  return (
    <Modal
      title={authenticated ? 'Mon compte BoardForge' : 'Se connecter à BoardForge'}
      close={close}
    >
      {authenticated ? (
        <div className="member-form">
          <strong>{profile?.name || 'Joueur'}</strong>
          <p role="status">
            {linked
              ? 'Connexion réussie. Votre avatar est dans le salon.'
              : 'Les modifications de votre avatar sont enregistrées sur votre compte BoardForge.'}
          </p>
          <Button variant="default" onClick={dress}>
            <Shirt />
            Mon avatar
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              void disconnectActivity()
              updateProfile(useIdentity.getState().profile ?? { name: '', animal: 'fox' })
              close()
            }}
          >
            <LogOut />
            Déconnexion de l’activité
          </Button>
        </div>
      ) : (
        <form
          className="member-form"
          onSubmit={async (e) => {
            e.preventDefault()
            if (busy) return
            start(true)
            fail('')
            try {
              const next = await redeemAccountCode(cleaned)
              updateProfile(next)
              confirm(true)
            } catch {
              fail('Code invalide, déjà utilisé ou expiré. Générez un nouveau code sur BoardForge.')
            } finally {
              start(false)
            }
          }}
        >
          <p>
            Retrouvez votre pseudo et votre avatar dans cette activité. Connectez-vous sur
            BoardForge et générez votre code personnel.
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              void openProfile().catch(() =>
                fail(
                  'Ouvrez https://boardforge.duckdns.org/#/discord-profile dans votre navigateur.',
                ),
              )
            }
          >
            <ExternalLink />
            Ouvrir BoardForge
          </Button>
          <label>
            Code à usage unique
            <input
              placeholder="XXXX XXXX XXXX XXXX"
              type="text"
              autoComplete="off"
              spellCheck={false}
              maxLength={24}
              required
              value={code}
              onChange={(e) => enter(e.target.value)}
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <Button
            type="submit"
            variant="default"
            disabled={busy || !/^[A-F0-9]{16}$/.test(cleaned)}
          >
            Utiliser mon compte
          </Button>
          <Button type="button" onClick={close}>
            Rester invité
          </Button>
        </form>
      )}
    </Modal>
  )
}

// This standalone page is only served on the BoardForge website.
export function ProfileCodePage() {
  const { authenticated, profile, unavailable } = useIdentity()
  const [loading, wait] = useState(true)
  const [dialog, show] = useState(false)
  const [code, change] = useState('')
  const [copied, mark] = useState(false)
  const [busy, start] = useState(false)
  const [error, fail] = useState('')
  useEffect(() => {
    void readIdentity().then(() => wait(false))
  }, [])
  useEffect(() => {
    if (!code) return
    const timer = window.setTimeout(() => {
      change('')
      fail('Code expiré. Vous pouvez en générer un nouveau.')
    }, 180000)
    return () => clearTimeout(timer)
  }, [code])
  const close = () => show(false)
  return (
    <main className="link-window">
      <section className="profile-code">
        <Logo />
        <h1>Mon avatar dans Discord</h1>
        {loading ? (
          <p>Vérification de votre compte…</p>
        ) : !authenticated ? (
          <>
            <p>
              {unavailable
                ? 'Service indisponible. Rechargez cette page pour réessayer.'
                : 'Connectez-vous à votre compte BoardForge existant pour retrouver votre avatar dans le salon.'}
            </p>
            <Button variant="default" onClick={() => show(true)}>
              Se connecter
            </Button>
          </>
        ) : (
          <>
            <p>
              Vous autorisez l’activité à lire et modifier votre pseudo et votre avatar BoardForge
              {profile?.name ? ' (' + profile.name + ')' : ''} pendant huit heures au maximum. Vous
              pouvez vous déconnecter depuis l’activité.
            </p>
            <p>
              Collez le code uniquement dans <strong>Se connecter</strong> dans l’activité
              BoardForge. Ne le partagez jamais dans le chat.
            </p>
            {code && (
              <>
                <input
                  readOnly
                  aria-label="Code personnel"
                  value={code}
                  type="text"
                  onFocus={(e) => e.target.select()}
                />
                <small>Valable trois minutes pour une seule utilisation.</small>
                <Button
                  variant="default"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(code)
                      mark(true)
                    } catch {
                      fail('Sélectionnez le code pour le copier manuellement.')
                    }
                  }}
                >
                  {copied ? <Check /> : <Copy />}
                  {copied ? 'Code copié' : 'Copier le code'}
                </Button>
              </>
            )}
            <Button
              disabled={busy}
              variant={code ? 'outline' : 'default'}
              onClick={async () => {
                fail('')
                start(true)
                mark(false)
                try {
                  const result = await request<{ code: string }>('avatar/discord-code', {})
                  change(result.code.match(/.{4}/g)!.join(' '))
                } catch {
                  fail('Génération impossible. Vérifiez votre session.')
                  await readIdentity()
                } finally {
                  start(false)
                }
              }}
            >
              {code ? 'Renouveler le code' : 'Générer mon code'}
            </Button>
            <Button
              onClick={() => {
                change('')
                show(true)
              }}
            >
              Mon compte
            </Button>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        {dialog && <MemberDialog close={close} dress={close} />}
      </section>
    </main>
  )
}
