import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  ArrowLeft,
  Play,
  Undo2,
  Redo2,
  Upload,
  Download,
  Plus,
  Folder,
  UsersRound,
  Scan,
  Save,
} from 'lucide-react'
import { translate, templateLabel } from '../i18n'
import { WorkshopNav } from '../WorkshopNav'
import { useEditor, builder, type Workspace } from '@tableverse/editor'
import { blank, placeAstra, refit } from '@tableverse/asset-library'
import { astra as A, project, start } from '@tableverse/engine'
import { Scene, type SceneProps } from '@tableverse/renderer'
import { fromJSON, type Vec, type GameDefinition } from '@tableverse/game-schema'
import type { Measure } from '@tableverse/shared'
import { Modal, Icon } from '../controls'
import { CampaignTemplates } from '../CampaignTemplates'
import { Projects } from '../Projects'
import { Logo } from '../Logo'
import { Gallery } from '../Gallery'
import { hosted, RoomDialog } from '../Rooms'
import { MeasurePanel } from '../MeasurePanel'
import { CreationHeader } from './Create'
import { Army, Field, Files, Rules, type Update } from './Books'
import { KeywordLab, WordSlots } from './Keywords'
import { Num, Select, Flag, Text, Size } from './Fields'
import { l, label, at, useAstraPlay } from './Play'

export type ArmyTools = {
  panel: ReactNode
  scene: Pick<SceneProps, 'tactical' | 'selection' | 'entities' | 'destinations' | 'targets'>
}

export function AstraStudio({
  download,
  layout,
}: {
  layout: (tools?: ArmyTools) => ReactNode
  download: (name: string, d: GameDefinition) => void
}) {
  const {
    doc,
    game,
    workspace: tab,
    authoring,
    profileToOpen,
    goTo: page,
    save,
    play,
    send,
    edit,
    undo,
    select,
    selected,
    past,
    future,
    load,
    status,
    notice,
    notify,
    seek,
    timeline,
  } = useEditor()
  const a = doc.settings.astra!,
    b = doc.board
  const [tool, choose] = useState('select'),
    [watch, viewpoint] = useState('active'),
    [pattern, setPattern] = useState(0),
    [turns, spin] = useState(0),
    [anchor, hoverAnchor] = useState<number>(),
    [view, look] = useState({ name: 'home' })
  const [modal, show] = useState(''),
    [version, publish] = useState<{ id: string; listed: boolean }>()
  const [profile, pick] = useState(
      () => doc.entities.find((e) => e.id === selected[0])?.components.Astra?.profile ?? 'scout',
    ),
    [seat, side] = useState(0),
    [angle, rotate] = useState(0)
  useEffect(() => {
    if (seat >= doc.players.length) side(0)
    if (tool === 'start' && !a.field.starts) choose('select')
  }, [doc.players.length, seat, tool, a.field.starts])
  const [cells, mark] = useState<number[]>([]),
    [index, set] = useState(0),
    [erase, clear] = useState(false),
    [snap, magnet] = useState(true),
    [stretch, extend] = useState(false),
    [stack, attach] = useState(false),
    [deck, upper] = useState(false)
  const [preview, previewSet] = useState<ReturnType<typeof builder.generate>>(),
    [ghost, ghostSet] = useState<GameDefinition>(),
    [measure, ruler] = useState<Measure>()
  const file = useRef<HTMLInputElement>(null)
  const close = () => show('')
  const watching = watch !== 'active'
  const who = game && watching ? Number(watch) : (game?.active ?? 0)
  const state = useMemo(
    () => (game ? project(game, who) : start(doc, doc.settings.seed, true)),
    [game, doc, who],
  )
  const issues = useMemo(() => builder.deployment(doc), [doc])
  const o = doc.entities.find((q) => q.id === selected[0]),
    e = o && A.piece(o),
    model = o && A.profile(a, o)
  useEffect(() => {
    if (tab === 'army' && profileToOpen) {
      pick(profileToOpen)
      useEditor.setState({ profileToOpen: undefined })
    } else if (tab === 'army' && model) pick(model.id)
  }, [tab, o?.id, profileToOpen])
  const display = preview?.doc ?? ghost ?? doc
  const p = a.army.profiles.find((q) => q.id === profile) ?? a.army.profiles[0]
  const z = a.field.zones[Math.min(index, a.field.zones.length - 1)]
  const constructing = tab === 'layout' || tab === 'relief' || tab === 'armies'
  const starts = a.field.starts
  const paintingStart = tool === 'start' && !!starts
  const zones = paintingStart
    ? starts.flatMap((area, i) => area.map((n) => ({ n, color: doc.players[i]?.color ?? '#ccc' })))
    : []
  const measureMove = tool === 'route' && !game
  const template = a.army.formations?.[pattern]
  const arranging = tool === 'formation' && !!template
  const placement = useMemo(() => {
    if (!arranging || !template || anchor === undefined || template.grid !== b.grid) return
    const cells = builder.formationCells(b, template, anchor, turns)
    return cells.filter((n) => n >= 0)
  }, [arranging, b, template, anchor, turns])
  const viewer = game ? who : (o?.components.Ownership ?? 0)
  const shown = useMemo(
    () => (game ? state : measureMove ? { ...project(state, viewer), active: viewer } : undefined),
    [game, state, measureMove, viewer],
  )
  const session = useAstraPlay(b, shown, viewer, !game || !watching, measureMove)
  const update: Update = (f) => {
    previewSet(undefined)
    edit(tab, (d) => {
      f(d.settings.astra!, d)
      refit(d)
    })
  }
  function mode(t: string) {
    choose(t)
    hoverAnchor(undefined)
    ruler(undefined)
    mark([])
    ghostSet(undefined)
    previewSet(undefined)
  }
  function change(key: Workspace) {
    page(key)
    attach(false)
    mode('select')
    if (key === 'army' && model) pick(model.id)
  }
  const type = tool === 'figure' || tool === 'decor'
  const brush = tool === 'zone' || paintingStart
  function paint(points: number[]) {
    if (paintingStart) {
      update((x) => {
        const areas = x.field.starts!
        for (const [i, area] of areas.entries()) {
          if (!erase || i === seat) areas[i] = area.filter((n) => !points.includes(n))
        }
        if (!erase) (areas[seat] ??= []).push(...points)
      })
      mark([])
    } else if (tool === 'zone' && z)
      update((x, d) => {
        const row = x.field.zones[a.field.zones.indexOf(z)]
        row.cells = erase
          ? row.cells.filter((n) => !points.includes(n))
          : [...new Set([...row.cells, ...points])]
        builder.recolor(d, z.cells)
      })
    else mark(points)
  }
  function drop(id: string, pos: Vec, multi: boolean) {
    const n = at(b, pos),
      hit = doc.entities.find((v) => v.id === id)
    if (measureMove) {
      if (hit && A.live(hit)) select(id)
      else session?.tactical?.hover(pos)
      return
    }
    if (tool === 'formation' && !template) return
    if (arranging && template) {
      try {
        const group = builder.deployFormation(doc, template, n, seat, turns)
        edit('Formation · ' + template.name, (d) => Object.assign(d, group.doc))
        select(group.ids[0])
        hoverAnchor(undefined)
      } catch (err) {
        notify(label((err as Error).message))
      }
      return
    }
    if (type) {
      if ((tool === 'figure') !== (p.role === 'figure')) {
        notify(l('Choisissez un profil compatible', 'Select a compatible profile'))
        return
      }
      let created = ''
      update((x, d) => {
        const q = x.army.profiles.find((v) => v.id === p.id)!
        const entry = placeAstra(d, q, n, seat)
        created = entry.id
        entry.components.Transform.rotation[1] = angle
        if (stack && tool === 'decor' && !hit)
          throw Error(l('Choisissez une surface empilable.', 'Choose a stacking surface.'))
        if (stack && hit && tool === 'decor') {
          if (!A.profile(a, hit).support)
            throw Error(l('Support incompatible', 'Incompatible support'))
          A.piece(entry).support = hit.id
          A.piece(entry).at = A.piece(hit).at
        }
        if (tool === 'figure') {
          A.piece(entry).level = Number(deck)
          refit(d)
          const s = start(d, d.settings.seed, true),
            reason = A.routes(b, s, s.entities.at(-1)!, 'individual', true).reason
          if (reason) throw Error(label(reason))
        }
      })
      if (useEditor.getState().doc !== doc) select(created)
      return
    }
    if (hit && !(tool === 'move' && e && o && A.live(o) && !A.live(hit))) {
      select(id, multi)
      pick(A.piece(hit).profile)
      return
    }
    if (e && o && tool === 'move') {
      update((_x, d) => {
        const q = d.entities.find((v) => v.id === o.id)!
        A.piece(q).at = n
        A.piece(q).generated = false
        A.piece(q).level = Number(deck && A.live(q))
        delete A.piece(q).support
        if (q.components.CustomProperties) delete q.components.CustomProperties.free
        if (A.piece(q).layout) A.piece(q).layout!.offset = [0, 0, 0]
        refit(d)
        if (A.live(q)) {
          const s = start(d, d.settings.seed, true),
            reason = A.routes(
              b,
              s,
              s.entities.find((v) => v.id === o.id)!,
              'individual',
              true,
            ).reason
          if (reason) throw Error(label(reason))
        }
      })
    } else select('')
  }
  const line = tool === 'decor' && builder.linear(p) && !stack
  function generate(seed: number) {
    try {
      previewSet(builder.generate(doc, seed))
    } catch (e) {
      notify((e as Error).message)
    }
  }
  function segment(to: Vec, done: boolean, source: { from: Vec } | { id: string; end: 0 | 1 }) {
    try {
      const d = structuredClone(doc)
      const run =
        'from' in source
          ? builder.wallLine(d, p, source.from, to, snap, stretch)
          : builder.extendSegment(d, source.id, source.end, to, snap, stretch)
      if (!run.length) {
        ghostSet(undefined)
        return
      }
      if (done) {
        ghostSet(undefined)
        edit(l('Assemblage', 'Assembly'), (q) => Object.assign(q, d))
        if (useEditor.getState().doc !== doc) select(run.at(-1)!.id)
      } else ghostSet(d)
    } catch (err) {
      ghostSet(undefined)
      if (done) notify(label((err as Error).message))
    }
  }
  function drag(from: Vec, to: Vec, done: boolean) {
    if (line) {
      segment(to, done, { from })
      return
    }
    const points = builder.cells(b, at(b, from), at(b, to))
    if (done) paint(points)
    else mark(points)
  }
  const t = o?.components.Transform,
    s = model ? model.scale * b.cellSize : 1
  const volume =
    t && model && e
      ? {
          point: t.position,
          round: model.role === 'figure',
          yaw: t.rotation[1],
          size: (model.role === 'figure'
            ? [s * model.base, s * model.height, s * model.base]
            : [s * model.width * e.span, s * model.height, s * model.depth]) as Vec,
        }
      : undefined
  const highlights =
    placement ??
    (brush
      ? cells
      : e && o && A.live(o)
        ? A.footprint(b, e.at, Math.max(0, A.radius(a, o) - a.rules.tolerance))
        : [])
  const tactical: SceneProps['tactical'] = game
    ? session!.tactical
    : {
        hover: (v) => (arranging ? hoverAnchor(at(b, v)) : session?.tactical?.hover(v)),
        objectives: a.field.zones
          .filter((row) => row.objective && row.cells.length)
          .map((row) => ({
            point: A.center(b, row.cells[0]),
            name: row.name,
            color: '#ffce72',
            points: row.objective!.points,
          })),
        select: drop,
        cancel: () => {
          ghostSet(undefined)
          mark([])
        },
        handles:
          tab === 'armies' &&
          !brush &&
          !measure &&
          !stack &&
          o &&
          model &&
          builder.linear(model) &&
          !e?.support &&
          tool !== 'move'
            ? builder.anchors(b, o, model).map((point, i) => ({
                point,
                name:
                  (stretch
                    ? l('Étirer le segment', 'Stretch segment')
                    : l('Répéter le segment', 'Repeat segment')) +
                  ' · ' +
                  (i + 1),
                drag: (to, done) => segment(to, done, { id: o.id, end: i === 0 ? 0 : 1 }),
              }))
            : undefined,
        drag: line || brush ? drag : undefined,
        cells: [...zones.map(({ n }) => A.center(b, n)), ...highlights.map((n) => A.center(b, n))],
        cellColors: paintingStart ? zones.map((row) => row.color) : undefined,
        volume: measureMove || arranging || brush || preview ? undefined : volume,
        paths: session?.tactical?.paths,
      }
  const missing = doc.players
    .map((_, i) => i)
    .filter(
      (i) => !doc.entities.some((o) => o.components.Ownership === i && o.components.Unit?.health),
    )
  const tools = [
    ['select', l('Inspecter', 'Inspect')],
    ['figure', l('Figurines', 'Miniatures')],
    ['decor', l('Décors', 'Scenery')],
    ...(a.mode === 'wargame' ? [['formation', l('Formations', 'Formations')]] : []),
    ['route', l('Trajet', 'Route')],
    ['zone', l('Zones de terrain', 'Terrain zones')],
  ]
  function begin() {
    mode('select')
    page('layout')
    viewpoint('active')
    play(!game)
  }
  return (
    <section className="astra">
      <header>
        {authoring ? (
          <CreationHeader />
        ) : (
          <>
            {hosted && (
              <a href="/#/" title={l('Salons', 'Rooms')}>
                <ArrowLeft size={18} />
              </a>
            )}
            <Logo />
            {game ? (
              <>
                <strong>{templateLabel(doc.metadata.name)}</strong>
                <Select
                  name={l('Vue de', 'View as')}
                  value={watch}
                  items={['active', '-1', ...doc.players.map((_, i) => String(i))]}
                  names={[
                    l('Joueur actif', 'Active player'),
                    l('Spectateur', 'Spectator'),
                    ...doc.players.map((p) => p.name),
                  ]}
                  on={(v) => {
                    select('')
                    ruler(undefined)
                    viewpoint(v)
                  }}
                />
                {timeline && (
                  <>
                    <Icon
                      title={l('Reculer', 'Back')}
                      disabled={!timeline.cursor}
                      onClick={() => seek(timeline.cursor - 1)}
                    >
                      <Undo2 />
                    </Icon>
                    <Icon
                      title={l('Avancer', 'Forward')}
                      disabled={timeline.cursor === timeline.actions.length}
                      onClick={() => seek(timeline.cursor + 1)}
                    >
                      <Redo2 />
                    </Icon>
                  </>
                )}
              </>
            ) : (
              <>
                <Text
                  name=""
                  max={70}
                  value={doc.metadata.name}
                  on={(v) => edit('Title', (d) => (d.metadata.name = v))}
                />
                <Icon title={l('Nouveau projet', 'New project')} onClick={() => show('new')}>
                  <Plus />
                </Icon>
                <Icon
                  title={l('Annuler', 'Undo')}
                  onClick={() => {
                    undo()
                    previewSet(undefined)
                  }}
                  disabled={!past.length}
                >
                  <Undo2 />
                </Icon>
                <Icon
                  title={l('Rétablir', 'Redo')}
                  onClick={() => {
                    undo(true)
                    previewSet(undefined)
                  }}
                  disabled={!future.length}
                >
                  <Redo2 />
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
                      } catch (err) {
                        notify(String(err))
                      }
                  }}
                />
                <Icon
                  title={l('Importer un projet', 'Import project')}
                  onClick={() => file.current?.click()}
                >
                  <Upload />
                </Icon>
                <Icon
                  title={l('Exporter le projet', 'Export project')}
                  onClick={() => download(doc.metadata.name, doc)}
                >
                  <Download />
                </Icon>
                {hosted && (
                  <>
                    <Icon title={l('Mes projets', 'My projects')} onClick={() => show('projects')}>
                      <Folder />
                    </Icon>
                    <button disabled={!!issues.length} onClick={() => show('gallery')}>
                      {l('Publier', 'Publish')}
                    </button>
                    <Icon
                      disabled={!!issues.length}
                      title={l('Multijoueur', 'Multiplayer')}
                      onClick={() => {
                        publish(undefined)
                        show('room')
                      }}
                    >
                      <UsersRound />
                    </Icon>
                  </>
                )}
                <small>{translate(status)}</small>
                <Icon
                  title={l('Enregistrer', 'Save')}
                  onClick={() => {
                    save()
                    notify(translate(useEditor.getState().status))
                  }}
                >
                  <Save />
                </Icon>
              </>
            )}
            <button
              className="as-go"
              title={
                !game && issues.length ? l('Vérifier les positions', 'Check positions') : undefined
              }
              onClick={() => {
                if (!game && issues.length) change('armies')
                else begin()
              }}
            >
              <Play size={14} />
              {game ? l('Retour à l’atelier', 'Back to editor') : l('Tester', 'Playtest')}
            </button>
          </>
        )}
      </header>
      {!game && <WorkshopNav onChange={change} />}
      {constructing && !game ? (
        layout(
          tab === 'armies'
            ? {
                panel: <div className="as-panel terrain-controls">{sidebar()}</div>,
                scene: {
                  tactical,
                  selection: tactical?.handles?.length || brush ? [] : selected,
                  entities: measureMove ? shown!.entities : display.entities,
                  destinations: session?.destinations,
                  targets: session?.targets,
                },
              }
            : undefined,
        )
      ) : !game && tab !== 'field' ? (
        <main className="book-page" key={tab}>
          {notice && (
            <output role="status" className="as-toast">
              {label(notice)}
            </output>
          )}
          <div className="as-panel">{sidebar()}</div>
        </main>
      ) : (
        <>
          <div className="as-world">
            <Scene
              board={b}
              entities={game ? state.entities : measureMove ? shown!.entities : display.entities}
              selection={!game && (preview || tactical?.handles?.length) ? [] : selected}
              grid
              tool="select"
              playing={!!game}
              snap
              canMove={false}
              animate={!!game}
              tactical={tactical}
              event={game ? state.events[0] : undefined}
              destinations={session?.destinations}
              targets={session?.targets}
              path={[]}
              orthographic={view.name === 'top'}
              measure={measure}
              onMeasure={ruler}
              command={view}
              onBox={() => {}}
              onTransform={() => {}}
              onView={() => {}}
              onPaint={() => {}}
              onMenu={() => {}}
              onDrop={() => {}}
              onPick={() => {}}
            />
            <div className="as-strip">
              {['home', 'iso', 'top'].map((v, i) => (
                <button key={v} aria-pressed={view.name === v} onClick={() => look({ name: v })}>
                  {['3D', 'Iso', l('Plan', 'Top')][i]}
                </button>
              ))}
              <span />
              <button
                aria-pressed={!!measure && !measure.snap}
                onClick={() =>
                  ruler(measure && !measure.snap ? undefined : { shape: 'line', snap: false })
                }
              >
                cm
              </button>
              <button
                aria-pressed={!!measure && measure.snap}
                onClick={() => ruler(measure?.snap ? undefined : { shape: 'line', snap: true })}
              >
                {l('Cases', 'Cells')}
              </button>
              <button
                aria-pressed={!measure && (!!game || measureMove)}
                onClick={() => {
                  if (game) ruler(undefined)
                  else {
                    page('armies')
                    mode(measureMove ? 'select' : 'route')
                  }
                }}
              >
                <Scan size={15} />
                {game?.astra?.deployment ? l('Placement', 'Placement') : l('Trajet', 'Route')}
              </button>
            </div>
            {measure && (
              <MeasurePanel value={measure} set={ruler} board={b} entities={state.entities} />
            )}
            {notice && (
              <output role="alert" className="as-toast">
                {label(notice)}
              </output>
            )}
            {preview && (
              <div className="as-strip as-confirm">
                <small>
                  {l('Graine', 'Seed')} {preview.doc.settings.astra!.field.seed}
                </small>
                {preview.report.length > 0 && (
                  <small>
                    {l('Non placés', 'Unplaced')} ·{' '}
                    {preview.report
                      .map((v) => {
                        const [name, ...rest] = v.split(' · ')
                        return [templateLabel(name), ...rest].join(' · ')
                      })
                      .join(' · ')}
                  </small>
                )}
                <button onClick={() => previewSet(undefined)}>{l('Annuler', 'Cancel')}</button>
                <button
                  className="as-go"
                  onClick={() => {
                    edit(l('Génération', 'Generation'), (d) => Object.assign(d, preview.doc))
                    previewSet(undefined)
                  }}
                >
                  {l('Appliquer', 'Apply')}
                </button>
              </div>
            )}
          </div>
          <aside className="as-panel">{sidebar()}</aside>
        </>
      )}
      {modal === 'new' && (
        <Modal title={l('Nouveau projet', 'New project')} close={close}>
          <CampaignTemplates close={close} />
          <button
            onClick={() => {
              load(blank())
              close()
            }}
          >
            {l('Plateau libre', 'Free board')}
          </button>
        </Modal>
      )}
      {modal === 'projects' && <Projects close={close} />}
      {modal === 'gallery' && (
        <Gallery
          close={close}
          account={() => show('projects')}
          launch={(id, listed) => {
            publish({ id, listed })
            show('room')
          }}
        />
      )}
      {modal === 'room' && (
        <RoomDialog close={close} versionId={version?.id} listed={version?.listed} />
      )}
    </section>
  )

  function sidebar() {
    return (
      <>
        {game ? (
          <>
            {watching && (
              <section className="as-objective">
                <b>{l('Aperçu en lecture seule', 'Read-only preview')}</b>
                <button
                  onClick={() => {
                    select('')
                    viewpoint('active')
                    ruler(undefined)
                  }}
                >
                  {l('Reprendre la partie', 'Resume play')}
                </button>
              </section>
            )}
            {session?.panel}
          </>
        ) : (
          <>
            {!authoring && missing.length > 0 && (
              <div className="book-deploy">
                <b>
                  {l(
                    'Une figurine par camp pour tester',
                    'Place a miniature for each side to test',
                  )}
                </b>
                <div className="as-row">
                  {missing.map((i) => (
                    <button
                      key={i}
                      aria-pressed={tool === 'figure' && seat === i}
                      onClick={() => {
                        change('armies')
                        side(i)
                        const first = a.army.profiles.find((v) => v.role === 'figure')
                        if (first) {
                          pick(first.id)
                          mode('figure')
                        } else change('army')
                      }}
                    >
                      <i style={{ background: doc.players[i].color }} />
                      {templateLabel(doc.players[i].name)}
                    </button>
                  ))}
                </div>
                {tool === 'figure' && (
                  <small>
                    {l(
                      'Clique sur une case libre pour placer la figurine.',
                      'Click a free tile to place the miniature.',
                    )}
                  </small>
                )}
              </div>
            )}
            {!authoring && issues.length > missing.length && (
              <div className="as-error">
                {issues.slice(missing.length, missing.length + 4).map((v, i) => (
                  <p key={i}>{label(v)}</p>
                ))}
              </div>
            )}
            {tab === 'keywords' ? (
              <KeywordLab a={a} update={update} />
            ) : tab === 'rules' ? (
              <Rules {...{ a, update }} />
            ) : tab === 'army' ? (
              <Army {...{ a, update, pick }} id={p.id} />
            ) : tab === 'field' ? (
              <Field
                {...{ a, update, index, set }}
                paint={() => {
                  page('armies')
                  mode('zone')
                }}
                generate={generate}
                previewSeed={preview?.doc.settings.astra!.field.seed}
              />
            ) : tab === 'books' ? (
              <Files {...{ a, update }} />
            ) : (
              <>
                <h3>{l('Armées', 'Armies')}</h3>
                <section className="start-areas">
                  <Flag
                    name={l('Placement par les joueurs', 'Player deployment')}
                    value={!!starts}
                    on={(enabled) => {
                      update((x, d) => {
                        if (enabled) x.field.starts = builder.startingAreas(d)
                        else delete x.field.starts
                      })
                      side(0)
                      clear(false)
                      mode(enabled ? 'start' : 'select')
                    }}
                  />
                  {starts ? (
                    <>
                      <p>
                        {l(
                          'Chaque camp place ses figurines avant le premier tour. Les positions du plateau servent de placement par défaut.',
                          'Each side places its miniatures before turn one. Board positions serve as the default layout.',
                        )}
                      </p>
                      <button
                        aria-pressed={paintingStart}
                        onClick={() => mode(paintingStart ? 'select' : 'start')}
                      >
                        {l('Zones de départ', 'Starting areas')}
                      </button>
                      {paintingStart && (
                        <>
                          <div className="as-row">
                            {doc.players.map((p, i) => (
                              <button key={i} aria-pressed={seat === i} onClick={() => side(i)}>
                                <i style={{ background: p.color }} />
                                {templateLabel(p.name)} · {starts[i]?.length ?? 0}
                              </button>
                            ))}
                          </div>
                          <p>
                            {l(
                              'Clique ou fais glisser pour attribuer des cases au camp choisi. Inclus ses figurines dans la zone.',
                              'Click or drag to assign spaces to the selected side. Include its miniatures in the area.',
                            )}
                          </p>
                          <div className="as-row">
                            <button aria-pressed={!erase} onClick={() => clear(false)}>
                              {l('Peindre', 'Paint')}
                            </button>
                            <button aria-pressed={erase} onClick={() => clear(true)}>
                              {l('Gomme', 'Erase')}
                            </button>
                          </div>
                          <button
                            onClick={() =>
                              update((x, d) => (x.field.starts = builder.startingAreas(d)))
                            }
                          >
                            {l('Recalculer autour des figurines', 'Rebuild around miniatures')}
                          </button>
                        </>
                      )}
                    </>
                  ) : (
                    <p>
                      {l(
                        'Les figurines commencent aux positions du plateau.',
                        'Miniatures start at their board positions.',
                      )}
                    </p>
                  )}
                </section>
                <div className="as-row">
                  {tools.map(([key, title]) => (
                    <button
                      key={key}
                      aria-pressed={tool === key}
                      onClick={() => {
                        mode(key)
                        if (key === 'formation' && !template) setPattern(0)
                        if (key === 'figure' || key === 'decor') {
                          const q = a.army.profiles.find(
                            (x) => (key === 'figure') === (x.role === 'figure'),
                          )
                          if (q) pick(q.id)
                          select('')
                        }
                      }}
                    >
                      {title}
                    </button>
                  ))}
                </div>
                {tab === 'armies' && (
                  <>
                    {(line || (tool === 'select' && model && builder.linear(model))) && (
                      <>
                        <p>
                          {l(
                            'Tracez un segment sur le plateau. Tirez une poignée violette pour prolonger le modèle.',
                            'Draw a segment on the board. Drag a purple handle to extend the model.',
                          )}
                        </p>
                        <div className="as-row">
                          <button aria-pressed={!stretch} onClick={() => extend(false)}>
                            {l('Répéter', 'Repeat')}
                          </button>
                          <button aria-pressed={stretch} onClick={() => extend(true)}>
                            {l('Étirer', 'Stretch')}
                          </button>
                        </div>
                        <Flag
                          name={l('Raccord automatique', 'Snap endpoints')}
                          value={snap}
                          on={magnet}
                        />
                      </>
                    )}
                    {tool === 'decor' && p.role !== 'figure' && (
                      <>
                        <Flag name={l('Empiler', 'Stack')} value={stack} on={attach} />
                        {stack && (
                          <p>
                            {l(
                              'Cliquez sur un décor posé dont le profil accepte l’empilement.',
                              'Click a placed model whose profile supports stacking.',
                            )}
                          </p>
                        )}
                      </>
                    )}
                  </>
                )}
                {paintingStart ? null : measureMove ? (
                  <>
                    <p>
                      {l(
                        'Sélectionnez une figurine, puis survolez une destination.',
                        'Select a miniature, then hover a destination.',
                      )}
                    </p>
                    {session?.panel}
                  </>
                ) : tool === 'formation' ? (
                  <>
                    {template ? (
                      <>
                        <Select
                          name={l('Formation à déployer', 'Formation to place')}
                          value={String(pattern)}
                          items={a.army.formations!.map((_, i) => String(i))}
                          names={a.army.formations!.map(
                            (row) => templateLabel(row.name) + ' · ' + row.members.length,
                          )}
                          on={(v) => setPattern(+v)}
                        />
                        <Select
                          name={l('Camp', 'Side')}
                          value={String(seat)}
                          items={doc.players.map((_, i) => String(i))}
                          names={doc.players.map((player) => player.name)}
                          on={(v) => side(+v)}
                        />
                        <div className="as-row">
                          <button onClick={() => spin((turns + 1) % (b.grid === 'hex' ? 6 : 4))}>
                            ↻ {l('Pivoter', 'Rotate')} · {turns * (b.grid === 'hex' ? 60 : 90)}°
                          </button>
                          <button onClick={() => change('army')}>{translate('Army Book')}</button>
                        </div>
                        <small>
                          {template.members
                            .map((m) =>
                              templateLabel(a.army.profiles.find((x) => x.id === m.profile)!.name),
                            )
                            .join(' · ')}
                        </small>
                        {template.grid !== b.grid ? (
                          <p className="as-error">{label('Grid mismatch')}</p>
                        ) : (
                          <p>
                            {l(
                              'Survolez la carte puis cliquez pour poser toute la formation. Une seule annulation retire le groupe.',
                              'Hover and click to place the formation. Undo removes the whole group.',
                            )}
                          </p>
                        )}
                      </>
                    ) : (
                      <p>
                        {l(
                          'Sélectionnez une figurine dans Inspecter et enregistrez son unité ou son escadron.',
                          'Inspect a miniature and save its unit or squad first.',
                        )}
                      </p>
                    )}
                  </>
                ) : type ? (
                  <>
                    <div className="as-row">
                      {a.army.profiles
                        .filter((q) => (tool === 'figure') === (q.role === 'figure'))
                        .map((q) => (
                          <button
                            key={q.id}
                            aria-pressed={q === p}
                            onClick={() => {
                              pick(q.id)
                              select('')
                            }}
                          >
                            {templateLabel(q.name)}
                          </button>
                        ))}
                    </div>
                    <Size
                      value={p.scale}
                      on={(v) =>
                        update((x) => (x.army.profiles.find((q) => q.id === p.id)!.scale = v))
                      }
                    />
                    {tool === 'decor' && (
                      <Flag
                        name={l('Ce modèle peut servir de support', 'Allow stacking on this model')}
                        value={p.support}
                        on={(support) =>
                          update(
                            (x) => (x.army.profiles.find((q) => q.id === p.id)!.support = support),
                          )
                        }
                      />
                    )}
                    {!line && (
                      <>
                        {!stack && (
                          <p>
                            {l(
                              'Cliquez sur le plateau pour poser le modèle.',
                              'Click the board to place a model.',
                            )}
                          </p>
                        )}
                        <Num
                          name={l('Rotation (°)', 'Rotation (°)')}
                          value={angle}
                          max={360}
                          on={rotate}
                        />
                        {tool === 'figure' && (
                          <>
                            <Select
                              name={l('Camp', 'Side')}
                              value={String(seat)}
                              items={doc.players.map((_, i) => String(i))}
                              names={doc.players.map((v) => v.name)}
                              on={(v) => side(+v)}
                            />
                            <Flag name={l('Sur le pont', 'On deck')} value={deck} on={upper} />
                          </>
                        )}
                      </>
                    )}
                  </>
                ) : brush ? (
                  <>
                    <p>
                      {l(
                        'Cliquez ou faites glisser pour sélectionner des cases.',
                        'Click or drag to select cells.',
                      )}
                    </p>
                    <Select
                      name="Zone"
                      value={String(Math.min(index, a.field.zones.length - 1))}
                      items={a.field.zones.map((_, i) => String(i))}
                      names={a.field.zones.map((z) => z.name)}
                      on={(v) => set(+v)}
                    />
                    <Flag name={l('Gomme', 'Erase')} value={erase} on={clear} />
                    <button onClick={() => change('field')}>{translate('Board Book')}</button>
                  </>
                ) : (
                  <>
                    <p>
                      {l(
                        'Pour changer une position de départ, sélectionnez une figurine, puis cliquez sur Déplacer et sur la case voulue.',
                        'To change a starting position, select a miniature, choose Move, then click the new space.',
                      )}
                    </p>
                    <Select
                      name={l('Sélection', 'Selection')}
                      value={o?.id ?? ''}
                      items={['', ...doc.entities.map((q) => q.id)]}
                      names={[
                        '—',
                        ...doc.entities.map(
                          (q) => templateLabel(q.name) + ' · ' + (A.piece(q).at + 1),
                        ),
                      ]}
                      on={(id) => {
                        select(id)
                        if (id) pick(A.piece(doc.entities.find((q) => q.id === id)!).profile)
                      }}
                    />
                    {o && e && model && (
                      <>
                        {e.generated && (
                          <button
                            onClick={() =>
                              update((_, d) => {
                                A.piece(d.entities.find((v) => v.id === o.id)!).generated = false
                              })
                            }
                          >
                            {l('Conserver aux prochaines générations', 'Keep on future rolls')}
                          </button>
                        )}
                        <div className="as-row">
                          <button
                            aria-pressed={tool === 'move'}
                            onClick={() => mode(tool === 'move' ? 'select' : 'move')}
                          >
                            {l('Déplacer', 'Move')}
                          </button>
                          <button
                            onClick={() => {
                              pick(model.id)
                              page('army')
                            }}
                          >
                            {l('Profil', 'Profile')}
                          </button>
                          <button
                            onClick={() => {
                              update(
                                (_x, d) => (d.entities = d.entities.filter((q) => q.id !== o.id)),
                              )
                              select('')
                            }}
                          >
                            {l('Retirer', 'Remove')}
                          </button>
                        </div>
                        {a.rules.language && (
                          <WordSlots
                            object
                            kind={model.role === 'figure' ? 'figure' : 'terrain'}
                            values={e.traits}
                            set={(traits) =>
                              update((_, d) => {
                                d.entities.find(
                                  (ent) => ent.id === o.id,
                                )!.components.Astra!.traits = traits
                              })
                            }
                          />
                        )}
                        {tool === 'move' && model.role === 'figure' && (
                          <Flag name={l('Sur le pont', 'On deck')} value={deck} on={upper} />
                        )}
                        {tool === 'move' && (
                          <p>{l('Cliquez sur la destination.', 'Click the destination.')}</p>
                        )}
                        <Size
                          value={model.scale}
                          on={(v) =>
                            update(
                              (x) => (x.army.profiles.find((q) => q.id === model.id)!.scale = v),
                            )
                          }
                        />
                        <small>
                          {l('Taille partagée par le profil', 'Size shared by this profile')} ·{' '}
                          {highlights.length} {label('cells')}
                        </small>
                        <Num
                          name={l('Rotation (°)', 'Rotation (°)')}
                          min={-360}
                          max={360}
                          value={o.components.Transform.rotation[1]}
                          on={(v) =>
                            update((_, d) => {
                              const entity = d.entities.find((q) => q.id === o.id)!
                              entity.components.Transform.rotation[1] = v
                              A.piece(entity).generated = false
                            })
                          }
                        />
                        {model.role === 'figure' && a.mode === 'wargame' && (
                          <>
                            <div className="as-grid">
                              {(['unit', 'squad'] as const).map((k) => (
                                <Text
                                  key={k}
                                  empty
                                  max={32}
                                  name={label(k)}
                                  value={e[k]}
                                  on={(v) =>
                                    update(
                                      (_, d) =>
                                        (A.piece(d.entities.find((q) => q.id === o.id)!)[k] = v),
                                    )
                                  }
                                />
                              ))}
                            </div>
                            <div className="as-row">
                              {(['unit', 'squad'] as const).map(
                                (kind) =>
                                  e[kind] && (
                                    <button
                                      key={kind}
                                      disabled={(a.army.formations?.length ?? 0) >= 32}
                                      onClick={() => {
                                        update((x, d) => {
                                          ;(x.army.formations ??= []).push(
                                            builder.captureFormation(
                                              d,
                                              d.entities.find((q) => q.id === o.id)!,
                                              kind,
                                            ),
                                          )
                                        })
                                        if (useEditor.getState().doc !== doc) {
                                          setPattern(a.army.formations?.length ?? 0)
                                          spin(0)
                                          mode('formation')
                                        }
                                      }}
                                    >
                                      {kind === 'unit'
                                        ? l('Enregistrer l’unité', 'Save unit')
                                        : l('Enregistrer l’escadron', 'Save squad')}
                                    </button>
                                  ),
                              )}
                            </div>
                            {e.formationTags?.length ? (
                              <small>{e.formationTags.join(' · ')}</small>
                            ) : null}
                          </>
                        )}
                      </>
                    )}
                    <details>
                      <summary>{l('Camps et alliances', 'Sides and alliances')}</summary>
                      {doc.players.map((player, i) => (
                        <section key={i}>
                          <Text
                            name={l('Camp', 'Side') + ' ' + (i + 1)}
                            value={player.name}
                            on={(v) => update((_, d) => (d.players[i].name = v))}
                          />
                          <div className="as-row">
                            <input
                              type="color"
                              aria-label={templateLabel(player.name)}
                              value={player.color}
                              onChange={(v) =>
                                update((_, d) => (d.players[i].color = v.target.value))
                              }
                            />
                            <Text
                              name={l('Alliance · facultatif', 'Alliance · optional')}
                              empty
                              value={player.team ?? ''}
                              on={(v) =>
                                update((_, d) => {
                                  if (v) d.players[i].team = v
                                  else delete d.players[i].team
                                })
                              }
                            />
                          </div>
                        </section>
                      ))}
                      <div className="as-row">
                        <button
                          disabled={doc.players.length >= 8}
                          onClick={() =>
                            update((x, d) => {
                              x.field.starts?.push([])
                              d.players.push({
                                name: 'Player ' + (doc.players.length + 1),
                                gold: 0,
                                health: 20,
                                color: [
                                  '#67e6bf',
                                  '#ffcd5b',
                                  '#bd91f6',
                                  '#e4f4ff',
                                  '#f79edc',
                                  '#94c556',
                                ][d.players.length - 2],
                              })
                            })
                          }
                        >
                          +
                        </button>
                        <button
                          disabled={
                            doc.players.length <= 2 ||
                            doc.entities.some(
                              (v) => v.components.Ownership === doc.players.length - 1,
                            )
                          }
                          onClick={() => {
                            side(0)
                            update((x, d) => {
                              d.players.pop()
                              x.field.starts?.pop()
                            })
                          }}
                        >
                          −
                        </button>
                      </div>
                    </details>
                    <details>
                      <summary>{l('Plateau et échelle', 'Board and scale')}</summary>
                      <Select
                        name={l('Grille', 'Grid')}
                        items={['hex', 'square']}
                        value={b.grid}
                        on={(v) => {
                          mode('select')
                          update((_, d) => builder.resize(d, { grid: v }))
                        }}
                      />
                      <div className="as-grid">
                        {(['cols', 'rows'] as const).map((k) => (
                          <Num
                            key={k}
                            name={translate(k)}
                            value={b[k]}
                            min={2}
                            on={(v) => {
                              mode('select')
                              update((_, d) => builder.resize(d, { [k]: v }))
                            }}
                          />
                        ))}
                        <Num
                          name={l('cm / case', 'cm / tile')}
                          value={b.cmPerCell ?? 2.54}
                          step={0.1}
                          min={0.1}
                          max={1000}
                          on={(v) => update((_, d) => (d.board.cmPerCell = v))}
                        />
                      </div>
                    </details>
                  </>
                )}
              </>
            )}
          </>
        )}
      </>
    )
  }
}
