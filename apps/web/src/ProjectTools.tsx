import { waitingForPlayers } from './Bots'
import { TurnControls } from './TurnControls'
import { useAstraPlay, l, label as armyLabel } from './astra/Play'
import { TablePeople } from './TablePeople'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { RuleDialog } from './GameRules'
import { type ProjectGame } from './projectRules'
import { BookOpen, LogOut, PanelRight, Ruler, UsersRound, X } from 'lucide-react'
import { useEditor } from '@tableverse/editor'
import { options } from '@tableverse/engine'
import type { RoomView } from '@tableverse/networking'
import type { Play, ProjectControls } from '@tableverse/renderer'
import type { Measure } from '@tableverse/shared'
import { Icon, Button } from './controls'
import { hold, leave, useRoom } from './Rooms'
import { ReturnToSalon } from './Salon'
import { Social } from './Social'
import { CameraMenu } from './CameraMenu'
import { SeriesPlay, seriesScore } from './SeriesPlay'
import { CardRack } from './Cards'
import { DuelControls } from './Duel'
import { MeasurePanel } from './MeasurePanel'
import { PlayPanel } from './Panels'
import { gameText, translate as t } from './i18n'

type Controls = ProjectControls & { panel?: ReactNode }
export function useProjectControls(view: RoomView, play?: Play): Controls | undefined {
  const { game, seat, board } = view
  const selection = useEditor((s) => s.selected)
  const retrying = useRoom((s) => s.retrying)
  const grips = useRoom((s) => s.grips)
  // The DOM toolbar and the Fiber canvas can commit on different frames.
  // Keep the first point available even if two taps precede the next 3D frame.
  const [measure, setMeasure] = useState<Measure>()
  const latestMeasure = useRef<Measure | undefined>(undefined)
  function onMeasure(value?: Measure) {
    latestMeasure.current = value
    setMeasure(value)
  }
  const enabled = !!play && !game.match
  useEffect(() => {
    onMeasure(undefined)
    if (enabled) useEditor.setState({ selected: [] })
  }, [enabled, view.metadata.name, play?.index, seat])

  const master = !!game.gameMaster && seat === 0
  const canMove =
    !game.runtime?.pending &&
    game.winner === null &&
    !retrying &&
    seat >= 0 &&
    view.connected === game.players.length &&
    (master || !view.turns || seat === game.active)
  const astra = useAstraPlay(board, enabled && game.astra ? game : undefined, seat, canMove)
  if (!enabled) return
  const unit = game.entities.find((e) => e.id === selection[0])
  const choices =
    !astra &&
    canMove &&
    game.active === seat &&
    (game.actions?.remaining ?? 1) > 0 &&
    unit?.components.Unit &&
    unit.components.Ownership === seat
      ? options(board, game.entities, unit, game.runtime)
      : undefined
  const targets = choices?.targets.map((e) => e.id)
  const move: ProjectControls['move'] = (id, position) =>
    useEditor.getState().send({ type: 'move', id, position })
  return {
    measure,
    readMeasure: () => latestMeasure.current,
    onMeasure,
    canMove,
    viewer: seat,
    master,
    selection,
    locks: view.locks,
    grips,
    targets,
    destinations: choices?.points,
    onHold: hold,
    ...astra,
    move,
    onPick(id, multi) {
      const { send, select } = useEditor.getState()
      if (targets?.includes(id)) send({ type: 'pulse', id: selection[0], target: id })
      else select(id, multi)
    },
    onDestination: (position) => move(selection[0], position),
  }
}
// The four workshop scenarios have different objectives even when they share a rules engine.
function projectGuide({ game, metadata }: RoomView): ProjectGame | undefined {
  if (game.series) return game.series
  if (game.duel) return 'duel'
  if (!game.astra) return
  const { goal, rounds } = game.astra.books.rules
  if (metadata.name === 'Mist crossing' && !goal && rounds === 8) return 'astraMist'
  if (metadata.name === 'Twin banners' && goal === 6 && rounds === 6) return 'astraBanners'
  if (metadata.name === 'Beacon run' && goal === 7 && rounds === 6) return 'astraBeacon'
  if (metadata.name === 'First light' && goal === 4 && rounds === 5) return 'astraLight'
}
export function ProjectTools({
  view,
  play,
  members,
  media,
  controls: c,
}: {
  view: RoomView
  play: Play
  members: () => void
  media: ReactNode
  controls: Controls
}) {
  const { game, seat } = view
  const guide = projectGuide(view)
  const [reading, read] = useState(false)
  const [open, show] = useState(() => matchMedia('(min-width: 1040px)').matches)
  useEffect(() => {
    const wide = matchMedia('(min-width: 1040px)')
    const change = () => show(wide.matches)
    wide.addEventListener('change', change)
    return () => wide.removeEventListener('change', change)
  }, [])
  useEffect(() => {
    if (game.runtime?.pending?.seat === seat || (game.astra?.deployment && game.active === seat))
      show(true)
  }, [game.runtime?.pending?.seat, seat, !!game.astra?.deployment, game.active])
  useEffect(() => {
    if (game.astra && c.selection[0]) show(true)
  }, [c.selection[0], !!game.astra])
  const player = game.players[seat]
  const hand = player?.hand
  const rack = hand?.length ? hand : undefined
  const canPlay = !game.runtime?.pending && c.canMove && (!view.turns || seat === game.active)
  const decks = game.entities.filter(
    (e) =>
      e.components.Deck &&
      !e.locked &&
      (e.components.Ownership === undefined || e.components.Ownership === seat),
  )
  const pile = decks.length === 1 ? decks[0] : undefined
  const toggle = () => c.onMeasure?.(c.measure ? undefined : { shape: 'line', snap: false })
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, [contenteditable]'))
        return
      if (e.key === 'Escape') c.onMeasure?.(undefined)
      if (!e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'm') toggle()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  const turn =
    view.connected < game.players.length
      ? t('En attente') + ' · ' + view.connected + '/' + game.players.length
      : game.astra?.deployment
        ? canPlay
          ? l('Placez vos figurines', 'Place your miniatures')
          : t('Déploiement') +
            ' · ' +
            (view.presence[game.active]?.name || t(game.players[game.active].name))
        : canPlay
          ? t('À vous de jouer')
          : (view.presence[game.active]?.name || game.players[game.active].name) + ' ' + t('joue')
  return (
    <>
      <div className="felt-bar">
        <ReturnToSalon view={view} />
        <div className="felt-title">
          <b>{game.astra || game.series ? t(view.metadata.name) : view.metadata.name}</b>
          <small>
            {t('Table')} {play.index + 1} ·{' '}
            {game.astra?.deployment ? t('Déploiement') : t('Tour') + ' ' + game.turn}
          </small>
        </div>
        <TurnControls view={view} />
        <Social inline />
        {media}
        <Icon title={t('Participants')} onClick={members}>
          <UsersRound />
        </Icon>
        <Icon title={t('Mesurer · M')} active={!!c.measure} onClick={toggle}>
          <Ruler />
        </Icon>
        {guide && (
          <Icon title={t('Règles')} onClick={() => read(true)}>
            <BookOpen />
          </Icon>
        )}
        <Icon title={t('Actions de jeu')} active={open} onClick={() => show(!open)}>
          <PanelRight />
        </Icon>
        <Icon title={t('Quitter la salle')} onClick={leave}>
          <LogOut />
        </Icon>
      </div>
      {reading && guide && (
        <RuleDialog
          id={guide}
          name={t(view.metadata.name)}
          duel={game.duelVariant}
          close={() => read(false)}
        />
      )}
      <CameraMenu play={play} />
      {open && (
        <aside className="right project-panel">
          <Icon className="panel-close" title={t('Fermer')} onClick={() => show(false)}>
            <X />
          </Icon>
          {c.panel ?? <PlayPanel online viewer={seat} />}
        </aside>
      )}
      {!play.lens.overview && (
        <div className="project-hud">
          <TablePeople
            view={view}
            score={
              game.series
                ? (i) => seriesScore(game, i)
                : rack
                  ? (i) => (
                      <>
                        {game.players[i].health} {t('PV')} · {game.players[i].gold} {t('or')}
                      </>
                    )
                  : undefined
            }
          />
          {waitingForPlayers(view) ? null : c.measure ? (
            <MeasurePanel
              board={view.board}
              entities={game.entities}
              value={c.measure}
              set={c.onMeasure!}
            />
          ) : game.series === 'arcane' && player ? (
            <>
              <div className="hand-actions arcane-bar">
                <small role="status">{turn}</small>
                <SeriesPlay s={game} board={view.board} can={canPlay} me={seat} compact />
              </div>
              <CardRack cards={player.hand} can={canPlay} gold={player.gold} arcane />
            </>
          ) : game.duel ? (
            <DuelControls game={game} />
          ) : (
            <>
              {rack && (
                <>
                  <div className="hand-actions">
                    <small role="status">{turn}</small>
                    {pile && (
                      <Button
                        variant="outline"
                        disabled={!canPlay || !pile.components.Deck!.cards.length}
                        onClick={() => useEditor.getState().send({ type: 'draw', id: pile.id })}
                      >
                        {t('Piocher ·')} {pile.components.Deck!.cards.length}
                      </Button>
                    )}
                    {view.turns && (
                      <Button
                        variant="default"
                        disabled={!canPlay || game.runtime?.menu?.canEnd === false}
                        onClick={() => useEditor.getState().send({ type: 'end' })}
                      >
                        {t('Terminer le tour')}
                      </Button>
                    )}
                  </div>
                  <CardRack cards={rack} can={canPlay} gold={player.gold} />
                </>
              )}
              {!rack && (
                <div className="felt-status" role="status">
                  <strong>{turn}</strong>
                  {game.events[0] && (
                    <small>
                      {game.events[0].type === 'deployment'
                        ? armyLabel(game.events[0].message)
                        : gameText(game.events[0].message)}
                    </small>
                  )}
                  {!open && game.series && game.series !== 'arcane' && (
                    <SeriesPlay s={game} board={view.board} can={canPlay} me={seat} compact />
                  )}
                  {!open && (
                    <Button variant="default" onClick={() => show(true)}>
                      {t('Actions de jeu')}
                    </Button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </>
  )
}
