import { useState } from 'react'
import { desks, fitsRoom, screenDefault, type Decor } from '@tableverse/game-schema'
import { translate as t } from './i18n'
import './living.css'

export function RoomPlan({
  value: v,
  set,
  locked,
}: {
  value: Decor
  set: (v: Decor) => void
  locked: boolean
}) {
  const [selected, select] = useState(0)
  const index = selected >= v.layout || (selected < 0 && !v.screen) ? 0 : selected
  const screen = v.display ?? screenDefault
  const tables = desks(v.layout, v.positions)
  const active = index < 0 ? screen : tables[index]
  const valid = fitsRoom(v.layout, v.positions, v.screen ? screen.x : undefined)
  function move(i: number, x: number, z: number) {
    const clamp = (n: number, max: number) => Math.round(Math.max(-max, Math.min(max, n)) * 10) / 10
    if (i < 0) set({ ...v, display: { ...screen, x: clamp(x, 3.5) } })
    else if (!locked)
      set({
        ...v,
        positions: tables.map((d, k) => ({
          x: i === k ? clamp(x, 17.6 - d.xEdge) : d.x,
          z: i === k ? Math.max(-10.55 + d.zEdge, clamp(z, 11.55 - d.zEdge)) : d.z,
        })),
      })
  }
  const range = (
    name: string,
    x: number,
    min: number,
    max: number,
    change: (n: number) => void,
    suffix = '',
  ) => (
    <label>
      {name}
      <output>
        {Math.round(x * 100) / 100}
        {suffix}
      </output>
      <input
        aria-label={name}
        type="range"
        min={min}
        max={max}
        step={suffix ? 5 : 0.1}
        value={x}
        onChange={(e) => change(e.currentTarget.valueAsNumber)}
      />
    </label>
  )
  return (
    <details className="room-plan">
      <summary>{t('Placer les tables et l’écran')}</summary>
      <p>{t('Faites glisser un élément sur le plan ou utilisez les curseurs.')}</p>
      <div
        className="plan-map"
        data-valid={valid}
        onPointerMove={(e) => {
          const el = e.target as HTMLElement
          if (!el.hasPointerCapture(e.pointerId) || el.dataset.item === undefined) return
          const r = e.currentTarget.getBoundingClientRect()
          move(
            Number(el.dataset.item),
            ((e.clientX - r.left) / r.width - 0.5) * 36,
            ((e.clientY - r.top) / r.height - 0.5) * 26,
          )
        }}
      >
        {tables.map((d, i) => (
          <button
            type="button"
            className="plan-desk"
            key={i}
            style={{
              left: 50 + (d.x / 36) * 100 + '%',
              top: 50 + (d.z / 26) * 100 + '%',
              width: ((8.45 * d.scale) / 36) * 100 + '%',
              height: ((4.86 * d.scale) / 26) * 100 + '%',
            }}
            data-item={i}
            aria-label={t('Table') + ' ' + (i + 1)}
            disabled={locked}
            aria-pressed={index === i}
            onClick={() => select(i)}
            onPointerDown={(e) => {
              select(i)
              e.currentTarget.setPointerCapture(e.pointerId)
            }}
          >
            {i + 1}
          </button>
        ))}
        {v.screen && (
          <button
            type="button"
            data-item={-1}
            aria-pressed={index < 0}
            className="plan-screen"
            style={{
              left: 50 + (screen.x / 36) * 100 + '%',
              width: ((7.3 * screen.scale) / 36) * 100 + '%',
            }}
            onClick={() => select(-1)}
            onPointerDown={(e) => {
              select(-1)
              e.currentTarget.setPointerCapture(e.pointerId)
            }}
          >
            {t('Écran')}
          </button>
        )}
      </div>
      {!valid && (
        <strong role="alert">
          {t('Laissez un passage entre les tables, les murs et le canapé.')}
        </strong>
      )}
      {locked && <p>{t('Terminez les parties avant de déplacer les tables.')}</p>}
      <div className="plan-sliders">
        {index < 0 ? (
          <>
            <b>{t('Écran et canapé')}</b>
            {range(t('Position horizontale'), screen.x, -3.5, 3.5, (x) => move(-1, x, 0))}
            {range(t('Hauteur de l’écran'), screen.y, 2.4, 3.4, (y) =>
              set({ ...v, display: { ...screen, y } }),
            )}
            {range(
              t('Taille de l’écran'),
              screen.scale * 100,
              60,
              125,
              (n) => set({ ...v, display: { ...screen, scale: n / 100 } }),
              '%',
            )}
          </>
        ) : (
          !locked && (
            <>
              <b>
                {t('Table')} {index + 1}
              </b>
              {range(t('Position horizontale'), active.x, -14, 14, (x) =>
                move(index, x, tables[index].z),
              )}
              {range(t('Position en profondeur'), tables[index].z, -8, 8, (z) =>
                move(index, active.x, z),
              )}
            </>
          )
        )}
        <button
          type="button"
          onClick={() =>
            set({ ...v, positions: locked ? v.positions : undefined, display: undefined })
          }
        >
          {t('Rétablir la disposition')}
        </button>
      </div>
    </details>
  )
}
