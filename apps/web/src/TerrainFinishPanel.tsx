import { useEffect, useRef, useState } from 'react'
import {
  mapSize,
  terrainChannels,
  type TerrainChannel,
  type TerrainTrack,
  type TerrainSwatch,
} from '@tableverse/game-schema'
import { useEditor } from '@tableverse/editor'
import { Num } from './astra/Fields'
import { locale, localized } from './i18n'
import { baseFinish, importFinish, parseMTL, rasterize } from './terrainImport'

const tr = (fr: string, en: string, ja: string) => (locale === 'ja' ? ja : localized(fr, en))
function Chip({ pixels, slot }: { pixels: string; slot: TerrainChannel }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current!.getContext('2d')!,
      size = mapSize(slot)
    const data = ctx.createImageData(size, size),
      raw = atob(pixels)
    const rgb = slot === 'normal' || slot === 'albedo'
    for (let i = 0; i < size * size; i++) {
      for (let j = 0; j < 3; j++) data.data[4 * i + j] = raw.charCodeAt(rgb ? 3 * i + j : i)
      data.data[4 * i + 3] = 255
    }
    ctx.putImageData(data, 0, 0)
  }, [pixels, slot])
  return <canvas aria-hidden ref={ref} width={mapSize(slot)} height={mapSize(slot)} />
}
export function TerrainFinishPanel({
  body,
  apply,
}: {
  body: TerrainTrack
  apply: (patch: Partial<TerrainTrack>) => void
}) {
  const [busy, wait] = useState(false),
    [error, warn] = useState('')
  const [choice, choose] = useState<{ files: File[]; names: string[] }>()
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  const labels = {
    albedo: tr('Couleur', 'Color', '色'),
    normal: tr('Normales', 'Normals', '法線'),
    rough: tr('Rugosité', 'Roughness', '粗さ'),
    metal: tr('Métal', 'Metallic', '金属'),
  }
  const finish = body.finish
  const accept = 'image/png,image/jpeg,image/webp'
  function applySwatch(s: TerrainSwatch) {
    apply({ ...s, texture: 'plain' })
    choose(undefined)
    warn('')
  }
  async function read(files: File[], slot?: TerrainChannel, index?: number) {
    const start = useEditor.getState().doc.board
    wait(true)
    warn('')
    try {
      if (slot) {
        const pixels = await rasterize(files[0], slot)
        if (!alive.current || start !== useEditor.getState().doc.board) return
        const next = { ...(finish ?? baseFinish(files[0].name)), [slot]: pixels }
        if (slot === 'rough') next.roughness = 1
        if (slot === 'metal') next.metalness = 1
        apply({
          finish: next,
          texture: 'plain',
          tint: slot === 'albedo' ? '#ffffff' : (body.tint ?? '#ffffff'),
        })
        return
      }
      const mtl = files.find((f) => /\.mtl$/i.test(f.name))
      if (mtl && index === undefined) {
        if (mtl.size > 500000) throw Error()
        const names = parseMTL(await mtl.text()).map((m) => m.finish.name)
        if (names.length > 1) {
          choose({ files, names })
          return
        }
      }
      const swatch = await importFinish(files, index)
      if (alive.current && start === useEditor.getState().doc.board) applySwatch(swatch)
    } catch {
      warn(
        tr(
          'Import impossible. Sélectionne le MTL avec toutes ses images ou une image seule.',
          'Select the MTL with all its images or one image alone.',
          'MTLと画像一式、または画像1枚を選んでください。',
        ),
      )
    } finally {
      wait(false)
    }
  }
  function picker(title: string, slot?: TerrainChannel) {
    return (
      <label className="ts-import">
        {title}
        <input
          type="file"
          aria-label={title}
          disabled={busy}
          multiple={!slot}
          accept={slot ? accept : accept + ',.mtl,.json'}
          onChange={(e) => {
            const files = Array.from(e.currentTarget.files ?? [])
            e.currentTarget.value = ''
            choose(undefined)
            if (files.length) void read(files, slot)
          }}
        />
      </label>
    )
  }
  function download() {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(
      new Blob(
        [JSON.stringify({ finish, tint: body.tint ?? '#ffffff', repeat: body.repeat ?? 1 })],
        { type: 'application/json' },
      ),
    )
    link.download = 'BoardForge-material.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }
  const others = useEditor.getState().doc.board.tracks?.filter((t) => t.finish && t !== body) ?? []
  return (
    <div className="ts-material">
      {picker(tr('Importer une matière', 'Import material', '素材を読み込む'))}
      <p>
        {tr(
          'PNG, JPEG, WebP · MTL avec ses images · JSON BoardForge',
          'PNG, JPEG, WebP · MTL with images · BoardForge JSON',
          'PNG、JPEG、WebP、画像付きMTL、BoardForge JSON',
        )}
      </p>
      <small>
        {tr(
          'Lot PBR · Albedo, Normal, Roughness, Metallic',
          'PBR set · Albedo, Normal, Roughness, Metallic',
          'PBR · Albedo、Normal、Roughness、Metallic',
        )}
      </small>
      {choice && (
        <select
          aria-label="MTL"
          defaultValue=""
          disabled={busy}
          onChange={(e) => void read(choice.files, undefined, +e.target.value)}
        >
          <option disabled value="">
            {tr('Choisir la matière', 'Choose material', '素材を選択')}
          </option>
          {choice.names.map((n, i) => (
            <option value={i} key={i}>
              {n}
            </option>
          ))}
        </select>
      )}
      {busy && <span role="status">{tr('Import…', 'Importing…', '処理中…')}</span>}
      {error && <p role="alert">{error}</p>}
      {others.length > 0 && (
        <select
          value=""
          aria-label={tr('Réutiliser', 'Reuse', '再利用')}
          onChange={(e) => {
            const t = others[+e.target.value]
            if (t)
              applySwatch({ finish: t.finish!, repeat: t.repeat ?? 1, tint: t.tint ?? '#ffffff' })
          }}
        >
          <option disabled value="">
            {tr('Reprendre une matière', 'Reuse material', '素材を再利用')}
          </option>
          {others.map((t, i) => (
            <option key={i} value={i}>
              {t.name ?? i + 1} · {t.finish!.name}
            </option>
          ))}
        </select>
      )}
      {finish && (
        <>
          <b>{finish.name}</b>
          {terrainChannels.map((k) => (
            <div key={k} className="ts-map">
              {finish[k] && <Chip pixels={finish[k]} slot={k} />}
              {picker(labels[k], k)}
              {finish[k] && (
                <button
                  aria-label={'− ' + labels[k]}
                  onClick={() => apply({ finish: { ...finish, [k]: undefined } })}
                >
                  ×
                </button>
              )}
            </div>
          ))}
          <div className="as-grid">
            <Num
              name={labels.rough}
              step={0.05}
              max={1}
              value={finish.roughness}
              on={(roughness) => apply({ finish: { ...finish, roughness } })}
            />
            <Num
              name={labels.metal}
              step={0.05}
              max={1}
              value={finish.metalness}
              on={(metalness) => apply({ finish: { ...finish, metalness } })}
            />
            {finish.normal && (
              <Num
                name={tr('Intensité', 'Strength', '強さ')}
                step={0.05}
                max={3}
                value={finish.strength}
                on={(strength) => apply({ finish: { ...finish, strength } })}
              />
            )}
          </div>
          <button onClick={download}>
            {tr('Exporter la matière', 'Export material', '素材を書き出す')}
          </button>
        </>
      )}
    </div>
  )
}
