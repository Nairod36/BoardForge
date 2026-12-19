import { ActionRecap } from './ActionRecap'
import { diceTrays } from '@tableverse/game-schema'
import { useHeartbeat } from './Visits'
import { objectTools as objects } from '@tableverse/editor'
import { useObjectTools } from './ObjectTools'
import { useRelief } from './Relief'
import { WorkshopNav } from './WorkshopNav'
import { label as armyLabel } from './astra/Play'
import { TurnControls } from './TurnControls'
import { AstraStudio, type ArmyTools } from './astra/Studio'
import { Mechanics } from './Mechanics'
import { VariantWorkshop } from './VariantWorkshop'
import { TablePeople } from './TablePeople'
import { CampaignWorkshop } from './CampaignWorkshop'
import { CampaignTemplates, AstraTemplates } from './CampaignTemplates'
import { ProfileCodePage } from './RoomAccount'
import { Companion } from './Companion'
import { DiscordActivity, inDiscord } from './DiscordActivity'
import { Logo } from './Logo'
import { Home } from './Home'
import { Results } from './Results'
import { Workshop } from './Workshop'
import { MemberDialog } from './Wardrobe'
import { Salon, ReturnToSalon } from './Salon'
import { DuelControls } from './Duel'
import { CardRack, rackFor } from './Cards'
import { MeasurePanel } from './MeasurePanel'
import { Social } from './Social'
import { emotes, ReactionFeed } from './Emotes'
import { useVoice } from './voice'
import { Ruler, Table2 } from 'lucide-react'
import type { Measure } from '@tableverse/shared'
import { gameText, translate, localized, useLocale, templateLabel } from './i18n'
import { project, options } from '@tableverse/engine'
import { Start, demos } from './Start'
import { Gamepad2, WandSparkles, Settings2, Sparkles } from 'lucide-react'
import { HashRouter, useLocation, useNavigate } from 'react-router'

import { parseProject } from '@tableverse/game-schema'
import { Gallery } from './Gallery'
import { Compass, Route } from 'lucide-react'
import { Projects } from './Projects'
import { Rules } from './Rules'
import { Commands } from './Commands'
import { LanguagePicker } from './LanguagePicker'
import { Workflow, Braces } from 'lucide-react'
import { useEffect, useRef, useState, useMemo, lazy, Suspense, type CSSProperties } from 'react'
import { createRoot } from 'react-dom/client'
import {
  RoomDialog,
  MaintenanceNotice,
  hosted,
  useRoom,
  leave,
  hold,
  spectatorSlots,
  spectatorName,
  spectatorColor,
} from './Rooms'
import {
  Users,
  Undo2,
  Redo2,
  Save,
  ChevronDown,
  Play,
  Square,
  Box,
  MousePointer2,
  Move,
  Rotate3D,
  Scaling,
  Grid3X3,
  Magnet,
  Paintbrush,
  Plus,
  Minus,
  Maximize,
  Focus,
  MousePointerSquareDashed,
  Mouse,
  Download,
  Upload,
  FilePlus,
  Copy,
  Trash2,
  Lock,
  Unlock,
  CloudCheck,
  Keyboard,
  Hexagon,
  LayoutPanelLeft,
  PanelRight,
  Map,
  Check,
  FolderOpen,
} from 'lucide-react'
import { useEditor } from '@tableverse/editor'
import { fromJSON, maxBytes, type Board } from '@tableverse/game-schema'
import { blank, island } from '@tableverse/asset-library'
import { ModelLibraries } from './ModelLibraries'
import { fileModel } from './modelSource'
import { nearest, place } from '@tableverse/shared'
import { Scene, type Tool } from '@tableverse/renderer'
import { Inspector, BoardFields } from './Inspector'
import { Tree, Assets, PlayPanel } from './Panels'
import { Button, Icon, Modal, Name } from './controls'
import '@fontsource-variable/inter/index.css'
import './style.css'
import './community.css'
import './immersive.css'

const tools = [
  ['select', 'Sélection · Q', MousePointer2],
  ['move', 'Déplacement · W', Move],
  ['rotate', 'Rotation · E', Rotate3D],
  ['scale', 'Échelle · R', Scaling],
  ['path', 'Tracer un parcours · P', Route],
  ['paint', 'Peindre le terrain · B', Paintbrush],
] as const
const keys = ['q', 'w', 'e', 'r', 'p', 'b']
function exportJSON(name: string, data: unknown) {
  const a = document.createElement('a')
  a.download = name + '.json'
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }))
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
function NewProject({ close }: { close: () => void }) {
  const { load } = useEditor()
  const [board, set] = useState<Board>(blank().board),
    [name, setName] = useState('')
  return (
    <Modal title={translate('Créer un plateau')} close={close}>
      <AstraTemplates close={close} />
      <label>
        {translate('Nom')}
        <input
          placeholder={translate('Nouveau plateau')}
          maxLength={70}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <BoardFields board={board} set={set} />
      <p>
        {translate(
          'Le nouveau plateau remplacera le brouillon. Vous pourrez annuler cette opération.',
        )}
      </p>
      <Button
        variant="default"
        onClick={() => {
          const d = blank()
          d.board = board
          d.metadata.name = name.trim() || d.metadata.name
          load(d)
          close()
        }}
      >
        {translate('Créer le plateau')}
      </Button>
    </Modal>
  )
}
function PublicGame({ duel }: { duel: boolean }) {
  const [version, setVersion] = useState<{ id: string; listed: boolean }>()
  const [account, login] = useState(false)
  const close = () => {
    // A successful join already owns a socket. Keep it while the first view arrives.
    if (useRoom.getState().room) history.replaceState(history.state, '', location.pathname)
    else location.assign('/')
  }
  if (duel || version)
    return (
      <RoomDialog
        presetDuel={duel}
        versionId={version?.id}
        listed={version?.listed}
        close={close}
      />
    )
  if (account) return <MemberDialog close={() => login(false)} dress={() => login(false)} />
  return (
    <Gallery
      publicLink
      close={close}
      account={() => login(true)}
      launch={(id, listed) => setVersion({ id, listed })}
    />
  )
}
function App() {
  useHeartbeat()
  useLocale()
  const path = useLocation().pathname
  const remote = useRoom((s) => s.view)
  const game = useEditor((s) => s.game)
  const params = new URLSearchParams(location.search)
  if (inDiscord && !remote) return <DiscordActivity />
  const current = remote?.game ?? game
  const results =
    current && current.winner !== null ? (
      <Results key={current.revision} game={current} view={remote} />
    ) : null
  if (remote)
    return (
      <>
        {remote.game.match || remote.salon || remote.game.astra ? (
          <Salon view={remote} />
        ) : (
          <Studio />
        )}
        {!remote.salon?.waiting && <ActionRecap game={remote.game} presence={remote.presence} />}
        {results}
      </>
    )
  if (!hosted)
    return (
      <>
        <Studio />
        {results}
      </>
    )
  if (path === '/studio' || path === '/rules')
    return (
      <Workshop>
        <Studio />
        {results}
      </Workshop>
    )
  if (params.has('game') || params.get('duel') === '1')
    return <PublicGame duel={params.get('duel') === '1'} />
  return <Home games={path === '/games' || path === '/games/community'} />
}

function Studio() {
  const authoring = useEditor((s) => s.authoring)
  const astra = useEditor((s) => !!s.doc.settings.astra)
  const campaign = useEditor((s) => s.doc.settings.campaign?.mode)
  const remote = useRoom((s) => !!s.view)
  const template = useEditor(
    (s) =>
      s.doc.settings.edition ??
      (s.doc.settings.duel && s.doc.settings.variant ? 'duel' : undefined),
  )
  if (!remote && astra)
    return (
      <AstraStudio
        key={authoring ?? 'game'}
        download={exportJSON}
        layout={(armies) => <BaseStudio linked armies={armies} />}
      />
    )
  if (!remote && !campaign && template)
    return <VariantWorkshop key={template} id={template} download={exportJSON} />
  return campaign && !remote ? (
    <CampaignWorkshop key={campaign} download={exportJSON} />
  ) : (
    <BaseStudio />
  )
}
function BaseStudio({ linked = false, armies }: { linked?: boolean; armies?: ArmyTools }) {
  const route = useLocation()
  const navigate = useNavigate()
  const rulesOpen = route.pathname === '/rules'
  const {
    doc: original,
    preview,
    selected,
    select,
    edit,
    add,
    paste,
    copy,
    remove,
    save,
    status,
    load,
    notice,
    notify,
    undo,
    canUndo,
    game,
    play,
    send,
  } = useEditor()
  useEffect(() => {
    const unavailable = () =>
      notify(translate('Modèles indisponibles. Rechargez la page pour réessayer.'))
    window.addEventListener('boardforge:model-unavailable', unavailable)
    return () => window.removeEventListener('boardforge:model-unavailable', unavailable)
  }, [notify])
  const doc = preview ?? original
  const [simple, setSimple] = useState(() => {
    try {
      return localStorage.getItem('boardforge.mode') !== 'expert'
    } catch {
      return true
    }
  })
  const [expanded, expand] = useState(false)
  const [motion, setMotion] = useState(
    () => !matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [tool, setTool] = useState<Tool>(simple ? 'select' : 'move'),
    [snap, snapTo] = useState(true),
    [grid, showGrid] = useState(true)
  const [measure, setMeasure] = useState<Measure>()
  function toggleMeasure() {
    if (!measure) setTool('select')
    setMeasure(measure ? undefined : { shape: 'line', snap: false })
  }
  useEffect(() => setMeasure(undefined), [!!game, rulesOpen])
  const [version, setVersion] = useState<{ id: string; listed: boolean }>()
  const [popup, pop] = useState(''),
    [menu, setMenu] = useState<{ x: number; y: number; id: string }>()
  const [brush, setBrush] = useState({ color: '#91b677', height: 0.15 })
  const [command, issue] = useState({ name: 'home' }),
    [view, setView] = useState({ angle: 0.38, zoom: 100 }),
    [camera, setCamera] = useState('Perspective')
  const [multiple, setMultiple] = useState(false)
  const [mobileProperties, showProperties] = useState(false)
  const [collapsed, collapse] = useState(false),
    [left, showLeft] = useState(innerWidth > 980),
    [right, showRight] = useState(true)
  const selectedKey = selected.join(',')
  useEffect(() => {
    if (selectedKey && !game) {
      showRight(true)
      showProperties(true)
      if (innerWidth <= 720) showLeft(false)
    }
  }, [selectedKey])
  const [widths, resize] = useState([224, 274])
  const modelFile = useRef<HTMLInputElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const close = () => {
    pop('')
    setMenu(undefined)
  }
  const create = () => pop('new')
  const actTool = (v: Tool) => {
    setMeasure(undefined)
    setTool(v)
    if (v === 'paint' || v === 'path') {
      showRight(true)
      showProperties(true)
    }
    setMultiple(false)
  }
  const context = (x: number, y: number, id: string) => {
    if (!selected.includes(id)) select(id)
    if (id && !game) setMenu({ x, y, id })
  }
  const entity = doc.entities.find((e) => e.id === menu?.id)
  const commandView = (name: string) => {
    issue({ name })
    if (name === 'table') setCamera('Perspective')
    if (['ortho', 'top', 'iso'].includes(name)) setTable(false)
    if (name === 'ortho') setCamera(translate('Orthographique'))
    else if (name === 'home' || name === 'top' || name === 'iso')
      setCamera(
        name === 'top'
          ? translate('Dessus')
          : name === 'iso'
            ? translate('Isométrique')
            : 'Perspective',
      )
    close()
  }
  function reset() {
    setMeasure(undefined)
    setTool('select')
    commandView('home')
  }
  function saveLocal() {
    save()
    if (useEditor.getState().status === 'Enregistré')
      notify(translate('Projet enregistré sur cet appareil'))
  }
  function dragWidth(i: number, x: number) {
    const move = (e: PointerEvent) =>
      resize(
        widths.map((w, j) =>
          j === i
            ? Math.max(i ? 248 : 188, Math.min(i ? 390 : 334, w + (e.clientX - x) * (i ? -1 : 1)))
            : w,
        ),
      )
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', () => window.removeEventListener('pointermove', move), {
      once: true,
    })
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.defaultPrevented) return
      const historyKey = (e.ctrlKey || e.metaKey) && ['z', 'y'].includes(e.key.toLowerCase())
      if (
        document.querySelector('dialog[open], .book-setup') ||
        (linked && document.querySelector('.shade')) ||
        (e.target instanceof HTMLInputElement &&
          !(
            historyKey &&
            (e.target.type === 'range' ||
              (relief && ['color', 'checkbox', 'file'].includes(e.target.type)))
          )) ||
        (e.target instanceof HTMLSelectElement && !(relief && historyKey)) ||
        e.target instanceof HTMLTextAreaElement
      )
        return
      const k = e.key.toLowerCase()
      if (k === 'escape') {
        setMultiple(false)
        setMeasure(undefined)
        if (rulesOpen) navigate('/studio')
        close()
        setTool('select')
        return
      }
      if (!popup && !rulesOpen && k === 'm' && !e.ctrlKey && !e.metaKey && !e.repeat)
        toggleMeasure()
      if (popup || game || rulesOpen) return
      if (e.ctrlKey || e.metaKey) {
        if (k === 'g' && selected.length > 1 && useEditor.getState().workspace === 'layout') {
          e.preventDefault()
          const members = doc.entities.filter((q) => selected.includes(q.id))
          if (e.shiftKey || !members.some((q) => q.locked || q.hidden))
            edit(
              e.shiftKey ? localized('Dégrouper', 'Ungroup') : localized('Grouper', 'Group'),
              (d) => objects.groupSelection(d, selected, !e.shiftKey),
            )
          return
        }
        if (!['s', 'd', 'v', 'c', 'z', 'y'].includes(k)) return
        e.preventDefault()
        if (k === 's') saveLocal()
        if (k === 'd' || k === 'v') paste(k === 'd')
        if (k === 'c') copy()
        if (k === 'z' || k === 'y') undo(e.shiftKey || k === 'y')
      } else {
        if (keys.includes(k) && !(linked && k === 'p')) actTool(tools[keys.indexOf(k)][0])
        if (k === 'delete' || k === 'backspace') remove()
        if (k === 'f' && selected.length && !e.altKey) commandView('focus')
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  const { view: remote, retrying, grips, room, reactions, bubbles } = useRoom()
  const talking = useVoice((s) => s.talking)
  const [table, setTable] = useState(false)
  const [panel, setPanel] = useState(() => innerWidth > 720)
  const wide = !!remote && table
  useEffect(() => {
    if (!remote) setTable(false)
    else switchView(true)
  }, [room?.roomId, !!remote])
  function switchView(showTable: boolean) {
    setTable(showTable)
    commandView(showTable ? 'table' : 'home')
  }
  const display = useMemo(
    () => (game && !remote ? project(game, game.active) : game),
    [game, !!remote],
  )
  const gm = display?.gameMaster && (remote?.seat ?? display.active) === 0
  const board = remote?.board ?? doc.board
  const entities = display?.entities ?? doc.entities
  const me = remote?.seat ?? display?.active
  const rack = display && me !== undefined ? rackFor(display, me) : undefined
  const activePiece = entities.find((e) => e.id === selected[0])
  const choices =
    display &&
    display.winner === null &&
    display.active === me &&
    (display.actions?.remaining ?? 1) > 0 &&
    activePiece?.components.Unit &&
    activePiece.components.Ownership === me &&
    (!remote || (!retrying && remote.connected === display.players.length))
      ? options(board, entities, activePiece, display.runtime)
      : undefined
  function participant(view: NonNullable<typeof remote>, i: number) {
    const person = view.presence[i]
    const reaction = reactions?.[i]
    const player = view.game.players[i]
    return {
      name:
        i < 0 && i === view.seat && !person?.name
          ? translate('Vous')
          : (person?.name || player?.name || spectatorName(i)) +
            (i === view.seat ? ' ' + translate('(vous)') : ''),
      animal: person?.animal,
      bubble: bubbles?.[i],
      look: person?.look,
      color: player?.color ?? spectatorColor,
      speaking: i >= 0 && talking.includes(i),
      emote: reaction && {
        ...reaction,
        icon: emotes[reaction.kind].icon,
        label: translate(emotes[reaction.kind].label),
      },
      active: i >= 0 && view.turns && view.game.active === i && view.game.winner === null,
      grip: grips?.[i],
    }
  }
  function mode() {
    try {
      localStorage.setItem('boardforge.mode', simple ? 'expert' : 'simple')
    } catch {}
    setSimple(!simple)
    showRight(true)
    setTool('select')
    expand(false)
  }
  const relief = useRelief(useEditor((s) => s.workspace) === 'relief' && !game && !remote)
  const surfaceTool = armies ?? relief
  const objectTools = useObjectTools(
    !game &&
      !remote &&
      !surfaceTool &&
      !rulesOpen &&
      !measure &&
      tool !== 'paint' &&
      tool !== 'path',
    () => actTool('select'),
  )
  const l = !simple && left && !game && !surfaceTool,
    r = remote || game?.duel ? panel : right || !!game || !!surfaceTool
  return (
    <div
      className={
        'studio ' +
        (mobileProperties && r && !game && !surfaceTool ? 'properties-open ' : '') +
        (surfaceTool ? 'sculpt ' : '') +
        (simple ? 'simple ' : 'expert ') +
        (expanded && !collapsed && !game ? 'expanded ' : '') +
        (game ? 'playing ' : '') +
        (remote ? 'online ' : '') +
        (game?.duel ? 'dueling ' : '') +
        (wide ? 'wide ' : '') +
        (collapsed ? 'compact ' : '')
      }
      style={
        {
          '--left': (l ? widths[0] : 0) + 'px',
          '--right': (r ? widths[1] : 0) + 'px',
        } as CSSProperties
      }
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        if (
          !(e.target as HTMLElement).closest('.popup,.dialog,.popup-trigger') &&
          ['file', 'view', ''].includes(popup)
        )
          close()
      }}
    >
      <input
        hidden
        ref={modelFile}
        aria-label={translate('Fichier 3D')}
        accept=".glb,.gltf,.obj,.stl"
        type="file"
        onChange={async (ev) => {
          const f = ev.target.files?.[0]
          ev.target.value = ''
          if (!f) return
          try {
            add('cube', undefined, await fileModel(f))
            close()
          } catch (err) {
            notify(translate((err as Error).message))
          }
        }}
      />
      {!linked && (
        <div className="studio-heading">
          <header className="top">
            {hosted && !game ? (
              <a title={translate('Salons')} href="/">
                <Logo />
              </a>
            ) : (
              <Logo />
            )}
            {remote?.salon && <ReturnToSalon view={remote} />}
            <span className="sep" />
            <div className="relative">
              <Button
                className="project popup-trigger"
                disabled={!!game}
                onClick={() => pop(popup === 'file' ? '' : 'file')}
              >
                <span>{remote?.metadata.name ?? templateLabel(doc.metadata.name)}</span>
                <ChevronDown />
              </Button>
              {popup === 'file' && (
                <div className="popup file-menu">
                  <Name
                    label={translate('Nom du projet')}
                    value={templateLabel(doc.metadata.name)}
                    save={(v) => edit(translate('Nom du projet'), (d) => (d.metadata.name = v))}
                  />
                  <Button onClick={() => pop('campaigns')}>
                    <Gamepad2 />
                    {translate('Modèles de jeux · JDR & Wargames')}
                  </Button>
                  <Button onClick={create}>
                    <FilePlus />
                    {translate('Nouveau plateau')}
                  </Button>
                  {hosted && (
                    <Button onClick={() => pop('projects')}>
                      <FolderOpen />
                      {translate('Mes projets en ligne')}
                    </Button>
                  )}
                  <Button
                    onClick={() => {
                      load(island())
                      reset()
                    }}
                  >
                    <Map />
                    Les Îles d’Astral
                  </Button>
                  <Button onClick={() => pop('kits')}>
                    <Box />
                    {translate('Bibliothèques 3D')}
                  </Button>
                  <Button
                    onClick={() => {
                      modelFile.current?.click()
                      close()
                    }}
                  >
                    <Box />
                    {translate('Importer un modèle 3D')}
                  </Button>
                  <Button onClick={() => pop('commands')}>
                    <Braces />
                    {translate('Commandes du projet')}
                  </Button>
                  <LanguagePicker />
                  <details className="examples">
                    <summary>{translate('Jeux de démonstration')}</summary>
                    {demos.map((d, i) => (
                      <Button
                        key={i}
                        onClick={() => {
                          load(parseProject(d))
                          reset()
                        }}
                      >
                        {d.metadata.name} · {d.players.length} {translate('joueurs')}
                      </Button>
                    ))}
                  </details>
                  <hr />
                  <Button
                    onClick={() => {
                      file.current?.click()
                      close()
                    }}
                  >
                    <Upload />
                    {translate('Importer un JSON')}
                  </Button>
                  <Button
                    onClick={() => {
                      exportJSON(doc.metadata.name, doc)
                      close()
                    }}
                  >
                    <Download />
                    {translate('Exporter en JSON')}
                  </Button>
                </div>
              )}
            </div>
            <input
              hidden
              ref={file}
              type="file"
              accept=".json,application/json"
              onChange={async (e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (f)
                  try {
                    if (f.size > maxBytes) throw Error(translate('Maximum 2 Mo'))
                    load(fromJSON(await f.text()))
                    reset()
                    notify(translate('Projet importé'))
                  } catch (error) {
                    notify((error as Error).message)
                  }
              }}
            />
            {!game && (
              <>
                <Button className="create-game" variant="active" onClick={() => pop('start')}>
                  <WandSparkles />
                  {translate('Créer un jeu')}
                </Button>
                <Button className="demos" onClick={() => pop('demos')}>
                  <Gamepad2 />
                  {translate('Démos')}
                </Button>
              </>
            )}
            {!remote && (
              <div className="saved">
                <CloudCheck />
                {translate(status)}
              </div>
            )}
            {!game && <Mechanics />}
            {!game && (
              <Button
                title={translate('Éditeur de règles')}
                className="rule-button"
                onClick={() => navigate('/rules')}
              >
                <Workflow />
                {translate('Règles')}
              </Button>
            )}
            <div className="spacer" />
            {!game && (
              <>
                <Icon
                  title={translate('Annuler · Ctrl Z')}
                  disabled={!canUndo()}
                  onClick={() => undo()}
                >
                  <Undo2 />
                </Icon>
                <Icon
                  title={translate('Rétablir · Ctrl Shift Z')}
                  disabled={!canUndo(true)}
                  onClick={() => undo(true)}
                >
                  <Redo2 />
                </Icon>
                <span className="sep" />
                {!simple && (
                  <Icon
                    title={translate('Exporter en JSON')}
                    onClick={() => exportJSON(doc.metadata.name, doc)}
                  >
                    <Download />
                  </Icon>
                )}
                <Button
                  variant="outline"
                  className="save"
                  title={translate('Enregistrer · Ctrl S')}
                  onClick={saveLocal}
                >
                  <Save />
                  <span>{translate('Enregistrer')}</span>
                </Button>
                {hosted && (
                  <>
                    <Icon title={translate('Galerie de jeux')} onClick={() => pop('gallery')}>
                      <Compass />
                    </Icon>
                    <Icon
                      title={translate('Multijoueur')}
                      onClick={() => {
                        setVersion(undefined)
                        pop('room')
                      }}
                    >
                      <Users />
                    </Icon>
                  </>
                )}
              </>
            )}
            {(remote || game?.duel) && (
              <>
                {remote && <TurnControls view={remote} />}
                {remote && <Social key={room?.roomId} />}
                <Icon
                  title={translate('Panneau de partie')}
                  active={panel}
                  aria-pressed={panel}
                  onClick={() => setPanel(!panel)}
                >
                  <PanelRight />
                </Icon>
                <span className="sep" />
              </>
            )}
            <Button
              variant="default"
              className="test"
              aria-label={remote ? translate('Quitter la salle') : undefined}
              onClick={() => {
                if (remote) {
                  leave()
                  if (!inDiscord && (remote.salon || location.search)) window.location.assign('/')
                } else play(!game)
                setTool('select')
                close()
              }}
            >
              {game ? (
                <>
                  <Square fill="currentColor" />{' '}
                  {remote ? (
                    <span>{translate('Quitter la salle')}</span>
                  ) : (
                    translate('Quitter le test')
                  )}
                </>
              ) : (
                <>
                  <Play fill="currentColor" /> {translate('Tester')}
                </>
              )}
            </Button>
          </header>
          {!game && !remote && <WorkshopNav />}
        </div>
      )}
      {l && (
        <aside className="left">
          <Tree multiple={multiple} menu={context} create={create} />
          <div className="sizer" onPointerDown={(e) => dragWidth(0, e.clientX)} />
        </aside>
      )}
      <main>
        {!remote && display && <ActionRecap game={display} />}
        <Scene
          tactical={relief?.tactical}
          measure={surfaceTool ? undefined : measure}
          onMeasure={setMeasure}
          animate={!!game && motion}
          event={display?.events[0]}
          grips={grips}
          trays={display ? diceTrays(display) : undefined}
          seats={
            wide && remote ? remote.game.players.map((_, i) => participant(remote, i)) : undefined
          }
          spectators={
            wide && remote
              ? spectatorSlots(remote).map((i) => ({
                  ...participant(remote, i),
                  slot: -i - 1,
                  badge: translate('Spectateur'),
                }))
              : undefined
          }
          destinations={choices?.points}
          targets={choices?.targets.map((e) => e.id)}
          onDestination={(position) => send({ type: 'move', id: selected[0], position })}
          roll={
            display?.events[0]?.dieId
              ? { id: display.events[0].dieId, revision: display.events[0].revision }
              : undefined
          }
          {...{
            entities,
            selection: surfaceTool ? [] : selected,
            board,
            snap,
            grid: surfaceTool ? true : grid,
            tool: game || surfaceTool ? 'select' : tool,
            command,
            playing: !!game,
            onHold: remote ? hold : undefined,
            locks: remote?.locks,
            viewer: remote?.seat,
            master: gm,
            online: !!remote,
            canMove:
              game?.winner !== null && game !== undefined
                ? false
                : !remote ||
                  (!retrying &&
                    remote.seat >= 0 &&
                    remote.connected === remote.game.players.length &&
                    (gm || !remote.turns || remote.seat === remote.game.active)),
            orthographic: camera !== 'Perspective',
            onBox: (ids) => {
              useEditor.setState({
                selected: objects.expandSelection(
                  doc,
                  multiple && ids.length ? [...selected, ...ids] : ids,
                ),
              })
              if (ids.length) showRight(true)
            },
            path: remote?.path ?? doc.settings.path,
            onPick: (id, multi) => {
              if (choices?.targets.some((e) => e.id === id))
                send({ type: 'pulse', id: selected[0], target: id })
              else {
                select(id, multi || (!game && !remote && multiple))
                if (id && !remote && !game) showRight(true)
              }
            },
            onDrop: (kind, p) => {
              setTool(simple ? 'select' : 'move')
              add(kind, p)
            },
            onMenu: context,
          }}
          onView={(angle, zoom) => setView({ angle, zoom })}
          onPaint={(p) =>
            tool === 'path'
              ? edit(translate('Ajouter une étape'), (d) => {
                  const pt = place(d.board, p[0], p[2], true),
                    prev = d.settings.path.at(-1)
                  if (!prev || prev[0] !== pt[0] || prev[2] !== pt[2]) d.settings.path.push(pt)
                  const goal = d.rules.nodes.find((n) => n.id === 'path_goal')
                  if (goal) goal.value = d.settings.path.length - 1
                })
              : edit(translate('Peinture'), (d) => {
                  const { i, j } = nearest(d.board, p[0], p[2])
                  d.board.terrain[i + ',' + j] = brush
                  for (const pt of d.settings.path) {
                    const q = nearest(d.board, pt[0], pt[2])
                    if (q.i === i && q.j === j) pt[1] = brush.height
                  }
                  for (const e of d.entities) {
                    const t = e.components.Transform.position,
                      q = nearest(d.board, t[0], t[2])
                    if (q.i === i && q.j === j) t[1] = brush.height
                  }
                })
          }
          moveTogether={
            !game && !remote
              ? (id, t) => objects.moveTogether(doc, useEditor.getState().selected, id, t)
              : undefined
          }
          onTransform={(id, t) => {
            if (game) send({ type: 'move', id, position: t.position })
            else
              edit(translate('Transformation'), (d) => {
                const many = objects.moveTogether(d, useEditor.getState().selected, id, t)
                if (many.size) {
                  for (const e of d.entities) {
                    const transform = many.get(e.id)
                    if (transform) e.components.Transform = transform
                  }
                } else {
                  const e = d.entities.find((e) => e.id === id)
                  if (e && !e.locked) e.components.Transform = t
                }
              })
          }}
          {...objectTools?.scene}
          {...armies?.scene}
        />
        {remote && !wide && (
          <>
            <TablePeople view={remote} />
            <ReactionFeed view={remote} reactions={reactions} />
          </>
        )}
        <div className="view-picker">
          {remote && (
            <div className="camera-choice row">
              <Button
                aria-pressed={!wide}
                variant={wide ? 'ghost' : 'active'}
                onClick={() => switchView(false)}
              >
                <Box />
                {translate('Plateau')}
              </Button>
              <Button
                aria-pressed={wide}
                variant={wide ? 'active' : 'ghost'}
                onClick={() => switchView(true)}
              >
                <Table2 />
                {translate('Table')}
              </Button>
              <Icon
                className="popup-trigger"
                title={translate('Autres vues')}
                onClick={() => pop(popup === 'view' ? '' : 'view')}
              >
                <ChevronDown />
              </Icon>
            </div>
          )}
          {!remote && (
            <Button className="popup-trigger" onClick={() => pop(popup === 'view' ? '' : 'view')}>
              <Box />
              {camera}
              <ChevronDown />
            </Button>
          )}
          {popup === 'view' && (
            <div className="popup">
              {[
                'Perspective',
                translate('Dessus'),
                translate('Isométrique'),
                translate('Orthographique'),
              ].map((v, i) => (
                <Button
                  key={v}
                  onClick={() => {
                    setTable(false)
                    commandView(['home', 'top', 'iso', 'ortho'][i])
                  }}
                >
                  {v}
                  {camera === v && <Check />}
                </Button>
              ))}
            </div>
          )}
        </div>
        {!game && !surfaceTool && (
          <div className="toolbar">
            <Icon
              active={multiple}
              aria-pressed={multiple}
              title={localized('Sélection multiple', 'Multi-select')}
              onClick={() => {
                actTool('select')
                setMultiple(!multiple)
              }}
            >
              <MousePointerSquareDashed />
            </Icon>
            {simple ? (
              <>
                {(
                  [
                    ['select', 'Déplacer', Move],
                    ['paint', 'Peindre', Paintbrush],
                    ['path', 'Parcours', Route],
                  ] as const
                )
                  .filter(([id]) => !linked || id !== 'path')
                  .map(([id, label, I]) => (
                    <Button
                      key={id}
                      variant={!multiple && id === tool ? 'active' : 'ghost'}
                      onClick={() => actTool(id)}
                    >
                      <I />
                      {translate(label)}
                    </Button>
                  ))}
              </>
            ) : (
              tools
                .filter(([v]) => !linked || v !== 'path')
                .map(([v, title, I]) => (
                  <Icon
                    key={v}
                    active={!multiple && tool === v}
                    title={translate(title)}
                    onClick={() => actTool(v)}
                  >
                    <I />
                  </Icon>
                ))
            )}
            {!simple && (
              <>
                <span className="sep" />
                <Icon
                  title={translate('Afficher la grille')}
                  active={grid}
                  onClick={() => showGrid(!grid)}
                >
                  <Grid3X3 />
                </Icon>
                <Icon title={translate('Magnétisme')} active={snap} onClick={() => snapTo(!snap)}>
                  <Magnet />
                </Icon>
              </>
            )}
          </div>
        )}
        <button
          title={translate('Réinitialiser la vue')}
          className="axis"
          onClick={() => commandView('home')}
        >
          <svg viewBox="0 0 80 80">
            {['Y', 'X', 'Z'].map((k, i) => {
              const a = view.angle + (i === 2 ? Math.PI / 2 : 0),
                x = i ? 40 + Math.cos(a) * 29 : 40,
                y = i ? 43 + Math.sin(a) * 20 : 14
              const color = ['#58da98', '#fb6680', '#699bff'][i]
              return (
                <g key={k}>
                  <path d={'M40 43L' + x + ' ' + y} stroke={color} strokeWidth="2" />
                  <circle cx={x} cy={y} r="8" fill={color} />
                  <text x={x} y={y + 3.4} textAnchor="middle">
                    {k}
                  </text>
                </g>
              )
            })}
            <circle cx="40" cy="43" r="4" fill="#ddd" />
          </svg>
        </button>
        {!surfaceTool && measure && (
          <MeasurePanel board={board} entities={entities} value={measure} set={setMeasure} />
        )}
        <div className="camera-bar">
          {!game && !surfaceTool && selected.length > 0 && (
            <Icon
              title={localized('Cadrer la sélection · F', 'Frame selection · F')}
              onClick={() => commandView('focus')}
            >
              <Focus />
            </Icon>
          )}
          {!surfaceTool && (
            <>
              <Icon title={translate('Mesurer · M')} active={!!measure} onClick={toggleMeasure}>
                <Ruler />
              </Icon>
              <hr />
            </>
          )}
          <Icon title={translate('Zoom avant')} onClick={() => commandView('zoomIn')}>
            <Plus />
          </Icon>
          <span>{view.zoom}%</span>
          <Icon title={translate('Zoom arrière')} onClick={() => commandView('zoomOut')}>
            <Minus />
          </Icon>
          <hr />
          <Icon title={translate('Recentrer')} onClick={() => commandView('home')}>
            <Maximize />
          </Icon>
        </div>
        {rack && display && !measure && (
          <CardRack
            cards={rack}
            can={
              display.winner === null &&
              !retrying &&
              (!remote || remote.connected === display.players.length) &&
              (!(remote?.turns ?? doc.settings.turns) || me === display.active)
            }
          />
        )}
        {display?.duel && <DuelControls game={display} />}
        <div className="guide" hidden={!!measure || !!rack || !!display?.duel}>
          <Mouse />
          {!game &&
            !surfaceTool &&
            (multiple
              ? localized(
                  'Cliquez pour ajouter ou retirer une pièce · Échap pour terminer',
                  'Click to add or remove a piece · Esc to finish',
                )
              : selected.length
                ? localized(
                    'F · Cadrer la sélection   /   0 · Vue d’ensemble',
                    'F · Frame selection   /   0 · Full board',
                  )
                : localized('Maj + clic · Sélection multiple', 'Shift + click · Multi-select'))}
          {!game && !surfaceTool && <i />} {translate('Clic droit · Orbite')} <i />{' '}
          {translate('Molette · Zoom')} <i />
          {translate('Clic milieu · Panoramique')}
        </div>
        {game && (
          <div className="banner">
            {(display?.events[0]?.message && gameText(display.events[0].message)) ??
              (display?.duel ? translate('Duel des remparts') : translate('Mode jeu'))}
          </div>
        )}
      </main>
      {r && (
        <aside className="right">
          <div className="sizer" onPointerDown={(e) => dragWidth(1, e.clientX)} />
          {game ? (
            <PlayPanel online={!!remote} viewer={remote?.seat} />
          ) : surfaceTool ? (
            surfaceTool.panel
          ) : (
            <Inspector
              objectTools={objectTools?.panel}
              simple={simple}
              expert={mode}
              boardOnly={() => {
                select('')
                setTool('select')
              }}
              path={tool === 'path'}
              brush={tool === 'paint' ? brush : undefined}
              setBrush={setBrush}
            />
          )}
        </aside>
      )}
      {!game && !surfaceTool && (
        <Assets
          simple={simple}
          expanded={expanded}
          expand={expand}
          openKits={() => pop('kits')}
          importModel={() => modelFile.current?.click()}
          collapsed={collapsed}
          collapse={() => collapse(!collapsed)}
        />
      )}
      <footer>
        {!game && !surfaceTool && (
          <Button
            className="mobile-properties"
            onClick={() => {
              showRight(true)
              showLeft(false)
              showProperties(!mobileProperties || !r)
            }}
          >
            <PanelRight />
            {mobileProperties && r ? translate('Bibliothèque') : translate('Inspecteur')}
          </Button>
        )}
        {!game ? (
          <Button className="mode" title={translate('Changer de mode')} onClick={mode}>
            {simple ? <Settings2 /> : <Sparkles />}
            {translate(simple ? 'Mode expert' : 'Mode simple')}
          </Button>
        ) : (
          <Button aria-pressed={motion} onClick={() => setMotion(!motion)}>
            <Sparkles />
            {translate(motion ? 'Animations activées' : 'Animations désactivées')}
          </Button>
        )}
        {!game && !simple && (
          <>
            <Icon
              title={translate('Panneau de scène')}
              active={left}
              onClick={() => showLeft(!left)}
            >
              <LayoutPanelLeft />
            </Icon>
            <Icon
              title={translate('Panneau de propriétés')}
              active={right}
              onClick={() => showRight(!right)}
            >
              <PanelRight />
            </Icon>
            <span className="sep" />
          </>
        )}
        {display?.duel ? (
          <>
            {translate('Tour')} {display.turn} · {translate('Pioche')}{' '}
            {entities.find((e) => e.id === 'draw')?.components.Deck?.cards.length}
          </>
        ) : (
          <>
            <Box />
            {entities.length} {translate('objets')}
            <span className="sep" />
            <Hexagon />
            {board.grid === 'hex'
              ? translate('Hexagonale')
              : board.grid === 'square'
                ? translate('Carrée')
                : translate('Sans grille')}{' '}
            · {board.cols} × {board.rows}
          </>
        )}
        <span className="spacer" />
        {!game && !simple && selected.length === 1 && (
          <span className="coords">
            {doc.entities
              .find((e) => e.id === selected[0])
              ?.components.Transform.position.map((x, i) => (
                <span key={i}>
                  {'XYZ'[i]} {x.toFixed(2)}
                </span>
              ))}
          </span>
        )}
        <Button onClick={() => pop('help')}>
          <Keyboard />
          {translate('Raccourcis')}
        </Button>
      </footer>
      {menu && entity && (
        <div
          className="popup"
          style={{
            position: 'fixed',
            top: Math.min(menu.y, innerHeight - 185),
            left: Math.min(menu.x, innerWidth - 200),
          }}
        >
          <Button onClick={() => commandView('focus')}>
            <Focus />
            {translate('Centrer')}
          </Button>
          <Button
            onClick={() => {
              paste(true)
              close()
            }}
          >
            <Copy />
            {translate('Dupliquer')}
          </Button>
          <Button
            onClick={() => {
              edit(
                translate('Verrouillage'),
                (d) => (d.entities.find((x) => x.id === entity.id)!.locked = !entity.locked),
              )
              close()
            }}
          >
            {entity.locked ? (
              <>
                <Unlock />
                {translate('Déverrouiller')}
              </>
            ) : (
              <>
                <Lock />
                {translate('Verrouiller')}
              </>
            )}
          </Button>
          <Button
            disabled={entity.locked}
            onClick={() => {
              remove()
              close()
            }}
          >
            <Trash2 />
            {translate('Supprimer')}
          </Button>
        </div>
      )}
      {popup === 'campaigns' && (
        <Modal title={translate('Modèles de jeux')} close={close}>
          <CampaignTemplates close={close} />
        </Modal>
      )}
      {(popup === 'start' || popup === 'demos') && (
        <Start
          close={() => {
            reset()
            expand(false)
            showRight(true)
          }}
          onlineDuel={hosted ? () => pop('duel') : undefined}
          examples={popup === 'demos'}
        />
      )}
      {popup === 'kits' && <ModelLibraries close={close} file={() => modelFile.current?.click()} />}
      {popup === 'commands' && <Commands close={close} />}
      {popup === 'projects' && <Projects close={reset} />}
      {popup === 'gallery' && (
        <Gallery
          close={close}
          account={() => pop('projects')}
          launch={(id, listed) => {
            setVersion({ id, listed })
            pop('room')
          }}
        />
      )}
      {popup === 'duel' && <RoomDialog close={reset} presetDuel />}
      {popup === 'room' && (
        <RoomDialog close={reset} versionId={version?.id} listed={version?.listed} />
      )}
      {rulesOpen && !linked && !game && <Rules close={() => navigate('/studio')} />}
      {popup === 'new' && (
        <NewProject
          close={() => {
            reset()
          }}
        />
      )}
      {popup === 'help' && (
        <Modal title={translate('Raccourcis')} close={close}>
          {[
            'Sélection, déplacement, rotation, échelle|Q W E R',
            'Peindre le terrain|B',
            'Parcours|P',
            'Mesurer le terrain|M',
            'Centrer la sélection|F',
            localized('Vue d’ensemble', 'Full board') + '|0',
            localized('Grouper', 'Group') + '|Ctrl / ⌘ + G',
            localized('Dégrouper', 'Ungroup') + '|Ctrl / ⌘ + Shift + G',
            'Ajouter à la sélection|Maj + clic',
            'Annuler / rétablir|Ctrl + Z / Maj + Z',
            'Copier / coller / dupliquer|Ctrl + C / V / D',
            'Sauvegarder localement|Ctrl + S',
            'Supprimer|Suppr',
            'Annuler un geste|Échap',
          ].map((line) => (
            <label key={line}>
              {translate(line.split('|')[0])}
              <kbd>{translate(line.split('|')[1])}</kbd>
            </label>
          ))}
          <p>
            {translate(
              'Sur Mac, utilisez ⌘ à la place de Ctrl. Pour déplacer une pièce, faites-la glisser. Pour tourner, glissez avec le bouton droit.',
            )}
          </p>
        </Modal>
      )}
      {notice && (
        <div role="status" className="toast">
          {armies ? armyLabel(notice) : notice}
        </div>
      )}
    </div>
  )
}
const AdminPage = lazy(() => import('./Admin').then((m) => ({ default: m.AdminPage })))
const companion = !inDiscord && /^#\/companion\/([a-f0-9]{48})$/.exec(location.hash)
if (companion) history.replaceState(null, '', location.pathname)
createRoot(document.getElementById('root')!).render(
  !inDiscord && location.hash === '#/discord-profile' ? (
    <ProfileCodePage />
  ) : !inDiscord && location.hash === '#/admin' ? (
    <Suspense fallback={null}>
      <AdminPage />
    </Suspense>
  ) : companion ? (
    <Companion ticket={companion[1]} />
  ) : (
    <HashRouter>
      <App />
      <MaintenanceNotice />
    </HashRouter>
  ),
)
