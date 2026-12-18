import { useState } from 'react'
import { Plus, Check, Search, X } from 'lucide-react'
import { draftOwner, useEditor } from '@tableverse/editor'
import { type Astra } from '@tableverse/game-schema'
import { localized as l, templateLabel } from '../i18n'
import { useEquipment } from './Equipment'
import { w } from './wordLabels'
import type { Update } from './Books'
import lexicon from './lexicon.json'

const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
const index = new Map(lexicon.map((v) => [v.id, v]))
const caption = (s: string) => (index.has(s) ? w(s) : templateLabel(s))
function savedTags() {
  try {
    const books = JSON.parse(
      localStorage.getItem('astra.books.' + (draftOwner() ?? 'local')) ?? '[]',
    )
    return Array.isArray(books)
      ? (books.flatMap((b) =>
          Array.isArray(b?.keywords)
            ? b.keywords.filter(
                (t: unknown) => typeof t === 'string' && t.length > 0 && t.length <= 32,
              )
            : [],
        ) as string[])
      : []
  } catch {
    return []
  }
}
export function Registry({ a, update }: { a: Astra; update: Update }) {
  const { items } = useEquipment()
  const [name, set] = useState('')
  const [query, search] = useState('')
  const [family, filter] = useState('')
  const [saved, refresh] = useState(savedTags)
  const [created, remember] = useState<string[]>([])
  const [status, report] = useState('')
  const equipment = items.flatMap((g) => (g.keyword ? [g.keyword] : []))
  const all = [...new Set([...created, ...equipment, ...saved, ...index.keys(), ...a.keywords])]
  const active = new Set(a.keywords)
  const term = normalize(query)
  const visible = all.filter((t) => {
    const word = index.get(t)
    if (
      family === 'saved'
        ? !saved.includes(t)
        : family === 'equipment'
          ? !equipment.includes(t)
          : family === 'selected'
            ? !active.has(t)
            : family && word?.family !== family
    )
      return false
    return (
      !term ||
      normalize(
        [t, caption(t), word?.fr, word?.en, word?.description, word?.links].join(' '),
      ).includes(term)
    )
  })
  const full = a.keywords.length >= 100
  const used = new Set(a.keywords.flatMap((t) => [normalize(t), normalize(caption(t))]))
  const duplicate = (tag: string) => used.has(normalize(tag)) || used.has(normalize(caption(tag)))
  function add(tag: string) {
    if (!tag || full || duplicate(tag)) return
    update((x) => x.keywords.push(tag))
    report(caption(tag) + l(' ajouté au registre', ' added to registry'))
  }
  const custom = name.trim()
  const known = all.find((t) =>
    [t, caption(t), index.get(t)?.fr, index.get(t)?.en].some(
      (v) => v && normalize(v) === normalize(custom),
    ),
  )
  function remove(t: string) {
    const before = useEditor.getState().doc
    update((x) => {
      x.keywords = x.keywords.filter((k) => k !== t)
    })
    report(
      useEditor.getState().doc === before
        ? l(
            'Ce mot-clé est encore utilisé. Retirez ses références avant de le supprimer.',
            'This keyword is in use. Remove its references first.',
          )
        : caption(t) + l(' retiré du registre', ' removed from registry'),
    )
  }
  return (
    <details
      className="rule-registry"
      onToggle={(e) => {
        if (e.currentTarget.open) refresh(savedTags())
      }}
    >
      <summary>
        {l('Registre des mots-clés', 'Keyword registry')} · {active.size}/100
      </summary>
      <div className="as-row">
        {a.keywords.map((t) => (
          <button
            key={t}
            type="button"
            title={t}
            aria-label={l('Retirer ', 'Remove ') + caption(t)}
            onClick={() => remove(t)}
          >
            {caption(t)} <X size={13} />
          </button>
        ))}
      </div>
      <form
        className="as-row"
        onSubmit={(e) => {
          e.preventDefault()
          if (!custom || full || duplicate(known ?? custom)) return
          if (!known) remember((previous) => [custom, ...previous])
          add(known ?? custom)
          set('')
        }}
      >
        <input
          aria-label={l('Mot-clé', 'Keyword')}
          maxLength={32}
          placeholder={l('Nouveau mot-clé…', 'New keyword…')}
          value={name}
          onChange={(e) => set(e.target.value)}
        />
        <button className="as-go" disabled={full || !custom || duplicate(known ?? custom)}>
          <Plus size={15} />
          {known
            ? l('Ajouter au registre', 'Add to registry')
            : l('Créer et ajouter', 'Create and add')}
        </button>
      </form>
      <small role="status">
        {full
          ? l('Limite de 100 mots-clés atteinte.', '100 keyword limit reached.')
          : custom && duplicate(known ?? custom)
            ? l('Déjà dans le registre', 'Already in registry')
            : status}
      </small>
      <div className="registry-filters">
        <label>
          <span>
            <Search size={14} /> {l('Rechercher dans la liste', 'Search list')}
          </span>
          <input
            type="search"
            value={query}
            onChange={(e) => search(e.target.value)}
            placeholder={l('Nom, code ou description…', 'Name, code or description…')}
          />
        </label>
        <label>
          {l('Famille ou source', 'Family or source')}
          <select value={family} onChange={(e) => filter(e.target.value)}>
            <option value="">{l('Toutes les sources', 'All sources')}</option>
            <option value="selected">{l('Dans ce livre', 'In this book')}</option>
            <option value="saved">{l('Livres enregistrés', 'Saved books')}</option>
            <option value="equipment">{l('Équipements', 'Equipment')}</option>
            {[...new Set(lexicon.map((v) => v.family))].map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
        </label>
      </div>
      <small>
        {visible.length}{' '}
        {l(
          'résultats · Les mots-clés servent à cibler les règles. Configurez les effets dans Mots-clés → Composer.',
          'results · Keywords target rules. Set effects in Keywords → Build.',
        )}
      </small>
      <div className="registry-list" key={query + family}>
        {visible.map((t) => {
          const word = index.get(t)
          const selected = duplicate(t)
          return (
            <button
              key={t}
              type="button"
              aria-label={
                (selected ? l('Déjà ajouté ', 'Already added ') : l('Ajouter ', 'Add ')) +
                caption(t)
              }
              aria-pressed={selected}
              disabled={selected || full}
              onClick={() => add(t)}
            >
              <span>
                <b>{caption(t)}</b>
                <small>
                  {word
                    ? t + ' · ' + word.family
                    : equipment.includes(t)
                      ? l('Équipement', 'Equipment')
                      : l('Personnalisé', 'Custom')}
                </small>
              </span>
              {selected ? <Check size={16} /> : <Plus size={16} />}
              {word && <small lang="fr">{word.description}</small>}
            </button>
          )
        })}
        {!visible.length && (
          <p>
            {l(
              'Aucun résultat. Créez ce mot-clé au-dessus.',
              'No results. Create this keyword above.',
            )}
          </p>
        )}
      </div>
    </details>
  )
}
