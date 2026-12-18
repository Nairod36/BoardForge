import { useState } from 'react'
import { Map, BookOpen, Boxes, Wrench } from 'lucide-react'
import {
  attachBooks,
  beginAuthoring,
  builder,
  draftOwner,
  endAuthoring,
  useEditor,
} from '@tableverse/editor'
import { blank } from '@tableverse/asset-library'
import { Modal } from '../controls'
import { localized as l, templateLabel, translate } from '../i18n'
import { EquipmentPage } from './Equipment'

type Copy = ReturnType<typeof builder.extract>
const key = () => 'astra.books.' + (draftOwner() ?? 'local')
function read(): Copy[] {
  const list = JSON.parse(localStorage.getItem(key()) ?? '[]')
  if (!Array.isArray(list)) throw Error('Invalid library')
  return list
}
export function CreateMenu() {
  const [open, show] = useState(false)
  const [gear, showGear] = useState(false)
  const [selected, choose] = useState('')
  const [books, set] = useState<Copy[]>([])
  const [error, report] = useState('')
  const rules = books.filter((x) => x.kind === 'rules')
  const rule = rules[Number(selected)]
  function create(kind: Copy['kind'], existing?: Copy) {
    try {
      let doc = attachBooks(blank(), 'wargame', 'hex')
      if (!existing && selected && kind !== 'rules') doc = builder.importBook(doc, rule)
      if (existing) doc = builder.importBook(doc, existing)
      if (kind !== 'rules' && existing && selected) doc = builder.importBook(doc, rule)
      beginAuthoring(doc, kind)
      show(false)
    } catch (e) {
      report(String(e))
    }
  }
  const close = () => {
    show(false)
    showGear(false)
  }
  return (
    <>
      <button
        className="create-entry"
        onClick={() => {
          show(true)
          choose('')
          report('')
          try {
            set(read())
          } catch (e) {
            report(String(e))
          }
        }}
      >
        + {l('Créer', 'Create')}
      </button>
      {open && (
        <Modal title={l('Créations indépendantes', 'Independent creations')} close={close}>
          <div className="creation-menu as-panel">
            {gear ? (
              <>
                <button onClick={() => showGear(false)}>← {l('Créations', 'Creations')}</button>
                <EquipmentPage />
              </>
            ) : (
              <>
                <p>
                  {l(
                    'Travaillez séparément du jeu ouvert. Retrouvez vos créations dans Livres sur ce navigateur.',
                    'Work separately from your open game. Find your creations in Books on this browser.',
                  )}
                </p>
                <div className="creation-cards">
                  <button onClick={() => create('rules')}>
                    <BookOpen />
                    {translate('Rule Book')}
                    <small>
                      {l('Phases, mots-clés et effets', 'Phases, keywords and effects')}
                    </small>
                  </button>
                  <button onClick={() => showGear(true)}>
                    <Wrench />
                    {l('Équipement', 'Equipment')}
                    <small>
                      {l('Catalogue de profils réutilisables', 'Reusable equipment catalog')}
                    </small>
                  </button>
                </div>
                <label>
                  {l('Livre de règles à associer', 'Link a Rule Book')}
                  <select value={selected} onChange={(e) => choose(e.target.value)}>
                    <option value="">{l('Choisir un livre…', 'Choose a book…')}</option>
                    {rules.map((v, i) => (
                      <option key={i} value={i}>
                        {templateLabel(v.name)} · {v.keywords.length} {l('mots-clés', 'keywords')}
                      </option>
                    ))}
                  </select>
                </label>
                {selected && <small>{rule.keywords.join(' · ')}</small>}
                <div className="creation-cards">
                  <button disabled={!selected} onClick={() => create('army')}>
                    <Boxes />
                    {translate('Army Book')}
                    <small>{l('Livre de règles obligatoire', 'Requires a Rule Book')}</small>
                  </button>
                  <button onClick={() => create('field')}>
                    <Map />
                    {l('Créer une carte', 'Create a map')}
                    <small>{l('Terrain, décors et zones', 'Terrain, scenery and zones')}</small>
                  </button>
                </div>
                {books.length > 0 && (
                  <>
                    <h4>{l('Reprendre une copie', 'Edit a copy')}</h4>
                    {books.map((v, i) => (
                      <button
                        key={i}
                        disabled={v.kind === 'army' && !v.rulebook && !selected}
                        onClick={() => create(v.kind, v)}
                      >
                        {templateLabel(v.name)} ·{' '}
                        {v.kind === 'army'
                          ? translate('Army Book')
                          : v.kind === 'rules'
                            ? translate('Rule Book')
                            : l('Carte', 'Map')}
                        {v.kind === 'army' &&
                          ' · ' +
                            templateLabel(
                              selected
                                ? rule.name
                                : (v.rulebook?.name ??
                                    l('Choisir un livre de règles', 'Choose a Rule Book')),
                            )}
                      </button>
                    ))}
                  </>
                )}
              </>
            )}
            {error && <p role="alert">{error}</p>}
          </div>
        </Modal>
      )}
    </>
  )
}

export function CreationHeader() {
  const { doc, authoring: kind, edit, undo, past, future, notify } = useEditor()
  const [saved, mark] = useState(doc)
  if (!kind) return null
  const a = doc.settings.astra!
  function save() {
    if (!kind) return
    try {
      const next = builder.libraryCopy(useEditor.getState().doc, kind)
      localStorage.setItem(key(), JSON.stringify([next, ...read()]))
      mark(useEditor.getState().doc)
      notify(l('Copie enregistrée dans Livres', 'Copy saved in Books'))
    } catch {
      notify(
        l('Enregistrement impossible. Vérifiez le stockage.', 'Unable to save. Check storage.'),
      )
    }
  }
  return (
    <>
      <button
        onClick={() => {
          if (
            saved === useEditor.getState().doc ||
            confirm(
              l(
                'Revenir au jeu ? Seules les copies enregistrées seront conservées.',
                'Return to game? Only saved copies will be kept.',
              ),
            )
          )
            endAuthoring()
        }}
      >
        ← {l('Mon jeu', 'My game')}
      </button>
      <input
        aria-label={l('Nom de la création', 'Creation name')}
        maxLength={60}
        defaultValue={templateLabel(a[kind].name)}
        key={a[kind].name}
        onBlur={(e) => {
          const name = e.target.value.trim()
          if (name && name !== templateLabel(a[kind].name))
            edit('Name', (d) => {
              d.settings.astra![kind].name = name
            })
          else e.target.value = templateLabel(a[kind].name)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
        }}
      />
      <button disabled={!past.length} onClick={() => undo()}>
        {l('Annuler', 'Undo')}
      </button>
      <button disabled={!future.length} onClick={() => undo(true)}>
        {l('Rétablir', 'Redo')}
      </button>
      <button className="as-go" onClick={save}>
        {l('Enregistrer une copie', 'Save copy')}
      </button>
    </>
  )
}
