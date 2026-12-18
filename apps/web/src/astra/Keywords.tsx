import { EquipmentPage } from './Equipment'
import { templateLabel } from '../i18n'
import { useState } from 'react'
import { BookOpenText, Search, Plus, Trash2, Copy, ChevronRight, Check } from 'lucide-react'
import {
  wordRange,
  figureWords,
  gearWords,
  groundWords,
  newKeywordBook,
  keywordRule,
  fieldsByVerb,
  wordEvents,
  facts,
  comparisons,
  verbs,
  type Astra,
  type GameDefinition,
  type KeywordTraits,
  type TraitId,
  type KeywordRule,
  type KeywordBook,
  type Clause,
} from '@tableverse/game-schema'
import { useEditor } from '@tableverse/editor'
import { Text, Select, Flag, Num } from './Fields'
import { l } from './Play'
import { w } from './wordLabels'
import type { Update } from './Books'
import lexicon from './lexicon.json'

type Props = { a: Astra; update: Update }
const normal = (v: string) =>
  v
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
const symbols = { figure: figureWords, terrain: groundWords, item: gearWords }
function options(ids: readonly string[]) {
  return { items: ids, names: ids.map(w) }
}
export function WordSlots({
  kind,
  values = {},
  set,
  object = false,
}: {
  kind: keyof typeof symbols
  values?: KeywordTraits
  set: (v: KeywordTraits) => void
  object?: boolean
}) {
  const available = symbols[kind].filter((k) => values[k] === undefined)
  const entries = Object.keys(values) as TraitId[]
  return (
    <details className="kw-slots">
      <summary>
        {object
          ? l('Mots-clés de cet objet', 'Object keywords')
          : l('Mots-clés de jeu', 'Gameplay keywords')}{' '}
        · {entries.length}
      </summary>
      {object && (
        <small>
          {l('Ces valeurs remplacent celles du profil.', 'These values override the profile.')}
        </small>
      )}
      {entries.map((k) => {
        const range = wordRange[k]
        return (
          <div key={k} className="kw-chip">
            {range ? (
              <Num
                name={w(k)}
                value={values[k]!}
                min={range[0]}
                max={range[1]}
                on={(v) => set({ ...values, [k]: v })}
              />
            ) : (
              <b>{w(k)}</b>
            )}
            <button
              aria-label={l('Retirer ', 'Remove ') + w(k)}
              onClick={() => {
                const next = { ...values }
                delete next[k]
                set(next)
              }}
            >
              ×
            </button>
          </div>
        )
      })}
      {available.length > 0 && (
        <select
          value=""
          aria-label={l('Ajouter un mot-clé de jeu', 'Add gameplay keyword')}
          onChange={(ev) => {
            const id = ev.target.value as TraitId
            if (id) set({ ...values, [id]: wordRange[id]?.[2] ?? 1 })
          }}
        >
          <option value="">{l('+ Ajouter un mot-clé', '+ Add a keyword')}</option>
          {available.map((k) => (
            <option key={k} value={k}>
              {w(k)}
            </option>
          ))}
        </select>
      )}
    </details>
  )
}
function locationFor(id: string) {
  if (
    [
      'ACT03',
      'ACT04',
      'ACT06',
      'ETA04',
      'ETA05',
      'ETA08',
      'JET07',
      'DCL10',
      'ENT05',
      'ENT12',
      'PRO05',
      'CAP03',
      'CAP04',
      'ARM04',
      'ARM06',
      'ENT14',
    ].includes(id)
  )
    return l('Référence · hors moteur', 'Reference only')
  if (
    [
      'DCL11',
      'DCL12',
      'DCL13',
      'EFF10',
      'TER13',
      'TER14',
      'ENT13',
      'STR05',
      'REG01',
      'ACT09',
      'ENT03',
      'ZON01',
      'ZON02',
      'ZON03',
      'STA05',
      'EFF03',
      'EFF08',
      'DCL09',
    ].includes(id)
  )
    return l('Prise en charge partielle · voir le guide', 'Partial support · see guide')
  if (gearWords.some((k) => k === id) || ['STA07', 'STA08', 'STA09', 'STA12', 'ENT04'].includes(id))
    return l('Livre d’armée → Équipements', 'Army Book → Equipment')
  if (figureWords.some((k) => k === id) || ['ENT10', 'STA01', 'STA04'].includes(id))
    return l('Livre d’armée → Profil et formation', 'Army Book → Profile and formation')
  if (groundWords.some((k) => k === id))
    return l('Livre de plateau → Zone ou fiche du décor', 'Board Book → Zone or scenery profile')
  if (/^(CND|EFF|DCL)/.test(id)) return l('Mots-clés → Composer', 'Keywords → Build')
  if (/^STR/.test(id))
    return l('Livre de règles → Phases et actions', 'Rule Book → Phases and actions')
  return l('Résolution automatique en partie', 'Resolved automatically in play')
}
function Catalog() {
  const [query, search] = useState(''),
    [only, v1] = useState(false),
    [group, filter] = useState(''),
    [current, pick] = useState('ARM03')
  const classes = [...new Set(lexicon.map((t) => t.family))]
  const all = lexicon.filter(
    (t) =>
      (!only || t.v1) &&
      (!group || t.family === group) &&
      (!query || normal(t.fr + ' ' + t.id + ' ' + t.en + ' ' + t.links).includes(normal(query))),
  )
  const d = all.find((x) => x.id === current) ?? all[0]
  return (
    <div className="kw-stack">
      <div className="kw-search">
        <Search size={16} />
        <input
          type="search"
          value={query}
          aria-label={l('Rechercher un mot-clé', 'Find a keyword')}
          placeholder={l('Nom, identifiant ou lien…', 'Name, ID or link…')}
          onChange={(e) => search(e.target.value)}
        />
      </div>
      <Select
        name={l('Famille', 'Family')}
        items={['', ...classes]}
        names={[
          l('Toutes', 'All'),
          ...classes.map((s, i) =>
            l(
              s,
              [
                'Structure',
                'Entity',
                'Unit rule',
                'Statistic',
                'Action',
                'Status',
                'Roll',
                'Measure',
                'Trigger',
                'Condition',
                'Effect',
                'Profile',
                'Ability',
                'Equipment ability',
                'Scenery',
                'Zone',
              ][i],
            ),
          ),
        ]}
        value={group}
        on={filter}
      />
      <div className="as-row">
        <Flag name={l('Test v1 uniquement', 'Only V1 test entries')} value={only} on={v1} />
        <small>
          {all.length} / {lexicon.length}
        </small>
      </div>
      {d && (
        <article className="kw-definition">
          <small>
            {d.id} {d.v1 ? ' · TEST V1' : ''}
          </small>
          <strong>{w(d.id)}</strong>
          <small>{d.fr === w(d.id) ? d.en : d.fr}</small>
          <span className="kw-loc">{locationFor(d.id)}</span>
          <p lang="fr">{d.description}</p>
          {[
            [l('Quand', 'When'), d.trigger],
            [l('Condition', 'Condition'), d.condition],
            [l('Effet', 'Effect'), d.formula],
            [l('Durée', 'Duration'), d.duration],
            [l('Porteur', 'Carrier'), d.carrier],
            [l('Liens', 'Links'), d.links],
          ].map(([name, value]) =>
            value ? (
              <p key={name}>
                <b>{name}</b> {value}
              </p>
            ) : null,
          )}
        </article>
      )}
      <small>
        {l(
          '« Test v1 » indique le périmètre du classeur. La fiche précise où utiliser le mot-clé.',
          'Workbook reference in French. Use the editor controls for playable options.',
        )}
      </small>
      <div className="kw-index">
        {all.map((x) => (
          <button key={x.id} aria-pressed={x === d} onClick={() => pick(x.id)}>
            <small>{x.id}</small>
            {w(x.id)}
            <ChevronRight size={13} />
          </button>
        ))}
      </div>
    </div>
  )
}
const first = (): Clause => ({ on: 'self', key: 'ETA02', op: 'yes', value: 1 })
function Conditions({
  groups,
  change,
  keys,
  negative,
}: {
  groups: Clause[][]
  change: (g: Clause[][]) => void
  keys: string[]
  negative: boolean
}) {
  const caption = negative ? l('SAUF SI', 'UNLESS') : l('SI', 'IF')
  return (
    <div className="kw-conditions">
      {groups.map((g, i) => {
        const replace = (v: Clause[]) =>
          change(groups.map((x, j) => (i === j ? v : x)).filter((x) => x.length))
        return (
          <article key={i}>
            <b>{i ? l('OU', 'OR') : caption}</b>
            {g.map((c, j) => {
              const patch = (v: Partial<Clause>) =>
                replace(g.map((p, k) => (k === j ? { ...p, ...v } : p)))
              return (
                <div className="kw-predicate" key={j}>
                  {j > 0 && <small>{l('ET', 'AND')}</small>}
                  <div className="kw-line">
                    <Select
                      name={l('Lire sur', 'Read on')}
                      items={['self', 'source', 'target'] as const}
                      names={[l('Porteur', 'Bearer'), l('Source', 'Source'), l('Cible', 'Target')]}
                      value={c.on}
                      on={(on) => patch({ on })}
                    />
                    <button
                      aria-label={l('Supprimer la condition', 'Remove condition')}
                      onClick={() => replace(g.filter((_, k) => k !== j))}
                    >
                      ×
                    </button>
                  </div>
                  <Select
                    name={l('Référence', 'Reference')}
                    {...options(keys)}
                    value={c.key}
                    on={(key) => patch({ key })}
                  />
                  <div className="as-grid">
                    <Select
                      name={l('Comparaison', 'Comparison')}
                      items={comparisons}
                      names={[
                        l('Présent', 'Present'),
                        l('Absent', 'Absent'),
                        ...comparisons.slice(2),
                      ]}
                      value={c.op}
                      on={(op) => patch({ op })}
                    />
                    {c.op !== 'yes' && c.op !== 'no' && (
                      <Num
                        name={l('Valeur', 'Value')}
                        value={c.value}
                        min={-999}
                        max={999}
                        on={(value) => patch({ value })}
                      />
                    )}
                  </div>
                </div>
              )
            })}
            <button disabled={g.length >= 8} onClick={() => replace([...g, first()])}>
              + {l('ET', 'AND')}
            </button>
          </article>
        )
      })}
      <button disabled={groups.length >= 6} onClick={() => change([...groups, [first()]])}>
        + {groups.length ? l('OU', 'OR') : caption}
      </button>
    </div>
  )
}
function makeRule(verb: KeywordRule['verb'], old?: KeywordRule): KeywordRule {
  const { name, by, who, priority, enabled, conditions, except } = old ?? {
    name: l('Nouvelle règle', 'New rule'),
    by: 'all',
    who: '',
    priority: 10,
    enabled: true,
    conditions: [],
    except: [],
  }
  const key = fieldsByVerb[verb][0],
    extra = ['EFF01', 'EFF02', 'EFF09', 'EFF10'].includes(verb)
      ? { at: 'DCL05', to: 'self', lifetime: 'turn', value: 1 }
      : ['EFF03', 'EFF04'].includes(verb)
        ? { value: 1 }
        : {}
  return keywordRule.parse({
    name,
    by,
    who,
    priority,
    enabled,
    conditions,
    except,
    verb,
    key,
    ...extra,
  })
}
function Recipe({
  r,
  a,
  doc,
  on,
}: {
  r: KeywordRule
  a: Astra
  doc: GameDefinition
  on: (r: KeywordRule) => void
}) {
  const patch = (v: Partial<KeywordRule>) => on(keywordRule.parse({ ...r, ...v }))
  const refs = {
    all: [],
    profile: a.army.profiles.map((p) => p.id),
    tag: a.keywords,
    object: doc.entities
      .filter((e) => e.components.Unit || e.components.Ownership !== undefined)
      .map((e) => e.id),
  }
  const targets = refs[r.by]
  const tags = a.keywords.map((k) => '@' + k)
  const keys = [...new Set([...facts, ...tags, ...tags.map((k) => 'area' + k)])]
  const outputs: string[] = [
    ...fieldsByVerb[r.verb],
    ...(['EFF01', 'EFF02'].includes(r.verb) ? tags : []),
  ]
  const num = wordRange[r.key]
  return (
    <div className="kw-stack">
      <Text
        name={l('Nom affiché au joueur', 'Player-facing name')}
        value={r.name}
        max={48}
        on={(name) => patch({ name })}
      />
      <div className="as-grid">
        <Select
          name={l('Porteur', 'Bearer')}
          items={(['all', 'tag', 'profile', 'object'] as const).filter(
            (k) => k === 'all' || refs[k].length,
          )}
          names={(['all', 'tag', 'profile', 'object'] as const)
            .filter((k) => k === 'all' || refs[k].length)
            .map(
              (k) =>
                ({
                  all: l('Tous', 'All'),
                  tag: l('Mot-clé', 'Tag'),
                  profile: l('Profil', 'Profile'),
                  object: l('Objet', 'Object'),
                })[k],
            )}
          value={r.by}
          on={(by) => patch({ by, who: refs[by][0] ?? '' })}
        />
        <Num
          name={l('Priorité', 'Priority')}
          min={0}
          max={100}
          value={r.priority}
          on={(priority) => patch({ priority })}
        />
      </div>
      {r.by !== 'all' && (
        <Select
          name={l('Sélection', 'Selection')}
          items={targets}
          names={targets.map((k) =>
            r.by === 'profile'
              ? a.army.profiles.find((p) => p.id === k)!.name
              : r.by === 'object'
                ? doc.entities.find((e) => e.id === k)!.name + ' · ' + k
                : w(k),
          )}
          value={r.who}
          on={(who) => patch({ who })}
        />
      )}
      <Select
        name={l('Verbe', 'Verb')}
        items={verbs}
        names={verbs.map((k) => w(k).split(' [')[0])}
        value={r.verb}
        on={(v) => on(makeRule(v, r))}
      />
      {'at' in r && (
        <>
          <Select
            name={l('Déclencheur', 'Trigger')}
            {...options(wordEvents)}
            value={r.at}
            on={(v) =>
              patch({ at: v as typeof r.at, lifetime: r.lifetime === 'zone' ? 'turn' : r.lifetime })
            }
          />
          <Select
            name={l('Appliquer à', 'Apply to')}
            items={['self', 'source', 'target'] as const}
            names={[l('Porteur', 'Bearer'), l('Source', 'Source'), l('Cible', 'Target')]}
            value={r.to}
            on={(to) => patch({ to })}
          />
        </>
      )}
      <Select
        name={l('Effet sur', 'Affects')}
        {...options(outputs)}
        value={r.key}
        on={(key) =>
          patch({
            key,
            ...(r.verb === 'EFF01' ? { value: wordRange[key]?.[2] ?? 1 } : {}),
          } as Partial<KeywordRule>)
        }
      />
      {'value' in r && r.verb !== 'EFF02' && (r.verb !== 'EFF01' || num) && (
        <Num
          name={l('Quantité', 'Amount')}
          min={r.verb === 'EFF01' ? num?.[0] : r.verb === 'EFF03' || r.verb === 'EFF04' ? -24 : 1}
          max={r.verb === 'EFF01' ? num?.[1] : 24}
          value={r.value}
          on={(value) => patch({ value })}
        />
      )}
      {'at' in r && ['EFF01', 'EFF02'].includes(r.verb) && (
        <Select
          name={l('Durée', 'Duration')}
          items={
            r.at === 'DCL05' || r.at === 'DCL06'
              ? (['phase', 'turn', 'game', 'zone'] as const)
              : (['phase', 'turn', 'game'] as const)
          }
          names={[
            l('Fin de phase', 'Phase end'),
            l('Fin du tour', 'Turn end'),
            l('Partie', 'Game'),
            l('Sortie de zone', 'Until exit'),
          ]}
          value={r.lifetime}
          on={(lifetime) => patch({ lifetime })}
        />
      )}
      <p>{r.verb === 'EFF06' ? l('INTERDIT SI', 'FORBID IF') : l('Conditions', 'Conditions')}</p>
      <Conditions
        groups={r.conditions}
        keys={keys}
        negative={false}
        change={(conditions) => patch({ conditions })}
      />
      <Conditions groups={r.except} keys={keys} negative change={(except) => patch({ except })} />
      <small>
        {l(
          'Chaque bloc regroupe des conditions ET. Un seul bloc vrai suffit. Une exception annule la règle.',
          'AND within a block. One matching block is enough. Any exception cancels the rule.',
        )}
      </small>
    </div>
  )
}

export function summary(r: KeywordRule) {
  const group = (v: Clause[][]) =>
    v
      .map((g) =>
        g
          .map((c) =>
            [
              c.on === 'self'
                ? ''
                : c.on === 'target'
                  ? l('CIBLE', 'TARGET')
                  : l('SOURCE', 'SOURCE'),
              c.op === 'no' ? l('NON', 'NOT') : '',
              w(c.key),
              ['yes', 'no'].includes(c.op) ? '' : c.op + ' ' + c.value,
            ]
              .filter(Boolean)
              .join(' '),
          )
          .join(l(' ET ', ' AND ')),
      )
      .map((s) => '(' + s + ')')
      .join(l(' OU ', ' OR '))
  return [
    'at' in r ? w(r.at) : '',
    w(r.verb).split(' [')[0],
    w(r.key),
    'value' in r && r.verb !== 'EFF02' ? r.value : '',
    r.conditions.length ? l('SI ', 'IF ') + group(r.conditions) : '',
    r.except.length ? l('SAUF SI ', 'UNLESS ') + group(r.except) : '',
  ]
    .filter((v) => v !== '')
    .join(' ')
}
export function KeywordLab({ a, update }: Props) {
  const [tab, go] = useState('compose'),
    [index, pick] = useState(-1)
  const doc = useEditor((t) => t.doc),
    cfg = a.rules.language
  const set = (v: Partial<KeywordBook>) =>
    update((x) => (x.rules.language = { ...newKeywordBook(), ...x.rules.language, ...v }))
  const rules = cfg?.rules ?? [],
    current = rules[index]
  const add = (r: KeywordRule) => {
    set({ rules: [...rules, r] })
    pick(rules.length)
  }
  const patch = (v: KeywordRule) => set({ rules: rules.map((r, i) => (index === i ? v : r)) })
  return (
    <div className="kw-stack">
      <div className="kw-heading">
        <BookOpenText size={23} />
        <h3>{l('Mots-clés', 'Keywords')}</h3>
      </div>
      <div className="as-row">
        {['compose', 'catalog', 'settings', 'equipment'].map((k, i) => (
          <button key={k} aria-pressed={tab === k} onClick={() => go(k)}>
            {
              [
                l('Composer', 'Build'),
                l('Lexique', 'Glossary'),
                l('Réglages', 'Settings'),
                l('Équipement', 'Equipment'),
              ][i]
            }
          </button>
        ))}
      </div>
      {tab === 'equipment' ? (
        <EquipmentPage />
      ) : tab === 'catalog' ? (
        <Catalog />
      ) : !cfg ? (
        <article className="kw-definition">
          <strong>{l('Activer la vague 1', 'Enable Wave 1')}</strong>
          <p>
            {l(
              'Sur ce projet, activez les jets de touche, blessure et armure à six faces. Une même action est autorisée une fois par phase. Ces choix restent modifiables.',
              'Enable hit, wound and armour rolls with six-sided dice for this project. Each action is allowed once per phase. Change these defaults in Settings.',
            )}
          </p>
          <button className="as-go" onClick={() => set({})}>
            {l('Activer dans ce jeu', 'Enable for this game')}
          </button>
        </article>
      ) : tab === 'settings' ? (
        <>
          <Flag
            name={l('Résolution en trois jets D6', 'Three-stage D6 resolution')}
            value={cfg.combat}
            on={(combat) => set({ combat })}
          />
          <small>
            {l(
              'Par défaut, force et endurance valent 4, armure 4+. Le profil et les équipements se règlent dans le livre d’armée.',
              'Defaults are strength 4, toughness 4 and armour 4+. Edit profiles and gear in Army Book.',
            )}
          </small>
          <Num
            name={l(
              'Quota par action et par phase · 0 suit les PA',
              'Per-action phase limit · 0 uses AP only',
            )}
            value={cfg.repeat}
            min={0}
            max={12}
            on={(repeat) => set({ repeat })}
          />
          <Select
            name={l('Plafond ±1', '±1 limit')}
            items={['hit', 'all'] as const}
            names={[l('Touche uniquement', 'Hits only'), l('Tous les jets', 'All rolls')]}
            value={cfg.hitCap}
            on={(hitCap) => set({ hitCap })}
          />
          <Select
            name={l('Bonus de couvert', 'Cover bonuses')}
            items={['best', 'sum'] as const}
            names={[l('Meilleur bonus', 'Best bonus'), l('Additionner', 'Add together')]}
            value={cfg.cover}
            on={(cover) => set({ cover })}
          />
          <Select
            name={l('Armure minimale', 'Minimum save')}
            items={['two', 'auto'] as const}
            names={['2+', l('1+ automatique', 'Automatic at 1+')]}
            value={cfg.saveFloor}
            on={(saveFloor) => set({ saveFloor })}
          />
          <small>
            {l(
              'Le moral reste hors de la résolution automatique. Les jets classiques reprennent avec les dés du profil si vous désactivez les trois jets.',
              'Morale is not automated. Turn off the three-stage sequence to use classic profile dice.',
            )}
          </small>
          <small>
            {l('Annuler restaure le dernier réglage.', 'Undo restores the previous setting.')}
          </small>
        </>
      ) : (
        <>
          <small>
            {l(
              'Ajoutez les mots-clés aux profils et équipements dans le livre d’armée, aux zones dans le livre de plateau ou à un objet dans Inspecter.',
              'Assign keywords in Army Book to profiles and gear, in Board Book to zones, or in Inspect to a single piece.',
            )}
          </small>
          <div className="as-row">
            <button
              disabled={rules.length >= 64}
              className="as-go"
              onClick={() => add(makeRule('EFF06'))}
            >
              <Plus size={15} />
              {l('Créer une règle', 'New rule')}
            </button>
            <button
              disabled={rules.length >= 64}
              onClick={() =>
                add(
                  keywordRule.parse({
                    ...makeRule('EFF06'),
                    name: l('Position fixe', 'Hold position'),
                    key: 'ACT01',
                    conditions: [[{ ...first(), key: 'done.ACT05' }]],
                  }),
                )
              }
            >
              {l('Exemple · après un tir', 'Example · after shooting')}
            </button>
          </div>
          {rules.map((r, i) => (
            <button
              className="kw-rule"
              key={i}
              aria-pressed={index === i}
              onClick={() => pick(i === index ? -1 : i)}
            >
              <b>
                {r.enabled ? '' : '○ '}
                {templateLabel(r.name)}
              </b>
              <small>{summary(r)}</small>
            </button>
          ))}
          {current && (
            <article className="kw-definition" key={index}>
              <div className="as-row">
                <Flag
                  name={l('Active', 'Enabled')}
                  value={current.enabled}
                  on={(enabled) => patch({ ...current, enabled })}
                />
                <button
                  aria-label={l('Dupliquer', 'Duplicate')}
                  disabled={rules.length >= 64}
                  onClick={() => add(structuredClone(current))}
                >
                  <Copy size={15} />
                </button>
                <button
                  aria-label={l('Supprimer la règle', 'Delete rule')}
                  onClick={() => {
                    set({ rules: rules.filter((_, i) => i !== index) })
                    pick(-1)
                  }}
                >
                  <Trash2 size={15} />
                </button>
              </div>
              {rules.some(
                (r, i) =>
                  i !== index &&
                  r.enabled &&
                  current.enabled &&
                  r.key === current.key &&
                  r.by === current.by &&
                  r.who === current.who &&
                  r.priority === current.priority,
              ) && (
                <p className="as-error">
                  {l(
                    'Priorités identiques. À égalité, une interdiction prime.',
                    'Equal priority. Denial wins ties.',
                  )}
                </p>
              )}
              <Recipe a={a} doc={doc} r={current} on={patch} />
              <button onClick={() => pick(-1)}>
                <Check size={15} />
                {l('Terminé', 'Done')}
              </button>
            </article>
          )}
          <small>
            {l(
              'Les règles sont enregistrées dans le livre de règles. Les noms des règles qui bloquent une action sont visibles en jeu.',
              'Rules are saved in the Rule Book. Players see which rule prevents an action.',
            )}
          </small>
        </>
      )}
    </div>
  )
}
