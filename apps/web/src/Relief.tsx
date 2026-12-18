import { useEffect, useRef, useState } from 'react'
import type { SceneProps } from '@tableverse/renderer'
import { entity } from '@tableverse/asset-library'
import { sandbox } from '@tableverse/physics'
import type { TerrainTrack, Vec } from '@tableverse/game-schema'
import { cell, nearest, dimensions, trackMesh } from '@tableverse/shared'
import { builder, useEditor } from '@tableverse/editor'
import { Num } from './astra/Fields'
import { locale, localized as l } from './i18n'

const tr = (fr: string, en: string, ja: string) => (locale === 'ja' ? ja : l(fr, en))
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
  const [angle, tilt] = useState(15),
    [direction, orient] = useState(0),
    [slip, setSlip] = useState(90)
  const [yaw, rotate] = useState(0)
  const [kind, setKind] = useState<TerrainTrack['kind']>('loop')
  const [size, setSize] = useState(1.5),
    [width, setWidth] = useState(0.9),
    [base, lift] = useState(0.15)
  const [marble, show] = useState<{ point: Vec; radius: number }>()
  const [failed, fail] = useState(false)
  const run = useRef(0)
  useEffect(() => {
    show(undefined)
    fail(false)
    return () => {
      run.current++
    }
  }, [active, b, cells])
  const [joinFoot, setJoinFoot] = useState(true)
  if (!active) return
  const valid = cells.filter((n) => n >= 0 && n < b.cols * b.rows)
  const mode = joinFoot ? 'auto' : 'full'
  const plan = valid.length ? builder.slopePlan(b, valid, angle, direction, mode) : undefined
  const centers = valid.map((n) => cell(b, n % b.cols, Math.floor(n / b.cols)))
  const middle = (axis: number) =>
    centers.length ? centers.reduce((sum, p) => sum + p[axis], 0) / centers.length : 0
  const track: TerrainTrack = {
    kind,
    x: middle(0),
    z: middle(2),
    base: base + Math.max(0, ...centers.map((p) => p[1])),
    direction: yaw,
    radius: size,
    width,
  }
  const [w, d] = dimensions(b)
  const fits =
    width <= size &&
    track.base <= 6 &&
    trackMesh(track).vertices.every(
      (v, i) => i % 3 === 1 || Math.abs(v) <= (i % 3 === 0 ? w : d) / 2,
    )
  const types = {
    loop: tr('Looping', 'Loop', 'ループ'),
    eight: tr('Grand huit', 'Figure eight', '立体交差の8の字'),
    wave: tr('Bosse', 'Hump', '起伏'),
  }
  async function roll() {
    const token = ++run.current
    const start = centers.reduce((a, c) => (a[1] > c[1] ? a : c))
    const radius = b.cellSize * 0.14
    const ball = entity('sphere', [start[0], start[1] + radius + 0.03, start[2]])
    const scale = radius / 0.429
    ball.components.Transform.scale = [scale, scale, scale]
    ball.components.PhysicsBody = {
      shape: 'ball',
      fixed: false,
      vx: 0,
      vz: 0,
      bounce: 0,
      friction: 1,
    }
    fail(false)
    try {
      const frames = await sandbox(b, [ball])
      const begin = performance.now()
      function tick(now: number) {
        if (token !== run.current) return
        const n = Math.min(frames.length - 1, Math.max(0, Math.floor((now - begin) * 0.06)))
        const p = frames[n].get(ball.id)!
        show({ point: [p[0], p[1] + radius, p[2]], radius })
        if (n + 1 < frames.length) requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    } catch {
      if (token === run.current) fail(true)
    }
  }
  function at(v: Vec) {
    const q = nearest(b, v[0], v[2])
    return q.j * b.cols + q.i
  }
  const tactical: SceneProps['tactical'] = {
    marble,
    hover() {},
    select() {},
    terrainSelection: valid,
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
            <h4>{tr('Inclinaison et glisse', 'Slope and sliding', '傾斜と滑り')}</h4>
            <div className="as-grid">
              <Num
                name={tr('Inclinaison (°)', 'Slope (°)', '傾斜（°）')}
                min={1}
                max={60}
                value={angle}
                on={tilt}
              />
              <Num
                name={tr('Direction (°)', 'Direction (°)', '方向（°）')}
                max={360}
                value={direction}
                on={orient}
              />
            </div>
            <p>
              {tr(
                'Descente vers +X à 0°, +Z à 90°.',
                'Downhill toward +X at 0°, +Z at 90°.',
                '下り方向は0°で＋X、90°で＋Zです。',
              )}
            </p>
            <label>
              {tr('Glisse', 'Slipperiness', '滑りやすさ')} · {slip} %
              <input
                type="range"
                min="0"
                max="100"
                value={slip}
                onChange={(e) => setSlip(+e.target.value)}
              />
            </label>
            <label>
              <input
                type="checkbox"
                checked={joinFoot}
                onChange={(e) => setJoinFoot(e.target.checked)}
              />
              {tr(
                'Raccorder automatiquement le bas de la pente',
                'Join the foot of the slope automatically',
                '坂の下端を地面に自動でつなぐ',
              )}
            </label>
            <button
              className="as-go"
              disabled={!plan}
              onClick={() =>
                edit(tr('Incliner', 'Tilt', '傾斜'), (doc) =>
                  builder.terrain(doc, valid, 'slope', 0, 0, {
                    angle,
                    direction,
                    split: mode,
                    slip: slip / 100,
                  }),
                )
              }
            >
              {tr('Incliner', 'Tilt', '傾斜を適用')} {plan && plan.angle.toFixed(1) + '°'}
            </button>
            <p>
              {tr(
                'Angle limité par la hauteur du plateau. Aplanir retire la pente. La glisse agit sur les corps physiques.',
                'Angle limited by board height. Flatten removes slopes. Sliding affects physics bodies.',
                '盤面の高さに合わせて角度を制限します。平らにすると傾斜が消えます。滑りは物理オブジェクトに適用されます。',
              )}
            </p>
            <h4>{tr('Couper en deux', 'Split in half', 'マスを二分割')}</h4>
            <p>
              {tr(
                'Sélectionne une case ou toute la pente. La coupe passe au centre de la dernière case en bas ou en haut. Au-delà, le terrain reste plat.',
                'Select one cell or the entire ramp. The slope levels out at the centre of the end cell, at the foot or crest.',
                '1マスまたは坂全体を選択します。坂の下端または上端のマスの中心から先が平らになります。',
              )}
            </p>
            <div className="as-row">
              {(['foot', 'crest'] as const).map((split) => {
                const label =
                  split === 'foot'
                    ? tr('Bas de pente', 'Ramp foot', '坂の下端')
                    : tr('Haut de pente', 'Ramp crest', '坂の上端')
                return (
                  <button
                    key={split}
                    disabled={!valid.length}
                    onClick={() =>
                      edit(label, (doc) =>
                        builder.terrain(doc, valid, 'slope', 0, 0, {
                          angle,
                          direction,
                          slip: slip / 100,
                          split,
                        }),
                      )
                    }
                  >
                    {label}
                  </button>
                )
              })}
            </div>
            <button disabled={!valid.length} onClick={roll}>
              {tr('Tester avec une bille', 'Drop test marble', 'ビー玉で試す')}
            </button>
            {failed && (
              <p role="alert">
                {tr('Simulation impossible', 'Simulation failed', 'シミュレーション失敗')}
              </p>
            )}
          </section>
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
      <section>
        <h4>{tr('Pistes en volume', '3D tracks', '立体コース')}</h4>
        <p>
          {tr(
            'Centre sur la sélection ou au milieu du plateau. Dimensions en unités du plateau.',
            'Centered on the selection or board. Dimensions in board units.',
            '選択範囲または盤面の中央に配置します。寸法は盤面の単位です。',
          )}
        </p>
        <div className="as-row">
          {(['loop', 'eight', 'wave'] as const).map((k) => (
            <button key={k} aria-pressed={k === kind} onClick={() => setKind(k)}>
              {types[k]}
            </button>
          ))}
        </div>
        <div className="as-grid">
          <Num
            name={tr('Rayon de piste', 'Track radius', 'コース半径')}
            min={0.5}
            max={8}
            step={0.1}
            value={size}
            on={setSize}
          />
          <Num
            name={tr('Largeur', 'Width', '幅')}
            min={0.25}
            max={3}
            step={0.05}
            value={width}
            on={setWidth}
          />
          <Num
            name={tr('Élévation', 'Elevation', '高さ')}
            min={0.1}
            max={3}
            step={0.05}
            value={base}
            on={lift}
          />
          <Num
            name={tr('Rotation (°)', 'Rotation (°)', '回転（°）')}
            max={360}
            value={yaw}
            on={rotate}
          />
        </div>
        {!fits && (
          <p role="status">
            {tr(
              'Réduis la largeur ou le rayon, ou recentre la piste. Largeur ≤ rayon.',
              'Reduce width or radius, or move the center. Width must not exceed radius.',
              '幅や半径を小さくするか、中心を移動してください。幅は半径以下です。',
            )}
          </p>
        )}
        <button
          className="as-go"
          disabled={!fits || (b.tracks?.length ?? 0) >= 12}
          onClick={() =>
            edit(types[kind], (doc) => {
              ;(doc.board.tracks ??= []).push(track)
            })
          }
        >
          {tr('Ajouter la piste', 'Add track', 'コースを追加')} · {b.tracks?.length ?? 0}/12
        </button>
        {b.tracks?.map((item, i) => (
          <div key={i} className="as-row">
            <button
              onClick={() => {
                setKind(item.kind)
                setSize(item.radius)
                setWidth(item.width)
                rotate(item.direction)
                lift(
                  Math.max(0.1, Math.min(3, item.base - Math.max(0, ...centers.map((p) => p[1])))),
                )
              }}
            >
              {i + 1} · {types[item.kind]}
            </button>
            <button
              disabled={!fits}
              onClick={() =>
                edit(types[kind], (doc) => {
                  doc.board.tracks![i] = track
                })
              }
            >
              {tr('Remplacer', 'Replace', '置換')}
            </button>
            <button
              onClick={() =>
                edit(types[item.kind], (doc) => {
                  doc.board.tracks!.splice(i, 1)
                })
              }
            >
              {tr('Retirer', 'Remove', '削除')}
            </button>
          </div>
        ))}
      </section>
    </div>
  )
  return { tactical, panel }
}
