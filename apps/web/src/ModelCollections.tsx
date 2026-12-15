import { useMemo, useState } from 'react'
import { FolderPlus, Folders, BookmarkPlus } from 'lucide-react'
import { vacantCell, useEditor } from '@tableverse/editor'
import { miniature, placeAstra } from '@tableverse/asset-library'
import { uid } from '@tableverse/shared'
import { useModelGroups } from './collectionStore'
import { PlaceDialog, PresetTile, storageError, meshOf, SaveModel } from './SavedModels'
import {
  roles,
  type AstraProfile,
  type ModelGroup as Group,
  type ModelPreset,
  type Entity,
} from '@tableverse/game-schema'
import { Button, Modal } from './controls'
import { ActivateBooks } from './WorkshopNav'
import { locale, templateLabel, sideLabel } from './i18n'
import { label } from './astra/Play'
import './modelCollections.css'

type Item = { id: string; name: string; role: AstraProfile['role'] }
const l = (fr: string, en: string) => (locale === 'fr' ? fr : en)
export function useCollections(onPlace?: () => void) {
  const profiles = useEditor((state) => state.doc.settings.astra?.army.profiles)
  const counts = useMemo(() => {
    const list = new Map<string, number>()
    for (const p of profiles ?? []) list.set(p.model, (list.get(p.model) ?? 0) + 1)
    return list
  }, [profiles])
  const { groups, store, failed } = useModelGroups()
  const [presetId, pick] = useState('')
  const parent = groups.find((g) => g.presets?.some((p) => p.id === presetId))
  const preset = parent?.presets?.find((p) => p.id === presetId)
  const [choice, filter] = useState('')
  const active = groups.find((g) => g.name === choice)
  const [item, show] = useState<Item | null>()
  const [message, warn] = useState('')
  const save = async (next: Group[]) => {
    const success = await store(next)
    warn(success ? '' : storageError())
    return success
  }
  const close = () => {
    pick('')
    show(undefined)
    warn('')
  }
  const title = 'Collections'
  const control = (
    <>
      <Button
        className="collections-open"
        aria-label={title}
        title={title}
        onClick={() => show(null)}
      >
        <Folders />
        <span>{active?.name ?? title}</span>
      </Button>
      {active && (
        <button
          type="button"
          className="collection-clear"
          aria-label={l('Effacer le filtre de collection', 'Clear collection filter')}
          onClick={() => filter('')}
        >
          ×
        </button>
      )}
      {parent && preset && (
        <PlaceDialog
          key={preset.id}
          group={parent}
          preset={preset}
          close={close}
          done={() => {
            close()
            onPlace?.()
          }}
          remove={() =>
            save(
              groups.map((g) =>
                g === parent ? { ...g, presets: g.presets?.filter((p) => p !== preset) } : g,
              ),
            )
          }
        />
      )}
      {item !== undefined && (
        <CollectionDialog
          {...{ item, groups, active, save, filter, warn, close, onPlace }}
          message={failed ? storageError() : message}
        />
      )}
    </>
  )
  return {
    active,
    control,
    tiles: (
      search: string,
      match: (mesh: Entity['components']['Mesh'], model: ModelPreset) => boolean,
    ) => {
      const words = search.trim().toLowerCase().split(/\s+/)
      const visible = active ? [active] : search.trim() ? groups : []
      return visible
        .flatMap((g) => g.presets ?? [])
        .filter((p) => match(meshOf(p), p) && words.every((w) => p.name.toLowerCase().includes(w)))
        .map((p) => <PresetTile key={p.id} preset={p} open={() => pick(p.id)} />)
    },
    clear: () => filter(''),
    includes: (id: string) => !active || active.models.includes(id),
    action: (model: Item) => {
      const count = counts.get(model.id)
      const text = l('Collections et profils', 'Collections and profiles') + ' · ' + model.name
      return (
        <button
          type="button"
          title={text}
          aria-label={text}
          className="model-organize"
          data-included={groups.some((g) => g.models.includes(model.id))}
          onClick={() => show(model)}
        >
          <BookmarkPlus size={14} />
          {count && <small>{count}</small>}
        </button>
      )
    },
  }
}
function CollectionDialog({
  item,
  groups,
  active,
  save,
  filter,
  message,
  warn,
  close,
  onPlace,
}: {
  onPlace?: () => void
  item: Item | null
  groups: Group[]
  active?: Group
  save: (groups: Group[]) => Promise<boolean>
  filter: (name: string) => void
  message: string
  warn: (message: string) => void
  close: () => void
}) {
  const { doc, edit } = useEditor()
  const [title, name] = useState('')
  const [rename, renaming] = useState<Group>()
  const [deleting, confirm] = useState<Group>()
  const [pending, activate] = useState<AstraProfile>()
  const [role, setRole] = useState<AstraProfile['role']>(item?.role ?? 'prop')
  const [seat, chooseSeat] = useState(0)
  const army = doc.settings.astra?.army
  const full = doc.entities.length >= 250 || vacantCell(doc) === undefined
  const existing = army?.profiles.filter((p) => p.model === item?.id) ?? []
  const [profile, change] = useState(
    (item?.name ?? '').slice(0, 55) + (existing.length ? ' ' + (existing.length + 1) : ''),
  )
  const valid =
    title.trim() &&
    !groups.some((g) => g !== rename && g.name.toLowerCase() === title.trim().toLowerCase())
  const toggle = (g: Group) => {
    if (!item) {
      filter(g.name)
      close()
      return
    }
    save(
      groups.map((q) =>
        q === g
          ? {
              ...g,
              models: g.models.includes(item.id)
                ? g.models.filter((k) => k !== item.id)
                : [...g.models, item.id],
            }
          : q,
      ),
    )
  }
  function create() {
    if (!item || !profile.trim()) return
    const p = miniature(uid(), profile.trim(), item.id, role)
    const folder =
      active && active.models.includes(item.id)
        ? active
        : groups.find((g) => g.models.includes(item.id))
    if (folder) p.folder = folder.name
    if (!army) {
      activate(p)
      return
    }
    edit(l('Créer un profil', 'Create profile'), (d) => d.settings.astra!.army.profiles.push(p))
    if (useEditor.getState().doc.settings.astra?.army.profiles.some((q) => q.id === p.id))
      open(p.id)
    else warn(useEditor.getState().notice)
  }
  function open(id: string) {
    useEditor.setState({ workspace: 'army', selected: [], profileToOpen: id })
    close()
  }
  function place(id: string) {
    const at = vacantCell(doc)
    if (at === undefined) return
    let selected = ''
    edit(l('Placer le profil', 'Place profile'), (d) => {
      const p = d.settings.astra!.army.profiles.find((q) => q.id === id)!
      selected = placeAstra(d, p, at, seat).id
    })
    if (useEditor.getState().doc.entities.some((e) => e.id === selected)) {
      useEditor.getState().select(selected)
      close()
      onPlace?.()
    } else warn(useEditor.getState().notice)
  }
  if (pending) return <ActivateBooks target="army" profile={pending} close={close} />
  return (
    <Modal
      title={
        item
          ? l('Collections et profils', 'Collections and profiles') + ' · ' + item.name
          : l('Mes collections', 'My collections')
      }
      close={close}
    >
      <div className="collection-dialog">
        <p>
          {l(
            'Collections partagées entre les deux bibliothèques pour ce compte sur ce navigateur.',
            'Both libraries share these collections for this account in this browser.',
          )}
        </p>
        {!item && (
          <p>
            {l(
              'Sélectionne une pièce sur le plateau puis « Enregistrer dans une collection » pour garder sa taille et ses statistiques. Choisis ici une collection pour la réutiliser.',
              'Select a piece on the board and choose “Save to collection” to keep its size and stats. Choose a collection here to reuse it.',
            )}
          </p>
        )}
        {!item && (
          <Button
            variant={active ? 'outline' : 'active'}
            onClick={() => {
              filter('')
              close()
            }}
          >
            {l('Tous les modèles', 'All models')}
          </Button>
        )}
        {groups.map((g) => (
          <div className="collection-line" key={g.name}>
            <Button
              variant="outline"
              aria-pressed={item ? g.models.includes(item.id) : active === g}
              onClick={() => toggle(g)}
            >
              {item && (g.models.includes(item.id) ? '✓ ' : '+ ')}
              {g.name} · {g.models.length + (g.presets?.length ?? 0)}
            </Button>
            {!item &&
              (deleting === g ? (
                <>
                  {!!g.presets?.length && (
                    <p>
                      {l(
                        'Les modèles personnalisés de cette collection seront supprimés. Les plateaux ne changeront pas.',
                        'This removes the saved models in this collection. Existing boards stay unchanged.',
                      )}
                    </p>
                  )}
                  <Button
                    onClick={async () => {
                      if (await save(groups.filter((q) => q !== g))) {
                        if (active === g) filter('')
                        confirm(undefined)
                        renaming(undefined)
                        name('')
                      }
                    }}
                  >
                    {l('Confirmer le retrait', 'Confirm removal')}
                  </Button>
                  <Button onClick={() => confirm(undefined)}>{l('Annuler', 'Cancel')}</Button>
                </>
              ) : (
                <>
                  <Button
                    onClick={() => {
                      renaming(g)
                      name(g.name)
                    }}
                  >
                    {l('Renommer', 'Rename')}
                  </Button>
                  <Button onClick={() => confirm(g)}>{l('Supprimer', 'Delete')}</Button>
                </>
              ))}
          </div>
        ))}
        <form
          className="collection-line"
          onSubmit={async (e) => {
            e.preventDefault()
            if (!valid) return
            const next = rename
              ? groups.map((g) => (g === rename ? { ...g, name: title.trim() } : g))
              : [...groups, { name: title.trim(), models: item ? [item.id] : [] }]
            if (await save(next)) {
              if (rename && active === rename) filter(title.trim())
              renaming(undefined)
              name('')
            }
          }}
        >
          <input
            value={title}
            onChange={(e) => name(e.target.value)}
            aria-label={l('Nom de la collection', 'Collection name')}
            placeholder={l('Nom de la collection', 'Collection name')}
            maxLength={55}
          />
          <button type="submit" className="btn btn-outline" disabled={!valid}>
            <FolderPlus size={16} />
            {rename
              ? l('Renommer', 'Rename')
              : item
                ? l('Créer et ajouter', 'Create and add')
                : l('Créer une collection', 'Create collection')}
          </button>
        </form>
        {message && <p role="alert">{message}</p>}
        {item && !['deck', 'card', 'die'].includes(item.id) && (
          <>
            <h3>{l('Profils de ce modèle', 'Profiles for this model')}</h3>
            <p>
              {l(
                'Chaque profil du Livre d’armée conserve sa taille, ses statistiques et ses règles dans ce projet.',
                'Each Army Book profile stores its own size, stats and rules in this project.',
              )}
            </p>
            {existing.some((p) => p.role === 'figure') && (
              <label>
                {l('Camp à la pose', 'Side for placement')}
                <select
                  aria-label={l('Camp à la pose', 'Side for placement')}
                  value={seat}
                  onChange={(e) => chooseSeat(Number(e.target.value))}
                >
                  {doc.players.map((q, i) => (
                    <option key={i} value={i}>
                      {sideLabel(q.name)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {existing.map((p) => (
              <div key={p.id} className="collection-line">
                <Button variant="outline" onClick={() => open(p.id)}>
                  {templateLabel(p.name)} · {Math.round(p.scale * 100)} %
                </Button>
                <Button disabled={full} onClick={() => place(p.id)}>
                  {l('Placer', 'Place')}
                </Button>
                <SaveModel profile={p} />
              </div>
            ))}
            <label>
              {l('Nom du profil', 'Profile name')}
              <input value={profile} maxLength={60} onChange={(e) => change(e.target.value)} />
            </label>
            <label>
              {l('Type de profil', 'Profile type')}
              <select
                aria-label={l('Type de profil', 'Profile type')}
                value={role}
                onChange={(e) => setRole(e.target.value as typeof role)}
              >
                {roles.map((r) => (
                  <option value={r} key={r}>
                    {label(r)}
                  </option>
                ))}
              </select>
            </label>
            <Button
              variant="default"
              disabled={!profile.trim() || (army?.profiles.length ?? 0) >= 100}
              onClick={create}
            >
              {l('Créer un profil', 'Create profile')}
            </Button>
          </>
        )}
      </div>
    </Modal>
  )
}
