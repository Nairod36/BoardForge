import { useEffect, useRef, useState } from 'react'
import type { SceneProps } from '@tableverse/renderer'
import type { Vec } from '@tableverse/game-schema'
import { cell, nearest } from '@tableverse/shared'
import { builder, useEditor } from '@tableverse/editor'
import { Num } from './astra/Fields'
import { locale } from './i18n'

const l = (fr: string, en: string) => (locale === 'fr' ? fr : en)
export function useRelief(active: boolean) {
  const { doc, edit } = useEditor()
  const b = doc.board
  const [shape, setShape] = useState<'single' | 'block' | 'free'>('block')
  const [cells, mark] = useState<number[]>([])
  const [height, rise] = useState(0.3)
  const [radius, spread] = useState(2)
  const slope = (height / radius).toLocaleString(locale, { maximumFractionDigits: 3 })
  const stroke = useRef<{ last: Vec; points: Set<number> } | undefined>(undefined)
  useEffect(() => {
    mark([])
    stroke.current = undefined
  }, [active, b.cols, b.rows, b.grid])
  if (!active) return
  function at(v: Vec) {
    const q = nearest(b, v[0], v[2])
    return q.j * b.cols + q.i
  }
  const tactical: SceneProps['tactical'] = {
    hover() {},
    select() {},
    cells: cells.map((n) => cell(b, n % b.cols, Math.floor(n / b.cols))),
    drag(from, to, done) {
      if (b.grid === 'none') return
      if (shape === 'single') mark([at(to)])
      else if (shape === 'block') mark(builder.cells(b, at(from), at(to)))
      else {
        // Sample between pointer events so fast strokes do not leave holes.
        if ((from === to && !done) || !stroke.current)
          stroke.current = { last: from, points: new Set(cells) }
        const { last, points } = stroke.current
        const dx = to[0] - last[0],
          dz = to[2] - last[2]
        const steps = Math.max(1, Math.ceil((Math.hypot(dx, dz) * 3) / b.cellSize))
        for (let i = 0; i <= steps; i++)
          points.add(at([last[0] + (dx * i) / steps, 0, last[2] + (dz * i) / steps]))
        mark([...points])
        stroke.current = done ? undefined : { last: to, points }
      }
    },
  }
  const actions = [
    ['raise', l('Monter', 'Raise')],
    ['lower', l('Abaisser', 'Lower')],
    ['flat', l('Aplanir', 'Flatten')],
    ['hill', l('Colline', 'Hill')],
  ]
  const panel = (
    <div className="as-panel terrain-controls">
      <h3>{l('Relief', 'Terrain')}</h3>
      {b.grid === 'none' ? (
        <>
          <p>
            {l(
              'Choisis une grille pour modifier la hauteur des cases.',
              'Choose a grid to edit cell heights.',
            )}
          </p>
          <div className="as-row">
            {(['square', 'hex'] as const).map((grid) => (
              <button
                key={grid}
                onClick={() => edit(l('Grille', 'Grid'), (d) => (d.board.grid = grid))}
              >
                {grid === 'hex' ? l('Hexagonale', 'Hexagonal') : l('Carrée', 'Square')}
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <div className="as-row">
            {(['single', 'block', 'free'] as const).map((key, i) => (
              <button
                key={key}
                aria-pressed={shape === key}
                onClick={() => {
                  setShape(key)
                  stroke.current = undefined
                }}
              >
                {[l('Case', 'Cell'), l('Bloc', 'Block'), l('Zone libre', 'Freehand')][i]}
              </button>
            ))}
          </div>
          <p>
            {shape === 'free'
              ? l(
                  'Trace la zone à main levée. Chaque passage ajoute des cases.',
                  'Draw on the board. Each stroke adds spaces to your selection.',
                )
              : shape === 'block'
                ? l(
                    'Clique sur une case ou fais glisser pour sélectionner un bloc.',
                    'Click one space or drag across a block.',
                  )
                : l('Clique sur la case à modifier.', 'Click the space to edit.')}
          </p>
          <div className="as-row">
            <strong role="status">
              {cells.length} {cells.length === 1 ? l('case', 'cell') : l('cases', 'cells')}
            </strong>
            <button disabled={!cells.length} onClick={() => mark([])}>
              {l('Désélectionner', 'Clear selection')}
            </button>
          </div>
          <Num name={l('Hauteur', 'Height')} max={3} step={0.1} value={height} on={rise} />
          <div className="as-row">
            {actions.slice(0, 3).map(([key, title]) => (
              <button
                key={key}
                disabled={!cells.length}
                onClick={() => edit(title, (d) => builder.terrain(d, cells, key, height, radius))}
              >
                {title}
              </button>
            ))}
          </div>
          <section>
            <h4>{l('Colline automatique', 'Automatic hill')}</h4>
            <p>
              {l(
                'La sélection forme le sommet. Le relief est recalculé jusqu’à hauteur zéro au bord du rayon.',
                'Your selection forms the summit. Terrain is reshaped down to zero at the edge of the radius.',
              )}
            </p>
            <label>
              {l('Hauteur du sommet', 'Summit height')} · {height.toLocaleString(locale)}
              <input
                type="range"
                aria-label={l('Hauteur du sommet', 'Summit height')}
                min={0}
                max={3}
                step={0.1}
                value={height}
                onChange={(e) => rise(+e.target.value)}
              />
            </label>
            <div className="as-grid">
              <Num name={l('Rayon', 'Radius')} min={1} value={radius} on={spread} />
              <label>
                {l('Pente auto', 'Auto slope')}
                <output>
                  {slope} {l('/ case', '/ cell')}
                </output>
              </label>
            </div>
            <button
              className="as-go"
              disabled={!cells.length || height <= 0}
              onClick={() =>
                edit(actions[3][1], (d) => builder.terrain(d, cells, 'hill', height, radius))
              }
            >
              {actions[3][1]}
            </button>
          </section>
        </>
      )}
    </div>
  )
  return { tactical, panel }
}
