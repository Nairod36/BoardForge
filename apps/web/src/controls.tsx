import { createPortal } from 'react-dom'
import { translate } from './i18n'
import { useState, type ReactNode, type ComponentProps } from 'react'
import { ChevronDown, ChevronRight, X } from 'lucide-react'
import { Button } from '@tableverse/ui'
import { round } from '@tableverse/shared'
export { Button }
export function Icon({
  title,
  active,
  ...props
}: ComponentProps<typeof Button> & { title: string; active?: boolean }) {
  return (
    <Button
      title={title}
      aria-label={title}
      size="icon"
      variant={active ? 'active' : 'ghost'}
      {...props}
    />
  )
}
export function Section({
  name,
  children,
  icon,
  closed = false,
}: {
  name: string
  children: ReactNode
  icon?: ReactNode
  closed?: boolean
}) {
  const [open, set] = useState(!closed)
  return (
    <section className="section">
      <button className="section-title" onClick={() => set(!open)}>
        {open ? <ChevronDown /> : <ChevronRight />}
        {icon}
        {name}
      </button>
      {open && <div className="section-body">{children}</div>}
    </section>
  )
}
export function NumberBox({
  value,
  onChange,
  min = -10000,
  max = 10000,
  step = 0.1,
  label,
}: {
  value: number
  onChange: (v: number) => void
  min?: number
  max?: number
  step?: number
  label: string
}) {
  const [draft, set] = useState<string>()
  return (
    <input
      aria-label={label}
      type="number"
      min={min}
      max={max}
      step={step}
      value={draft ?? round(value)}
      onChange={(e) => set(e.currentTarget.value)}
      onFocus={(e) => e.target.select()}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
        if (e.key === 'Escape') set(undefined)
      }}
      onBlur={() => {
        if (draft !== undefined && draft !== '' && Number.isFinite(+draft))
          onChange(round(Math.min(max, Math.max(min, +draft))))
        set(undefined)
      }}
    />
  )
}
export function Modal({
  title,
  children,
  close,
}: {
  title: string
  children: ReactNode
  close: () => void
}) {
  // A filtered or transformed toolbar becomes a containing block for fixed children.
  // Keep all dialogs in the viewport, outside toolbar sizing and clipping rules.
  return createPortal(
    <div
      className="shade"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div role="dialog" aria-modal="true" aria-label={title} className="dialog">
        <h2>
          {title}
          <Icon title={translate('Fermer')} onClick={close}>
            <X />
          </Icon>
        </h2>
        {children}
      </div>
    </div>,
    document.body,
  )
}
export function Toggle({
  value,
  onChange,
  label,
}: {
  value: boolean
  onChange: (v: boolean) => void
  label: string
}) {
  return (
    <button
      className="toggle"
      role="switch"
      aria-checked={value}
      aria-label={label}
      onClick={() => onChange(!value)}
    >
      <i />
    </button>
  )
}
export function Name({
  value,
  label,
  save,
}: {
  value: string
  label: string
  save: (v: string) => void
}) {
  return (
    <input
      aria-label={label}
      key={value}
      maxLength={70}
      defaultValue={value}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
      }}
      onBlur={(e) => {
        const name = e.target.value.trim()
        if (name && name !== value) save(name)
        else e.target.value = value
      }}
    />
  )
}
