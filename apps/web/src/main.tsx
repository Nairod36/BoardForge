import { project } from '@tableverse/engine'
import { HashRouter, useLocation, useNavigate } from 'react-router'
import c2 from './examples/crystal-2.json'
import c3 from './examples/crystal-3.json'
import c4 from './examples/crystal-4.json'
import kingdom from './examples/kingdom.json'
import arcane from './examples/arcane.json'
import { parseProject } from '@tableverse/game-schema'
import { Gallery } from './Gallery'
import { Compass, Route } from 'lucide-react'
import { Projects } from './Projects'
import { Rules } from './Rules'
import { Commands } from './Commands'
import { Workflow, Braces } from 'lucide-react'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { createRoot } from 'react-dom/client'
import { RoomDialog, hosted, useRoom, leave, hold } from './Rooms'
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
import { blank, island, entity as makeEntity, triangles } from '@tableverse/asset-library'
import { nearest, place } from '@tableverse/shared'
import { Scene, type Tool } from '@tableverse/renderer'
import { Inspector, BoardFields } from './Inspector'
import { Tree, Assets, PlayPanel } from './Panels'
import { Button, Icon, Modal, Name } from './controls'
import '@fontsource-variable/inter/index.css'
import './style.css'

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
function Logo() {
  return (
    <div className="brand">
      <svg width="32" height="34" viewBox="0 0 32 34" fill="none">
        <path d="M16 1 31 9 16 17 1 9Z" fill="#b9a4ff" />
        <path d="M1 12 14.5 19.2V33L1 25.4Z" fill="#8957f6" />
        <path d="M31 12 17.5 19.2V33L31 25.4Z" fill="#6741d8" />
        <path d="M9 9 16 5.4 23 9 16 12.5Z" fill="#6a40da" />
        <path d="M5 18 10.5 21V26L5 23Z" fill="#302054" />
      </svg>
      <strong>Tableverse</strong>
    </div>
  )
}
function NewProject({ close }: { close: () => void }) {
  const { load } = useEditor()
  const [board, set] = useState<Board>(blank().board),
    [name, setName] = useState('')
  return (
    <Modal title="Créer un plateau" close={close}>
      <label>
        Nom
        <input
          placeholder="Nouveau plateau"
          maxLength={70}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <BoardFields board={board} set={set} />
      <p>Le nouveau plateau remplacera le brouillon. Vous pourrez annuler cette opération.</p>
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
        Créer le plateau
      </Button>
    </Modal>
  )
}
function App() {
  const route = useLocation()
  const navigate = useNavigate()
  const rulesOpen = route.pathname === '/rules'
  const {
    doc,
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
    past,
    future,
    game,
    play,
    send,
  } = useEditor()
  const [tool, setTool] = useState<Tool>('move'),
    [snap, snapTo] = useState(true),
    [grid, showGrid] = useState(true)
  const [version, setVersion] = useState<{ id: string; listed: boolean }>()
  const [popup, pop] = useState(
      hosted && new URLSearchParams(location.search).has('room')
        ? 'room'
        : hosted && new URLSearchParams(location.search).has('game')
          ? 'gallery'
          : '',
    ),
    [menu, setMenu] = useState<{ x: number; y: number; id: string }>()
  const [brush, setBrush] = useState({ color: '#91b677', height: 0.15 })
  const [command, issue] = useState({ name: 'home' }),
    [view, setView] = useState({ angle: 0.38, zoom: 100 }),
    [camera, setCamera] = useState('Perspective')
  const [collapsed, collapse] = useState(false),
    [left, showLeft] = useState(innerWidth > 980),
    [right, showRight] = useState(true)
  const [widths, resize] = useState([224, 274])
  const modelFile = useRef<HTMLInputElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const close = () => {
    pop('')
    setMenu(undefined)
  }
  const create = () => pop('new')
  const actTool = (v: Tool) => {
    setTool(v)
    if (v === 'paint' || v === 'path') showRight(true)
  }
  const context = (x: number, y: number, id: string) => {
    select(id)
    if (id && !game) setMenu({ x, y, id })
  }
  const entity = doc.entities.find((e) => e.id === menu?.id)
  const commandView = (name: string) => {
    issue({ name })
    if (name === 'ortho') setCamera('Orthographique')
    else if (name === 'home' || name === 'top' || name === 'iso')
      setCamera(name === 'top' ? 'Dessus' : name === 'iso' ? 'Isométrique' : 'Perspective')
    close()
  }
  function reset() {
    setTool('select')
    commandView('home')
  }
  function saveLocal() {
    save()
    if (useEditor.getState().status === 'Enregistré') notify('Projet enregistré sur cet appareil')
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
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLTextAreaElement
      )
        return
      const k = e.key.toLowerCase()
      if (k === 'escape') {
        if (rulesOpen) navigate('/')
        close()
        setTool('select')
        return
      }
      if (popup || game || rulesOpen) return
      if (e.ctrlKey || e.metaKey) {
        if (!['s', 'd', 'v', 'c', 'z', 'y'].includes(k)) return
        e.preventDefault()
        if (k === 's') saveLocal()
        if (k === 'd' || k === 'v') paste(k === 'd')
        if (k === 'c') copy()
        if (k === 'z' || k === 'y') undo(e.shiftKey || k === 'y')
      } else {
        if (keys.includes(k)) actTool(tools[keys.indexOf(k)][0])
        if (k === 'delete' || k === 'backspace') remove()
        if (k === 'f') commandView('focus')
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  const { view: remote, retrying } = useRoom()
  const display = game && !remote ? project(game, game.active) : game
  const gm = display?.gameMaster && (remote?.seat ?? display.active) === 0
  const board = remote?.board ?? doc.board
  const entities = display?.entities ?? doc.entities
  const l = left && !game,
    r = right || !!game
  return (
    <div
      className={'studio ' + (game ? 'playing ' : '') + (collapsed ? 'compact ' : '')}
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
      <header className="top">
        <Logo />
        <span className="sep" />
        <div className="relative">
          <Button
            className="project popup-trigger"
            disabled={!!game}
            onClick={() => pop(popup === 'file' ? '' : 'file')}
          >
            <span>{remote?.metadata.name ?? doc.metadata.name}</span>
            <ChevronDown />
          </Button>
          {popup === 'file' && (
            <div className="popup file-menu">
              <Name
                label="Nom du projet"
                value={doc.metadata.name}
                save={(v) => edit('Nom du projet', (d) => (d.metadata.name = v))}
              />
              <Button onClick={create}>
                <FilePlus />
                Nouveau plateau
              </Button>
              {hosted && (
                <Button onClick={() => pop('projects')}>
                  <FolderOpen />
                  Mes projets en ligne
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
              <Button
                onClick={() => {
                  modelFile.current?.click()
                  close()
                }}
              >
                <Box />
                Importer un modèle 3D
              </Button>
              <Button onClick={() => pop('commands')}>
                <Braces />
                Commandes du projet
              </Button>
              <details className="examples">
                <summary>Jeux de démonstration</summary>
                {[c2, c3, c4, kingdom, arcane].map((d, i) => (
                  <Button
                    key={i}
                    onClick={() => {
                      load(parseProject(d))
                      reset()
                    }}
                  >
                    {d.metadata.name} · {d.players.length} joueurs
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
                Importer un JSON
              </Button>
              <Button
                onClick={() => {
                  exportJSON(doc.metadata.name, doc)
                  close()
                }}
              >
                <Download />
                Exporter en JSON
              </Button>
            </div>
          )}
        </div>
        <input
          hidden
          ref={modelFile}
          aria-label="Fichier 3D"
          accept=".glb,.gltf"
          type="file"
          onChange={async (ev) => {
            const f = ev.target.files?.[0]
            ev.target.value = ''
            if (!f) return
            try {
              if (f.size > maxBytes) throw Error('Modèle supérieur à 2 Mo')
              const points = triangles(await f.arrayBuffer())
              const e = makeEntity('cube', place(doc.board, 0, 0, true))
              e.group = 'Mes modèles'
              e.name = f.name.replace(/\.gltf?$|\.glb$/i, '').slice(0, 70) || 'Modèle'
              e.components.Mesh.triangles = points
              e.components.Mesh.color = '#ffffff'
              edit('Import du modèle', (d) => d.entities.push(e))
              if (useEditor.getState().doc.entities.some((item) => item.id === e.id)) select(e.id)
            } catch (err) {
              notify((err as Error).message)
            }
          }}
        />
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
                if (f.size > maxBytes) throw Error('Maximum 2 Mo')
                load(fromJSON(await f.text()))
                reset()
                notify('Projet importé')
              } catch (error) {
                notify((error as Error).message)
              }
          }}
        />
        <div className="saved">
          <CloudCheck />
          {status}
        </div>
        {!game && (
          <Button
            title="Éditeur de règles"
            className="rule-button"
            onClick={() => navigate('/rules')}
          >
            <Workflow />
            Règles
          </Button>
        )}
        <div className="spacer" />
        {!game && (
          <>
            <Icon title="Annuler · Ctrl Z" disabled={!past.length} onClick={() => undo()}>
              <Undo2 />
            </Icon>
            <Icon
              title="Rétablir · Ctrl Shift Z"
              disabled={!future.length}
              onClick={() => undo(true)}
            >
              <Redo2 />
            </Icon>
            <span className="sep" />
            <Icon title="Exporter en JSON" onClick={() => exportJSON(doc.metadata.name, doc)}>
              <Download />
            </Icon>
            <Button
              variant="outline"
              className="save"
              title="Enregistrer · Ctrl S"
              onClick={saveLocal}
            >
              <Save />
              <span>Enregistrer</span>
            </Button>
            {hosted && (
              <>
                <Icon title="Galerie de jeux" onClick={() => pop('gallery')}>
                  <Compass />
                </Icon>
                <Icon
                  title="Multijoueur"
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
        <Button
          variant="default"
          className="test"
          onClick={() => {
            if (remote) leave()
            else play(!game)
            setTool('select')
            close()
          }}
        >
          {game ? (
            <>
              <Square fill="currentColor" /> {remote ? 'Quitter la salle' : 'Quitter le test'}
            </>
          ) : (
            <>
              <Play fill="currentColor" /> Tester
            </>
          )}
        </Button>
      </header>
      {l && (
        <aside className="left">
          <Tree menu={context} create={create} />
          <div className="sizer" onPointerDown={(e) => dragWidth(0, e.clientX)} />
        </aside>
      )}
      <main>
        <Scene
          roll={
            display?.events[0]?.dieId
              ? { id: display.events[0].dieId, revision: display.revision }
              : undefined
          }
          {...{
            entities,
            selection: selected,
            board,
            snap,
            grid,
            tool: game ? 'select' : tool,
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
            onBox: (selected) => useEditor.setState({ selected }),
            path: remote?.path ?? doc.settings.path,
            onPick: select,
            onDrop: (kind, p) => {
              setTool('move')
              add(kind, p)
            },
            onMenu: context,
          }}
          onView={(angle, zoom) => setView({ angle, zoom })}
          onPaint={(p) =>
            tool === 'path'
              ? edit('Ajouter une étape', (d) => {
                  const pt = place(d.board, p[0], p[2], true),
                    prev = d.settings.path.at(-1)
                  if (!prev || prev[0] !== pt[0] || prev[2] !== pt[2]) d.settings.path.push(pt)
                  const goal = d.rules.nodes.find((n) => n.id === 'path_goal')
                  if (goal) goal.value = d.settings.path.length - 1
                })
              : edit('Peinture', (d) => {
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
          onTransform={(id, t) => {
            if (game) send({ type: 'move', id, position: t.position })
            else
              edit('Transformation', (d) => {
                const e = d.entities.find((e) => e.id === id)
                if (e && !e.locked) e.components.Transform = t
              })
          }}
        />
        <div className="view-picker">
          <Button className="popup-trigger" onClick={() => pop(popup === 'view' ? '' : 'view')}>
            <Box />
            {camera}
            <ChevronDown />
          </Button>
          {popup === 'view' && (
            <div className="popup">
              {['Perspective', 'Dessus', 'Isométrique', 'Orthographique'].map((v, i) => (
                <Button key={v} onClick={() => commandView(['home', 'top', 'iso', 'ortho'][i])}>
                  {v}
                  {camera === v && <Check />}
                </Button>
              ))}
            </div>
          )}
        </div>
        {!game && (
          <div className="toolbar">
            {tools.map(([v, title, I]) => (
              <Icon key={v} active={tool === v} title={title} onClick={() => actTool(v)}>
                <I />
              </Icon>
            ))}
            <span className="sep" />
            <Icon title="Afficher la grille" active={grid} onClick={() => showGrid(!grid)}>
              <Grid3X3 />
            </Icon>
            <Icon title="Magnétisme" active={snap} onClick={() => snapTo(!snap)}>
              <Magnet />
            </Icon>
          </div>
        )}
        <button title="Réinitialiser la vue" className="axis" onClick={() => commandView('home')}>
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
        <div className="camera-bar">
          <Icon title="Zoom avant" onClick={() => commandView('zoomIn')}>
            <Plus />
          </Icon>
          <span>{view.zoom}%</span>
          <Icon title="Zoom arrière" onClick={() => commandView('zoomOut')}>
            <Minus />
          </Icon>
          <hr />
          <Icon title="Recentrer" onClick={() => commandView('home')}>
            <Maximize />
          </Icon>
        </div>
        <div className="guide">
          <Mouse /> Clic droit · Orbite <i /> Molette · Zoom <i /> Clic milieu · Panoramique
        </div>
        {game && <div className="banner">{display?.events[0]?.message ?? 'Mode jeu'}</div>}
      </main>
      {r && (
        <aside className="right">
          <div className="sizer" onPointerDown={(e) => dragWidth(1, e.clientX)} />
          {game ? (
            <PlayPanel online={!!remote} viewer={remote?.seat} />
          ) : (
            <Inspector
              path={tool === 'path'}
              brush={tool === 'paint' ? brush : undefined}
              setBrush={setBrush}
            />
          )}
        </aside>
      )}
      {!game && <Assets collapsed={collapsed} collapse={() => collapse(!collapsed)} />}
      <footer>
        {!game && (
          <>
            <Icon title="Panneau de scène" active={left} onClick={() => showLeft(!left)}>
              <LayoutPanelLeft />
            </Icon>
            <Icon title="Panneau de propriétés" active={right} onClick={() => showRight(!right)}>
              <PanelRight />
            </Icon>
            <span className="sep" />
          </>
        )}
        <Box />
        {entities.length} objets
        <span className="sep" />
        <Hexagon />
        {board.grid === 'hex'
          ? 'Hexagonale'
          : board.grid === 'square'
            ? 'Carrée'
            : 'Sans grille'} · {board.cols} × {board.rows}
        <span className="spacer" />
        {!game && selected.length === 1 && (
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
          Raccourcis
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
            Centrer
          </Button>
          <Button
            onClick={() => {
              paste(true)
              close()
            }}
          >
            <Copy />
            Dupliquer
          </Button>
          <Button
            onClick={() => {
              edit(
                'Verrouillage',
                (d) => (d.entities.find((x) => x.id === entity.id)!.locked = !entity.locked),
              )
              close()
            }}
          >
            {entity.locked ? (
              <>
                <Unlock />
                Déverrouiller
              </>
            ) : (
              <>
                <Lock />
                Verrouiller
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
            Supprimer
          </Button>
        </div>
      )}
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
      {popup === 'room' && (
        <RoomDialog close={reset} versionId={version?.id} listed={version?.listed} />
      )}
      {rulesOpen && !game && <Rules close={() => navigate('/')} />}
      {popup === 'new' && (
        <NewProject
          close={() => {
            reset()
          }}
        />
      )}
      {popup === 'help' && (
        <Modal title="Raccourcis" close={close}>
          {[
            'Sélection, déplacement, rotation, échelle|Q W E R',
            'Peindre le terrain|B',
            'Centrer la sélection|F',
            'Ajouter à la sélection|Maj + clic',
            'Annuler / rétablir|Ctrl + Z / Maj + Z',
            'Copier / coller / dupliquer|Ctrl + C / V / D',
            'Sauvegarder localement|Ctrl + S',
            'Supprimer|Suppr',
            'Annuler un geste|Échap',
          ].map((line) => (
            <label key={line}>
              {line.split('|')[0]}
              <kbd>{line.split('|')[1]}</kbd>
            </label>
          ))}
          <p>
            Sur Mac, utilisez ⌘ à la place de Ctrl. Pour déplacer une pièce, faites-la glisser. Pour
            tourner, glissez avec le bouton droit.
          </p>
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
createRoot(document.getElementById('root')!).render(
  <HashRouter>
    <App />
  </HashRouter>,
)
