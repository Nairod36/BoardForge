import { useState } from 'react'
import type { RoomView } from '@tableverse/networking'
import { Bot, Check, UserPlus } from 'lucide-react'
import { Button, Modal } from './controls'
import { useRoom } from './Rooms'
import { translate as t } from './i18n'
import { inDiscord, inviteToActivity } from './DiscordActivity'
import { nativeInvite, playerOnly } from './platform'
import { inviteLink } from './invites'
import './bots.css'

export const botLabels = { easy: 'Facile', medium: 'Moyen', hard: 'Difficile' } as const
type Level = keyof typeof botLabels

export function waitingForPlayers(view: RoomView) {
  return (
    view.seat >= 0 &&
    !view.salon?.waiting &&
    view.game.winner === null &&
    view.connected < view.game.players.length
  )
}

/** The activity shares its own instance. A web link identifies only the room and table. */
export function InviteButton({ long = false }: { long?: boolean }) {
  const room = useRoom((s) => s.room)
  const view = useRoom((s) => s.view)
  const [copied, setCopied] = useState(false)
  const [fallback, show] = useState(false)
  if (!room || !view) return null
  const id = room.roomId
  const desk =
    view.playingAt ?? view.tables?.findIndex((table) => table.players.includes(view.seat))
  const index = desk !== undefined && desk >= 0 ? desk : undefined
  const url = inviteLink(playerOnly ? 'https://boardforge.duckdns.org' : location.origin, id, index)
  async function invite() {
    try {
      if (inDiscord) return await inviteToActivity()
      if (index === undefined && nativeInvite(id)) return
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2400)
    } catch {
      show(true)
    }
  }
  return (
    <>
      <Button
        variant="default"
        onClick={invite}
        title={t(inDiscord ? 'Inviter via Discord' : 'Copier le lien d’invitation')}
        aria-live="polite"
      >
        {copied ? <Check /> : <UserPlus />}
        {copied ? t('Copié') : t(long ? 'Copier le lien d’invitation' : 'Inviter')}
      </Button>
      {fallback && (
        <Modal title={t('Inviter un ami')} close={() => show(false)}>
          {inDiscord ? (
            <p>{t('Utilisez le menu de l’activité Discord pour inviter vos amis.')}</p>
          ) : (
            <label>
              {t('Copier le lien d’invitation')}
              <input
                className="table-link"
                autoFocus
                readOnly
                onFocus={(e) => e.target.select()}
                value={url}
              />
            </label>
          )}
        </Modal>
      )}
    </>
  )
}

export function BotLauncher() {
  const room = useRoom((s) => s.room)
  const view = useRoom((s) => s.view)
  const retrying = useRoom((s) => s.retrying)
  const [level, setLevel] = useState<Level>('medium')
  const [count, setCount] = useState<number>()
  const [open, show] = useState(false)
  if (!room || !view || retrying || !waitingForPlayers(view)) return null
  const missing = view.vacancies ?? view.game.players.length - view.connected
  if (!missing) return <small>{t('Places réservées aux joueurs déconnectés')}</small>
  const n = Math.min(count ?? missing, missing)
  return (
    <>
      <Button
        variant="outline"
        aria-haspopup="dialog"
        onClick={() => {
          setCount(undefined)
          show(true)
        }}
      >
        <Bot />
        {t('Ajouter un robot')}
      </Button>
      {open && (
        <Modal title={t('Jouer avec des robots')} close={() => show(false)}>
          <div className="bot-launcher">
            {missing > 1 && (
              <label>
                {t('Nombre de robots')}
                <select value={n} onChange={(e) => setCount(Number(e.target.value))}>
                  {Array.from({ length: missing }, (_, i) => (
                    <option key={i} value={i + 1}>
                      {i + 1}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <p>{t('Niveau des robots')}</p>
            <div className="bot-levels" role="group" aria-label={t('Niveau des robots')}>
              {(Object.keys(botLabels) as Level[]).map((l) => (
                <button
                  key={l}
                  aria-pressed={level === l}
                  className={level === l ? 'active' : undefined}
                  onClick={() => setLevel(l)}
                >
                  {t(botLabels[l])}
                </button>
              ))}
            </div>
            <p>
              {t('Places libres après ajout')} · {missing - n}
            </p>
            <Button
              variant="default"
              onClick={() => {
                room.send('bots', { level, count: n })
                show(false)
              }}
            >
              <Bot />
              {t('Ajouter')} · {n}
            </Button>
          </div>
        </Modal>
      )}
    </>
  )
}

/** Shared by every game surface, including the overview camera and custom boards. */
export function TableWaiting({ view }: { view: RoomView }) {
  const retrying = useRoom((s) => s.retrying)
  if (!waitingForPlayers(view)) return null
  return (
    <div className="project-hud">
      <div className="felt-status table-waiting">
        <strong role="status">
          {t(retrying ? 'Reconnexion…' : 'En attente')} · {view.connected}/
          {view.game.players.length}
        </strong>
        {!retrying && (
          <div className="table-join-actions">
            <InviteButton />
            <BotLauncher />
          </div>
        )}
      </div>
    </div>
  )
}
