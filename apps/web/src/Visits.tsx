import { useState, useEffect } from 'react'
import { DoorOpen, Star, UsersRound, RefreshCw } from 'lucide-react'
import type { Contacts, SocialAction } from '@tableverse/game-schema'
import type { RoomListing } from '@tableverse/networking'
import { playerOnly } from './platform'
import { request } from './Projects'
import { changeRoom, directory, useRoom } from './Rooms'
import { useIdentity } from './identity'
import { Button, Modal } from './controls'
import { translate as t } from './i18n'
import './living.css'

type Friend = Contacts['friends'][number]
export function useHeartbeat() {
  const authenticated = useIdentity((s) => s.authenticated)
  useEffect(() => {
    if (!authenticated) return
    const send = () => {
      if (!document.hidden) void request('presence', {}).catch(() => {})
    }
    send()
    const timer = setInterval(send, 25000)
    document.addEventListener('visibilitychange', send)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', send)
    }
  }, [authenticated])
}
export function Visit({
  friend: f,
  me,
  send,
  manage = false,
}: {
  friend: Friend
  me: string
  send: (action: SocialAction) => Promise<boolean>
  manage?: boolean
}) {
  const [busy, wait] = useState(false),
    [error, fail] = useState(false)
  const current = useRoom((s) => s.room?.roomId)
  const [same, already] = useState<string>()
  async function run(action: Extract<SocialAction, { kind: 'visit' }>['action']) {
    if (busy) return
    wait(true)
    fail(false)
    const a = { kind: 'visit', target: f.id, action } as const
    try {
      if (action === 'enter') {
        const { ok } = await request<{ ok: { id: string } }>('social', { viewer: me, action: a })
        if (current === ok.id) already(current)
        else await changeRoom(ok.id)
      } else if (!(await send(a))) fail(true)
    } catch {
      fail(true)
    } finally {
      wait(false)
    }
  }
  return (
    <div className="visit-contact">
      <small data-online={!!f.online}>
        {f.online === undefined ? t('Profil privé') : f.online ? t('En ligne') : t('Hors ligne')}
        {f.room ? ' · ' + f.room.name : ''}
      </small>
      {manage && (
        <button
          className="room-action"
          aria-pressed={!!f.close}
          disabled={busy}
          onClick={() => run(f.close ? 'regular' : 'close')}
        >
          <Star fill={f.close ? 'currentColor' : 'none'} />
          {t(f.close ? 'Ami proche' : 'Ajouter aux proches')}
        </button>
      )}
      {f.room && (
        <button
          className="room-action"
          disabled={busy || f.room.pending || (!!current && same === current)}
          onClick={() => run(f.room!.canJoin ? 'enter' : 'ask')}
        >
          {t(
            current && same === current
              ? 'Déjà dans ce salon'
              : f.room.pending
                ? 'Demande envoyée.'
                : f.room.canJoin
                  ? 'Rejoindre'
                  : 'Demander à rejoindre',
          )}
        </button>
      )}
      {f.asks && (
        <>
          <b>{t('Souhaite vous rejoindre')}</b>
          <button className="room-action" disabled={busy} onClick={() => run('accept')}>
            {t('Accepter')}
          </button>
          <button className="room-action" disabled={busy} onClick={() => run('deny')}>
            {t('Refuser')}
          </button>
        </>
      )}
      {error && <small role="alert">{t('Salon indisponible. Actualisez la liste.')}</small>}
    </div>
  )
}
export function Door({
  open,
  close,
  show,
}: {
  open: boolean
  close: () => void
  show: () => void
}) {
  const current = useRoom((s) => s.room?.roomId)
  const authenticated = useIdentity((s) => s.authenticated)
  const [rows, list] = useState<RoomListing[]>([]),
    [contacts, set] = useState<Contacts>()
  const [tab, pick] = useState<'public' | 'friends'>('public')
  const [error, fail] = useState(false),
    [busy, wait] = useState(false),
    [loading, load] = useState(true)
  const [reload, refresh] = useState(0)
  useEffect(() => {
    let live = true
    const controller = new AbortController()
    const update = () => {
      if (open)
        directory(controller.signal)
          .then((result) => {
            if (live) {
              list(result.filter((r) => r.salon?.waiting && r.id !== current))
              load(false)
            }
          })
          .catch(() => {
            if (live) {
              load(false)
              fail(true)
            }
          })
      if (authenticated)
        request<Contacts>('social')
          .then((data) => {
            if (live) set(data)
          })
          .catch(() => {
            if (live) set(undefined)
          })
      else set(undefined)
    }
    update()
    const timer = setInterval(update, open ? 10000 : 18000)
    return () => {
      live = false
      controller.abort()
      clearInterval(timer)
    }
  }, [current, open, authenticated, reload])
  const asks = contacts?.friends.filter((f) => f.asks) ?? []
  async function send(action: SocialAction) {
    if (!contacts) return false
    await request('social', { viewer: contacts.me.id, action })
    refresh((n) => n + 1)
    return true
  }
  async function go(id: string) {
    wait(true)
    fail(false)
    try {
      await changeRoom(id)
      close()
    } catch {
      fail(true)
    } finally {
      wait(false)
    }
  }
  return (
    <>
      {!open && asks.length > 0 && (
        <button
          className="door-bell"
          onClick={() => {
            pick('friends')
            show()
          }}
        >
          <DoorOpen />
          {asks[0].name} · {t('Souhaite vous rejoindre')}
        </button>
      )}
      {open && (
        <Modal title={t('Changer de salon')} close={close}>
          <div className="door-panel">
            <nav>
              <button aria-pressed={tab === 'public'} onClick={() => pick('public')}>
                <DoorOpen />
                {t('Salons publics')}
              </button>
              <button aria-pressed={tab === 'friends'} onClick={() => pick('friends')}>
                <UsersRound />
                {t('Amis')}
                {asks.length ? ' · ' + asks.length : ''}
              </button>
              <button
                aria-label={t('Actualiser')}
                onClick={() => {
                  fail(false)
                  refresh((n) => n + 1)
                }}
              >
                <RefreshCw />
              </button>
            </nav>
            {error && <p role="alert">{t('Salon indisponible. Actualisez la liste.')}</p>}
            {tab === 'public' ? (
              loading ? (
                <p>{t('Chargement…')}</p>
              ) : rows.length ? (
                rows.map((r) => (
                  <article key={r.id}>
                    <span>
                      <b>{r.salon!.name}</b>
                      <small>
                        {r.connected} / {r.capacity} · {t('Tables')} {r.salon?.decor?.layout ?? 1}
                      </small>
                    </span>
                    <Button disabled={busy || r.available < 1} onClick={() => go(r.id)}>
                      {t(r.available ? 'Rejoindre' : 'Complet')}
                    </Button>
                  </article>
                ))
              ) : (
                <p>{t('Aucun autre salon public pour le moment.')}</p>
              )
            ) : !contacts ? (
              <p>{t('Connectez-vous pour retrouver vos amis.')}</p>
            ) : contacts.friends.length ? (
              [...contacts.friends]
                .sort(
                  (a, b) =>
                    Number(!!b.asks) - Number(!!a.asks) || Number(!!b.online) - Number(!!a.online),
                )
                .map((f) => (
                  <article key={f.id}>
                    <b>
                      {f.close ? '★ ' : ''}
                      {f.name}
                    </b>
                    <Visit friend={f} me={contacts.me.id} send={send} />
                  </article>
                ))
            ) : (
              <p>
                {t(
                  playerOnly
                    ? 'Ajoutez vos amis sur le site BoardForge.'
                    : 'Ajoutez des amis depuis l’onglet Social.',
                )}
              </p>
            )}
          </div>
        </Modal>
      )}
    </>
  )
}
