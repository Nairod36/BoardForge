import { DoorOpen, BookOpen, Hammer } from 'lucide-react'
import { playerOnly } from './platform'
import faces from './faces.webp'
import covers from './tables.webp'
import {
  gameChair,
  diceTrays,
  fitTable,
  seatAngles,
  desks,
  type Decor,
  type Positions,
} from '@tableverse/game-schema'
const art = { faces, covers }
import { useMemo, useEffect, memo } from 'react'
import { blank, entity } from '@tableverse/asset-library'
import { defaultLook, type Point, type Kind } from '@tableverse/game-schema'
import type { RoomView } from '@tableverse/networking'
import { Scene, Hall, type Play, type LiveTable, type ProjectControls } from '@tableverse/renderer'
import { translate as t } from './i18n'
import { useVoice } from './voice'
import { emotes } from './Emotes'
import { useRoom, spectatorName, spectatorColor } from './Rooms'

const noop = () => {}
const command = { name: 'table' }
const visitors = [
  { animal: 'fox', color: '#a278fa' },
  { animal: 'panda', color: '#ffa875' },
  { animal: 'rabbit', color: '#65dcca' },
  { animal: 'bear', color: '#f6bf65' },
]
const welcome = {
  ...blank().board,
  grid: 'none' as const,
  cols: 8,
  rows: 6,
  color: '#326a65',
  thickness: 0.22,
}
function decoration() {
  const pieces: [Kind, number, number, number, string][] = [
    ['castle', 0, -0.72, 1.85, '#9888ff'],
    ['tree', -2, -1.4, 1.4, '#43cfa1'],
    ['tree', -2.9, -0.5, 1.15, '#55c995'],
    ['tree', 2.9, -1.3, 1.32, '#41ae93'],
    ['tree', 2.1, -0.4, 1, '#75dabb'],
    ['pawn', -1.45, 0.65, 1.5, '#fcd06c'],
    ['pawn', 1.45, 0.7, 1.5, '#fb829d'],
    ['crystal', 0, 1.55, 1.25, '#76dff8'],
    ['die', -2.75, 1.8, 1.4, '#fff2dc'],
    ['deck', 2.85, 1.7, 1.35, '#b987f8'],
  ]
  return pieces.map(([kind, x, z, scale, color], i) => {
    const e = entity(kind, [x, 0, z])
    e.id = 'ornament-' + i
    e.components.Mesh.color = color
    e.components.Transform.scale = [scale, scale, scale]
    e.components.Transform.rotation[1] = i === 8 ? 24 : i === 9 ? -18 : 0
    e.locked = true
    return e
  })
}

function walk(p: Point) {
  const { room, retrying, view } = useRoom.getState()
  if (view?.salon?.waiting && !retrying) room?.send('walk', p)
}
function useWalking(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return
    const keys = new Set<string>()
    let moving = false
    function send(value: Point | null) {
      const { view, retrying, room } = useRoom.getState()
      if (!view?.salon?.waiting || retrying || !room?.connection.isOpen) return false
      room.send('drive', value)
      return true
    }
    function clear() {
      keys.clear()
      if (moving) send(null)
      moving = false
    }
    const blocked = () =>
      document.hidden ||
      document.querySelector('[role="dialog"]') ||
      document.activeElement?.matches('input,textarea,select,[contenteditable]')
    function step() {
      if (blocked()) return clear()
      const pressed = (...names: string[]) => Number(names.some((k) => keys.has(k)))
      const x = pressed('arrowright', 'd') - pressed('arrowleft', 'a', 'q')
      const z = pressed('arrowdown', 's') - pressed('arrowup', 'w', 'z')
      if (x || z) moving = send({ x, z })
      else {
        if (moving) send(null)
        moving = false
      }
    }
    function down(e: KeyboardEvent) {
      const key = e.key.toLowerCase()
      if (
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        e.defaultPrevented ||
        !['arrowup', 'arrowleft', 'arrowright', 'arrowdown', 'a', 's', 'w', 'd', 'q', 'z'].includes(
          key,
        )
      )
        return
      if (
        document.querySelector('[role="dialog"]') ||
        document.activeElement?.matches('input,textarea,select,[contenteditable]')
      )
        return
      e.preventDefault()
      if (!e.repeat) {
        keys.add(key)
        step()
      }
    }
    const up = (e: KeyboardEvent) => {
      if (keys.delete(e.key.toLowerCase())) step()
    }
    const guard = () => {
      if (blocked()) clear()
    }
    window.addEventListener('focusin', guard)
    document.addEventListener('visibilitychange', guard)
    window.addEventListener('pointerdown', clear, true)
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', clear)
    const timer = setInterval(() => {
      // A full direction can resume after a suspended frame or a missing
      // update. A heartbeat without direction would leave the avatar stuck.
      if (moving) step()
    }, 240)
    return () => {
      clear()
      window.removeEventListener('pointerdown', clear, true)
      document.removeEventListener('visibilitychange', guard)
      window.removeEventListener('focusin', guard)
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', clear)
      clearInterval(timer)
    }
  }, [enabled])
}

export const MeetingTable = memo(function MeetingTable({
  view,
  panel,
  onScreen,
  onPlace,
  focus,
  decorPreview,
  play,
  controls,
  onTable,
}: {
  panel?: HTMLElement | null
  onScreen?: () => void
  onPlace?: (spot: 'library' | 'studio' | 'door') => void
  decorPreview?: Decor
  focus?: boolean
  play?: Play
  controls?: ProjectControls
  view?: RoomView
  onTable?: (index: number) => void
}) {
  useWalking(!!view && !play)
  const projection = useRoom((s) => ['video', 'link', 'youtube'].includes(s.media?.kind ?? ''))
  const positions = useRoom((s) => s.positions)
  const previews = useRoom((s) => s.previews)
  const bubbles = useRoom((s) => s.bubbles)
  const reactions = useRoom((r) => r.reactions)
  const talking = useVoice((v) => v.talking)
  const entities = useMemo(decoration, [])
  function seat(
    i: number,
    global = i,
    table?: LiveTable,
    grip?: { id: string; position: [number, number, number] },
  ) {
    const local = !view?.hall || view.hall.slots[i] === global
    const turns = table?.turn === global
    const profile = view ? (local ? view.presence[i] : view.hall?.presence[global]) : undefined
    const reaction = local ? reactions?.[i] : undefined
    return {
      grip,
      actionRevision: table?.action?.seat === global ? table.action.revision : undefined,
      bubble: local ? bubbles?.[i] : undefined,
      look: view
        ? profile?.look
        : {
            ...defaultLook,
            top: visitors[i].color,
            hat: (['beanie', 'none', 'flower', 'crown'] as const)[i],
            hatColor: i === 0 ? '#f9594b' : '#ff82b7',
            neck: (['scarf', 'bow', 'none', 'medal'] as const)[i],
            eyewear: i === 1 ? ('round' as const) : ('none' as const),
            eyes: i === 2 ? ('happy' as const) : ('round' as const),
          },
      animal: view ? profile?.animal : visitors[i].animal,
      color: view
        ? ((local ? view.game.players[i]?.color : undefined) ?? spectatorColor)
        : visitors[i].color,
      name: view
        ? (turns ? '★ ' : profile?.vote?.ready ? '✓ ' : '') +
          (play && local && i === view.seat
            ? t('Vous')
            : profile?.name ||
              (local ? view.game.players[i]?.name : undefined) ||
              (global >= 0 ? 'Joueur ' + (global + 1) : spectatorName(global))) +
          (!play && local && i === view.seat ? ' ' + t('(vous)') : '')
        : '',
      speaking: local && talking.includes(i),
      active: turns || !!profile?.vote?.ready,
      emote: reaction && {
        ...reaction,
        icon: emotes[reaction.kind].icon,
        label: t(emotes[reaction.kind].label),
      },
    }
  }
  if (view) {
    const { hall, game } = view
    const decor = decorPreview ?? hall?.decor ?? view.salon?.decor
    const plan = desks(decor?.layout, decor?.positions)
    const all = hall?.presence ?? view.presence
    const coords: Positions = { ...positions }
    const global = (local: number) => hall?.slots[local] ?? local
    const localSeats = new Map(Object.entries(hall?.slots ?? {}).map(([key, g]) => [g, +key]))
    const tables: LiveTable[] = (hall?.tables ?? view.tables ?? []).map((d, i) => ({
      ...d,
      label: t('Table') + ' ' + (i + 1) + ' · ' + d.players.length,
      detail: d.game
        ? d.game + ' · ' + t('Tour') + ' ' + d.round
        : t(d.players.length ? 'Choix du jeu' : 'Table libre'),
    }))
    if (play) {
      const facing = view.facing ?? seatAngles(game.players.length, game.match)
      const current = tables[play.index]
      const event = game.events[0]
      tables[play.index] = {
        ...current,
        trays: diceTrays(game),
        label: view.metadata.name,
        detail: '',
        game: view.metadata.name,
        players: view.online.map(global),
        watchers: Object.keys(view.presence)
          .map(Number)
          .filter((s) => s < 0)
          .map(global),
        turn: global(game.active),
        action: event ? { seat: global(event.player), revision: event.revision } : undefined,
        facing,
        project: game.match
          ? undefined
          : {
              board: view.board,
              path: view.path,
              entities: game.entities,
              revision: game.revision,
              facing,
              duel: game.duel,
              event,
            },
        surface: game.match
          ? {
              match: game.match,
              colors: game.players.map((p) => p.color),
              active: game.active,
              revision: game.revision,
            }
          : undefined,
      }
      if (!hall)
        for (const slot of Object.keys(all).map(Number))
          coords[slot] = gameChair(
            plan[0],
            slot,
            facing,
            fitTable(game.match, game.match ? undefined : view.board),
          )
    }
    const people = Object.keys(all).map(Number)
    const hands: Record<number, { id: string; position: [number, number, number] }> = {}
    tables.forEach((d, index) => {
      const motion = previews?.[index],
        desk = plan[index]
      if (motion?.grip && motion.revision === d.project?.revision && play?.index !== index)
        d.grips = { [motion.seat]: motion.grip }
      if (
        !motion?.lift ||
        !desk ||
        !d.surface ||
        motion.revision !== d.surface.revision ||
        motion.seat !== d.surface.active ||
        d.turn === undefined
      )
        return
      d.motion = motion.lift
      hands[d.turn] = {
        id: 'table-' + index,
        position: [desk.x + desk.scale * motion.lift.x, 2.41, desk.z + desk.scale * motion.lift.z],
      }
    })
    return (
      <Hall
        art={art}
        personal={!!view.salon?.personal}
        sitLabels={{
          sit: t('Rejoindre le canapé'),
          leave: t('Quitter le canapé'),
          stand: t('Se lever'),
          sofa: t('Canapé'),
        }}
        spots={
          onPlace && !play && !decorPreview
            ? {
                door: {
                  icon: <DoorOpen />,
                  label: t('Changer de salon'),
                  open: () => onPlace('door'),
                },
                library: view.salon?.personal
                  ? { icon: <BookOpen />, label: t('Bibliothèque'), open: () => onPlace('library') }
                  : undefined,
                studio:
                  !playerOnly && view.salon?.personal && view.salon.canDecorate
                    ? { icon: <Hammer />, label: t('Mon atelier'), open: () => onPlace('studio') }
                    : undefined,
              }
            : undefined
        }
        interior={decor?.interior}
        display={decor?.display}
        places={decor?.positions}
        screen={decor?.screen !== false}
        panel={panel}
        onScreen={onScreen}
        live={projection}
        positions={coords}
        focus={focus}
        play={play}
        controls={controls}
        me={global(view.seat)}
        onWalk={walk}
        layout={decor?.layout}
        theme={decor?.theme}
        onTable={onTable}
        tables={tables.length ? tables : undefined}
        animate={!matchMedia('(prefers-reduced-motion: reduce)').matches}
        participants={Object.fromEntries(
          people.map((g) => {
            const i = localSeats.get(g) ?? g
            const d = tables.find((t) => t.players.includes(g))
            const info = seat(i, g, d, hands[g])
            return [
              g,
              (localSeats.has(g) ? i : g) < 0
                ? { ...info, slot: -i - 1, badge: t('Spectateur') }
                : info,
            ]
          }),
        )}
      />
    )
  }
  const count = visitors.length
  return (
    <Scene
      board={welcome}
      entities={entities}
      command={command}
      seats={Array.from({ length: count }, (_, i) => seat(i))}
      animate={false}
      playing
      canMove={false}
      tool="select"
      snap={false}
      grid={false}
      orthographic={false}
      path={[]}
      selection={[]}
      onView={noop}
      onPick={noop}
      onBox={noop}
      onTransform={noop}
      onDrop={noop}
      onPaint={noop}
      onMenu={noop}
    />
  )
})
