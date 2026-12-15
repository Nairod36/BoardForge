import { useRef } from 'react'
import type { Entity, Vec } from '@tableverse/game-schema'
import { useEditor } from '@tableverse/editor'
import { translate } from './i18n'

// Linked axes preserve the proportions of imported or previously stretched meshes.
export function scaled(start: Vec, axis: number, value: number, linked: boolean): Vec {
  const lower = Math.min(0.1, ...start),
    upper = Math.max(8, ...start)
  const ratio = Math.min(
    upper / Math.max(...start),
    Math.max(lower / Math.min(...start), value / start[axis]),
  )
  return start.map((v, i) =>
    linked ? Math.max(lower, Math.min(upper, v * ratio)) : i === axis ? value : v,
  ) as Vec
}
export function ScaleSlider({
  e,
  axis,
  linked,
  label,
  max = 8,
}: {
  e: Entity
  axis: number
  linked: boolean
  label: string
  max?: number
}) {
  const drag = useRef<{ group: symbol; start: Vec } | undefined>(undefined)
  const value = e.components.Transform.scale
  const stop = () => {
    drag.current = undefined
  }
  return (
    <input
      type="range"
      aria-label={label}
      min={Math.min(0.1, value[axis])}
      max={Math.max(max, value[axis])}
      step={0.01}
      value={value[axis]}
      onPointerDown={(ev) => {
        ev.currentTarget.setPointerCapture(ev.pointerId)
        drag.current = { group: Symbol(), start: value }
      }}
      onPointerUp={stop}
      onLostPointerCapture={stop}
      onPointerCancel={stop}
      onBlur={stop}
      onChange={(ev) => {
        const next = scaled(
          drag.current?.start ?? value,
          axis,
          ev.currentTarget.valueAsNumber,
          linked,
        )
        useEditor.getState().edit(
          translate('Échelle'),
          (d) => {
            const q = d.entities.find((q) => q.id === e.id)
            if (q && !q.locked) q.components.Transform.scale = next
          },
          drag.current?.group,
        )
      }}
    />
  )
}
