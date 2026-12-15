import { useState } from 'react'
import { BookmarkPlus, Trash2 } from 'lucide-react'
import { assets } from '@tableverse/asset-library'
import {
  saveModel,
  placeSavedModel,
  useEditor,
  vacantCell,
  bookConflicts,
} from '@tableverse/editor'
import type { Entity, AstraProfile, ModelPreset, ModelGroup, Kind } from '@tableverse/game-schema'
import { Button, Modal } from './controls'
import { useModelGroups } from './collectionStore'
import { ModelPicture } from './ModelPicture'
import { ActivateBooks } from './WorkshopNav'
import { locale, sideLabel, templateLabel } from './i18n'

const l = (fr: string, en: string) => (locale === 'fr' ? fr : en)
const saveLabel = () => l('Enregistrer dans une collection', 'Save to collection')
export const storageError = () =>
  l(
    'Enregistrement impossible. Vérifie l’espace disponible ou rouvre la collection.',
    'Unable to save. Check your storage or reopen the collection.',
  )
type Source = { object?: Entity; profile?: AstraProfile }
export function meshOf({ object, profile }: Source): Entity['components']['Mesh'] {
  if (object) return object.components.Mesh
  const model = profile!.model
  const kit = model.includes(':')
  const kind = kit ? 'cube' : (model as Kind)
  return {
    kind,
    kit: kit ? model : undefined,
    color: kit ? '#ffffff' : assets[kind][1],
    material: 'satin',
    opacity: 1,
  }
}
function details({ object, profile }: Source) {
  const c = object?.components
  const u = c?.Unit
  const gear = profile?.gear[0]
  const scale = c?.Transform.scale ?? [profile!.scale]
  const pct = scale.map((n) => Math.round(n * 1000) / 10)
  const size = (new Set(pct).size === 1 ? pct[0] : pct.join(' × ')) + ' %'
  if (profile ? profile.role !== 'figure' : !u) return [size]
  return [
    size,
    (profile?.health ?? u?.health) + ' ' + l('PV', 'HP'),
    l('Mouvement ', 'Move ') + (profile?.speed ?? u?.steps),
    l('Portée ', 'Range ') + (gear?.range ?? u?.range),
    l('Dégâts ', 'Damage ') + (gear?.damage ?? u?.power),
  ]
}
function Summary({ source }: { source: Source }) {
  return (
    <div className="preset-summary">
      <ModelPicture mesh={meshOf(source)} />
      <div>
        <strong>{templateLabel((source.object ?? source.profile)!.name)}</strong>
        <p>{details(source).join(' · ')}</p>
      </div>
    </div>
  )
}
export function SaveModel(source: Source) {
  const [open, set] = useState(false)
  return (
    <>
      <Button type="button" variant="outline" className="save-model" onClick={() => set(true)}>
        <BookmarkPlus size={16} />
        {saveLabel()}
      </Button>
      {open && <SaveDialog {...source} close={() => set(false)} />}
    </>
  )
}
function SaveDialog({ object: explicit, profile, close }: Source & { close: () => void }) {
  const { groups, store, ready, failed } = useModelGroups()
  const { doc, selected: selectedIds } = useEditor()
  // Imported meshes live on their board instances. An Army Book profile alone only references a cube.
  const linked =
    profile && !explicit
      ? doc.entities.filter(
          (q) =>
            q.components.Astra?.profile === profile.id &&
            (q.components.Mesh.triangles || q.components.Mesh.texture),
        )
      : []
  const [instance, selectInstance] = useState(selectedIds[0])
  const object = explicit ?? linked.find((q) => q.id === instance) ?? linked[0]
  const [choice, choose] = useState<string>()
  const [newGroup, create] = useState('')
  const [name, rename] = useState(
    templateLabel((explicit ?? profile)!.name).slice(0, profile ? 60 : 70),
  )
  const [error, warn] = useState('')
  const [busy, wait] = useState(false)
  const selected = choice ?? groups[0]?.name ?? ''
  const group = groups.find((g) => g.name === selected)
  const duplicate = groups.some((g) => g.name.toLowerCase() === newGroup.trim().toLowerCase())
  const previous = group?.presets?.find((p) => p.name.toLowerCase() === name.trim().toLowerCase())
  const [confirm, ask] = useState<string>()
  const valid =
    ready && !busy && name.trim() && (group || (!selected && newGroup.trim() && !duplicate))
  async function submit() {
    if (!valid) return
    if (previous && confirm !== previous.id) {
      ask(previous.id)
      return
    }
    wait(true)
    try {
      const preset = saveModel(name.trim(), object, profile)
      const target = group ?? { name: newGroup.trim(), models: [] }
      const next = {
        ...target,
        presets: [preset, ...(group?.presets ?? []).filter((p) => p !== previous)],
      }
      if (!(await store(group ? groups.map((g) => (g === group ? next : g)) : [...groups, next])))
        throw Error()
      useEditor.getState().notify(l('Modèle enregistré dans ', 'Model saved to ') + target.name)
      close()
    } catch {
      warn(storageError())
      wait(false)
    }
  }
  return (
    <Modal title={saveLabel()} close={close}>
      <form
        className="collection-dialog"
        onSubmit={(ev) => {
          ev.preventDefault()
          void submit()
        }}
      >
        <Summary source={{ object, profile }} />
        {linked.length > 1 && (
          <label>
            {l('Apparence de la pièce', 'Piece appearance')}
            <select value={object?.id} onChange={(e) => selectInstance(e.target.value)}>
              {linked.map((q, i) => (
                <option key={q.id} value={q.id}>
                  {i + 1} · {templateLabel(q.name)}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          {l('Nom du modèle', 'Model name')}
          <input
            maxLength={profile ? 60 : 70}
            value={name}
            onChange={(e) => {
              ask(undefined)
              rename(e.target.value)
            }}
          />
        </label>
        {!!groups.length && (
          <label>
            Collection
            <select
              aria-label="Collection"
              value={selected}
              onChange={(e) => {
                ask(undefined)
                choose(e.target.value)
              }}
            >
              {groups.map((g) => (
                <option key={g.name} value={g.name}>
                  {g.name}
                </option>
              ))}
              <option value="">{l('+ Nouvelle collection', '+ New collection')}</option>
            </select>
          </label>
        )}
        {!selected && (
          <label>
            {l('Nouvelle collection', 'New collection')}
            <input maxLength={55} value={newGroup} onChange={(e) => create(e.target.value)} />
          </label>
        )}
        <p>
          {l(
            'La taille, l’apparence et les statistiques sont copiées pour tes autres plateaux sur ce navigateur.',
            'Size, appearance and stats are copied for your other boards in this browser.',
          )}
        </p>
        {previous && (
          <p>
            {l(
              'Ce nom existe déjà. Change le nom pour garder les deux versions.',
              'This name already exists. Change the name to keep both versions.',
            )}
          </p>
        )}
        {!selected && duplicate && (
          <p role="alert">
            {l('Cette collection existe déjà.', 'This collection already exists.')}
          </p>
        )}
        {(failed || error) && <p role="alert">{error || storageError()}</p>}
        <Button type="submit" variant="default" disabled={!valid}>
          {previous
            ? confirm === previous.id
              ? l('Confirmer le remplacement', 'Confirm replacement')
              : l('Remplacer le modèle', 'Replace model')
            : l('Enregistrer le modèle', 'Save model')}
        </Button>
      </form>
    </Modal>
  )
}

export function PresetTile({ preset, open }: { preset: ModelPreset; open: () => void }) {
  return (
    <button
      className="preset-tile"
      type="button"
      title={preset.name + ' · ' + details(preset).join(' · ')}
      aria-label={preset.name}
      onClick={open}
    >
      <ModelPicture mesh={meshOf(preset)} />
      <strong>{preset.name}</strong>
      <small>{details(preset).slice(0, 2).join(' · ')}</small>
    </button>
  )
}
export function PlaceDialog({
  group,
  preset,
  close,
  done,
  remove,
}: {
  group: ModelGroup
  preset: ModelPreset
  close: () => void
  done: () => void
  remove: () => Promise<boolean>
}) {
  const { doc, edit } = useEditor()
  const [seat, choose] = useState(0)
  const [activate, enable] = useState(false)
  const [error, warn] = useState('')
  const [deleting, confirm] = useState(false)
  const c = preset.object?.components
  const owned = preset.profile?.role === 'figure' || c?.Ownership !== undefined || c?.Unit
  const full = doc.entities.length >= 250 || vacantCell(doc) === undefined
  const incompatible =
    doc.settings.astra &&
    !preset.profile &&
    preset.object &&
    bookConflicts({ ...doc, entities: [preset.object] }).length > 0
  function place() {
    if (preset.profile && !doc.settings.astra) {
      enable(true)
      return
    }
    let id = ''
    edit(l('Placer le modèle', 'Place model'), (d) => {
      id = placeSavedModel(d, preset, seat).id
    })
    const state = useEditor.getState()
    if (!state.doc.entities.some((e) => e.id === id)) {
      warn(state.notice)
      return
    }
    state.select(id)
    done()
  }
  if (activate)
    return (
      <ActivateBooks
        target="layout"
        placement={{ preset, seat, done }}
        close={() => enable(false)}
      />
    )
  return (
    <Modal title={group.name} close={close}>
      <div className="collection-dialog">
        <Summary source={preset} />
        {owned && (
          <label>
            {l('Camp à la pose', 'Side for placement')}
            <select
              aria-label={l('Camp à la pose', 'Side for placement')}
              value={seat}
              onChange={(e) => choose(Number(e.target.value))}
            >
              {doc.players.map((p, i) => (
                <option key={i} value={i}>
                  {sideLabel(p.name)}
                </option>
              ))}
            </select>
          </label>
        )}
        {full && <p role="alert">{l('Le plateau est plein.', 'The board is full.')}</p>}
        {incompatible && (
          <p role="alert">
            {l(
              'Ce modèle est incompatible avec les livres de ce plateau.',
              'This model is incompatible with the books on this board.',
            )}
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        {deleting ? (
          <>
            <p>
              {l(
                'Retirer ce modèle de la collection ? Les pièces déjà placées resteront en jeu.',
                'Remove this model from the collection? Placed pieces will stay on their boards.',
              )}
            </p>
            <div className="collection-line">
              <Button
                variant="danger"
                onClick={async () => {
                  if (await remove()) close()
                  else warn(storageError())
                }}
              >
                {l('Confirmer le retrait', 'Confirm removal')}
              </Button>
              <Button onClick={() => confirm(false)}>{l('Annuler', 'Cancel')}</Button>
            </div>
          </>
        ) : (
          <div className="collection-line">
            <Button variant="default" onClick={place} disabled={full || !!incompatible}>
              {l('Placer sur le plateau', 'Place on board')}
            </Button>
            <Button
              aria-label={l('Retirer le modèle', 'Remove model')}
              onClick={() => confirm(true)}
            >
              <Trash2 size={16} />
            </Button>
          </div>
        )}
      </div>
    </Modal>
  )
}
