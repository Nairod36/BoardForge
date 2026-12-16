import { BotLauncher } from './Bots'
import { onReward, playTicket } from './progressStore'
import type { PlayReward } from '@tableverse/game-schema'
import { playerOnly, nativeInvite } from './platform'
import type { Decor } from '@tableverse/game-schema'
import { request } from './Projects'
import { readIdentity, useIdentity } from './identity'
import { duel } from '@tableverse/asset-library'
import { VoiceChannel } from './voice'
import {
  emoteDuration,
  gameDisplayName,
  type Emote,
  type Vec,
  type Positions,
  type GameDefinition,
} from '@tableverse/game-schema'
import { translate } from './i18n'
import { useEffect, useState } from 'react'
import { create } from 'zustand'
import { Client, type Room } from 'colyseus.js'
import { useEditor } from '@tableverse/editor'
import {
  applyPatch,
  tableBytes,
  type TableRequest,
  chatLimit,
  spectatorLimit,
  Profile,
  type Grip,
  type Reaction,
  type Patch,
  type RoomView,
  type NowPlaying,
  type QueueEntry,
  type RoomListing,
  type Line,
} from '@tableverse/networking'
import { Button, Modal, Toggle } from './controls'
import { Users, Copy, Eye, RefreshCw, Link2 } from 'lucide-react'
type Online = {
  confirmMoves?: boolean
  pendingMove?: { revision: number; action: import('@tableverse/game-schema').GameAction }

  previews?: Record<number, import('@tableverse/game-schema').MotionOnTable>

  maintenance?: import('@tableverse/networking').UpdateNotice
  media?: NowPlaying
  mediaQueue?: QueueEntry[]
  positions?: Positions
  bubbles?: Record<number, { text: string; id: string; private: boolean }>
  reactions?: Record<number, { kind: Emote; started: number }>
  room?: Room
  view?: RoomView
  retrying?: boolean
  voice?: VoiceChannel
  grips?: Record<number, Grip>
}
export function updateProfile(profile: Profile) {
  const room = useRoom.getState().room
  if (room?.connection.isOpen) room.send('profile', profile)
}
export const useRoom = create<Online>(() => ({}))

let requested: { kind: 'mic' | 'tv'; room: Room; expires: number } | undefined
export function requestCompanion(kind: 'mic' | 'tv') {
  const room = useRoom.getState().room
  if (!room?.connection.isOpen) return
  requested = { kind, room, expires: Date.now() + 15000 }
  room.send('companion', kind)
}
export const spectatorColor = '#53d8c2'
export function spectatorName(seat: number) {
  return translate('Spectateur') + ' ' + Math.abs(seat)
}
export function spectatorSlots(view: RoomView) {
  return Object.keys(view.presence)
    .map(Number)
    .filter((seat) => seat < 0)
    .sort((a, b) => b - a)
}

window.addEventListener('pagehide', () => useRoom.getState().voice?.close())
const local = useEditor.getState().send
export const hosted = ['http:', 'https:'].includes(location.protocol)
const protocol = location.protocol === 'https:' ? 'wss://' : 'ws://'
const target = import.meta.env.VITE_ROOM_URL
export const endpoint =
  target === '/rooms'
    ? protocol + location.host + '/rooms'
    : target || protocol + location.hostname + ':2567'
export const mediaUrl = (id: string) => endpoint.replace(/^ws/, 'http') + '/media/' + id
const pending = new WeakMap<Room, File>()
export function uploadMedia(file: File) {
  const room = useRoom.getState().room
  if (!room?.connection.isOpen) return
  pending.set(room, file)
  room.send('media', {
    kind: 'upload',
    mime: file.type,
    title: Array.from(file.name.replace(/\.[^.]+$/, '').replace(/\p{C}/gu, ''))
      .slice(0, 40)
      .join(''),
  })
}
const key = 'tableverse.seats.' + endpoint
type Saved = { id: string; token: string; name: string }
export function saved(): Saved[] {
  try {
    return JSON.parse(localStorage.getItem(key) ?? '[]')
  } catch {
    return []
  }
}
export function forget(id: string) {
  try {
    localStorage.setItem(key, JSON.stringify(saved().filter((s) => s.id !== id)))
  } catch {}
}
export async function directory(signal?: AbortSignal): Promise<RoomListing[]> {
  const result = await fetch(endpoint.replace(/^ws/, 'http') + '/tables', {
    signal,
    cache: 'no-store',
  })
  if (!result.ok) throw Error(translate('Annuaire indisponible'))
  return result.json()
}
export function sendTable(request: TableRequest) {
  const { room, retrying } = useRoom.getState()
  if (retrying || !room?.connection.isOpen) return false
  const bytes = new TextEncoder().encode(JSON.stringify(request))
  if (bytes.length > tableBytes + 1024) {
    useEditor.getState().notify(translate('Ce projet est trop volumineux pour le multijoueur.'))
    return false
  }
  room.sendBytes('table', bytes)
  return true
}
function remember(data: Saved) {
  try {
    localStorage.setItem(
      key,
      JSON.stringify([data, ...saved().filter((s) => s.id !== data.id)].slice(0, 20)),
    )
  } catch {
    useEditor
      .getState()
      .notify(translate('Stockage local indisponible. La reprise sera limitée à cet onglet.'))
  }
}
let generation = 0
export function leave() {
  generation++
  const { room, voice } = useRoom.getState()
  voice?.close()
  useRoom.setState({
    room: undefined,
    pendingMove: undefined,
    maintenance: null,
    positions: undefined,
    media: undefined,
    mediaQueue: undefined,
    voice: undefined,
    grips: undefined,
    bubbles: undefined,
    reactions: undefined,
    view: undefined,
    retrying: false,
  })
  useEditor.setState({ game: undefined, selected: [], send: local })
  if (room?.connection.isOpen) void room.leave()
}
export type Join = {
  useProjectTeams?: boolean
  personal?: boolean
  decor?: Decor
  instance?: string
  salon?: string
  definition?: GameDefinition
  duel?: boolean
  id?: string
  token?: string
  spectate?: boolean
  open?: boolean
  versionId?: string
  seats?: number
}
// Keep the previous connection alive until the destination actually accepts us.
let crossing = false
export async function changeRoom(id: string) {
  const previous = useRoom.getState()
  if (crossing || previous.room?.roomId === id) return
  if (!previous.room) return connect({ id })
  crossing = true
  try {
    await connect({ id }, generation)
    if (useRoom.getState().room !== previous.room) {
      previous.voice?.close()
      if (previous.room.connection.isOpen) void previous.room.leave()
    }
  } finally {
    crossing = false
  }
}
export async function connect(params: Join, attempt = ++generation) {
  if (playerOnly && !params.salon && !params.id && !params.personal) throw Error('Room required')
  const { profile, authenticated, personalId } = await readIdentity()
  const own =
    params.personal ||
    (authenticated && !!personalId && personalId === params.id && !params.spectate)
  const home = own ? await request<{ id: string; pass: string }>('personal', {}) : undefined
  // The root Discord mapping already serves both matchmaking and sockets at /rooms.
  // Colyseus would otherwise add /.proxy/colyseus, which expects a separate mapping.
  const client = new Client(
    endpoint,
    params.instance ? { urlBuilder: (url) => url.href } : undefined,
  )
  const tokenForSeat =
    params.token ?? (home ? saved().find((s) => s.id === home.id)?.token : undefined)
  const account = await playTicket(authenticated)
  const opts = {
    account,
    patches: true,
    profile,
    token: tokenForSeat,
    spectate: params.spectate,
  }
  let room: Room
  if (home) {
    const entry = {
      ...opts,
      pass: home.pass,
    }
    try {
      room = await client.joinById(home.id, entry)
    } catch {
      room = await client.create('table', { ...entry, personal: home.id, salon: 'Mon salon' })
    }
  } else if (params.instance) {
    let cached: string | undefined
    try {
      cached = sessionStorage.getItem('activity-seat.' + params.instance) ?? undefined
    } catch {}
    room = await client.joinOrCreate('activity', {
      ...opts,
      instance: params.instance,
      token: params.token ?? cached,
    })
  } else if (params.id) {
    try {
      room = await client.joinById(params.id, opts)
    } catch (e) {
      if (!params.token) throw e
      room = await client.create('table', { ...opts, resume: params.id })
    }
  } else
    room = await client.create('table', {
      account,
      patches: true,
      profile,
      open: params.open,
      useProjectTeams: params.useProjectTeams,
      salon: params.salon,
      decor: params.decor,
      ...(params.versionId
        ? { versionId: params.versionId, seats: params.seats }
        : {
            definition: params.salon
              ? params.definition
              : params.duel
                ? duel()
                : useEditor.getState().doc,
          }),
    })
  if (generation !== attempt) {
    void room.leave()
    return
  }
  if (home) useIdentity.setState({ personalId: home.id })
  if (useRoom.getState().room && useRoom.getState().room !== room) {
    useRoom.setState({
      view: undefined,
      positions: undefined,
      bubbles: undefined,
      grips: undefined,
      previews: undefined,
      pendingMove: undefined,
      voice: undefined,
    })
    useEditor.setState({ game: undefined, selected: [] })
  }
  useRoom.setState({
    room,
    maintenance: null,
    media: undefined,
    mediaQueue: undefined,
    voice: undefined,
    grips: undefined,
    bubbles: undefined,
    reactions: undefined,
  })
  let token = tokenForSeat,
    observing = params.spectate
  const active = () => useRoom.getState().room === room && generation === attempt
  function display(view: RoomView) {
    if (!active()) return
    const previous = useRoom.getState()
    const keep =
      previous.view?.playingAt === view.playingAt &&
      previous.pendingMove?.revision === view.game.revision
    useRoom.setState({
      view,
      retrying: false,
      pendingMove: keep ? previous.pendingMove : undefined,
    })
    useEditor.setState({
      game: view.game,
      send: (action) => {
        if (view.seat < 0 || !active() || !room.connection.isOpen) return
        const intent = { revision: view.game.revision, action }
        const state = useRoom.getState()
        if (
          state.confirmMoves &&
          action.type !== 'gale' &&
          action.type !== 'end' &&
          view.game.winner === null
        ) {
          useRoom.setState({ pendingMove: intent })
          return
        }
        room.send('intent', intent)
      },
    })
  }
  room.onMessage('maintenance', (maintenance: Online['maintenance']) => {
    if (active()) useRoom.setState({ maintenance })
  })
  room.onMessage('rejected', (s: string) => {
    if (active()) useEditor.getState().notify(s)
  })
  room.onMessage('reward', (reward: PlayReward) => {
    if (active()) useEditor.getState().notify(onReward(reward))
  })
  room.onMessage('view', ({ seatKey, ...view }: RoomView) => {
    if (!active()) return
    const previous = useRoom.getState()
    if (previous.view && view.playingAt !== previous.view.playingAt) {
      previous.voice?.close()
      useRoom.setState({ voice: undefined })
    } else if (view.salon && previous.view) {
      if (view.seat < 0 && previous.view.seat >= 0) {
        previous.voice?.close()
        useRoom.setState({ voice: undefined })
        forget(room.roomId)
        token = undefined
      } else previous.voice?.syncSeats(previous.view, view)
    }
    if (view.playingAt === undefined) observing = view.seat < 0
    if (view.seat >= 0 && !useRoom.getState().voice)
      useRoom.setState({ voice: new VoiceChannel(room, view.seat) })
    // Full views also arrive when a seat disconnects. Drop that player's gesture.
    for (const seat of timers.keys()) {
      if (!view.presence[seat] || previous.view?.presence[seat]?.peer !== view.presence[seat].peer)
        clearReaction(seat)
    }
    for (const seat of bubbleTimers.keys()) {
      if (
        previous.view?.seat !== view.seat ||
        !view.presence[seat] ||
        previous.view?.presence[seat]?.peer !== view.presence[seat].peer ||
        previous.view?.salon?.waiting !== view.salon?.waiting
      )
        clearBubble(seat)
    }
    useRoom.getState().voice?.position(view.salon?.waiting ? view.positions : undefined)
    useRoom.setState({ grips: undefined, positions: view.positions, previews: undefined })
    token = seatKey ?? token
    if (token && params.instance) {
      try {
        sessionStorage.setItem('activity-seat.' + params.instance, token)
      } catch {}
    } else if (token)
      remember({ id: room.roomId, token, name: view.salon?.name ?? view.metadata.name })
    display(view)
  })
  room.onMessage('patch', (patch: Patch) => {
    const v = useRoom.getState().view
    if (!active() || !v) return
    const game = applyPatch(v.game, patch)
    if (game) display({ ...v, game, undoCount: patch.undoCount })
    else room.send('resync')
  })
  const timers = new Map<number, number>()
  function clearReaction(seat: number) {
    window.clearTimeout(timers.get(seat))
    timers.delete(seat)
    if (!active()) return
    const reactions = { ...useRoom.getState().reactions }
    delete reactions[seat]
    useRoom.setState({ reactions })
  }
  function react({ seat, kind }: Reaction) {
    const { view, reactions } = useRoom.getState()
    if (!active() || !view?.presence[seat]) return
    window.clearTimeout(timers.get(seat))
    useRoom.setState({ reactions: { ...reactions, [seat]: { kind, started: performance.now() } } })
    timers.set(
      seat,
      window.setTimeout(() => clearReaction(seat), emoteDuration),
    )
  }
  const bubbleTimers = new Map<number, number>()
  function clearBubble(seat: number) {
    window.clearTimeout(bubbleTimers.get(seat))
    bubbleTimers.delete(seat)
    if (!active()) return
    const bubbles = { ...useRoom.getState().bubbles }
    delete bubbles[seat]
    useRoom.setState({ bubbles })
  }
  room.onMessage('emote', react)
  for (const channel of ['chat', 'spectatorChat', 'teamChat'] as const) {
    room.onMessage(channel, (line: Line) => {
      const v = useRoom.getState().view
      if (!active() || !v || (v.seat < 0 && channel === 'chat')) return
      if (channel === 'teamChat' && !v.game.match?.teams?.[v.seat]) return
      useRoom.setState({
        view: { ...v, [channel]: [...(v[channel] ?? []).slice(1 - chatLimit), line] },
      })
      // Tactical messages stay in the private channel, never on public avatars.
      if (channel === 'teamChat') return
      // Only live, server-delivered messages get bubbles. Never replay chat history on join.
      if (v.presence[line.seat]) {
        const bubble = { text: line.text, id: channel + line.serial, private: channel === 'chat' }
        window.clearTimeout(bubbleTimers.get(line.seat))
        useRoom.setState({ bubbles: { ...useRoom.getState().bubbles, [line.seat]: bubble } })
        bubbleTimers.set(
          line.seat,
          window.setTimeout(
            () => clearBubble(line.seat),
            Math.min(10000, 5000 + line.text.length * 50),
          ),
        )
      }
      if (line.text === '👋') react({ seat: line.seat, kind: 'wave' })
    })
  }
  room.onMessage('presence', (presence: RoomView['presence']) => {
    const v = useRoom.getState().view
    if (active() && v) useRoom.setState({ view: { ...v, presence } })
  })
  room.onMessage('mediaQueue', (mediaQueue: QueueEntry[]) => {
    if (active()) useRoom.setState({ mediaQueue })
  })
  room.onMessage('media', (m: NowPlaying | null) => {
    if (active()) useRoom.setState({ media: m ? { ...m, updated: performance.now() } : undefined })
  })
  room.onMessage('upload', async (id: string) => {
    const body = pending.get(room)
    if (!body || !active() || !/^[a-f0-9]{48}$/.test(id)) return
    pending.delete(room)
    try {
      const res = await fetch(mediaUrl(id), {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body,
      })
      if (!res.ok) throw Error()
    } catch {
      if (active())
        useEditor
          .getState()
          .notify(translate('Envoi impossible. Vérifiez la taille et le format du fichier.'))
    }
  })
  const fades = new Map<number, number>()
  room.onMessage('preview', (event: import('@tableverse/game-schema').MotionOnTable) => {
    if (!active()) return
    const key = event.table
    window.clearTimeout(fades.get(key))
    const previews = { ...useRoom.getState().previews }
    if (event.lift || event.grip) previews[key] = event
    else delete previews[key]
    useRoom.setState({ previews })
    if (event.lift || event.grip)
      fades.set(
        key,
        window.setTimeout(() => {
          if (!active()) return
          const updated = { ...useRoom.getState().previews }
          if (updated[key] === event) {
            delete updated[key]
            useRoom.setState({ previews: updated })
          }
        }, 1500),
      )
  })
  room.onMessage('hall', (hall: RoomView['hall']) => {
    const v = useRoom.getState().view
    if (active() && v?.hall) useRoom.setState({ view: { ...v, hall } })
  })
  room.onMessage('tables', (tables: RoomView['tables']) => {
    const v = useRoom.getState().view
    if (!active() || !v || !tables) return
    if (v.hall) useRoom.setState({ view: { ...v, hall: { ...v.hall, tables } } })
    else if (v.tables) useRoom.setState({ view: { ...v, tables } })
  })
  room.onMessage('positions', (positions: Positions) => {
    const view = useRoom.getState().view
    if (!active() || !(view?.salon?.waiting || view?.hall)) return
    if (view.salon?.waiting) useRoom.getState().voice?.position(positions)
    useRoom.setState({ positions })
  })
  room.onMessage(
    'companion',
    async (msg: { kind: 'mic' | 'tv'; key?: string; active?: boolean; closed?: boolean }) => {
      if (!active()) return
      if (msg.key) {
        if (
          requested?.room !== room ||
          requested.kind !== msg.kind ||
          Date.now() > requested.expires
        )
          return
        requested = undefined
        try {
          const { openCompanion } = await import('./DiscordActivity')
          await openCompanion(msg.key)
        } catch {
          if (active())
            useEditor
              .getState()
              .notify('Ouverture annulée. Autorisez le lien BoardForge dans Discord et réessayez.')
        }
        return
      }
      if (msg.kind === 'mic') useRoom.getState().voice?.linked(!!msg.active)
    },
  )
  room.onMessage('audio', (bytes: Uint8Array) => {
    if (active()) useRoom.getState().voice?.receive(bytes)
  })
  room.onMessage('grip', (grip: Grip) => {
    const { view, grips } = useRoom.getState()
    if (active() && view?.locks[grip.id] === grip.seat)
      useRoom.setState({ grips: { ...grips, [grip.seat]: grip } })
  })
  room.onMessage('locks', (locks: Record<string, number>) => {
    const v = useRoom.getState().view
    if (active() && v) {
      const grips = Object.fromEntries(
        Object.entries(useRoom.getState().grips ?? {}).filter(([, g]) => locks[g.id] === g.seat),
      )
      useRoom.setState({ view: { ...v, locks }, grips })
    }
  })
  room.onLeave(async () => {
    timers.forEach((id) => clearTimeout(id))
    fades.forEach((id) => clearTimeout(id))
    bubbleTimers.forEach((id) => clearTimeout(id))
    if (!active()) return
    useRoom.getState().voice?.close()
    useRoom.setState({
      retrying: true,
      media: undefined,
      mediaQueue: undefined,
      voice: undefined,
      grips: undefined,
      bubbles: undefined,
      reactions: undefined,
    })
    for (const wait of [350, 800, 1800, 3000, 5000, 8000]) {
      await new Promise((resolve) => setTimeout(resolve, wait))
      if (!active()) return
      try {
        await connect(
          { id: room.roomId, instance: params.instance, token, spectate: observing },
          attempt,
        )
        return
      } catch {
        /* The previous WebSocket may not have timed out yet. */
      }
    }
    if (active()) {
      leave()
      useEditor
        .getState()
        .notify(translate('Connexion perdue. Retrouvez votre siège dans Multijoueur.'))
    }
  })
  useEditor.setState({ selected: [] })
}
export function hold(id: string, release: boolean, position?: Vec) {
  const { room, view } = useRoom.getState()
  if (room?.connection.isOpen && view && view.seat >= 0)
    room.send('hold', { id, release, ...(position ? { position } : {}) })
}
export function RoomDialog({
  close,
  versionId,
  listed = true,
  presetDuel = false,
}: {
  close: () => void
  versionId?: string
  listed?: boolean
  presetDuel?: boolean
}) {
  const [dueling, setDueling] = useState(presetDuel)
  const sides = useEditor((s) => s.doc.settings.teams)
  const [useSides, setUseSides] = useState(false)
  const [code, set] = useState(new URLSearchParams(location.search).get('room') ?? ''),
    [busy, setBusy] = useState(false),
    [error, fail] = useState('')
  const hasSides = !!sides && !dueling && !versionId && !code
  const [open, setOpen] = useState(false),
    [list, setList] = useState<RoomListing[]>([]),
    [unavailable, setUnavailable] = useState(false)
  const seats = saved()
  function refresh() {
    directory()
      .then((rows) => {
        setList(rows)
        setUnavailable(false)
      })
      .catch(() => setUnavailable(true))
  }
  useEffect(refresh, [])
  async function join(opts: Join) {
    if (busy) return
    setBusy(true)
    try {
      await connect(opts)
      close()
    } catch (error) {
      fail(
        error instanceof Error && error.message === 'Tribune complète'
          ? translate('Tribune complète')
          : translate(
              'Accès refusé ou salle indisponible. Vérifiez le code, le siège et le serveur.',
            ),
      )
      setBusy(false)
    }
  }
  function enter(id: string, spectate = false) {
    const token = spectate ? undefined : seats.find((s) => s.id === id)?.token
    void join({ id, token, spectate })
  }
  return (
    <Modal
      title={translate('Partie multijoueur')}
      close={() => {
        if (!busy) close()
      }}
    >
      <p>
        {versionId ? translate('Cette partie utilise la version publiée.') + ' ' : ''}
        {translate(
          'La partie démarre quand tous les joueurs sont connectés. Votre siège reste réservé sur ce navigateur pendant sept jours après la dernière activité.',
        )}
      </p>
      {!versionId && !code && (
        <label>
          {translate('Jeu de la salle')}
          <select
            value={dueling ? 'duel' : 'project'}
            onChange={(e) => setDueling(e.target.value === 'duel')}
          >
            {!presetDuel && <option value="project">{translate('Projet actuel')}</option>}
            <option value="duel">{translate('Duel des remparts')}</option>
          </select>
        </label>
      )}
      {dueling && (
        <p>
          {translate('2 joueurs · 52 cartes')} ·{' '}
          {translate('Brisez le bouclier adverse, puis réduisez les points de vie à zéro.')}
        </p>
      )}
      {hasSides && (
        <label>
          {translate('Jouer en équipes ·')} {sides.join(' / ')}{' '}
          {translate('· Les équipiers voient les mains de leur camp.')}
          <Toggle label={translate('Équipes du projet')} value={useSides} onChange={setUseSides} />
        </label>
      )}
      {listed && (
        <label>
          {translate('Répertorier publiquement')}
          <Toggle label={translate('Salle publique')} value={open} onChange={setOpen} />
        </label>
      )}
      <Button
        variant="default"
        disabled={busy}
        onClick={() =>
          join({
            open,
            useProjectTeams: hasSides && useSides,
            versionId,
            ...(dueling
              ? { salon: 'Duel des remparts', definition: duel() }
              : versionId
                ? { salon: 'Partie' }
                : useEditor.getState().doc.settings.astra
                  ? {
                      salon: useEditor.getState().doc.metadata.name.slice(0, 40),
                      definition: useEditor.getState().doc,
                    }
                  : {}),
          })
        }
      >
        <Users />
        {translate('Créer une salle')}
      </Button>
      <hr />
      <input
        aria-label={translate('Code de salle')}
        value={code}
        onChange={(e) => set(e.target.value)}
        placeholder={translate('Code de salle')}
      />
      <div className="row room-buttons">
        <Button
          variant="outline"
          disabled={busy || !code.trim()}
          onClick={() => enter(code.trim())}
        >
          {translate('Rejoindre')}
        </Button>
        <Button
          variant="outline"
          disabled={busy || !code.trim()}
          onClick={() => enter(code.trim(), true)}
        >
          <Eye />
          {translate('Observer')}
        </Button>
      </div>
      <small>
        {translate(
          'Observer permet de suivre la partie, de discuter et de réagir sans prendre de siège.',
        )}
      </small>
      {error && <p role="alert">{error}</p>}
      {seats.length > 0 && (
        <details open>
          <summary>{translate('Reprendre une partie')}</summary>
          {seats.map((s) => (
            <Button key={s.id} className="room-row" disabled={busy} onClick={() => enter(s.id)}>
              <span>{gameDisplayName(s.name)}</span>
              <small>{s.id.slice(-6)}</small>
            </Button>
          ))}
        </details>
      )}
      <div className="row">
        <strong>{translate('Salles publiques')}</strong>
        <Button size="small" onClick={refresh}>
          <RefreshCw /> {translate('Actualiser')}
        </Button>
      </div>
      {list.map((r) => (
        <div key={r.id} className="row">
          <Button
            className="room-row"
            disabled={busy || (!r.available && !seats.some((s) => s.id === r.id))}
            onClick={() => enter(r.id)}
          >
            <span>{r.salon?.name ?? r.name}</span>
            <small>
              {r.connected}/{r.capacity}
            </small>
          </Button>
          <Button
            title={translate('Observer cette salle')}
            disabled={busy || r.spectators >= spectatorLimit}
            onClick={() => enter(r.id, true)}
          >
            <Eye /> {translate('Observer')} · {r.spectators}/{spectatorLimit}
          </Button>
        </div>
      ))}
      {!list.length && (
        <p>
          {unavailable
            ? translate('Annuaire indisponible')
            : translate('Aucune salle publique pour le moment.')}
        </p>
      )}
    </Modal>
  )
}
export async function copy(value: string) {
  try {
    await navigator.clipboard.writeText(value)
    useEditor.getState().notify(translate('Copié'))
  } catch {
    useEditor.getState().notify(value)
  }
}
export function copyInvite(id: string) {
  if (nativeInvite(id)) return
  return copy(location.origin + (playerOnly ? '/' : location.pathname) + '?room=' + id)
}
export function Invitation() {
  const { room, view, retrying } = useRoom()
  if (!room || !view) return null
  return (
    <div className="invitation">
      <p>
        {translate('Salle')} {view.open ? translate('publique') : translate('privée')} ·{' '}
        {view.connected}/{view.game.players.length}
      </p>
      <div className="row">
        <Button
          variant="outline"
          title={translate('Copier le code')}
          onClick={() => copy(room.roomId)}
        >
          <code>{room.roomId}</code>
          <Copy />
        </Button>
        <Button
          size="icon"
          title={translate('Copier le lien')}
          onClick={() => copyInvite(room.roomId)}
        >
          <Link2 />
        </Button>
      </div>
      {retrying ? (
        <strong>{translate('Reconnexion…')}</strong>
      ) : (
        view.connected < view.game.players.length && (
          <>
            <p>{translate('En attente des autres joueurs')}</p>
            {!view.game.duel && <BotLauncher />}
          </>
        )
      )}
      {view.seat < 0 && (
        <small className="watching">
          <Eye />
          {translate('Mode spectateur')}
        </small>
      )}
    </div>
  )
}

export function MaintenanceNotice() {
  const state = useRoom((s) => s.maintenance)
  if (!state) return null
  return (
    <div className="maintenance-note" role="status" aria-live="polite">
      {state.stage === 'playing'
        ? translate(
            'Mise à jour prévue · Terminez votre partie. Les nouvelles parties sont en pause.',
          )
        : state.stage === 'countdown'
          ? translate('Mise à jour · Brève déconnexion dans') + ' ' + state.seconds + ' s'
          : translate('Mise à jour en cours · Reconnexion imminente…')}
    </div>
  )
}
