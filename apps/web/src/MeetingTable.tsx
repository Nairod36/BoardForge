import { useMemo, useEffect, memo } from 'react'
import { blank, entity } from '@tableverse/asset-library'
import { defaultLook, hallSize, type Point, type Kind } from '@tableverse/game-schema'
import type { RoomView } from '@tableverse/networking'
import { Scene, Hall } from '@tableverse/renderer'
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

function MovingHall(props: Omit<Parameters<typeof Hall>[0], 'positions'>) {
  const positions = useRoom((s) => s.positions)
  return <Hall {...props} positions={positions ?? {}} />
}
function walk(p: Point) {
  const { room, retrying, view } = useRoom.getState()
  if (view?.salon?.waiting && !retrying) room?.send('walk', p)
}
function useWalking(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return
    const keys = new Set<string>()
    const clear = () => keys.clear()
    function step() {
      const { view, positions } = useRoom.getState()
      const current = view && positions?.[view.seat]
      if (!current || !keys.size) return
      if (
        document.querySelector('[role="dialog"]') ||
        document.activeElement?.matches('input,textarea,select,[contenteditable]')
      )
        return clear()
      const pressed = (...names: string[]) => Number(names.some((k) => keys.has(k)))
      const x = pressed('arrowright', 'd') - pressed('arrowleft', 'a', 'q')
      const z = pressed('arrowdown', 's') - pressed('arrowup', 'w', 'z')
      if (x || z) {
        const size = 1.06 / Math.hypot(x, z)
        walk({
          x: Math.min(hallSize.x, Math.max(-hallSize.x, current.x + x * size)),
          z: Math.min(hallSize.z, Math.max(-hallSize.z, current.z + z * size)),
        })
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
    const up = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase())
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', clear)
    const timer = setInterval(step, 80)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', clear)
      clearInterval(timer)
    }
  }, [enabled])
}

export const MeetingTable = memo(function MeetingTable({
  view,
  focus,
  onTable,
}: {
  focus?: boolean
  view?: RoomView
  onTable?: (index: number) => void
}) {
  useWalking(!!view)
  const bubbles = useRoom((s) => s.bubbles)
  const reactions = useRoom((r) => r.reactions)
  const talking = useVoice((v) => v.talking)
  const entities = useMemo(decoration, [])
  function seat(i: number) {
    const turns = view?.tables?.some((d) => d.turn === i)
    const profile = view ? view.presence[i] : undefined
    const reaction = reactions?.[i]
    return {
      actionRevision: view?.tables?.find((t) => t.action?.seat === i)?.action?.revision,
      bubble: bubbles?.[i],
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
      color: view ? (view.game.players[i]?.color ?? spectatorColor) : visitors[i].color,
      name: view
        ? (turns ? '★ ' : profile?.vote?.ready ? '✓ ' : '') +
          (profile?.name || view.game.players[i]?.name || spectatorName(i)) +
          (i === view.seat ? ' ' + t('(vous)') : '')
        : '',
      speaking: talking.includes(i),
      active: turns || !!profile?.vote?.ready,
      emote: reaction && {
        ...reaction,
        icon: emotes[reaction.kind].icon,
        label: t(emotes[reaction.kind].label),
      },
    }
  }
  if (view) {
    const people = Object.keys(view.presence).map(Number)
    return (
      <MovingHall
        focus={focus}
        me={view.seat}
        onWalk={walk}
        layout={view.salon?.decor?.layout}
        theme={view.salon?.decor?.theme}
        onTable={onTable}
        tables={view.tables?.map((d, i) => ({
          ...d,
          label: t('Table') + ' ' + (i + 1) + ' · ' + d.players.length,
          detail: d.game
            ? d.game + ' · ' + t('Tour') + ' ' + d.round
            : t(d.players.length ? 'Choix du jeu' : 'Table libre'),
        }))}
        animate={!matchMedia('(prefers-reduced-motion: reduce)').matches}
        participants={Object.fromEntries(
          people.map((i) => [
            i,
            i < 0 ? { ...seat(i), slot: -i - 1, badge: t('Spectateur') } : seat(i),
          ]),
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
