import { useState } from 'react'
import { LampDesk, Palette, Boxes, RotateCcw, Plus } from 'lucide-react'
import {
  atelierKinds,
  finishes,
  galleryDefaults,
  Ornament,
  Interior,
  type Decor,
} from '@tableverse/game-schema'
import { assets } from '@tableverse/asset-library'
import { thumbnail } from '@tableverse/renderer'
import { translate as t } from './i18n'

const categories = Array.from(new Set(atelierKinds.map((k) => assets[k][2]))).map((name) => ({
  name,
  models: atelierKinds
    .filter((k) => assets[k][2] === name)
    .sort((a, b) => t(assets[a][0]).localeCompare(t(assets[b][0]))),
}))
const slots = [
  'Fond gauche',
  'Fond droit',
  'Centre gauche',
  'Centre droit',
  'Avant gauche',
  'Avant droit',
]
const swatches = {
  wall: 'Murs',
  wood: 'Boiseries',
  trim: 'Finitions',
  cloth: 'Feutre',
  sofa: 'Canapé',
  rug: 'Tapis',
}
const textures = {
  lights: [
    'Éclairage',
    { candle: 'Chaleur des bougies', day: 'Lumière du jour', moon: 'Clair de lune' },
  ],
  floor: ['Sol', { wood: 'Parquet', tile: 'Carrelage', marble: 'Marbre' }],
  pattern: [
    'Motif du tapis',
    { stars: 'Étoiles', sun: 'Soleil', plain: 'Uni', none: 'Sans tapis' },
  ],
} as const
export function InteriorControls({ value, set }: { value: Decor; set: (d: Decor) => void }) {
  const [index, pick] = useState(0)
  const [expanded, expand] = useState(false)
  const interior = value.interior ?? {}
  const paint = (patch: Interior) => set({ ...value, interior: { ...interior, ...patch } })
  const collection = interior.collection ?? galleryDefaults
  const current = collection[index]
  function place(item: Ornament | null) {
    paint({ collection: collection.map((o, i) => (i === index ? item : o)) })
  }
  return (
    <>
      <details className="finishes">
        <summary>
          <LampDesk />
          {t('Lumière et matériaux')}
        </summary>
        <section>
          {(Object.keys(textures) as (keyof typeof textures)[]).map((k) => {
            const [name, options] = textures[k]
            return (
              <label key={k}>
                {t(name)}
                <select
                  value={interior[k] ?? Object.keys(options)[0]}
                  onChange={(e) => paint(Interior.parse({ [k]: e.target.value }))}
                >
                  {Object.entries(options).map(([id, label]) => (
                    <option key={id} value={id}>
                      {t(label)}
                    </option>
                  ))}
                </select>
              </label>
            )
          })}
          <div className="toggles">
            {(
              [
                ['plants', 'Plantes'],
                ['garland', 'Guirlande'],
              ] as const
            ).map(([k, label]) => (
              <label className="screen-switch" key={k}>
                <input
                  type="checkbox"
                  checked={interior[k] !== false}
                  onChange={(e) => paint({ [k]: e.target.checked })}
                />
                {t(label)}
              </label>
            ))}
          </div>
        </section>
      </details>
      <details className="finishes">
        <summary>
          <Palette />
          {t('Palette du salon')}
        </summary>
        <section className="paint-row">
          {(Object.keys(swatches) as (keyof typeof swatches)[]).map((key) => (
            <label key={key}>
              <input
                type="color"
                value={interior[key] ?? finishes[value.theme][key]}
                onChange={(e) => paint({ [key]: e.target.value })}
              />
              {t(swatches[key])}
            </label>
          ))}
        </section>
      </details>
      <details className="finishes" onToggle={(e) => expand(e.currentTarget.open)}>
        <summary>
          <Boxes />
          {t('Figurines exposées')}
        </summary>
        <section>
          {expanded && (
            <div className="gallery-slots">
              {collection.map((o, i) => (
                <button
                  type="button"
                  key={i}
                  aria-label={t(slots[i])}
                  title={t(slots[i])}
                  aria-pressed={i === index}
                  onClick={() => pick(i)}
                >
                  {o ? <img alt="" src={thumbnail(o.kind, o.color)} /> : <Plus />}
                  <span>{i + 1}</span>
                </button>
              ))}
            </div>
          )}
          <label>
            {t(slots[index])}
            <select
              value={current?.kind ?? ''}
              onChange={(e) => {
                const kind = atelierKinds.find((k) => k === e.target.value)
                place(
                  kind
                    ? { ...(current ?? galleryDefaults[index]), kind, color: assets[kind][1] }
                    : null,
                )
              }}
            >
              <option value="">{t('Emplacement vide')}</option>
              {categories.map(({ name, models }) => (
                <optgroup key={name} label={t(name)}>
                  {models.map((k) => (
                    <option key={k} value={k}>
                      {t(assets[k][0])}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          {current && (
            <>
              <label>
                {t('Teinte de la figurine')}
                <input
                  type="color"
                  value={current.color}
                  onChange={(e) => place({ ...current, color: e.target.value })}
                />
              </label>
              <label>
                {t('Taille')} · {Math.round(current.scale * 100)} %
                <input
                  type="range"
                  min={55}
                  max={150}
                  value={Math.round(current.scale * 100)}
                  onChange={(e) => place({ ...current, scale: e.target.valueAsNumber / 100 })}
                />
              </label>
              <label>
                {t('Rotation')} · {current.angle}°
                <input
                  type="range"
                  min={0}
                  max={359}
                  value={current.angle}
                  onChange={(e) => place({ ...current, angle: e.target.valueAsNumber })}
                />
              </label>
            </>
          )}
        </section>
      </details>
      {value.interior && (
        <button
          type="button"
          className="reset-decor"
          onClick={() => set({ ...value, interior: undefined })}
        >
          <RotateCcw />
          {t('Rétablir le décor du thème')}
        </button>
      )}
    </>
  )
}
