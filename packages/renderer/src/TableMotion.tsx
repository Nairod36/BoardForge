import { useRef, useLayoutEffect, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Group } from 'three'
import { rail, type Point, type TableSurface } from '@tableverse/game-schema'

export type Beat = {
  revision: number
  source?: number
  target?: number
  played?: number
  flip?: number[]
  stake?: Point
  stacked?: boolean
  hurt?: number[]
  origin?: Point
  draw?: Point
  seat: number
}

// Only animate consecutive public snapshots. Joining or resuming a table
// must not replay a move, and no private hand indices go over the wire.
export function tableBeat(before: TableSurface, surface: TableSurface): Beat | undefined {
  const { revision, match: m } = surface
  if (before.match.id !== m.id || before.revision + 1 !== revision) return
  const old = before.match,
    seat = before.active
  const lane = rail(seat, surface.colors.length)
  const origin = { x: lane.x, z: lane.sign * 1.46 }
  const beat: Beat = { seat, revision }
  if (m.id === 'reversi')
    beat.flip = m.tiles.flatMap((v, i) => (old.tiles[i] !== -1 && v !== old.tiles[i] ? [i] : []))
  if (m.stakes && old.stakes && m.stakes.paid[seat] > old.stakes.paid[seat]) beat.stake = origin
  if (m.id === 'palm') beat.stacked = (m.social?.pile.length ?? 0) > (old.social?.pile.length ?? 0)
  if (m.mission) beat.hurt = m.figures.flatMap((f, i) => (old.figures[i]?.hp > f.hp ? [i] : []))
  if (m.id === 'oldmaid' && old.classic?.target !== undefined) {
    const other = rail(old.classic.target, surface.colors.length)
    beat.origin = { x: other.x, z: other.sign * 1.46 }
    beat.draw = origin
  }
  if (m.id === 'hearts' && old.classic?.outgoing) {
    const other = rail(
      (seat + old.classic.direction!) % surface.colors.length,
      surface.colors.length,
    )
    beat.origin = origin
    beat.draw = { x: other.x, z: other.sign * 1.46 }
  }
  if (m.width && m.classic && m.lastCell !== undefined) {
    const i = m.lastCell
    if (m.tiles[i] !== old.tiles[i] || m.owners[i] !== old.owners[i] || i !== old.lastCell) {
      beat.target = i
      if (['chess', 'draughts', 'mills'].includes(m.id)) {
        const empty = m.id === 'mills' ? -1 : 0
        const from = old.tiles.findIndex(
          (v, k) =>
            v !== empty &&
            m.tiles[k] === empty &&
            (m.id === 'mills'
              ? v === seat
              : Math.sign(v) === Math.sign(m.tiles[i]) &&
                (m.id !== 'chess' || Math.abs(v) === Math.abs(m.tiles[i]) || Math.abs(v) === 1)),
        )
        if (from >= 0) beat.source = from
      }
    }
  } else if (!m.width) {
    const pile = m.table.length ? m.table : m.history
    const oldPile = old.table.length ? old.table : old.history
    if (m.id !== 'oldmaid' && pile.length && pile.at(-1) !== oldPile.at(-1)) {
      beat.played = pile.length - 1
      beat.origin = origin
    }
    if (m.stock < old.stock && m.handSizes[seat] > old.handSizes[seat]) beat.draw = origin
  }
  return beat
}

export function useTableBeat(surface: TableSurface, animate: boolean) {
  const last = useRef(surface)
  const current = useRef<Beat | undefined>(undefined)
  const before = last.current
  const unchanged = before.revision === surface.revision && before.match.id === surface.match.id
  const beat = !animate ? undefined : unchanged ? current.current : tableBeat(before, surface)
  useLayoutEffect(() => {
    last.current = surface
    current.current = beat
  })
  return beat
}

// Local offset from a public starting point. No timer keeps a resting table awake.
export function Arrival({
  dx = 0,
  dz = 0,
  drop = false,
  flip = false,
  children,
}: {
  dx?: number
  dz?: number
  drop?: boolean
  flip?: boolean
  children: ReactNode
}) {
  const group = useRef<Group>(null)
  const elapsed = useRef(0)
  useFrame(({ invalidate }, delta) => {
    if (!group.current || elapsed.current >= 1) return
    const t = (elapsed.current = Math.min(1, elapsed.current + Math.min(0.04, delta) / 0.32))
    const left = (1 - t) ** 3
    const arc = 4 * t * (1 - t)
    const p = group.current
    const k = drop ? 1 - t * t : left
    p.position.set(dx * k, 0.22 * arc + 0.055 * left, dz * k)
    p.rotation.y = drop ? 0 : 0.12 * arc
    if (flip) p.rotation.z = Math.PI * (1 - t)
    p.scale.set(1, 1 - 0.075 * Math.sin(Math.PI * t * 4) * t, 1)
    if (t < 1) invalidate()
  })
  return (
    <group ref={group} position={[dx, 0.055, dz]}>
      {children}
    </group>
  )
}
export function Transfer({ from, to, children }: { from: Point; to: Point; children: ReactNode }) {
  const flight = useRef<Group>(null),
    elapsed = useRef(0)
  useFrame(({ invalidate }, delta) => {
    if (!flight.current || elapsed.current >= 1) return
    const t = (elapsed.current = Math.min(1, elapsed.current + Math.min(0.04, delta) / 0.4))
    const p = flight.current
    p.position.set(
      from.x + (to.x - from.x) * t,
      0.27 + 0.34 * Math.sin(t * Math.PI),
      from.z + (to.z - from.z) * t,
    )
    p.rotation.y = 0.14 * Math.sin(t * Math.PI)
    p.visible = t < 1
    if (p.visible) invalidate()
  })
  return (
    <group ref={flight} position={[from.x, 0.27, from.z]}>
      {children}
    </group>
  )
}
