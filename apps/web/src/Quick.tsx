import { DieFields } from './DieFields'
import { useEditor } from '@tableverse/editor'
import { assets } from '@tableverse/asset-library'
import type { Entity } from '@tableverse/game-schema'
import { atelierKinds } from '@tableverse/game-schema'
import { Download } from 'lucide-react'
import { ModelPicture } from './ModelLibraries'
import { miniatureGLB, thumbnail } from '@tableverse/renderer'
import {
  Copy,
  Trash2,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Lock,
  Unlock,
  Pencil,
} from 'lucide-react'
import { Tint } from './Inspector'
import { sideLabel, templateLabel, translate as t } from './i18n'
import { Button, Icon, NumberBox, Toggle, Name, Section } from './controls'
type Change = (f: (e: Entity) => void) => void

export function TacticalFields({ e, change }: { e: Entity; change: Change }) {
  const { doc } = useEditor()
  const c = e.components
  const stats = ['health', 'steps', 'range', 'power', 'threshold'] as const
  return (
    <Section name={t('Escarmouche')} closed={!c.Unit && !c.Objective && !c.Obstacle}>
      <label>
        {t('Rôle')}
        <select
          aria-label={t('Rôle')}
          value={c.Unit ? 'unit' : c.Objective ? 'objective' : c.Obstacle ? 'block' : 'off'}
          onChange={(ev) =>
            change((o) => {
              const v = ev.target.value,
                f = o.components
              delete f.Unit
              delete f.Obstacle
              delete f.Objective
              if (v === 'unit') {
                f.Ownership ??= 0
                f.Unit = { health: 3, steps: 2, range: 2, power: 1, threshold: 3 }
                f.Draggable = true
              }
              if (v === 'block') {
                f.Obstacle = true
                f.Draggable = false
              }
              if (v === 'objective') {
                f.Objective = { radius: 1 }
                f.Draggable = false
              }
            })
          }
        >
          {['off', 'unit', 'block', 'objective'].map((v, i) => (
            <option value={v} key={v}>
              {t(['Aucun', 'Unité', 'Obstacle', 'Relais'][i])}
            </option>
          ))}
        </select>
      </label>
      {c.Unit && (
        <>
          <label>
            {t('Camp')}
            <select
              value={c.Ownership ?? ''}
              onChange={(ev) =>
                change((o) => {
                  o.components.Ownership = Number(ev.target.value)
                  o.components.Mesh.color = doc.players[Number(ev.target.value)].color
                })
              }
            >
              {c.Ownership === undefined && (
                <option value="" disabled>
                  {t('Choisir')}
                </option>
              )}
              {doc.players.map((p, i) => (
                <option value={i} key={i}>
                  {sideLabel(p.name)}
                </option>
              ))}
            </select>
          </label>
          {stats.map((k, i) => {
            const name = t(
              ['Points de vie', 'Déplacement', 'Portée', 'Puissance', 'Seuil du D6'][i],
            )
            return (
              <label key={k}>
                {name}
                <NumberBox
                  label={name}
                  min={1}
                  max={[30, 8, 8, 10, 6][i]}
                  step={1}
                  value={c.Unit![k]}
                  onChange={(v) => change((o) => (o.components.Unit![k] = Math.round(v)))}
                />
              </label>
            )
          })}
        </>
      )}
      {c.Objective && (
        <label>
          {t('Rayon')}
          <NumberBox
            label={t('Rayon')}
            min={0}
            max={3}
            step={1}
            value={c.Objective.radius}
            onChange={(v) => change((o) => (o.components.Objective!.radius = Math.round(v)))}
          />
        </label>
      )}
    </Section>
  )
}
export function ExportMiniature({ e }: { e: Entity }) {
  if (
    !e.components.Dice &&
    !e.components.Mesh.kit &&
    !atelierKinds.some((k) => k === e.components.Mesh.kind)
  )
    return null
  return (
    <Button
      className="more"
      onClick={async () => {
        try {
          const data = await miniatureGLB(e)
          const a = document.createElement('a')
          a.download = e.components.Dice
            ? 'D' + e.components.Dice.sides + '.glb'
            : (e.components.Mesh.kit?.replace(':', '-') ?? e.components.Mesh.kind) + '.glb'
          const url = URL.createObjectURL(new Blob([data], { type: 'model/gltf-binary' }))
          a.href = url
          a.click()
          setTimeout(() => URL.revokeObjectURL(url), 4000)
        } catch {
          useEditor.getState().notify(t('Export GLB impossible'))
        }
      }}
    >
      <Download />
      {t('Exporter en GLB')}
    </Button>
  )
}
export function Quick({ e, change, expert }: { e: Entity; change: Change; expert: () => void }) {
  const { paste, remove, doc } = useEditor()
  const c = e.components,
    m = c.Mesh,
    transform = c.Transform
  const rotate = (a: number) =>
    change((x) => (x.components.Transform.rotation[1] = (transform.rotation[1] + a + 360) % 360))
  return (
    <div className="quick">
      <div className="identity">
        {c.Dice ? (
          <img alt="" src={thumbnail('die', m.color, undefined, c.Dice.sides)} />
        ) : (
          !m.triangles && <ModelPicture mesh={m} />
        )}
        <div>
          <Name
            label={t('Nom de l’objet')}
            value={templateLabel(e.name)}
            save={(name) => change((x) => (x.name = name))}
          />
          <small>
            {m.kit ? 'KayKit' : m.triangles ? '3D' : t(assets[m.kind][2])} <Pencil size={11} />
          </small>
        </div>
        <Icon
          title={t(e.locked ? 'Déverrouiller' : 'Verrouiller')}
          onClick={() => change((x) => (x.locked = !x.locked))}
        >
          {e.locked ? <Lock /> : <Unlock />}
        </Icon>
      </div>
      <fieldset disabled={e.locked}>
        <div className="stack quick-fields">
          {c.Dice && <DieFields e={e} change={change} label={t('Faces du dé')} />}
          <b>{t('Couleur')}</b>
          <Tint color={m.color} set={(value) => change((x) => (x.components.Mesh.color = value))} />
          <label>
            {t('Taille')}
            <div className="row">
              <input
                aria-label={t('Taille')}
                type="range"
                min={0.2}
                max={Math.max(2.5, ...transform.scale)}
                step={0.05}
                value={transform.scale[0]}
                onChange={(ev) =>
                  change((o) => {
                    const s = +ev.target.value
                    o.components.Transform.scale = [s, s, s]
                  })
                }
              />
              <small>{Math.round(transform.scale[0] * 100)}%</small>
            </div>
          </label>
          <label>
            Rotation
            <div className="row">
              <Icon title={t('Tourner à gauche')} onClick={() => rotate(-45)}>
                <RotateCcw />
              </Icon>
              <NumberBox
                label="Rotation Y"
                min={-360}
                max={360}
                step={15}
                value={transform.rotation[1]}
                onChange={(v) => change((x) => (x.components.Transform.rotation[1] = v))}
              />
              <Icon title={t('Tourner à droite')} onClick={() => rotate(45)}>
                <RotateCw />
              </Icon>
            </div>
          </label>
          {!c.Astra && (
            <label>
              {t('Déplaçable en jeu')}
              <Toggle
                label={t('Déplaçable en jeu')}
                value={c.Draggable}
                onChange={(v) => change((x) => (x.components.Draggable = v))}
              />
            </label>
          )}
          <div className="row">
            <Button variant="outline" onClick={() => paste(true)}>
              <Copy />
              {t('Dupliquer')}
            </Button>
            <Button variant="danger" onClick={remove}>
              <Trash2 />
              {t('Supprimer')}
            </Button>
          </div>
        </div>
        {!c.Astra && (c.Unit || c.Obstacle || c.Objective || doc.settings.actions) && (
          <TacticalFields e={e} change={change} />
        )}
      </fieldset>
      <ExportMiniature e={e} />
      <Button className="more" onClick={expert}>
        <SlidersHorizontal />
        {t('Plus de réglages')}
      </Button>
      <p className="tip">
        {t('Glissez une pièce sur le plateau pour la déplacer. Cliquez sur Tester pour jouer.')}
      </p>
    </div>
  )
}
