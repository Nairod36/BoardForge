import { templateLabel } from '../i18n'
import { useState } from 'react'
import { NumberBox } from '../controls'
import { l, label } from './Play'
export function Text({
  name,
  value,
  on,
  empty = false,
  max = 60,
}: {
  name: string
  value: string
  on: (v: string) => void
  empty?: boolean
  max?: number
}) {
  const [draft, set] = useState<string>()
  return (
    <label>
      {name}
      <input
        value={draft ?? templateLabel(value)}
        maxLength={max}
        onChange={(e) => set(e.target.value)}
        onBlur={() => {
          if (draft !== undefined && (draft.trim() || empty)) on(draft.trim())
          set(undefined)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
          if (e.key === 'Escape') set(undefined)
        }}
      />
    </label>
  )
}
export function Num({
  name,
  value,
  on,
  min = 0,
  max = 24,
  step = 1,
}: {
  name: string
  value: number
  on: (v: number) => void
  min?: number
  max?: number
  step?: number
}) {
  return (
    <label>
      {name}
      <NumberBox
        label={name}
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(v) => on(step === 1 ? Math.round(v) : v)}
      />
    </label>
  )
}
export function Select<T extends string>({
  name,
  value,
  on,
  items,
  names,
}: {
  name: string
  value: T
  on: (v: T) => void
  items: readonly T[]
  names?: string[]
}) {
  return (
    <label>
      {name}
      <select aria-label={name} value={value} onChange={(e) => on(e.target.value as T)}>
        {items.map((v, i) => (
          <option key={v} value={v}>
            {names?.[i] !== undefined ? templateLabel(names[i]) : v ? label(v) : l('Tous', 'Any')}
          </option>
        ))}
      </select>
    </label>
  )
}
export function Flag({
  name,
  value,
  on,
}: {
  name: string
  value: boolean
  on: (v: boolean) => void
}) {
  return (
    <label className="as-flag">
      <input type="checkbox" checked={value} onChange={(e) => on(e.target.checked)} />
      {name}
    </label>
  )
}
export function Tags({
  name,
  items,
  value,
  on,
}: {
  name: string
  items: readonly string[]
  value: string[]
  on: (v: string[]) => void
}) {
  return (
    <div>
      <small>{name}</small>
      <div className="as-row">
        {items.map((v) => (
          <button
            key={v}
            aria-pressed={value.includes(v)}
            onClick={() => on(value.includes(v) ? value.filter((t) => v !== t) : [...value, v])}
          >
            {label(v)}
          </button>
        ))}
      </div>
    </div>
  )
}
export function Size({ value, on }: { value: number; on: (v: number) => void }) {
  return (
    <div className="as-row">
      <input
        type="range"
        aria-label={l('Échelle', 'Scale')}
        min={10}
        max={800}
        step={5}
        value={Math.round(value * 100)}
        onChange={(e) => on(+e.target.value / 100)}
      />
      <Num
        name={l('Taille (%)', 'Size (%)')}
        min={10}
        max={800}
        value={Math.round(value * 100)}
        on={(n) => on(n / 100)}
      />
    </div>
  )
}
