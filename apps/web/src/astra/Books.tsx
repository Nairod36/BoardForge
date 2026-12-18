import { ArmyContents, Arsenal, UnitStats, Wargear, StatGuide, GearRules } from './UnitSheet'
import { ModelPicture } from '../ModelPicture'
import { EquipmentFields, useEquipment } from './Equipment'
import { SaveModel, meshOf } from '../SavedModels'
import { templateLabel, translate } from '../i18n'
import { kitLabel } from '../kitLabels'
import { useRef, useState } from 'react'
import {
  Astra,
  impacts,
  triggersAstra,
  roles,
  kits,
  kinds,
  gates,
  type AstraProfile,
  type AstraRule,
  type AstraZone,
  type GameDefinition,
} from '@tableverse/game-schema'
import { builder, draftOwner, useEditor } from '@tableverse/editor'
import { assets, miniature, zone } from '@tableverse/asset-library'
import { uid } from '@tableverse/shared'
import { l, label } from './Play'
import { WordSlots } from './Keywords'
import { Text, Num, Select, Flag, Tags, Size } from './Fields'
type Book = keyof Pick<Astra, 'rules' | 'army' | 'field'>
export type Update = (edit: (a: Astra, d: GameDefinition) => void) => void
type Props = { a: Astra; update: Update }
const heading = { rules: 'Rule Book', army: 'Army Book', field: 'Board Book' }
export function Files({ a, update }: { a: Astra; update: Update }) {
  const { doc, edit, notify } = useEditor(),
    key = 'astra.books.' + (draftOwner() ?? 'local')
  const [kind, pick] = useState<Book>('army'),
    [error, alert] = useState('')
  const file = useRef<HTMLInputElement>(null)
  type RecordBook = ReturnType<typeof builder.extract>
  const [list, set] = useState<RecordBook[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(key) ?? '[]')
    } catch {
      return []
    }
  })
  const store = (books: RecordBook[]) => {
    try {
      localStorage.setItem(key, JSON.stringify(books))
      set(books)
      alert('')
    } catch {
      alert(l('Stockage plein', 'Storage full'))
    }
  }
  const save = (x: RecordBook) => {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(x, null, 2)], { type: 'application/json' }),
    )
    const el = document.createElement('a')
    el.href = url
    el.download = templateLabel(x.name) + '.boardforge.json'
    el.click()
    setTimeout(() => URL.revokeObjectURL(url), 1500)
  }
  const load = (x: unknown) => {
    try {
      const next = builder.importBook(doc, x)
      if (
        (x as RecordBook).kind === 'army' &&
        (x as RecordBook).rulebook &&
        JSON.stringify(next.settings.astra!.rules) !== JSON.stringify(a.rules) &&
        !confirm(
          l(
            'Remplacer les règles du jeu par le livre lié à cette armée ?',
            'Replace game rules with the linked Rule Book?',
          ),
        )
      )
        return
      edit('Import', (d) => Object.assign(d, next))
      alert('')
      notify(l('Copie importée', 'Copy imported'))
    } catch (err) {
      alert(label((err as Error).message.slice(0, 440)))
    }
  }
  return (
    <>
      <h3>{l('Mes livres', 'My books')}</h3>
      <p>
        {l(
          'Chaque import crée une copie indépendante. Les modèles restent dans ce navigateur.',
          'Imports are independent copies. Templates stay in this browser.',
        )}
      </p>
      <Select
        name={translate('Book')}
        items={['rules', 'field', 'army'] as const}
        value={kind}
        names={['Rule Book', 'Board Book', 'Army Book'].map(translate)}
        on={pick}
      />
      <Text
        name={l('Nom', 'Name')}
        value={a[kind].name}
        on={(name) => update((v) => (v[kind].name = name))}
      />
      <div className="as-row">
        <button className="as-go" onClick={() => store([builder.libraryCopy(doc, kind), ...list])}>
          {l('Enregistrer une copie', 'Save copy')}
        </button>
        <button onClick={() => save(builder.libraryCopy(doc, kind))}>
          {l('Exporter', 'Export')}
        </button>
        <button onClick={() => file.current?.click()}>{l('Importer', 'Import')}</button>
      </div>
      <input
        hidden
        type="file"
        ref={file}
        accept=".json"
        onChange={async (e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (!f) return
          try {
            if (f.size > 2000000) throw Error('Max 2 MB')
            load(JSON.parse(await f.text()))
          } catch (err) {
            alert(String(err))
          }
        }}
      />
      {error && (
        <p className="as-error" role="alert">
          {error}
        </p>
      )}
      {list.map((x, i) => (
        <section key={i}>
          <small>{translate(heading[x.kind])}</small>
          <b>{templateLabel(x.name)}</b>
          {x.kind === 'army' && (
            <small>
              {translate('Rule Book')} · {templateLabel(x.rulebook?.name ?? a.rules.name)}
            </small>
          )}
          <div className="as-row">
            <button onClick={() => load(x)}>{l('Utiliser', 'Use')}</button>
            <button
              onClick={() => {
                const copy = structuredClone(x)
                copy.content.name = copy.name = x.name.slice(0, 55) + ' (2)'
                store([copy, ...list])
              }}
            >
              {l('Dupliquer', 'Duplicate')}
            </button>
            <button onClick={() => save(x)}>JSON</button>
            <button onClick={() => store(list.filter((_, n) => i !== n))}>
              {l('Retirer', 'Remove')}
            </button>
          </div>
        </section>
      ))}
    </>
  )
}
export function Registry({ a, update }: Props) {
  const { items } = useEquipment()
  const available = [
    ...new Set(
      items.map((v) => v.keyword).filter((v): v is string => !!v && !a.keywords.includes(v)),
    ),
  ]
  const [name, set] = useState('')
  return (
    <details>
      <summary>
        {l('Registre des mots-clés', 'Keyword registry')} · {a.keywords.length}
      </summary>
      <div className="as-row">
        {a.keywords.map((t) => (
          <button
            key={t}
            onClick={() => update((x) => (x.keywords = x.keywords.filter((k) => k !== t)))}
          >
            {templateLabel(t)} ×
          </button>
        ))}
      </div>
      {available.length > 0 && (
        <div className="as-row">
          <small>{l('Équipement', 'Equipment')}</small>
          {available.map((tag) => (
            <button key={tag} onClick={() => update((x) => x.keywords.push(tag))}>
              + {tag}
            </button>
          ))}
        </div>
      )}
      <form
        className="as-row"
        onSubmit={(e) => {
          e.preventDefault()
          if (name.trim() && !a.keywords.includes(name.trim()))
            update((x) => x.keywords.push(name.trim()))
          set('')
        }}
      >
        <input
          aria-label={l('Mot-clé', 'Keyword')}
          maxLength={32}
          value={name}
          onChange={(e) => set(e.target.value)}
        />
        <button>+</button>
      </form>
    </details>
  )
}
export function Rules({ a, update }: Props) {
  const r = a.rules,
    { doc } = useEditor(),
    change = (v: Partial<Astra['rules']>) => update((x) => Object.assign(x.rules, v))
  const [phase, go] = useState(0),
    i = Math.min(phase, r.phases.length - 1),
    ph = r.phases[i]
  const patch = (v: Partial<typeof ph>) => update((x) => Object.assign(x.rules.phases[i], v))
  return (
    <>
      <h3>{templateLabel(r.name)}</h3>
      <StatGuide a={a} update={update} />
      <Registry {...{ a, update }} />
      <details open>
        <summary>{l('Phases et actions', 'Phases and actions')}</summary>
        <div className="as-row">
          {r.phases.map((p, j) => (
            <button key={j} aria-pressed={i === j} onClick={() => go(j)}>
              {j + 1} · {templateLabel(p.name)}
            </button>
          ))}
          <button
            disabled={r.phases.length >= 12}
            onClick={() => {
              change({
                phases: [...r.phases, { ...ph, name: 'Phase ' + (r.phases.length + 1) }],
              })
              go(r.phases.length)
            }}
          >
            +
          </button>
          <button
            disabled={r.phases.length === 1}
            onClick={() =>
              update((x) => {
                x.rules.phases.splice(i, 1)
                for (const z of x.field.zones)
                  if (z.phase >= i) z.phase = z.phase === i ? -1 : z.phase - 1
              })
            }
          >
            −
          </button>
        </div>
        <Text name={l('Nom', 'Name')} value={ph.name} on={(name) => patch({ name })} />
        <div className="as-grid">
          {(['individual', 'unit', 'squad'] as const).map((k) => (
            <Num key={k} name={label(k)} value={ph[k]} on={(v) => patch({ [k]: v })} />
          ))}
        </div>
        <small>{l('Coûts en PA · 0 désactive l’action', 'AP cost · 0 disables the action')}</small>
        <div className="as-grid">
          {(['move', 'attack', 'open', 'ability'] as const).map((k, j) => (
            <Num
              key={k}
              name={
                [
                  l('Avancer', 'Move'),
                  l('Attaquer', 'Attack'),
                  l('Ouvrir', 'Open'),
                  l('Capacité', 'Ability'),
                ][j]
              }
              max={12}
              value={ph[k] ?? 1}
              on={(v) => patch({ [k]: v })}
            />
          ))}
        </div>
        <Select
          name={l('Réinitialiser en fin de', 'Reset at end of')}
          items={['phase', 'turn']}
          value={ph.reset}
          on={(reset) => patch({ reset })}
        />
        <Flag
          name={l(
            'Le groupe dépense aussi les PA individuels',
            'Charge each member for group actions',
          )}
          value={ph.payEach}
          on={(payEach) => patch({ payEach })}
        />
        <Flag
          name={l(
            'Appliquer les plafonds du groupe aux actions solo',
            'Apply group caps to individual actions',
          )}
          value={ph.capSingles}
          on={(capSingles) => patch({ capSingles })}
        />
      </details>
      <details>
        <summary>{l('Terrain, visibilité et victoire', 'Terrain, visibility and victory')}</summary>
        <div className="as-grid">
          <Num
            name={l('Marche max.', 'Max step')}
            value={r.step}
            step={0.05}
            max={3}
            on={(step) => change({ step })}
          />
          <Num
            name={l('Tolérance', 'Tolerance')}
            value={r.tolerance}
            max={0.15}
            step={0.01}
            on={(tolerance) => change({ tolerance })}
          />
          <Num
            name={l('Détection', 'Detection')}
            value={r.reveal}
            on={(reveal) => change({ reveal })}
          />
        </div>
        <Select
          name={l('Portée', 'Range')}
          value={r.distance}
          items={['cells', 'cm']}
          on={(distance) => change({ distance })}
        />
        <Flag
          name={l('Mesurer la portée entre les socles', 'Measure range between bases')}
          value={r.fromBases ?? false}
          on={(fromBases) => change({ fromBases })}
        />
        <small>
          {r.fromBases
            ? l(
                'Cases occupées les plus proches, ou bords des socles en cm.',
                'Nearest occupied tiles, or base edges in cm.',
              )
            : l('Distance de centre à centre.', 'Centre-to-centre distance.')}
        </small>
        <Select
          name={l('Spectateurs', 'Observers')}
          value={r.spectators}
          items={['public', 'all']}
          on={(spectators) => change({ spectators })}
        />
        <Flag
          name={l('Les alliés voient les unités masquées', 'Share concealed units with allies')}
          value={r.allies}
          on={(allies) => change({ allies })}
        />
        <Flag
          name={l('Obstacles opaques', 'Opaque obstacles')}
          value={r.blockSight}
          on={(blockSight) => change({ blockSight })}
        />
        <small>
          {l(
            'Élimination ou seuil · 0 désactive la limite',
            'Elimination or threshold · 0 disables a limit',
          )}
        </small>
        <div className="as-grid">
          <Num
            name={l('Manches', 'Rounds')}
            value={r.rounds}
            max={100}
            on={(rounds) => change({ rounds })}
          />
          <Num
            name={l('Points par élimination', 'Points per elimination')}
            value={r.eliminationPoints ?? 1}
            max={12}
            on={(eliminationPoints) => change({ eliminationPoints })}
          />
          <Num name="Points" value={r.goal} max={100} on={(goal) => change({ goal })} />
        </div>
      </details>
      <button
        disabled={r.rules.length >= 60}
        onClick={() =>
          change({
            rules: [
              ...r.rules,
              {
                name: l('Second souffle', 'Second wind'),
                when: 'ability',
                where: '',
                who: '',
                selector: 'tag',
                effect: 'heal',
                priority: 5,
                amount: 2,
                duration: 0,
                stack: false,
              },
            ],
          })
        }
      >
        + {l('Créer une capacité', 'Create ability')}
      </button>
      <h4>{l('Effets par priorité', 'Effects in priority order')}</h4>
      <small>
        {l(
          'Priorité la plus haute en premier. Durée 0 dans une zone = jusqu’à la sortie.',
          'Highest first. A duration of 0 in a zone lasts until exit.',
        )}
      </small>
      {r.rules
        .map((v, j) => ({ v, j }))
        .sort((x, y) => y.v.priority - x.v.priority)
        .map(({ v, j }) => {
          const put = (p: Partial<AstraRule>) => update((x) => Object.assign(x.rules.rules[j], p))
          const conflict = r.rules.some(
            (o) =>
              o !== v &&
              v.when !== 'ability' &&
              o.when === v.when &&
              (!o.where || !v.where || o.where === v.where) &&
              (!o.who || !v.who || o.selector !== v.selector || o.who === v.who),
          )
          const list =
            v.selector === 'object'
              ? doc.entities.map((o) => o.id)
              : v.selector === 'profile'
                ? a.army.profiles.map((p) => p.id)
                : a.keywords
          return (
            <details key={j} open={r.rules.length === 1 || v.when === 'ability'}>
              <summary>
                {v.priority} · {templateLabel(v.name)} {conflict ? '⚠' : ''}
              </summary>
              {conflict && (
                <p className="as-error">
                  {l(
                    'Règles superposées. À égalité, ordre de création.',
                    'Overlapping rules. Creation order breaks priority ties.',
                  )}
                </p>
              )}
              <Text name={l('Nom', 'Name')} value={v.name} on={(name) => put({ name })} />
              <div className="as-grid">
                <Select
                  name={l('Quand', 'When')}
                  items={triggersAstra}
                  value={v.when}
                  on={(when) => put({ when })}
                />
                <Select
                  name={l('Zone ou type', 'Area or type')}
                  value={v.where}
                  items={['', ...a.keywords]}
                  on={(where) => put({ where })}
                />
              </div>
              {v.when === 'ability' && (
                <small>
                  {l(
                    'Les figurines éligibles activent cet effet sur elles-mêmes une fois par tour. Réglez son coût dans Phases et actions.',
                    'Eligible miniatures can use this effect on themselves once per turn. Set its cost in Phases and actions.',
                  )}
                </small>
              )}
              <div className="as-grid">
                <Select
                  name={l('Si', 'If')}
                  items={['tag', 'profile', 'object']}
                  value={v.selector}
                  on={(selector) => put({ selector, who: '' })}
                />
                <Select
                  name={l('Cible', 'Target')}
                  items={['', ...list]}
                  value={v.who}
                  names={[
                    l('Tous', 'Any'),
                    ...list.map((id) =>
                      v.selector === 'object'
                        ? doc.entities.find((o) => o.id === id)!.name + ' · ' + id.slice(0, 10)
                        : v.selector === 'profile'
                          ? a.army.profiles.find((p) => p.id === id)!.name
                          : id,
                    ),
                  ]}
                  on={(who) => put({ who })}
                />
              </div>
              <Select
                name={l('Alors', 'Then')}
                items={impacts}
                value={v.effect}
                on={(effect) => put({ effect })}
              />
              <div className="as-grid">
                <Num
                  name={l('Priorité', 'Priority')}
                  max={100}
                  value={v.priority}
                  on={(priority) => put({ priority })}
                />
                <Num
                  name={l('Durée', 'Duration')}
                  value={v.duration}
                  max={20}
                  on={(duration) => put({ duration })}
                />
                <Num
                  name={l('Valeur', 'Amount')}
                  min={1}
                  max={12}
                  value={v.amount}
                  on={(amount) => put({ amount })}
                />
              </div>
              <Flag name={l('Cumul', 'Stack')} value={v.stack} on={(stack) => put({ stack })} />
              <button onClick={() => update((x) => x.rules.rules.splice(j, 1))}>
                {l('Retirer', 'Remove')}
              </button>
            </details>
          )
        })}
      <button
        onClick={() =>
          change({
            rules: [
              ...r.rules,
              {
                name: l('Effet', 'Effect') + ' ' + (r.rules.length + 1),
                when: 'enter',
                where: '',
                who: '',
                selector: 'tag',
                effect: 'inspire',
                priority: 5,
                amount: 1,
                duration: 1,
                stack: false,
              },
            ],
          })
        }
      >
        + {l('Ajouter une règle', 'Add rule')}
      </button>
    </>
  )
}
const catalog = [
  ...kinds.filter((n) => !['die', 'deck', 'card'].includes(n)),
  ...Object.entries(kits).flatMap(([k, p]) => p.names.map((n) => k + ':' + n)),
]
function modelLabel(model: string) {
  const item = assets[model as keyof typeof assets]
  if (item) return translate(item[0])
  return kitLabel(model.split(':').at(-1)!)
}
export function Army({ a, update, pick, id }: Props & { pick: (id: string) => void; id: string }) {
  const { items, saveGear, message } = useEquipment()
  const standalone = useEditor((s) => s.authoring === 'army')
  const army = a.army,
    p = army.profiles.find((q) => q.id === id) ?? army.profiles[0]
  const put = (next: Partial<AstraProfile>) =>
    update((x) =>
      Object.assign(
        x.army.profiles.find((q) => q.id === p.id)!,
        next,
      ),
    )
  const [term, set] = useState(''),
    [category, filter] = useState(''),
    [folder, show] = useState(''),
    [kind, choose] = useState('')
  const found = catalog.filter(
    (m) =>
      (!category ||
        m.startsWith(category + ':') ||
        (!m.includes(':') && category === assets[m as keyof typeof assets]?.[2])) &&
      (m + ' ' + modelLabel(m)).toLowerCase().includes(term.toLowerCase()),
  )
  const add = (q: AstraProfile) => {
    update((x) => x.army.profiles.push(q))
    pick(q.id)
    show('')
    choose('')
  }
  return (
    <>
      <h3>{templateLabel(army.name)}</h3>
      <div className="as-row">
        <b>
          {translate('Rule Book')} · {templateLabel(a.rules.name)}
        </b>
        <small>
          {a.keywords.length} {l('mots-clés disponibles', 'available keywords')}
        </small>
      </div>
      <ArmyContents a={a} p={p} pick={pick} />
      <Arsenal {...{ a, p, update, items }} />
      {!standalone && <Registry {...{ a, update }} />}
      <details>
        <summary>{l('Formation et cohésion', 'Formation and cohesion')}</summary>
        <Select
          name="Mode"
          items={['skirmish', 'wargame']}
          value={a.mode}
          on={(mode) =>
            update((x) => {
              x.mode = mode
              x.army.activation = mode === 'skirmish' ? 'individual' : 'choice'
            })
          }
        />
        <Select
          name="Activation"
          items={a.mode === 'skirmish' ? ['individual'] : ['individual', 'unit', 'squad', 'choice']}
          value={a.mode === 'skirmish' ? 'individual' : army.activation}
          on={(v) => update((x) => (x.army.activation = v))}
        />
        <div className="as-grid">
          <Num
            name={l('Cohésion', 'Cohesion')}
            min={1}
            value={army.cohesion}
            on={(v) => update((x) => (x.army.cohesion = v))}
          />
          {a.mode === 'wargame' && a.rules.language && (
            <Num
              name={l('Effectif min.', 'Min. unit size')}
              min={1}
              max={army.maxMembers}
              value={army.minUnit ?? 1}
              on={(n) => update((x) => (x.army.minUnit = n))}
            />
          )}
          <Num
            name={l('Membres max.', 'Member cap')}
            min={1}
            max={12}
            value={army.maxMembers}
            on={(v) => update((x) => (x.army.maxMembers = v))}
          />
        </div>
      </details>
      {a.mode === 'wargame' && (
        <details>
          <summary>
            {l('Formations enregistrées', 'Saved formations')} · {army.formations?.length ?? 0}
          </summary>
          <p>
            {l(
              'Dans Construire → Armées, sélectionnez une figurine pour enregistrer son unité. Placez ensuite le groupe avec Formations.',
              'In Build → Armies, select a miniature to save its unit. Use Formations to place the group.',
            )}
          </p>
          {army.formations?.map((v, i) => (
            <section key={i}>
              <Text
                name={l('Nom de la formation', 'Formation name')}
                max={32}
                value={v.name}
                on={(name) =>
                  update((x) => {
                    x.army.formations![i].name = name
                  })
                }
              />
              <Tags
                name={l('Mots-clés de la formation', 'Formation tags')}
                items={a.keywords}
                value={v.tags}
                on={(tags) =>
                  update((x) => {
                    x.army.formations![i].tags = tags
                  })
                }
              />
              {v.members.map((m, j) => (
                <Select
                  key={j}
                  name={l('Membre', 'Member') + ' ' + (j + 1)}
                  items={army.profiles.filter((p) => p.role === 'figure').map((p) => p.id)}
                  names={army.profiles.filter((p) => p.role === 'figure').map((p) => p.name)}
                  value={m.profile}
                  on={(profile) =>
                    update((x) => {
                      x.army.formations![i].members[j].profile = profile
                    })
                  }
                />
              ))}
              <button onClick={() => update((x) => x.army.formations!.splice(i, 1))}>
                {l('Retirer le modèle', 'Remove template')}
              </button>
            </section>
          ))}
        </details>
      )}
      <div className="as-grid">
        <Select
          name={l('Collection', 'Collection')}
          value={folder}
          items={['', ...new Set(army.profiles.map((v) => v.folder))]}
          on={show}
        />
        <Select name="Type" value={kind} items={['', ...roles]} on={choose} />
      </div>
      <div className="as-row">
        {army.profiles
          .filter((o) => (!folder || o.folder === folder) && (!kind || o.role === kind))
          .map((o) => (
            <button key={o.id} aria-pressed={p === o} onClick={() => pick(o.id)}>
              {templateLabel(o.name)}
            </button>
          ))}
      </div>
      <div className="as-row">
        <button
          className="as-go"
          disabled={army.profiles.length >= 100}
          onClick={() =>
            add(
              miniature(
                uid(),
                l('Personnage', 'Character') + ' ' + (army.profiles.length + 1),
                p.role === 'figure' ? p.model : 'wizard',
              ),
            )
          }
        >
          + {l('Nouveau personnage', 'New character')}
        </button>
        <button
          onClick={() =>
            add({
              ...structuredClone(p),
              name: p.name.slice(0, 56) + ' 2',
              id: uid(),
            })
          }
        >
          + {l('Dupliquer le profil', 'Duplicate profile')}
        </button>
        <button
          onClick={() =>
            update((x) => {
              for (const v of p.gear) builder.stock(x, v)
              x.army.profiles = x.army.profiles.filter((q) => q.id !== p.id)
            })
          }
        >
          {l('Retirer', 'Remove')}
        </button>
      </div>
      <div className="profile-art">
        <ModelPicture mesh={meshOf({ profile: p })} />
        <div>
          <b>{modelLabel(p.model)}</b>
          <Size value={p.scale} on={(scale) => put({ scale })} />
          <SaveModel profile={p} />
        </div>
      </div>
      <p>
        {l(
          'Dupliquez ce profil pour changer sa taille, ses statistiques et ses règles sans modifier l’original.',
          'Duplicate this profile to change its size, stats and rules independently.',
        )}
      </p>
      <details>
        <summary>
          {l('Bibliothèque 3D', '3D library')} · {modelLabel(p.model)}
        </summary>
        <div className="as-grid">
          <label>
            {l('Recherche', 'Search')}
            <input value={term} onChange={(e) => set(e.target.value)} />
          </label>
          <Select
            name={l('Source', 'Source')}
            value={category}
            items={['', ...new Set(Object.values(assets).map((v) => v[2])), ...Object.keys(kits)]}
            on={filter}
          />
        </div>
        <div className="as-picker">
          {found.map((m) => (
            <button key={m} aria-pressed={m === p.model} onClick={() => put({ model: m })}>
              {modelLabel(m)}
            </button>
          ))}
        </div>
        <button
          disabled={!found.length}
          onClick={() =>
            add(
              miniature(
                uid(),
                modelLabel(found[0]).slice(0, 60),
                found[0],
                (kind as AstraProfile['role']) || p.role,
              ),
            )
          }
        >
          + {l('Créer avec le premier modèle', 'Create from first model')}
        </button>
      </details>
      <div className="as-grid">
        <Text name={l('Profil', 'Profile')} value={p.name} on={(name) => put({ name })} />
        <Text name={l('Dossier', 'Folder')} value={p.folder} on={(folder) => put({ folder })} />
      </div>
      <Select
        name="Type"
        items={roles}
        value={p.role}
        on={(role) =>
          put({
            role,
            ...(role === 'figure' && !p.gear.length
              ? { gear: miniature('x', 'x', 'wizard').gear }
              : {}),
          })
        }
      />
      {a.rules.language && (
        <WordSlots
          kind={p.role === 'figure' ? 'figure' : 'terrain'}
          values={p.traits}
          set={(traits) => put({ traits })}
        />
      )}
      <Tags
        name={l('Mots-clés', 'Keywords')}
        items={a.keywords}
        value={p.tags}
        on={(tags) => put({ tags })}
      />
      <div className="as-grid">
        {(p.role === 'figure'
          ? (['base', 'height'] as const)
          : (['width', 'height', 'depth'] as const)
        ).map((k) => (
          <Num
            key={k}
            name={l(
              {
                base: 'Socle',
                height: 'Hauteur',
                depth: 'Profondeur',
                width: 'Largeur',
              }[k],
              k,
            )}
            value={p[k]}
            min={0.1}
            max={8}
            step={0.05}
            on={(v) => put({ [k]: v })}
          />
        ))}
      </div>
      <div id="army-sheet" className="as-row">
        <button
          onClick={() => {
            const menu = document.querySelector<HTMLDetailsElement>('.army-contents')
            if (menu) {
              menu.open = true
              menu.scrollIntoView({ block: 'start' })
            }
          }}
        >
          ↑ {l('Sommaire', 'Contents')}
        </button>
      </div>
      {p.role === 'figure' && <UnitStats key={p.id} {...{ a, p, put }} />}
      {p.role === 'figure' ? (
        <>
          <h4>
            {l('Équipement', 'Equipment')} · {p.gear.length}/8
          </h4>
          <select
            value=""
            disabled={p.gear.length >= 8}
            aria-label={l('Équiper depuis le catalogue', 'Equip from catalog')}
            onChange={(e) => {
              const item = items[Number(e.target.value)]
              if (!item) return
              update((x) => {
                builder.stock(x, item)
                x.army.profiles.find((q) => q.id === p.id)!.gear.push(structuredClone(item))
              })
            }}
          >
            <option value="" disabled>
              {l('Ajouter depuis le catalogue…', 'Add from catalog…')}
            </option>
            {items.map((v, i) => (
              <option key={i} value={i}>
                {v.name} · {v.keyword}
              </option>
            ))}
          </select>
          {message && <small role="status">{message}</small>}
          {p.gear.map((v, i) => {
            const gear = (q: Partial<typeof v>) =>
              update((x) => {
                if (q.keyword && !x.keywords.includes(q.keyword)) x.keywords.push(q.keyword)
                Object.assign(x.army.profiles.find((o) => o.id === p.id)!.gear[i], q)
              })
            return (
              <details key={i}>
                <summary>
                  <span className="gear-summary">
                    <b>{templateLabel(v.name)}</b>
                    <span>{v.keyword}</span>
                    <span>
                      {l('Portée', 'Range')} {v.range}
                    </span>
                    <span>
                      {v.dice}d{v.sides} · {v.threshold}+
                    </span>
                    <span>
                      {l('Dégâts', 'Damage')} {v.damage}
                    </span>
                  </span>
                </summary>
                <GearRules {...{ a, p, v, gear }} />
                <EquipmentFields v={v} gear={gear} combat={!!a.rules.language?.combat} />
                <button
                  onClick={() => {
                    if (saveGear(v) && !v.keyword) gear({ keyword: v.name.slice(0, 32).trim() })
                  }}
                >
                  {l('Ajouter au catalogue', 'Save to catalog')}
                </button>
                <button
                  disabled={p.gear.length < 2}
                  onClick={() =>
                    update((x) =>
                      builder.removeGear(
                        x,
                        x.army.profiles.find((q) => q.id === p.id)!,
                        i,
                      ),
                    )
                  }
                >
                  {l('Retirer', 'Remove')}
                </button>
              </details>
            )
          })}
          <button
            disabled={p.gear.length >= 8}
            onClick={() =>
              put({
                gear: [...p.gear, { ...p.gear[0], name: 'Focus ' + (p.gear.length + 1) }],
              })
            }
          >
            + {l('Équipement', 'Equipment')}
          </button>
          <Wargear {...{ a, p, update }} />
          <Tags
            name={l('Surfaces requises · aucune = libre', 'Required surfaces · empty allows all')}
            items={a.keywords}
            value={p.surfaces}
            on={(surfaces) => put({ surfaces })}
          />
        </>
      ) : (
        <>
          <Flag
            name={l('Support empilable', 'Stacking support')}
            value={p.support}
            on={(support) => put({ support })}
          />
          {['bridge', 'stairs'].includes(p.role) && (
            <>
              <Num
                name={l('Dénivelé ou hauteur libre', 'Rise or clearance')}
                value={p.clear}
                step={0.05}
                max={6}
                on={(clear) => put({ clear })}
              />
              <Select
                name={l('Accès', 'Access')}
                items={['all', 'axis']}
                value={p.access}
                on={(access) => put({ access })}
              />
              {p.role === 'bridge' && (
                <>
                  <Flag
                    name={l('Passage dessous', 'Underpass')}
                    value={p.under}
                    on={(under) => put({ under })}
                  />
                  <Flag
                    name={l('Autoriser l’arrêt', 'Allow stopping')}
                    value={p.stop}
                    on={(stop) => put({ stop })}
                  />
                </>
              )}
            </>
          )}
        </>
      )}
    </>
  )
}
export function Field({
  a,
  update,
  index,
  set,
  paint,
  generate,
  previewSeed,
}: Props & {
  index: number
  set: (i: number) => void
  paint: () => void
  generate: (seed: number) => void
  previewSeed?: number
}) {
  const sides = useEditor((s) => s.doc.players)
  const { field: f } = a,
    i = Math.min(index, f.zones.length - 1),
    z = f.zones[i]
  function change(p: Partial<AstraZone>) {
    update((x, d) => {
      Object.assign(x.field.zones[i], p)
      builder.recolor(d, z.cells)
    })
  }
  return (
    <>
      <h3>{templateLabel(f.name)}</h3>
      <Registry {...{ a, update }} />
      <div className="as-row">
        {f.zones.map((v, j) => (
          <button key={j} aria-pressed={v === z} onClick={() => set(j)}>
            {templateLabel(v.name)} · {v.cells.length}
          </button>
        ))}
        <button
          onClick={() => {
            update((x) => x.field.zones.push(zone('Zone ' + (f.zones.length + 1))))
            set(f.zones.length)
          }}
        >
          +
        </button>
      </div>
      {z && (
        <>
          <div className="as-row">
            <input
              aria-label={l('Couleur', 'Color')}
              type="color"
              value={z.color}
              onChange={(e) => change({ color: e.target.value })}
            />
            <button className="as-go" onClick={paint}>
              {l('Peindre', 'Paint')}
            </button>
            <button
              onClick={() =>
                update((x, d) => {
                  x.field.zones.splice(i, 1)
                  builder.recolor(d, z.cells)
                })
              }
            >
              {l('Retirer', 'Remove')}
            </button>
          </div>
          <Text name={l('Nom', 'Name')} value={z.name} on={(name) => change({ name })} />
          <Flag
            name={l('Objectif de contrôle', 'Control objective')}
            value={!!z.objective}
            on={(yes) => change({ objective: yes ? { points: 1, mode: 'exclusive' } : undefined })}
          />
          {z.objective && (
            <section className="as-objective">
              <div className="as-grid">
                <Num
                  name={l('Points par manche', 'Points per round')}
                  min={1}
                  max={24}
                  value={z.objective.points}
                  on={(points) => change({ objective: { ...z.objective!, points } })}
                />
                <Select
                  name={l('Contrôle', 'Control')}
                  items={['exclusive', 'majority']}
                  names={[
                    l('Seul sur zone', 'Uncontested'),
                    l('Supériorité numérique', 'Most miniatures'),
                  ]}
                  value={z.objective.mode}
                  on={(mode) => change({ objective: { ...z.objective!, mode } })}
                />
              </div>
              <small>
                {l(
                  'Décompte en fin de manche. Les alliés comptent ensemble. Une égalité ou une figurine masquée ne rapporte rien.',
                  'Scored at round end. Allies count together. Ties and concealed pieces do not score.',
                )}
              </small>
              {!z.cells.length && (
                <p className="as-error">
                  {l('Peignez au moins une case.', 'Paint at least one tile.')}
                </p>
              )}
            </section>
          )}
          {a.rules.language && (
            <WordSlots kind="terrain" values={z.traits} set={(traits) => change({ traits })} />
          )}
          <Tags
            name={l('Terrain · mots-clés', 'Terrain tags')}
            items={a.keywords}
            value={z.tags}
            on={(tags) => change({ tags })}
          />
          <div className="as-grid">
            <Num
              name={l('Coût', 'Cost')}
              min={1}
              max={12}
              value={z.cost}
              on={(cost) => change({ cost })}
            />
            <Num
              name={l('Couvert', 'Cover')}
              max={6}
              value={z.cover}
              on={(cover) => change({ cover })}
            />
            <Num
              name={l('Rayon', 'Radius')}
              max={6}
              value={z.radius}
              on={(radius) => change({ radius })}
            />
          </div>
          <div className="as-grid">
            <Select
              name={l('Camp', 'Side')}
              value={String(z.seat)}
              items={['-1', ...sides.map((_, j) => String(j))]}
              names={[l('Tous', 'Any'), ...sides.map((v) => v.name)]}
              on={(s) => change({ seat: +s })}
            />
            <Select
              name="Phase"
              value={String(z.phase)}
              items={['-1', ...a.rules.phases.map((_, j) => String(j))]}
              names={[l('Toutes', 'Any'), ...a.rules.phases.map((p) => p.name)]}
              on={(s) => change({ phase: +s })}
            />
            <Select
              name={l('Mot-clé', 'Keyword')}
              items={['', ...a.keywords]}
              value={z.keyword}
              on={(keyword) => change({ keyword })}
            />
            <Select
              name={l('Profil', 'Profile')}
              items={['', ...a.army.profiles.map((p) => p.id)]}
              names={[l('Tous', 'Any'), ...a.army.profiles.map((p) => p.name)]}
              value={z.profile}
              on={(profile) => change({ profile })}
            />
          </div>
          <Tags
            name={l('Interdire', 'Forbid')}
            items={gates}
            value={z.deny}
            on={(deny) => change({ deny: deny as AstraZone['deny'] })}
          />
        </>
      )}
      <details>
        <summary>{l('Générateur de décors', 'Scenery generator')}</summary>
        <Generator {...{ a, update, generate, previewSeed }} />
      </details>
    </>
  )
}

export function Generator({
  a,
  update,
  generate,
  previewSeed,
}: Props & { generate: (seed: number) => void; previewSeed?: number }) {
  const f = a.field
  const scenery = a.army.profiles.filter((p) => p.role !== 'figure')
  return (
    <>
      <p>
        {l(
          'Ajoutez les décors autorisés. La fréquence fixe la probabilité par case, dans la limite de la quantité choisie.',
          'Add allowed scenery. Frequency is the chance per space, up to the chosen count.',
        )}
      </p>
      <Flag
        name={l('Régénérer à chaque partie', 'Regenerate every game')}
        value={!!f.reroll}
        on={(value) =>
          update((x) => {
            if (value) x.field.reroll = true
            else delete x.field.reroll
          })
        }
      />
      {f.reroll && (
        <p>
          {l(
            'La graine sert à l’aperçu. Chaque partie tire une nouvelle disposition en préservant les zones de départ.',
            'The seed controls the preview. Each game rolls a new layout and keeps starting areas clear.',
          )}
        </p>
      )}
      <Num
        name={l('Graine', 'Seed')}
        value={f.seed}
        min={1}
        max={2147483647}
        on={(v) => update((x) => (x.field.seed = v))}
      />
      {f.generation.map((r, j) => {
        const edit = (next: Partial<typeof r>) =>
          update((x) => Object.assign(x.field.generation[j], next))
        return (
          <section key={j}>
            <Select
              name={l('Décor', 'Scenery')}
              value={r.profile}
              items={scenery.map((p) => p.id)}
              names={scenery.map((p) => p.name)}
              on={(profile) => edit({ profile })}
            />
            <div className="as-grid">
              {(['count', 'frequency', 'spacing', 'maxHeight'] as const).map((k, u) => (
                <Num
                  key={k}
                  name={
                    [
                      l('Quantité', 'Count'),
                      l('Fréquence %', 'Frequency %'),
                      l('Distance min. (cases)', 'Min. spacing (cells)'),
                      l('Hauteur max.', 'Max height'),
                    ][u]
                  }
                  value={r[k]}
                  max={[100, 100, 24, 3][u]}
                  step={u === 3 ? 0.1 : 1}
                  on={(v) => edit({ [k]: v })}
                />
              ))}
            </div>
            <Tags
              name={l('Exclure', 'Exclude')}
              value={r.exclude}
              items={a.keywords}
              on={(exclude) => edit({ exclude })}
            />
            <button onClick={() => update((x) => x.field.generation.splice(j, 1))}>
              {l('Retirer', 'Remove')}
            </button>
          </section>
        )
      })}
      <button
        disabled={!scenery.length || f.generation.length >= 16}
        onClick={() =>
          update((x) =>
            x.field.generation.push({
              profile: (scenery.find((p) => p.id === 'tree') ?? scenery[0]).id,
              count: 4,
              frequency: 50,
              spacing: 2,
              maxHeight: 1,
              exclude: [],
            }),
          )
        }
      >
        + {l('Décor', 'Scenery')}
      </button>
      <div className="as-row">
        <button className="as-go" disabled={!f.generation.length} onClick={() => generate(f.seed)}>
          {l('Aperçu', 'Preview')}
        </button>
        <button
          disabled={!f.generation.length}
          onClick={() => generate(((previewSeed ?? f.seed) % 2147483647) + 1)}
        >
          {l('Relancer', 'Reroll')}
        </button>
      </div>
    </>
  )
}
