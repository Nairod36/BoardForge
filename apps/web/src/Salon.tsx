import { useState } from 'react'
import { useEditor } from '@tableverse/editor'
import { type RoomView, spectatorLimit } from '@tableverse/networking'
import {
  ArrowLeft,
  Check,
  RotateCcw,
  ThumbsUp,
  Armchair,
  Copy,
  Eye,
  Gamepad2,
  Globe2,
  Link2,
  Lock,
  LogOut,
  UsersRound,
} from 'lucide-react'
import { translate as t } from './i18n'
import { useRoom, leave, copy, copyInvite, sendTable } from './Rooms'
import { Chat, PlayerList, Social } from './Social'
import { games as catalog, GameShelf, type Choice } from './GameShelf'
import { MeetingTable } from './MeetingTable'
import { Button, Icon, Modal } from './controls'
import { Logo } from './Logo'

export function ReturnToSalon({ view }: { view: RoomView }) {
  const [show, confirm] = useState(false)
  if (view.seat !== view.salon?.host) return null
  return (
    <>
      <Button
        variant="outline"
        className="to-salon"
        title={t('Retour au salon')}
        aria-label={t('Retour au salon')}
        onClick={() => confirm(true)}
      >
        <ArrowLeft />
        <span>{t('Retour au salon')}</span>
      </Button>
      {show && (
        <Modal title={t('Retour au salon')} close={() => confirm(false)}>
          <p>
            {t(
              'Cette partie prendra fin pour tout le monde. Vous resterez ensemble pour choisir le prochain jeu.',
            )}
          </p>
          <Button
            variant="default"
            onClick={() => {
              sendTable({ kind: 'return', revision: view.game.revision })
              confirm(false)
            }}
          >
            {t('Terminer la partie')}
          </Button>
          <Button onClick={() => confirm(false)}>{t('Annuler')}</Button>
        </Modal>
      )}
    </>
  )
}

export function Salon({ view }: { view: RoomView }) {
  const room = useRoom((s) => s.room),
    retrying = useRoom((s) => s.retrying)
  const notice = useEditor((e) => e.notice)
  const [games, choose] = useState(false),
    [members, show] = useState(false)
  const salon = view.salon!
  const host = salon.host === view.seat
  const seated = view.seat >= 0
  const hostName =
    salon.host !== null ? view.presence[salon.host]?.name || view.game.players[salon.host].name : ''
  const code = room!.roomId
  const mine = view.presence[view.seat]?.vote
  const ready = view.online.filter((i) => view.presence[i]?.vote?.ready).length
  const count = (id: string) =>
    view.online.filter((i) => view.presence[i]?.vote?.choice === id).length
  const picks = catalog
    .filter((g) => count(g.id) > 0 && g.players >= view.connected)
    .sort((a, b) => count(b.id) - count(a.id))
  const next = picks[0]
  const again = salon.last && salon.last.players >= view.connected
  const offer = again && (!next || count('again') >= count(next.id)) ? 'again' : next?.id
  const propose = (choice: string | null, ready: boolean) => {
    room?.send('vote', { revision: view.game.revision, choice, ready })
    choose(false)
  }
  function launch(choice: Choice) {
    if (!host) return propose(choice.id, true)
    const revision = view.game.revision
    if (
      sendTable(
        choice.versionId
          ? { kind: 'release', revision, versionId: choice.versionId }
          : { kind: 'project', revision, definition: choice.definition },
      )
    )
      choose(false)
  }
  return (
    <div className="salon-page online">
      <header className="top">
        <Logo />
        <div className="salon-name">
          <b>{salon.name}</b>
          <small>
            {view.open ? <Globe2 /> : <Lock />}
            {t(view.open ? 'Salon public' : 'Salon privé')}
          </small>
        </div>
        <Social inline />
        <Icon
          title={t('Participants')}
          className="members-toggle"
          active={members}
          onClick={() => show(!members)}
        >
          <UsersRound />
        </Icon>
        <Button
          variant="danger"
          title={t('Quitter le salon')}
          aria-label={t('Quitter le salon')}
          onClick={leave}
        >
          <LogOut />
          <span>{t('Quitter')}</span>
        </Button>
      </header>
      <div className="gather">
        <div className="salon-tools">
          <Button variant="outline" onClick={() => copy(code)} title={t('Copier le code')}>
            <code>{code}</code>
            <Copy />
          </Button>
          <Button variant="outline" onClick={() => copyInvite(code)}>
            <Link2 />
            {t('Inviter')}
          </Button>
          <Button
            variant="outline"
            className="discord-copy"
            title={t('Copier une invitation pour Discord')}
            onClick={() =>
              copy(
                t('Rejoins mon salon sur BoardForge !') +
                  ' ' +
                  location.origin +
                  location.pathname +
                  '?room=' +
                  code,
              )
            }
          >
            Discord
          </Button>
        </div>
        <div className="walk-tip">
          <span>{t('Cliquez au sol ou utilisez les flèches, ZQSD ou WASD.')}</span>
          <span>{t('Touchez le sol pour marcher.')}</span>{' '}
          {seated && t('Plus vous êtes proches, mieux vous vous entendez.')}
        </div>
        <div className="table-view">
          <MeetingTable view={view} />
        </div>
        <div className="salon-actions">
          <strong className="table-mood" aria-live="polite">
            {ready > 0 && (
              <span className="ready-count">
                <Check /> {ready}/{view.connected} {t(ready === 1 ? 'prêt' : 'prêts')}
              </span>
            )}
            {offer ? (
              <button
                className="suggestion"
                disabled={!seated || retrying}
                onClick={() => {
                  if (!host) return propose(mine?.choice === offer ? null : offer, true)
                  if (offer === 'again') sendTable({ kind: 'again', revision: view.game.revision })
                  else launch(next)
                }}
              >
                {offer === 'again' ? <RotateCcw /> : <ThumbsUp />}
                {host
                  ? t(offer === 'again' ? 'Rejouer' : 'Lancer')
                  : t(mine?.choice === offer ? 'Voté' : 'Voter')}{' '}
                · {offer === 'again' ? salon.last?.name : t(next.name)}
                {count(offer) > 0 && ' · ' + count(offer)}
              </button>
            ) : retrying ? (
              t('Reconnexion…')
            ) : host ? (
              t('La table est à vous')
            ) : hostName ? (
              hostName + ' ' + t('choisit le jeu')
            ) : (
              t('La table est libre')
            )}
          </strong>
          <div className="row">
            {seated && (
              <Button
                className="ready-switch"
                aria-pressed={!!mine?.ready}
                variant="outline"
                disabled={retrying}
                onClick={() => propose(mine?.choice ?? null, !mine?.ready)}
              >
                <Check />
                {t('Prêt')}
              </Button>
            )}
            {seated && (
              <Button variant="default" disabled={retrying} onClick={() => choose(true)}>
                <Gamepad2 />
                {t(host ? 'Choisir un jeu' : 'Proposer un jeu')}
              </Button>
            )}
            {(!seated || view.connected > 1) && (
              <Button
                variant="outline"
                disabled={
                  retrying ||
                  (seated
                    ? view.spectators >= spectatorLimit
                    : view.connected >= view.game.players.length)
                }
                onClick={() => room?.send('switchSeat')}
              >
                {seated ? <Eye /> : <Armchair />}
                {t(seated ? 'Passer en tribune' : 'Prendre place')}
              </Button>
            )}
          </div>
        </div>
      </div>
      <div className="salon-side" data-members={members}>
        <div className="participants">
          <h2>
            <UsersRound />
            {t('Participants')} · {view.connected + view.spectators}
          </h2>
          <PlayerList />
        </div>
        <Chat pinned key={view.seat} view={view} />
      </div>
      {games && seated && (
        <Modal title={t(host ? 'Choisir un jeu' : 'Proposer un jeu')} close={() => choose(false)}>
          <p>
            {t(
              !host
                ? 'Choisissez un jeu pour le proposer à la table. L’hôte pourra le lancer.'
                : 'Les joueurs assis participeront à la partie. Les spectateurs restent en tribune. Les places libres peuvent être rejointes en cours de route.',
            )}
          </p>
          <div className="pick-table">
            {again && (
              <Button
                className="again"
                variant="outline"
                onClick={() =>
                  host
                    ? sendTable({ kind: 'again', revision: view.game.revision })
                    : propose('again', true)
                }
              >
                <RotateCcw />
                {t('Rejouer')} · {salon.last?.name}
              </Button>
            )}
            <GameShelf voting={!host} count={view.connected} onPick={launch} />
          </div>
        </Modal>
      )}
      {notice && (
        <div role="status" className="toast">
          {notice}
        </div>
      )}
    </div>
  )
}
