import { syncObjects, detach, pin, groupOf, expandSelection } from './objects'
export * as objectTools from './objects'
import { syncLayout, type Workspace } from './workshop'
export * from './workshop'
export * from './presets'
import { create } from 'zustand'
import {
  fromJSON,
  parseProject,
  kinds,
  type GameDefinition,
  type Entity,
  type Vec,
  type Kind,
  type GameAction,
  type GameState,
} from '@tableverse/game-schema'
import { island, entity } from '@tableverse/asset-library'
import { act, start, startMatch, scenery } from '@tableverse/engine'
import { uid, place, cell } from '@tableverse/shared'

const portableKey = 'tableverse.studio.v1'
const online = typeof location !== 'undefined' && ['https:', 'http:'].includes(location.protocol)
let storageKey: string | undefined = online ? undefined : portableKey
let account: string | undefined
export const draftOwner = () => account
export const savedDraft = (id: string) => initial(portableKey + '.' + id)
export function openDraft(id: string | undefined) {
  storageKey = undefined
  suspended = undefined
  account = id
  const doc = id ? savedDraft(id) : island()
  useEditor.setState({
    doc,
    authoring: undefined,
    profileToOpen: undefined,
    workspace: 'layout',
    terrainDraft: undefined,
    past: [],
    future: [],
    clipboard: [],
    preview: undefined,
    timeline: undefined,
    selected: doc.entities.length ? expandSelection(doc, [doc.entities[0].id]) : [],
    status: 'Local',
    notice: '',
  })
  if (id) storageKey = portableKey + '.' + id
}
type Entry = { doc: GameDefinition; label: string; group?: symbol; reliefSession?: symbol }
type Model = { name: string } & ({ kit: string } | { triangles: number[] })
type Authoring = 'rules' | 'army' | 'field'
let suspended: State | undefined

// The project, including its undo history, stays intact while editing a library copy.
export function beginAuthoring(doc: GameDefinition, kind: Authoring) {
  const current = useEditor.getState()
  if (current.game || suspended) return
  const next = parseProject(doc)
  if (!next.settings.astra) throw Error('Missing books')
  suspended = current
  useEditor.setState({
    doc: next,
    authoring: kind,
    workspace: kind === 'field' ? 'layout' : kind,
    selected: [],
    terrainDraft: undefined,
    past: [],
    future: [],
    clipboard: [],
    profileToOpen: undefined,
    preview: undefined,
    timeline: undefined,
    notice: '',
  })
}
export function endAuthoring() {
  if (!suspended) return
  const previous = suspended
  suspended = undefined
  useEditor.setState(previous, true)
}

type State = {
  authoring?: Authoring
  profileToOpen?: string
  workspace: Workspace
  reliefSession?: symbol
  // Draft points are transient. Do not save incomplete contours as project geometry.
  terrainDraft?: { kind: 'path' | 'area'; past: Vec[][]; current: Vec[]; future: Vec[][] }
  commitStroke: (points: Vec[]) => void
  canUndo: (forward?: boolean) => boolean
  goTo: (next: Workspace) => void
  doc: GameDefinition
  selected: string[]
  past: Entry[]
  future: Entry[]
  clipboard: Entity[]
  timeline?: {
    seed: number
    actions: GameAction[]
    actors?: (number | undefined)[]
    cursor: number
  }
  seek: (cursor: number) => void
  preview?: GameDefinition
  game?: GameState
  status: string
  notice: string
  edit: (label: string, f: (d: GameDefinition) => void, group?: symbol) => void
  select: (id: string, multi?: boolean) => void
  add: (kind: Kind, p?: Vec, model?: Model) => void
  remove: () => void
  copy: () => void
  paste: (duplicate?: boolean) => void
  undo: (forward?: boolean) => void
  save: () => void
  load: (d: GameDefinition) => void
  play: (on: boolean, preview?: GameDefinition) => void
  send: (a: GameAction, actor?: number) => void
  notify: (s: string) => void
}
function initial(key?: string) {
  if (!key) return island()
  try {
    const raw = localStorage.getItem(key)
    if (raw) return fromJSON(raw)
  } catch {
    return island()
  }
  return island()
}
const doc = initial(storageKey)
let timeout: ReturnType<typeof setTimeout>
export const useEditor = create<State>((set, get) => ({
  doc,
  workspace: 'layout',
  goTo(workspace) {
    if (workspace === get().workspace) return
    if (workspace === 'layout' || workspace === 'relief' || get().doc.settings.astra)
      set({
        workspace,
        terrainDraft: undefined,
        reliefSession: workspace === 'relief' ? Symbol('relief') : undefined,
      })
  },
  selected: doc.entities.length ? expandSelection(doc, [doc.entities[0].id]) : [],
  past: [],
  future: [],
  clipboard: [],
  status: 'Local',
  notice: '',
  notify(notice) {
    set({ notice })
    clearTimeout(timeout)
    timeout = setTimeout(() => set({ notice: '' }), 3400)
  },
  edit(label, f, group) {
    const { doc, game, past, notify } = get()
    const reliefSession = get().workspace === 'relief' ? get().reliefSession : undefined
    if (game) return
    try {
      const draft = structuredClone(doc)
      const books = draft.settings.astra
      f(draft)
      if (get().workspace === 'layout' && books === draft.settings.astra) syncObjects(doc, draft)
      if (books && books === draft.settings.astra && get().workspace === 'layout')
        syncLayout(doc, draft)
      const plan = draft.settings.scenery
      if (plan) {
        plan.rules = plan.rules.filter((r) =>
          draft.entities.some((e) => e.id === r.id && scenery.isScenery(e)),
        )
        if (!plan.rules.length) delete draft.settings.scenery
      }
      const next = parseProject(draft)
      if (JSON.stringify(doc) === JSON.stringify(next)) return
      if (JSON.stringify(doc.board) === JSON.stringify(next.board)) next.board = doc.board
      set({
        doc: next,
        past:
          group && past.at(-1)?.group === group && past.at(-1)?.reliefSession === reliefSession
            ? past
            : [...past.slice(-59), { doc, label, group, reliefSession }],
        future: [],
      })
    } catch (e) {
      notify((e as Error).message)
    }
  },
  select(id, multi = false) {
    const { selected, doc, game, workspace } = get()
    const unit = !game && workspace === 'layout' ? expandSelection(doc, [id]) : [id]
    set({
      selected: !id
        ? []
        : !multi
          ? unit
          : selected.includes(id)
            ? selected.filter((x) => !unit.includes(x))
            : [...new Set([...selected, ...unit])],
    })
  },
  add(kind, p, model) {
    const { edit, doc, select, game } = get()
    if (game || !kinds.includes(kind)) return
    let position = p
    if (!position) {
      const b = doc.board
      const options = Array.from({ length: b.rows * b.cols }, (_, i) =>
        cell(b, i % b.cols, Math.floor(i / b.cols)),
      )
      options.sort(([x, , z], [a, , c]) => x * x + z * z - (a * a + c * c))
      position =
        options.find(
          ([x, , z]) =>
            !doc.entities.some((e) => {
              const [a, , c] = e.components.Transform.position
              return Math.hypot(x - a, z - c) < b.cellSize * 0.55
            }),
        ) ?? options[0]
    }
    const e = entity(kind, position)
    if (model) {
      e.name = model.name.slice(0, 70)
      e.components.Mesh.color = '#ffffff'
      if ('kit' in model) {
        e.group = 'KayKit'
        e.components.Mesh.kit = model.kit
      } else {
        e.group = 'Mes modèles'
        e.components.Mesh.triangles = model.triangles
      }
    } else {
      e.name +=
        ' ' +
        (doc.entities.filter(
          ({ components: { Mesh: m } }) => m.kind === kind && !m.kit && !m.triangles,
        ).length +
          1)
    }
    edit('Ajout · ' + e.name, (d) => d.entities.push(e))
    if (get().doc.entities.some((x) => x.id === e.id)) select(e.id)
  },
  remove() {
    const { edit, selected } = get()
    edit('Suppression', (d) => {
      d.entities = d.entities.filter((e) => e.locked || !selected.includes(e.id))
    })
    set({ selected: [] })
  },
  copy() {
    const { doc, selected } = get()
    set({ clipboard: doc.entities.filter((e) => selected.includes(e.id)) })
  },
  paste(duplicate = false) {
    const { edit, doc, selected, clipboard, game } = get()
    if (game) return
    const clones = structuredClone(
      duplicate ? doc.entities.filter((e) => selected.includes(e.id)) : clipboard,
    )
    if (!clones.length) return
    const groups = new Map<string, string>()
    const offset = doc.board.cellSize
    const dx = clones.some(
      (e) => e.components.Transform.position[0] + offset > (doc.board.cols * offset) / 2,
    )
      ? -offset
      : offset
    for (const e of clones) {
      const prior = groupOf(e)
      if (prior) {
        if (!groups.has(prior)) groups.set(prior, uid())
        e.components.CustomProperties!.bfGroup = groups.get(prior)!
      }
      e.id = uid()
      detach(e)
      pin(e)
      e.name = e.name.slice(0, 61) + ' · copie'
      e.locked = false
      const t = e.components.Transform,
        [x, , z] = t.position
      if (clones.length > 1) {
        t.position[0] += dx
        continue
      }
      t.position = place(doc.board, x + doc.board.cellSize, z, true)
      if (t.position[0] === x) t.position = place(doc.board, x - doc.board.cellSize, z, true)
    }
    edit('Duplication', (d) => d.entities.push(...clones))
    if (doc !== get().doc) set({ selected: clones.map((e) => e.id) })
  },
  commitStroke(current) {
    const draft = get().terrainDraft
    if (!draft || get().game || JSON.stringify(current) === JSON.stringify(draft.current)) return
    set({
      terrainDraft: {
        kind: draft.kind,
        current,
        past: [...draft.past.slice(-99), draft.current],
        future: [],
      },
    })
  },
  // Keep project history intact, but never cross the boundary of this visit to Relief.
  canUndo(forward = false) {
    const { past, future, workspace, reliefSession, game, terrainDraft } = get()
    if (terrainDraft) return !game && (forward ? terrainDraft.future : terrainDraft.past).length > 0
    const item = forward ? future[0] : past.at(-1)
    return (
      !game &&
      !!item &&
      (workspace !== 'relief' || (!!reliefSession && item.reliefSession === reliefSession))
    )
  },
  undo(forward = false) {
    const { doc, past, future } = get()
    if (!get().canUndo(forward)) return
    const d = get().terrainDraft
    if (d) {
      set({
        terrainDraft: {
          kind: d.kind,
          current: forward ? d.future[0] : d.past.at(-1)!,
          past: forward ? [...d.past, d.current] : d.past.slice(0, -1),
          future: forward ? d.future.slice(1) : [d.current, ...d.future],
        },
      })
      return
    }
    const item = forward ? future[0] : past.at(-1)
    if (!item) return
    const entry = { doc, label: item.label, reliefSession: item.reliefSession }
    set({
      doc: item.doc,
      workspace:
        get().workspace === 'relief' && !!doc.settings.astra === !!item.doc.settings.astra
          ? 'relief'
          : !item.doc.settings.astra || !doc.settings.astra
            ? 'layout'
            : get().workspace,
      past: forward ? [...past, entry] : past.slice(0, -1),
      future: forward ? future.slice(1) : [entry, ...future],
      selected: expandSelection(
        item.doc,
        get().selected.filter((id) => item.doc.entities.some((e) => e.id === id)),
      ),
    })
  },
  save() {
    if (!storageKey || get().authoring) return
    try {
      localStorage.setItem(storageKey, JSON.stringify(get().doc))
      set({ status: 'Enregistré' })
    } catch {
      set({ status: 'Non enregistré' })
      get().notify('Stockage indisponible. Exportez le projet JSON.')
    }
  },
  load(doc) {
    const next = parseProject(doc)
    get().edit('Ouverture du projet', (d) => Object.assign(d, next))
    set({
      selected: next.entities.length ? expandSelection(next, [next.entities[0].id]) : [],
      profileToOpen: undefined,
      workspace: 'layout',
      terrainDraft: undefined,
    })
  },
  play(on, preview = get().preview) {
    const source = preview ?? get().doc
    const match = on
      ? startMatch(
          source,
          () =>
            scenery.variableMap(source)
              ? 1 + (crypto.getRandomValues(new Uint32Array(1))[0] % 2147483647)
              : source.settings.seed,
          get().game,
        )
      : undefined
    set({
      preview: on ? preview : undefined,
      game: match?.game,
      selected: [],
      timeline: match ? { seed: match.seed, actions: [], cursor: 0 } : undefined,
    })
  },
  seek(cursor) {
    const { timeline, doc, game } = get()
    if (!timeline || !game || cursor < 0 || cursor > timeline.actions.length) return
    const source = get().preview ?? doc
    let state = start(source, timeline.seed)
    for (const [i, action] of timeline.actions.slice(0, cursor).entries())
      state = act(source, state, action, timeline.actors?.[i])
    set({ game: state, timeline: { ...timeline, cursor }, selected: [] })
  },
  send(a, actor) {
    const { game, doc, notify } = get()
    if (game)
      try {
        const history = get().timeline
        const next = act(get().preview ?? doc, game, a, actor)
        const timeline =
          history && history.cursor < 128
            ? {
                seed: history.seed,
                actions: [...history.actions.slice(0, history.cursor), a],
                ...(actor !== undefined || history.actors
                  ? {
                      actors: [
                        ...(history.actors ?? Array(history.cursor)).slice(0, history.cursor),
                        actor,
                      ],
                    }
                  : {}),
                cursor: history.cursor + 1,
              }
            : undefined
        set({ game: next, timeline })
      } catch (e) {
        notify((e as Error).message)
      }
  },
}))
useEditor.subscribe((state, prev) => {
  if (state.doc !== prev.doc) state.save()
})
export { prepare, propose, type CreationProvider } from './commands'
export * as builder from './astra'
