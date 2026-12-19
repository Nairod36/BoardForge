import { TerrainFinishPanel } from './TerrainFinishPanel'
import { useEffect, useRef, useState } from 'react'
import {
  Track,
  maxBytes,
  terrainLimit,
  terrainMaterials,
  type TerrainTrack as Body,
  type Vec,
} from '@tableverse/game-schema'
import { dimensions, round, terrainLocal, terrainPoint, trackMesh } from '@tableverse/shared'
import { useEditor } from '@tableverse/editor'
import type { SceneProps } from '@tableverse/renderer'
import { Num, Text } from './astra/Fields'
import { locale, localized } from './i18n'
import './terrainStudio.css'

type Tools = NonNullable<SceneProps['tactical']>
type Grip = NonNullable<Tools['handles']>[number]
const tr = (fr: string, en: string, ja: string) => (locale === 'ja' ? ja : localized(fr, en))
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, round(v)))
const libraryKey = 'boardforge.terrain.v1'
function readLibrary(): Body[] {
  try {
    return Track.array()
      .max(64)
      .parse(JSON.parse(localStorage.getItem(libraryKey) ?? '[]'))
  } catch {
    return []
  }
}
const paints = {
  classic: ['#46b4bd', 'Circuit', 'Track', 'コース'],
  grass: ['#86aa5f', 'Herbe', 'Grass', '草'],
  sand: ['#eaca94', 'Sable', 'Sand', '砂'],
  rock: ['#9f9e9a', 'Roche', 'Rock', '岩'],
  wood: ['#bb834d', 'Bois', 'Wood', '木'],
  paving: ['#a5aeb7', 'Pavés', 'Paving', '石畳'],
  water: ['#449ebf', 'Eau', 'Water', '水'],
  plain: ['#b7a6d4', 'Uni', 'Solid', '単色'],
}
function outline(t: Body) {
  const mesh = trackMesh(t).vertices
  let x = 0,
    z = 0,
    y = t.base
  for (let i = 0; i < mesh.length; i += 3) {
    const [u, , v] = terrainLocal(t, [mesh[i], mesh[i + 1], mesh[i + 2]])
    x = Math.max(x, Math.abs(u))
    z = Math.max(z, Math.abs(v))
    y = Math.max(y, mesh[i + 1])
  }
  return { x, z, y }
}
function drawBody(kind: 'area' | 'path', points: Vec[]): Body {
  const mid = (i: number) => {
    const a = points.map((v) => v[i])
    return (Math.min(...a) + Math.max(...a)) / 2
  }
  const x = mid(0),
    z = mid(2),
    base = kind === 'area' ? 0.32 : 0.12
  return {
    kind,
    x,
    z,
    base,
    radius: 1,
    width: 0.8,
    direction: 0,
    thickness: base,
    texture: kind === 'area' ? 'grass' : 'paving',
    tint: kind === 'area' ? paints.grass[0] : paints.paving[0],
    points: points.map((v) => [round(v[0] - x), round(v[1]), round(v[2] - z)]),
  }
}
export function useTerrainStudio(active: boolean, origin: Vec) {
  const { doc, edit, notify } = useEditor()
  const b = doc.board,
    tracks = b.tracks ?? [],
    [w, d] = dimensions(b)
  const [selected, pick] = useState(-1)
  const [mode, tool] = useState<'move' | 'points' | 'lift'>('move')
  const draft = useEditor((s) => s.terrainDraft)
  const drawing = draft?.kind
  const [ghost, trace] = useState<Vec[]>()
  const points = ghost ?? draft?.current ?? []
  const tintGroup = useRef<symbol | undefined>(undefined)
  function commitPoints(next: Vec[]) {
    trace(undefined)
    useEditor.getState().commitStroke(next)
  }
  const [vertex, focus] = useState(0)
  const [preview, show] = useState<Body>()
  const [preset, choose] = useState<'loop' | 'eight' | 'wave'>('loop')
  const [library, save] = useState(readLibrary)
  const [snap, magnet] = useState(false)
  const [message, warn] = useState('')
  const stroke = useRef<Vec[] | undefined>(undefined)
  const original = tracks[selected]
  const body = preview ?? original
  const types = {
    loop: tr('Looping', 'Loop', 'ループ'),
    eight: tr('Grand huit', 'Figure eight', '立体交差の8の字'),
    wave: tr('Bosse', 'Hump', '起伏'),
    path: tr('Chemin', 'Path', '道'),
    area: tr('Surface', 'Area', '地形'),
  }
  const title = tr('Terrains 3D', '3D terrain', '立体地形')
  const invalid = tr(
    'Contour croisé, points trop proches ou dimensions hors limites.',
    'Crossed outline, overlapping points or dimensions out of range.',
    '輪郭の交差、点の重なり、または範囲外の寸法です。',
  )
  function select(i: number) {
    pick(i)
    tool('move')
    focus(0)
    show(undefined)
    if (useEditor.getState().terrainDraft) useEditor.setState({ terrainDraft: undefined })
    trace(undefined)

    warn('')
    stroke.current = undefined
  }
  useEffect(() => {
    select(-1)
  }, [active])
  useEffect(() => {
    show(undefined)
    if (selected >= tracks.length) pick(-1)
  }, [b])
  const snapTo = (x: number) =>
    snap ? round((Math.round((x / b.cellSize) * 2) * b.cellSize) / 2) : round(x)
  const handles: Grip[] = []
  const paths: Vec[][] = []
  const display = tracks.slice()
  if (preview && original) display[selected] = preview
  const candidate =
    drawing && points.length >= (drawing === 'area' ? 3 : 2) ? drawBody(drawing, points) : undefined
  const valid = candidate && Track.safeParse(candidate).success
  if (valid && candidate) display.push(candidate)
  const full = tracks.length >= terrainLimit
  function add(t: Body) {
    if (full || !Track.safeParse(t).success) {
      warn(invalid)
      return
    }
    edit(title, (draft) => {
      ;(draft.board.tracks ??= []).push(t)
    })
    select(tracks.length)
  }
  function patch(delta: Partial<Body>, done = true, group?: symbol) {
    if (!original) return
    const t = { ...original, ...delta }
    if (!Track.safeParse(t).success) {
      warn(invalid)
      if (done) show(undefined)
      return
    }
    warn('')
    if (!done) {
      show(t)
      return
    }
    show(undefined)
    edit(
      title,
      (draft) => {
        draft.board.tracks![selected] = t
      },
      group,
    )
  }
  function movePoint(i: number, v: Vec, done = true) {
    if (!original?.points) return
    const pts = original.points.slice()
    pts[i] = terrainLocal(original, v).map(round) as Vec
    patch({ points: pts }, done)
  }
  function remove(i: number) {
    edit(title, (draft) => {
      draft.board.tracks!.splice(i, 1)
    })
    select(-1)
  }
  const center: Vec = [
    clamp(origin[0], -40, 40),
    clamp(origin[1] + 0.15, 0, 6),
    clamp(origin[2], -40, 40),
  ]
  const model: Body = {
    kind: preset,
    radius: Math.max(0.1, Math.min(1.5, w / 5, d / 4)),
    x: center[0],
    base: center[1],
    z: center[2],
    direction: 0,
    width: 0.9,
  }
  function stash(items: Body[]) {
    try {
      localStorage.setItem(libraryKey, JSON.stringify(items))
      save(items)
    } catch {
      notify(tr('Stockage indisponible', 'Storage unavailable', '保存できません'))
    }
  }
  const tools: Partial<Tools> = {
    terrainEdit: {
      tracks: display,
      selected: drawing ? tracks.length : selected,
      pick: drawing ? undefined : select,
      translate(i, dx, dz, done) {
        const source = tracks[i]
        if (!source) return
        const next = {
          ...source,
          x: clamp(snapTo(source.x + dx), -40, 40),
          z: clamp(snapTo(source.z + dz), -40, 40),
        }
        if (!done) {
          show(next)
          return
        }
        show(undefined)
        edit(title, (draft) => {
          draft.board.tracks![i] = next
        })
      },
    },
    handles,
    paths,
    cancel() {
      trace(undefined)
      show(undefined)
      stroke.current = undefined
      warn('')
    },
  }
  if (drawing) {
    tools.drag = (from, to, done) => {
      if (!stroke.current) stroke.current = points.slice()
      const list = stroke.current
      const point: Vec = [snapTo(to[0]), round(to[1]), snapTo(to[2])]
      const last = list.at(-1)
      const dist = last ? Math.hypot(point[0] - last[0], point[2] - last[2]) : Infinity
      if (list.length < 64 && dist >= (done ? 0.04 : Math.max(0.18, b.cellSize * 0.35))) {
        list.push(point)
        trace(list.slice())
      }
      if (done) {
        commitPoints(list.slice())
        stroke.current = undefined
      }
    }
    const line = points.map(([x, y, z]): Vec => [x, y + 0.1, z])
    if (line.length) paths.push(drawing === 'area' && line.length >= 3 ? [...line, line[0]] : line)
    points.forEach((point, i) =>
      handles.push({
        point,
        name: types[drawing] + ' ' + (i + 1),
        label: String(i + 1),
        drag(v, done) {
          const next = points.map((p, k): Vec => (k === i ? [snapTo(v[0]), p[1], snapTo(v[2])] : p))
          if (done) commitPoints(next)
          else trace(next)
        },
      }),
    )
  } else if (original && body) {
    const t = original
    const extent = outline(body)
    const pivot: Vec = [body.x, body.base, body.z]
    const grip = (point: Vec, label: string, name: string, drag: Grip['drag'], vertical = false) =>
      handles.push({ point, label, name, drag, vertical })
    if (mode === 'move' || !body.points) {
      const outer = (u: number, v: number): Vec => {
        const p = terrainPoint(body, [u, 0, v])
        p[1] = body.base
        return p
      }
      const right = outer(extent.x, 0),
        front = outer(0, extent.z)
      const turn = outer(0, -extent.z - 0.6 / (body.radius * (body.scaleZ ?? 1)))
      const corner = outer(extent.x, extent.z)
      paths.push([right, pivot, front], [pivot, turn])
      grip(pivot, '✥', tr('Déplacer', 'Move', '移動'), ([x, , z], done) =>
        patch({ x: clamp(snapTo(x), -40, 40), z: clamp(snapTo(z), -40, 40) }, done),
      )
      grip(turn, '↻', tr('Pivoter', 'Rotate', '回転'), ([x, , z], done) => {
        const angle = ((Math.atan2(x - t.x, t.z - z) * 180) / Math.PI + 360) % 360
        patch({ direction: snap ? Math.round(angle / 15) * 15 : round(angle) }, done)
      })
      const start = body === t ? extent : outline(t)
      for (const axis of [0, 2] as const) {
        const key = axis === 0 ? 'scaleX' : 'scaleZ'
        grip(
          axis === 0 ? right : front,
          axis === 0 ? 'X' : 'Z',
          tr('Étirer', 'Stretch', '伸縮') + ' ' + key.slice(-1),
          (point, done) => {
            const distance = terrainLocal(t, point)[axis]
            patch(
              {
                [key]: clamp(
                  ((t[key] ?? 1) * distance) / (axis === 0 ? start.x : start.z),
                  0.05,
                  20,
                ),
              },
              done,
            )
          },
        )
      }
      grip(corner, '↗', tr('Redimensionner', 'Resize', '拡大縮小'), ([x, , z], done) => {
        const k =
          Math.hypot(x - t.x, z - t.z) /
          (t.radius * Math.hypot(start.x * (t.scaleX ?? 1), start.z * (t.scaleZ ?? 1)))
        patch(
          {
            scaleX: clamp((t.scaleX ?? 1) * k, 0.05, 20),
            scaleZ: clamp((t.scaleZ ?? 1) * k, 0.05, 20),
          },
          done,
        )
      })
      const high: Vec = [body.x, extent.y + 0.72, body.z]
      paths.push([pivot, high])
      grip(
        high,
        'Y',
        tr('Élever', 'Lift', '高さ'),
        ([, y], done) => patch({ base: clamp(t.base + y - start.y - 0.72, 0, 6) }, done),
        true,
      )
      const depth: Vec = [right[0], body.base + 0.6, right[2]]
      grip(
        depth,
        '↕',
        tr('Épaisseur', 'Thickness', '厚さ'),
        ([, y], done) => {
          const delta = clamp(
            y - t.base - 0.6,
            Math.max(-(t.thickness ?? 0.08) + 0.02, -t.base),
            Math.min(6 - t.base, 6 - (t.thickness ?? 0.08)),
          )
          patch(
            { thickness: round((t.thickness ?? 0.08) + delta), base: round(t.base + delta) },
            done,
          )
        },
        true,
      )
    } else {
      const line = body.points.map((p) => terrainPoint(body, p))
      paths.push(body.kind === 'area' || body.closed ? [...line, line[0]] : line)
      line.forEach((v, i) =>
        grip(
          v,
          String(i + 1),
          types[body.kind] + ' ' + (i + 1),
          (p, done) => {
            focus(i)
            movePoint(i, mode === 'lift' ? p : [snapTo(p[0]), p[1], snapTo(p[2])], done)
          },
          mode === 'lift',
        ),
      )
    }
  }
  const nodes = body?.points
  const index = Math.min(vertex, (nodes?.length ?? 1) - 1)
  const point = nodes && body ? terrainPoint(body, nodes[index]) : undefined
  function split() {
    if (!nodes || !body || nodes.length >= 64) return
    const i = index === nodes.length - 1 && !body.closed && body.kind === 'path' ? index - 1 : index
    const a = nodes[i],
      q = nodes[(i + 1) % nodes.length]
    const pts = nodes.slice()
    pts.splice(i + 1, 0, [(a[0] + q[0]) / 2, (a[1] + q[1]) / 2, (a[2] + q[2]) / 2])
    patch({ points: pts })
    focus(i + 1)
  }
  function download() {
    const blob = new Blob([JSON.stringify(tracks)], { type: 'application/json' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = 'BoardForge-terrain.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }
  async function load(file: File) {
    try {
      if (file.size > maxBytes) throw Error()
      const data = Track.array()
        .min(1)
        .max(terrainLimit)
        .parse(JSON.parse(await file.text()))
      const current = useEditor.getState().doc.board
      if (current !== b || data.length + tracks.length > terrainLimit) throw Error()
      edit(title, (draft) => {
        ;(draft.board.tracks ??= []).push(...data)
      })
      select(tracks.length)
    } catch {
      notify(
        tr(
          'Fichier de terrain invalide ou limite dépassée',
          'Invalid terrain file or too many objects',
          'ファイル不正または上限超過',
        ),
      )
    }
  }
  const panel = (
    <section className="terrain-studio">
      <h4>
        {title} · {tracks.length}/{terrainLimit}
      </h4>
      <div className="as-row">
        {(['path', 'area'] as const).map((k) => (
          <button
            key={k}
            disabled={full}
            aria-pressed={drawing === k}
            onClick={() => {
              select(-1)
              useEditor.setState({ terrainDraft: { kind: k, past: [], current: [], future: [] } })
            }}
          >
            ＋ {types[k]}
          </button>
        ))}
      </div>
      {!drawing && (
        <div className="as-row">
          {[4, 16].map((n) => (
            <button
              key={n}
              disabled={full}
              onClick={() => {
                const r = Math.min(1.5, w / 4, d / 4)
                const contour = Array.from({ length: n }, (_, i): Vec => {
                  const angle = (2 * Math.PI * i) / n + (n === 4 ? Math.PI / 4 : 0)
                  return [
                    origin[0] + r * Math.cos(angle),
                    origin[1],
                    origin[2] + r * Math.sin(angle),
                  ]
                })
                add(drawBody('area', contour))
              }}
            >
              {n === 4 ? tr('Rectangle', 'Rectangle', '長方形') : tr('Ellipse', 'Ellipse', '楕円')}
            </button>
          ))}
        </div>
      )}
      <label className="ts-snap">
        <input type="checkbox" checked={snap} onChange={(e) => magnet(e.target.checked)} />
        {tr('Aimant · ½ case et 15°', 'Snap · ½ cell and 15°', '吸着 · 半マスと15°')}
      </label>
      {drawing ? (
        <>
          <p>
            {tr(
              'Clique pour chaque sommet ou trace en continu. Déplace les points pour ajuster.',
              'Click each vertex or draw a stroke. Drag points to adjust.',
              'クリックまたはドラッグで描き、点を動かして調整します。',
            )}
          </p>
          <b>
            {types[drawing]} · {points.length}/64
          </b>
          {candidate && !valid && <p role="alert">{invalid}</p>}
          <button
            className="as-go"
            disabled={!valid}
            onClick={() => {
              if (candidate) {
                add(candidate)
                tool('points')
              }
            }}
          >
            {tr('Créer le terrain', 'Create terrain', '地形を作成')}
          </button>
          <div className="as-row">
            <button disabled={!points.length} onClick={() => commitPoints(points.slice(0, -1))}>
              {tr('Dernier point −', 'Undo point', '最後の点を削除')}
            </button>
            <button onClick={() => select(-1)}>{tr('Annuler', 'Cancel', 'キャンセル')}</button>
          </div>
        </>
      ) : (
        <>
          <div className="as-row">
            {(['loop', 'eight', 'wave'] as const).map((k) => (
              <button key={k} aria-pressed={preset === k} onClick={() => choose(k)}>
                {types[k]}
              </button>
            ))}
          </div>
          <button disabled={full} onClick={() => add(model)}>
            {tr('Ajouter la piste', 'Add track', 'コースを追加')} · {types[preset]}
          </button>
          {tracks.length > 0 && (
            <select aria-label={title} value={selected} onChange={(e) => select(+e.target.value)}>
              <option value={-1}>
                {tr('Choisir sur la table', 'Pick on table', '盤面で選択')}
              </option>
              {tracks.map((t, i) => (
                <option key={i} value={i}>
                  {i + 1} · {t.name || types[t.kind]}
                </option>
              ))}
            </select>
          )}
          {body && original && (
            <div key={selected} className="ts-inspector">
              <Text
                name={tr('Nom du terrain', 'Terrain name', '地形名')}
                value={body.name ?? types[body.kind]}
                on={(name) => patch({ name })}
              />
              <div className="as-row">
                <button aria-pressed={mode === 'move'} onClick={() => tool('move')}>
                  {tr('Transformer', 'Transform', '変形')}
                </button>
                {nodes && (
                  <>
                    <button aria-pressed={mode === 'points'} onClick={() => tool('points')}>
                      {tr('Sommets', 'Vertices', '頂点')}
                    </button>
                    <button aria-pressed={mode === 'lift'} onClick={() => tool('lift')}>
                      {tr('Hauteurs', 'Heights', '高さ')}
                    </button>
                  </>
                )}
              </div>
              {mode === 'move' || !nodes ? (
                <>
                  <p>
                    {tr(
                      '✥ Déplacer · ↻ Pivoter · ↗ Taille · X/Z Étirer · Y Élever · ↕ Épaisseur. Pour la hauteur, incline la vue.',
                      '✥ Move · ↻ Rotate · ↗ Resize · X/Z Stretch · Y Lift · ↕ Thickness. Tilt the view to lift.',
                      '✥ 移動 · ↻ 回転 · ↗ 拡大 · X/Z 伸縮 · Y 高さ · ↕ 厚さ。高さは斜め視点で調整。',
                    )}
                  </p>
                  <div className="as-grid">
                    <Num
                      name="X"
                      min={-40}
                      max={40}
                      step={0.01}
                      value={round(body.x)}
                      on={(x) => patch({ x })}
                    />
                    <Num
                      name="Z"
                      min={-40}
                      max={40}
                      step={0.01}
                      value={round(body.z)}
                      on={(z) => patch({ z })}
                    />
                    <Num
                      name={tr('Élévation', 'Elevation', '高さ')}
                      max={6}
                      step={0.01}
                      value={round(body.base)}
                      on={(base) => patch({ base })}
                    />
                    <Num
                      name={tr('Rotation (°)', 'Rotation (°)', '回転（°）')}
                      max={360}
                      step={0.1}
                      value={body.direction}
                      on={(direction) => patch({ direction })}
                    />
                    {(['scaleX', 'scaleZ'] as const).map((key) => (
                      <Num
                        key={key}
                        name={key.slice(-1) + ' ×'}
                        min={0.05}
                        max={20}
                        step={0.05}
                        value={body[key] ?? 1}
                        on={(v) => patch({ [key]: v })}
                      />
                    ))}
                  </div>
                </>
              ) : (
                point && (
                  <>
                    <p>
                      {mode === 'lift'
                        ? tr(
                            'Incline la vue et tire un sommet vers le haut ou le bas.',
                            'Tilt the view and pull a vertex up or down.',
                            '斜め視点で頂点を上下に移動。',
                          )
                        : tr(
                            'Déplace un sommet ou saisis ses coordonnées.',
                            'Drag a vertex or enter coordinates.',
                            '点を動かすか座標を入力。',
                          )}
                    </p>
                    <div className="as-grid">
                      <Num
                        name={tr('Sommet', 'Vertex', '頂点')}
                        min={1}
                        max={nodes.length}
                        value={index + 1}
                        on={(n) => focus(n - 1)}
                      />
                      {['X', 'Y', 'Z'].map((name, i) => (
                        <Num
                          key={name}
                          name={name}
                          min={-100}
                          max={100}
                          step={0.01}
                          value={round(point[i])}
                          on={(v) => {
                            const q: Vec = [...point]
                            q[i] = v
                            movePoint(index, q)
                          }}
                        />
                      ))}
                    </div>
                    <div className="as-row">
                      <button disabled={nodes.length >= 64} onClick={split}>
                        ＋ {tr('Insérer', 'Insert', '挿入')}
                      </button>
                      <button
                        disabled={nodes.length <= (body.closed || body.kind === 'area' ? 3 : 2)}
                        onClick={() => {
                          patch({ points: nodes.filter((_, i) => i !== index) })
                          focus(Math.max(0, index - 1))
                        }}
                      >
                        − {tr('Sommet', 'Vertex', '頂点')}
                      </button>
                    </div>
                  </>
                )
              )}
              <div className="as-grid">
                {body.kind !== 'area' && (
                  <Num
                    name={tr('Largeur', 'Width', '幅')}
                    min={0.05}
                    max={16}
                    step={0.05}
                    value={body.width}
                    on={(width) => patch({ width })}
                  />
                )}
                <Num
                  name={tr('Épaisseur', 'Thickness', '厚さ')}
                  min={0.02}
                  max={6}
                  step={0.01}
                  value={body.thickness ?? 0.08}
                  on={(thickness) =>
                    patch({
                      thickness,
                      base: clamp(body.base + thickness - (body.thickness ?? 0.08), 0, 6),
                    })
                  }
                />
                {!nodes && (
                  <Num
                    name={tr('Rayon de piste', 'Track radius', '半径')}
                    min={0.05}
                    max={32}
                    step={0.1}
                    value={body.radius}
                    on={(radius) => patch({ radius })}
                  />
                )}
              </div>
              {body.kind === 'path' && (
                <div className="as-row">
                  <button
                    aria-pressed={!!body.smooth}
                    onClick={() => patch({ smooth: !body.smooth })}
                  >
                    {tr('Courbes', 'Smooth', '曲線')}
                  </button>
                  <button
                    disabled={(nodes?.length ?? 0) < 3}
                    aria-pressed={!!body.closed}
                    onClick={() => patch({ closed: !body.closed })}
                  >
                    {tr('Fermer', 'Closed', '閉じる')}
                  </button>
                </div>
              )}
              <b>{tr('Matière', 'Material', '素材')}</b>
              <TerrainFinishPanel body={body} apply={patch} />
              <div className="ts-paints">
                {terrainMaterials.map((k) => {
                  const [color, fr, en, ja] = paints[k]
                  return (
                    <button
                      key={k}
                      aria-pressed={!body.finish && (body.texture ?? 'classic') === k}
                      onClick={() => patch({ texture: k, tint: color, finish: undefined })}
                    >
                      <i style={{ backgroundColor: color }} />
                      {tr(fr, en, ja)}
                    </button>
                  )
                })}
              </div>
              <div className="as-grid">
                <label>
                  {tr('Teinte', 'Tint', '色')}
                  <input
                    type="color"
                    value={body.tint ?? paints[body.texture ?? 'classic'][0]}
                    onPointerDown={() => {
                      tintGroup.current = Symbol('tint')
                    }}
                    onBlur={() => {
                      tintGroup.current = undefined
                    }}
                    onChange={(e) => patch({ tint: e.target.value }, true, tintGroup.current)}
                  />
                </label>
                <Num
                  name={tr('Motif ×', 'Pattern ×', '模様 ×')}
                  min={0.1}
                  max={12}
                  step={0.1}
                  value={body.repeat ?? 1}
                  on={(repeat) => patch({ repeat })}
                />
              </div>
              <div className="as-row">
                <button
                  disabled={full}
                  onClick={() =>
                    add({
                      ...body,
                      x: clamp(body.x + 0.5, -40, 40),
                      z: clamp(body.z + 0.5, -40, 40),
                    })
                  }
                >
                  {tr('Dupliquer', 'Duplicate', '複製')}
                </button>
                {!nodes && (
                  <button onClick={() => patch({ kind: preset })}>
                    {tr('Remplacer', 'Replace', '置換')}
                  </button>
                )}
                <button onClick={() => remove(selected)}>{tr('Retirer', 'Remove', '削除')}</button>
              </div>
              <button
                className="as-go"
                disabled={library.length >= 64}
                onClick={() => stash([...library, body])}
              >
                {tr('Garder comme modèle', 'Save as template', 'テンプレート保存')}
              </button>
              <button onClick={() => select(-1)}>
                {tr('Fin des modifications', 'Done editing', '編集完了')}
              </button>
            </div>
          )}
          {message && <p role="alert">{message}</p>}
          <h4>
            {tr(
              'Mes modèles · ce navigateur',
              'My templates · this browser',
              'このブラウザーのテンプレート',
            )}{' '}
            ({library.length})
          </h4>
          <div className="as-row">
            <button disabled={!tracks.length} onClick={download}>
              {tr('Exporter tout', 'Export all', '全て書き出す')}
            </button>
            <label className="ts-import">
              {tr('Importer', 'Import', '読み込む')}
              <input
                type="file"
                accept=".json"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) void load(file)
                  e.target.value = ''
                }}
              />
            </label>
          </div>
          {library.map((t, i) => (
            <div className="as-row" key={i}>
              <button disabled={full} onClick={() => add({ ...t, x: center[0], z: center[2] })}>
                ＋ {t.name || types[t.kind]}
              </button>
              <button
                aria-label={
                  tr('Oublier le modèle', 'Forget template', 'テンプレート削除') + ' ' + (i + 1)
                }
                onClick={() => stash(library.filter((_, k) => k !== i))}
              >
                ×
              </button>
            </div>
          ))}
        </>
      )}
    </section>
  )
  return { panel, tools, close: () => select(-1) }
}
