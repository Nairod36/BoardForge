import { LanguagePicker } from './LanguagePicker'
import { gameText, sideLabel, translate } from './i18n'
import { MechanicActions } from './MechanicActions'
import { Mechanics } from './Mechanics'
import { useState, useRef, useMemo } from 'react'
import {
  ArrowLeft,
  Play,
  RotateCcw,
  Undo2,
  Redo2,
  Download,
  Upload,
  Plus,
  Folder,
  UsersRound,
  Shuffle,
} from 'lucide-react'
import { useEditor } from '@tableverse/editor'
import { project, start, canRecharge } from '@tableverse/engine'
import { preset, type Play as TablePlay } from '@tableverse/renderer'
import { edition, blank } from '@tableverse/asset-library'
import {
  collection,
  allied,
  fromJSON,
  face,
  type GameDefinition,
  type GameState,
  type Title,
} from '@tableverse/game-schema'
import type { RoomView } from '@tableverse/networking'
import { Icon, Button, Modal } from './controls'
import { StakeControl } from './FeltActions'
import { variant, VariantSummary, TeamSettings, Knobs, Triggers } from './VariantRules'
import { MeetingTable } from './MeetingTable'
import { Projects } from './Projects'
import { Gallery } from './Gallery'
import { RoomDialog, hosted } from './Rooms'
import { CampaignTemplates } from './CampaignTemplates'

function Preview({
  state,
  doc,
  testing,
}: {
  state: GameState
  doc: GameDefinition
  testing: boolean
}) {
  const { send } = useEditor()
  const [lens, steer] = useState(() => preset('table'))
  const seat = state.runtime?.pending?.seat ?? state.active
  const game = project(state, seat),
    m = game.match
  const online = game.players.map((_, i) => i)
  const view: RoomView = {
    game,
    seat,
    connected: online.length,
    online,
    open: false,
    presence: Object.fromEntries(
      online.map((i) => [
        i,
        {
          name: game.players[i].name,
          animal: (['fox', 'cat', 'rabbit', 'panda', 'bear', 'deer'] as const)[i],
          voice: 'off',
        },
      ]),
    ),
    spectators: 0,
    turns: true,
    metadata: doc.metadata,
    path: doc.settings.path,
    board: doc.board,
    chat: [],
    teamChat: [],
    spectatorChat: [],
    locks: {},
  }
  const can = testing && game.winner === null
  const play: TablePlay = {
    lens,
    steer,
    index: 0,
    seat,
    can,
    camera: lens.mode,
    preview() {},
    choose(move) {
      if (m && can && m.choices.includes(move))
        send({ type: 'choose', index: m.choices.indexOf(move) })
    },
  }
  return (
    <div className="variant-preview">
      <div className="variant-scene">
        <MeetingTable view={view} play={play} />
      </div>
      <div className="variant-angles">
        {(['table', 'close'] as const).map((mode) => (
          <button key={mode} aria-pressed={lens.mode === mode} onClick={() => steer(preset(mode))}>
            {mode === 'table' ? 'Table' : translate('Gros plan')}
          </button>
        ))}
      </div>
      <div className="variant-scores">
        {game.players.map((p, i) => (
          <span key={i} data-active={seat === i} style={{ borderColor: p.color }}>
            {sideLabel(p.name)} {m?.teams?.[i]} ·{' '}
            {game.duel
              ? p.health + ' ' + translate('PV ·') + ' ' + p.points + ' pts'
              : p.points + ' pts'}{' '}
            {m && !m.width ? '· ' + m.handSizes[i] + ' ' + translate('cartes') : ''}
          </span>
        ))}
      </div>
    </div>
  )
}
function TestPanel({ game }: { game: GameState }) {
  const { send, doc } = useEditor()
  const a = game.runtime?.pending?.seat ?? game.active
  const projected = project(game, a)
  const m = projected.match
  const target = m?.classic?.exposed
  return (
    <section className="variant-test">
      <h2>{translate(doc.metadata.name)}</h2>
      <MechanicActions game={projected} seat={a} board={doc.board} />
      <p>
        {translate('Test local ·')} {sideLabel(game.players[a].name)} {translate('· Coup')}{' '}
        {game.turn}
      </p>
      {m?.teams &&
        m.hands.map(
          (h, i) =>
            i !== a &&
            h.length > 0 && (
              <p key={i}>
                {sideLabel(game.players[i].name)} ·{' '}
                {h.map((c) => face(m.id, c, m.variant)).join(', ')}
              </p>
            ),
        )}
      {target !== undefined && m && (
        <div className="variant-reactions">
          <Button onClick={() => send({ type: 'gale', choice: 'recover' }, target)}>
            {translate('Rafale ! · J')}
            {target + 1}
          </Button>
          {game.players.map(
            (p, i) =>
              !allied(m, i, target) && (
                <Button key={i} onClick={() => send({ type: 'gale', choice: 'counter' }, i)}>
                  {translate('Contre-Rafale ! · J')}
                  {i + 1}
                </Button>
              ),
          )}
        </div>
      )}
      {game.winner !== null && (
        <strong role="status">
          {m?.victors.length === 0
            ? translate('Match nul')
            : translate('Victoire ·') +
              ' ' +
              (m?.victors ?? [game.winner]).map((i) => game.players[i].name).join(' et ')}
        </strong>
      )}
      <div className="variant-moves">
        {game.duel && game.winner === null && (
          <>
            <Button variant="default" onClick={() => send({ type: 'duel', choice: 'strike' })}>
              {translate('Attaquer')}
            </Button>
            <Button
              disabled={!canRecharge(game, a)}
              onClick={() => send({ type: 'duel', choice: 'guard' })}
            >
              {translate('Recharger')}
            </Button>
          </>
        )}
        {m?.stakes && (
          <StakeControl
            key={game.revision}
            m={m}
            choose={(o) => send({ type: 'choose', index: m.choices.indexOf(o) })}
          />
        )}
        {m?.choices.map(
          (o, i) =>
            o.amount === undefined && (
              <button key={i} onClick={() => send({ type: 'choose', index: i })}>
                {gameText(o.label)}
                {o.cell !== undefined
                  ? ' · ' + (o.from !== undefined ? o.from + 1 + ' → ' : '') + (o.cell + 1)
                  : ''}
                {o.detail && <small>{gameText(o.detail)}</small>}
              </button>
            ),
        )}
      </div>
      <h3>{translate('Journal')}</h3>
      {game.events.slice(0, 6).map((e) => (
        <p key={e.revision}>
          {translate('J')}
          {e.player + 1} · {gameText(e.message)}
        </p>
      ))}
    </section>
  )
}
export function VariantWorkshop({
  id,
  download,
}: {
  id: Title | 'duel'
  download: (name: string, d: GameDefinition) => void
}) {
  const {
    doc,
    edit,
    game,
    play,
    load,
    past,
    future,
    undo,
    seek,
    timeline,
    notice,
    status,
    notify,
  } = useEditor()
  const [tab, change] = useState('Jeu')
  const [modal, show] = useState('')
  const [version, setVersion] = useState<{ id: string; listed: boolean }>()
  const file = useRef<HTMLInputElement>(null)
  const close = () => show('')
  const source = id === 'duel' ? undefined : collection[id]
  const v = doc.settings.variant
  const meta = doc.metadata
  const preview = useMemo(() => game ?? start(doc), [game, doc])
  return (
    <div className="atlas variant-editor">
      <header>
        {hosted && (
          <a href="/#/" aria-label={translate('Retour aux salons')}>
            <ArrowLeft size={18} />
          </a>
        )}
        <strong>
          {translate('Atelier ·')} {translate(source?.name ?? 'Duel des remparts')}
        </strong>
        <LanguagePicker />
        {game ? (
          <>
            <Icon
              title={translate('Coup précédent')}
              disabled={!timeline?.cursor}
              onClick={() => seek(timeline!.cursor - 1)}
            >
              <Undo2 />
            </Icon>
            <Icon
              title={translate('Coup suivant')}
              disabled={!timeline || timeline.cursor === timeline.actions.length}
              onClick={() => seek(timeline!.cursor + 1)}
            >
              <Redo2 />
            </Icon>
            <Button onClick={() => play(false)}>{translate('Quitter le test')}</Button>
          </>
        ) : (
          <>
            <Icon title={translate('Nouveau projet')} onClick={() => show('new')}>
              <Plus />
            </Icon>
            <Icon title={translate('Annuler')} disabled={!past.length} onClick={() => undo()}>
              <Undo2 />
            </Icon>
            <Icon
              title={translate('Rétablir')}
              disabled={!future.length}
              onClick={() => undo(true)}
            >
              <Redo2 />
            </Icon>
            <Icon title={translate('Exporter le projet')} onClick={() => download(meta.name, doc)}>
              <Download />
            </Icon>
            <Icon title={translate('Importer un projet')} onClick={() => file.current?.click()}>
              <Upload />
            </Icon>
            <input
              type="file"
              hidden
              ref={file}
              accept=".json"
              onChange={async (e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (f)
                  try {
                    load(fromJSON(await f.text()))
                  } catch {
                    notify('Projet invalide')
                  }
              }}
            />
            {hosted && (
              <>
                <Button onClick={() => show('projects')}>
                  <Folder /> {translate('Mes projets')}
                </Button>
                <Button onClick={() => show('gallery')}>{translate('Publier')}</Button>
                <Button
                  onClick={() => {
                    setVersion(undefined)
                    show('room')
                  }}
                >
                  <UsersRound /> {translate('En ligne')}
                </Button>
              </>
            )}
            <Mechanics />
            <Button variant="default" onClick={() => play(true)}>
              <Play /> {translate('Tester')}
            </Button>
          </>
        )}
      </header>
      <div className="variant-body">
        <Preview state={preview} doc={doc} testing={!!game} />
        <div className="variant-side">
          {game ? (
            <TestPanel game={game} />
          ) : (
            <>
              <nav>
                {['Jeu', 'Paramètres', 'Effets', 'Manuel'].map((name) => (
                  <button key={name} aria-pressed={tab === name} onClick={() => change(name)}>
                    {translate(name)}
                  </button>
                ))}
              </nav>
              {tab === 'Jeu' ? (
                <>
                  <h2>{translate('Ma variante')}</h2>
                  <label>
                    {translate('Nom du projet')}
                    <input
                      key={translate(meta.name)}
                      defaultValue={translate(meta.name)}
                      maxLength={70}
                      onBlur={(e) => {
                        const name = e.target.value.trim()
                        if (name && name !== translate(meta.name))
                          edit('Nom', (d) => (d.metadata.name = name))
                        else e.target.value = translate(meta.name)
                      }}
                    />
                  </label>
                  <label>
                    Description
                    <textarea
                      key={translate(meta.description)}
                      rows={3}
                      maxLength={1000}
                      defaultValue={translate(meta.description)}
                      onBlur={(e) => {
                        const text = e.target.value
                        if (text !== translate(meta.description))
                          edit('Description', (d) => (d.metadata.description = text))
                      }}
                    />
                  </label>
                  {id !== 'duel' && (
                    <>
                      <label>
                        {translate('Joueurs')}
                        <select
                          aria-label={translate('Joueurs')}
                          value={doc.players.length}
                          onChange={(e) =>
                            edit('Joueurs', (d) => {
                              delete d.settings.teams
                              const seats = +e.target.value
                              d.players = edition(id, seats).players.map(
                                (p, i) => d.players[i] ?? p,
                              )
                            })
                          }
                        >
                          {Array.from({ length: collection[id].max - 1 }, (_, i) => (
                            <option value={i + 2} key={i}>
                              {i + 2} {translate('joueurs')}
                            </option>
                          ))}
                        </select>
                      </label>
                      <TeamSettings id={id} />
                    </>
                  )}
                  <div className="variant-members">
                    {doc.players.map((p, i) => (
                      <div key={i}>
                        <input
                          aria-label={translate('Couleur J') + (i + 1)}
                          type="color"
                          value={p.color}
                          onChange={(e) =>
                            edit('Couleur', (d) => (d.players[i].color = e.target.value))
                          }
                        />
                        <input
                          aria-label={translate('Nom J') + (i + 1)}
                          key={sideLabel(p.name)}
                          defaultValue={sideLabel(p.name)}
                          maxLength={40}
                          onBlur={(e) => {
                            const name = e.target.value.trim()
                            if (name && name !== sideLabel(p.name))
                              edit('Joueur', (d) => (d.players[i].name = name))
                            else e.target.value = sideLabel(p.name)
                          }}
                        />
                      </div>
                    ))}
                  </div>
                  <Button
                    variant="outline"
                    onClick={() =>
                      edit(
                        'Distribution',
                        (d) => (d.settings.seed = 1 + Math.floor(Math.random() * 2147483646)),
                      )
                    }
                  >
                    <Shuffle /> {translate('Nouvelle distribution')}
                  </Button>
                  <p>
                    {translate(
                      'La table présente le jeu de départ. Lancez un test pour jouer chaque siège à tour de rôle.',
                    )}
                  </p>
                </>
              ) : tab === 'Paramètres' ? (
                <Knobs id={id} />
              ) : tab === 'Effets' ? (
                <Triggers id={id} />
              ) : (
                <>
                  <label>
                    {translate('Consignes de la variante')}
                    <textarea
                      rows={5}
                      maxLength={1800}
                      key={v?.guide}
                      defaultValue={v?.guide ?? ''}
                      placeholder={translate('Expliquez vos objectifs aux joueurs…')}
                      onBlur={(e) => edit('Consignes', (d) => (variant(d).guide = e.target.value))}
                    />
                  </label>
                  {v && <VariantSummary settings={v} id={id} />}
                  <h3>{translate('Règles du modèle')}</h3>
                  {(
                    source?.rules ?? [
                      'Rechargez votre bouclier ou frappez votre adversaire. Le premier à perdre tous ses points de vie est éliminé.',
                    ]
                  ).map((r) => (
                    <p key={r}>{translate(r)}</p>
                  ))}
                </>
              )}
              <small>{translate(status)}</small>
            </>
          )}
        </div>
      </div>
      {notice && (
        <div className="toast" role="status">
          {gameText(notice)}
        </div>
      )}
      {modal === 'new' && (
        <Modal title={translate('Nouveau projet')} close={close}>
          <CampaignTemplates close={close} />
          <Button onClick={() => load(blank())}>{translate('Créer un plateau libre')}</Button>
        </Modal>
      )}
      {modal === 'projects' && <Projects close={close} />}
      {modal === 'gallery' && (
        <Gallery
          close={close}
          account={() => show('projects')}
          launch={(id, listed) => {
            setVersion({ id, listed })
            show('room')
          }}
        />
      )}
      {modal === 'room' && (
        <RoomDialog close={close} versionId={version?.id} listed={version?.listed} />
      )}
    </div>
  )
}
