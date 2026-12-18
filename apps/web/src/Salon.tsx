import { Parlor } from './Parlor'
import { Door } from './Visits'
import { RoomLibrary } from './RoomLibrary'
import { DoorOpen, BookOpen, Hammer } from 'lucide-react'
import { playerOnly } from './platform'
import { useTableInsets } from './TablePeople'
import { ProjectTools, useProjectControls } from './ProjectTools'
import { RoomAccount } from './RoomAccount'
import { usePlay, TableTools } from './MatchTable'
import { LegalMenu } from './Legal'
import { Settings, TableMap, DeskButton } from './Club'
import { MediaCenter, MediaButton } from './MediaCenter'
import { InviteButton, TableWaiting } from './Bots'
import { inDiscord } from './DiscordActivity'
import './club.css'
import { useState, useEffect } from 'react'
import { TablePicker } from './TablePicker'
import { isCommunityEdition, type Decor, type Team } from '@tableverse/game-schema'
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
  EyeOff,
  ZoomIn,
  ZoomOut,
  Gamepad2,
  Globe2,
  Lock,
  LogOut,
  UsersRound,
} from 'lucide-react'
import { translate as t } from './i18n'
import { useRoom, leave, copy, sendTable } from './Rooms'
import { Chat, PlayerList, Social } from './Social'
import {
  games as catalog,
  useVotedReleases,
  definitionFor,
  GameShelf,
  canChoosePlacement,
  choosePlacement,
  type Choice,
} from './GameShelf'
import { MeetingTable } from './MeetingTable'
import { Button, Icon, Modal } from './controls'
import { Logo } from './Logo'

export function ReturnToSalon({ view }: { view: RoomView }) {
  const [show, confirm] = useState(false)
  if (view.seat !== view.salon?.host)
    return view.playingAt === undefined ? null : (
      <Button
        variant="outline"
        className="to-salon"
        aria-label={t('Retour au salon')}
        title={t('Retour au salon')}
        onClick={() => useRoom.getState().room?.send('stand')}
      >
        <ArrowLeft />
        <span>{t('Retour au salon')}</span>
      </Button>
    )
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
          <div className="return-actions">
            <Button autoFocus variant="outline" onClick={() => confirm(false)}>
              {t('Annuler')}
            </Button>
            <Button
              variant="default"
              onClick={() => {
                sendTable({ kind: 'return', revision: view.game.revision })
                confirm(false)
              }}
            >
              {t('Terminer la partie')}
            </Button>
          </div>
        </Modal>
      )}
    </>
  )
}

export function Salon({ view }: { view: RoomView }) {
  const room = useRoom((s) => s.room),
    retrying = useRoom((s) => s.retrying)
  const paused = useRoom((s) => !!s.maintenance)
  const notice = useEditor((e) => e.notice)
  const [games, choose] = useState<boolean | Choice>(false),
    [members, show] = useState(false)
  const salon = view.salon ?? { name: view.metadata.name, waiting: false, host: null }
  const { play: camera } = usePlay(view)
  const project = useProjectControls(view, camera)
  const { stage, padding } = useTableInsets(
    camera?.camera === 'table',
    !!view.game.players[view.seat]?.hand.length,
    !!project?.measure,
  )
  const play = camera && { ...camera, padding }
  const immersive = inDiscord || !!play
  const [place, visit] = useState<'library' | 'door' | 'studio'>()
  const [clean, hide] = useState(false)
  const [draft, preview] = useState<Decor>()
  const [follow, focus] = useState(() => matchMedia('(max-aspect-ratio: 1/1)').matches)
  const [panel, setPanel] = useState<HTMLDivElement | null>(null)
  const [controls, toggle] = useState(false)
  const [selected, inspect] = useState<number>()
  const index = view.tables?.findIndex((t) => t.players.includes(view.seat)) ?? -1
  const desk = view.tables?.[index]
  const group = desk?.players ?? view.online
  const last = desk?.last ?? (!view.tables ? salon.last : undefined)
  const owner = salon.host === view.seat
  const mediaButton = view.salon ? <MediaButton open={() => toggle(true)} /> : null
  const leader = desk?.host ?? salon.host
  const host = leader === view.seat
  const free = !!view.tables && !desk
  const seated = view.seat >= 0
  const hostName =
    leader !== null ? view.presence[leader]?.name || view.game.players[leader].name : ''
  const code = room!.roomId
  useEffect(() => visit(undefined), [code])
  const mine = view.presence[view.seat]?.vote
  const ready = group.filter((i) => view.presence[i]?.vote?.ready).length
  const count = (id: string) => group.filter((i) => view.presence[i]?.vote?.choice === id).length
  const releases = useVotedReleases(
    group.some((i) => isCommunityEdition(view.presence[i]?.vote?.choice ?? '')),
  )
  const picks = [...catalog, ...releases]
    .filter((g) => count(g.id) > 0 && g.players >= group.length)
    .sort((a, b) => count(b.id) - count(a.id))
  const next = picks[0]
  const again = last && (last.teams ? last.players === group.length : last.players >= group.length)
  const offer = again && (!next || count('again') >= count(next.id)) ? 'again' : next?.id
  const propose = (choice: string | null, ready: boolean) => {
    room?.send('vote', { revision: view.game.revision, choice, ready })
    choose(false)
  }
  function launch(
    choice: Choice,
    teams?: Team[],
    byPlayers?: boolean,
    seats = Math.max(2, group.length),
  ) {
    if (paused) return
    if (!host) return propose(choice.id, true)
    if (canChoosePlacement(choice)) {
      if (byPlayers === undefined) return choose(choice)
      choice = choosePlacement(choice, byPlayers)
    }
    const revision = view.game.revision
    const formation = teams
      ? { teams, members: group.map((i) => view.presence[i].peer!) }
      : undefined
    if (
      sendTable(
        choice.versionId
          ? {
              kind: 'release',
              revision,
              versionId: choice.versionId,
              formation,
              ...(seats <= 6 ? { seats } : {}),
            }
          : {
              kind: 'project',
              formation,
              revision,
              definition: definitionFor(choice, seats),
            },
      )
    )
      choose(false)
  }
  const replay = again && (
    <Button
      className="again"
      variant="outline"
      onClick={() =>
        host ? sendTable({ kind: 'again', revision: view.game.revision }) : propose('again', true)
      }
    >
      <RotateCcw />
      {t('Rejouer')} · {last?.name}
      {last?.teams && ' ' + t('· en équipe')}
    </Button>
  )
  return (
    <div
      className={'salon-page online' + (immersive ? ' immersive' : '') + (play ? ' at-table' : '')}
      data-game={view.game.match?.id}
      data-camera={play?.camera}
      data-aim={play?.lens.aim}
      data-clean={!play && clean}
      data-people={view.connected + view.spectators}
      data-theme={view.hall?.decor?.theme ?? salon.decor?.theme ?? 'twilight'}
      data-multi={!!view.tables}
    >
      {play && <TableWaiting view={view} />}
      {play ? (
        project ? (
          <ProjectTools
            view={view}
            controls={project}
            play={play}
            members={() => show(true)}
            media={mediaButton}
          />
        ) : (
          <TableTools media={mediaButton} view={view} play={play} members={() => show(true)} />
        )
      ) : (
        <header className="top">
          <Logo />
          <div className="salon-name">
            <b>{salon.name}</b>
            <small>
              {view.open ? <Globe2 /> : <Lock />}
              {t(
                salon.personal
                  ? view.open
                    ? 'Salon personnel public'
                    : 'Salon personnel privé'
                  : view.open
                    ? 'Salon public'
                    : 'Salon privé',
              )}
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
      )}
      <div className="gather">
        <div className="salon-tools" hidden={!!play}>
          {!inDiscord && (
            <>
              <Button
                aria-label={t('Copier le code')}
                className="copy-code"
                variant="outline"
                onClick={() => copy(code)}
                title={t('Copier le code')}
              >
                <code>{code}</code>
                <Copy />
              </Button>
              <InviteButton />
              {!playerOnly && (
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
              )}
            </>
          )}
          {!play && (
            <Icon title={t('Changer de salon')} onClick={() => visit('door')}>
              <DoorOpen />
            </Icon>
          )}
          {!play && salon.personal && (
            <Icon title={t('Bibliothèque du salon')} onClick={() => visit('library')}>
              <BookOpen />
            </Icon>
          )}
          {!play && !playerOnly && salon.personal && salon.canDecorate && (
            <Icon title={t('Mon atelier')} onClick={() => visit('studio')}>
              <Hammer />
            </Icon>
          )}
          {view.tables && <DeskButton open={() => inspect(-1)} />}
          {!play && (salon.personal ? salon.canDecorate : owner) && (
            <Settings view={view} preview={preview} />
          )}
          <Icon
            title={t(follow ? 'Voir tout le salon' : 'Suivre mon avatar')}
            onClick={() => focus(!follow)}
          >
            {follow ? <ZoomOut /> : <ZoomIn />}
          </Icon>

          {!play && mediaButton}
          {inDiscord && (
            <>
              <InviteButton />
              <RoomAccount compact />
              <LegalMenu />
              <Icon title={t('Masquer les commandes')} onClick={() => hide(true)}>
                <EyeOff />
              </Icon>
            </>
          )}
        </div>
        <div className="walk-tip">
          <span>{t('Cliquez au sol ou utilisez les flèches, ZQSD ou WASD.')}</span>
          <span>{t('Touchez le sol pour marcher.')}</span>{' '}
          {seated && t('Plus vous êtes proches, mieux vous vous entendez.')}
        </div>
        <div className="table-view">
          <div className="hall-stage" ref={stage}>
            {play && view.game.match?.parlor ? (
              <Parlor
                key={view.game.match.id}
                game={view.game}
                seat={view.seat}
                can={play.can}
                choose={play.choose}
                name={(i) => view.presence[i]?.name || view.game.players[i]?.name || 'J' + (i + 1)}
              />
            ) : (
              <MeetingTable
                onPlace={visit}
                panel={panel}
                onScreen={play ? undefined : () => toggle(true)}
                play={play}
                controls={project}
                decorPreview={draft}
                focus={!draft && follow}
                view={view}
                onTable={inspect}
              />
            )}
          </div>
          {view.salon && (
            <MediaCenter
              atTable={!!play}
              setPanel={setPanel}
              owner={view.hall ? view.hall.host === view.hall.slots[view.seat] : owner}
              screen={(view.hall?.decor ?? salon.decor)?.screen !== false}
              controls={controls}
              toggle={toggle}
            />
          )}
        </div>
        {!play && (
          <div className="salon-actions">
            <strong data-free={free} className="table-mood" aria-live="polite">
              {free ? (
                <>{t('Choisissez une table dans le salon')}</>
              ) : (
                <>
                  {desk && (
                    <span>
                      {t('Table')} {index + 1} ·{' '}
                    </span>
                  )}
                  {ready > 0 && (
                    <span className="ready-count">
                      <Check /> {ready}/{group.length} {t(ready === 1 ? 'prêt' : 'prêts')}
                    </span>
                  )}
                  {paused ? (
                    t('Mise à jour prévue')
                  ) : offer ? (
                    <button
                      className="suggestion"
                      disabled={!seated || retrying}
                      onClick={() => {
                        if (!host) return propose(mine?.choice === offer ? null : offer, true)
                        if (offer === 'again')
                          sendTable({ kind: 'again', revision: view.game.revision })
                        else launch(next)
                      }}
                    >
                      {offer === 'again' ? <RotateCcw /> : <ThumbsUp />}
                      {host
                        ? t(offer === 'again' ? 'Rejouer' : 'Lancer')
                        : t(mine?.choice === offer ? 'Voté' : 'Voter')}{' '}
                      ·{' '}
                      {offer === 'again'
                        ? last?.name + (last?.teams ? ' ' + t('· en équipe') : '')
                        : t(next.name)}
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
                </>
              )}
            </strong>
            <div className="row">
              {seated && !free && (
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
              {seated && !free && (
                <Button
                  variant="default"
                  disabled={retrying || paused}
                  onClick={() => choose(true)}
                >
                  <Gamepad2 />
                  {t(host ? 'Choisir un jeu' : 'Proposer un jeu')}
                </Button>
              )}
              {free && (
                <Button variant="default" onClick={() => inspect(-1)}>
                  <Armchair />
                  {t('Choisir une table')}
                </Button>
              )}
              {desk && (
                <Button variant="outline" onClick={() => room?.send('stand')}>
                  {t('Se lever')}
                </Button>
              )}
              {(!seated || (!view.tables && group.length > 1)) && (
                <Button
                  variant="outline"
                  disabled={
                    retrying ||
                    (seated
                      ? view.spectators >= spectatorLimit
                      : group.length >= view.game.players.length)
                  }
                  onClick={() => room?.send('switchSeat')}
                >
                  {seated ? <Eye /> : <Armchair />}
                  {t(seated ? 'Passer en tribune' : 'Prendre place')}
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
      {immersive ? (
        <>
          {clean && !play ? (
            <Icon
              className="hud-restore"
              title={t('Afficher les commandes')}
              onClick={() => hide(false)}
            >
              <Eye />
            </Icon>
          ) : (
            <Chat
              floating
              key={String(!!play) + '-' + view.seat + '-' + view.game.match?.teams?.[view.seat]}
              view={view}
            />
          )}
          {members && (
            <Modal
              title={t('Participants') + ' · ' + (view.connected + view.spectators)}
              close={() => show(false)}
            >
              <InviteButton />
              <PlayerList />
            </Modal>
          )}
        </>
      ) : (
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
      )}
      {!play && (
        <Door
          key={code}
          open={place === 'door'}
          show={() => visit('door')}
          close={() => visit(undefined)}
        />
      )}
      {!play &&
        salon.personal &&
        (place === 'library' || (place === 'studio' && !playerOnly && salon.canDecorate)) && (
          <RoomLibrary id={code} workshop={place === 'studio'} close={() => visit(undefined)} />
        )}
      {!play && selected !== undefined && view.tables && (
        <TableMap view={view} index={selected} close={() => inspect(undefined)} />
      )}
      {!play && typeof games === 'object' && host && seated && !free && !paused && (
        <Modal title={t(games.name)} close={() => choose(true)}>
          <h3>{t('Placement des armées')}</h3>
          <p>
            {t(
              'Gardez les positions du scénario ou laissez chaque camp placer ses figurines dans sa zone avant le premier tour.',
            )}
          </p>
          <div className="return-actions">
            <Button variant="outline" onClick={() => launch(games, undefined, false)}>
              {t('Positions fixes')}
            </Button>
            <Button variant="default" onClick={() => launch(games, undefined, true)}>
              {t('Placement par les joueurs')}
            </Button>
          </div>
        </Modal>
      )}
      {!play && games === true && seated && !free && !paused && (
        <Modal title={t(host ? 'Choisir un jeu' : 'Proposer un jeu')} close={() => choose(false)}>
          <p>
            {t(
              !host
                ? 'Choisissez un jeu pour le proposer à la table. L’hôte pourra le lancer.'
                : 'Les joueurs assis participeront à la partie. Les spectateurs restent en tribune. Les places libres peuvent être rejointes en cours de route.',
            )}
          </p>
          <div className="pick-table">
            {host ? (
              <TablePicker
                key={group.map((i) => view.presence[i]?.peer ?? i).join('-')}
                players={group.map((i) => view.presence[i]?.name || view.game.players[i].name)}
                launch={(choice, teams, seats) => launch(choice, teams, undefined, seats)}
              >
                {replay}
              </TablePicker>
            ) : (
              <>
                {replay}
                <GameShelf voting count={group.length} onPick={launch} />
              </>
            )}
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
