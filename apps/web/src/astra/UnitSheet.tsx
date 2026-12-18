import { useState } from 'react'
import { BookOpen } from 'lucide-react'
import { label } from './Play'
import { builder } from '@tableverse/editor'
import {
  unitStats,
  equipmentStats,
  bookStatistics,
  statRange,
  type StatDefinition,
  type Astra,
  type AstraGear,
  type AstraProfile,
} from '@tableverse/game-schema'
import { localized as l, templateLabel } from '../i18n'
import { Num, Text } from './Fields'
import { summary } from './Keywords'
import { w } from './wordLabels'
import lexicon from './lexicon.json'
import type { Update } from './Books'

type BookProps = { a: Astra; update: Update }
type ProfileProps = BookProps & { p: AstraProfile }
type Stat = (typeof unitStats)[number] | (typeof equipmentStats)[number]
function definition(id: string) {
  const word = lexicon.find((x) => x.id === id)
  return (
    word && (
      <p lang="fr">
        {word.description} {word.formula}
      </p>
    )
  )
}

function references(a: Astra, p?: AstraProfile, keyword?: string) {
  const applies = (by: string, who: string) =>
    keyword !== undefined
      ? by === 'tag' && who === keyword
      : by === 'all' ||
        !who ||
        (by === 'profile' && who === p?.id) ||
        (by === 'tag' && p?.tags.includes(who))
  const rules = (a.rules.language?.rules ?? [])
    .filter((r) => applies(r.by, r.who))
    .map((r) => ({
      name: r.name,
      text: summary(r),
      enabled: r.enabled,
      stat: [r.key, ...r.conditions.flat().map((c) => c.key), ...r.except.flat().map((c) => c.key)],
      tag: r.by === 'tag' ? r.who : '',
    }))
  for (const r of a.rules.rules.filter((r) => applies(r.selector, r.who))) {
    rules.push({
      name: r.name,
      text: [label(r.when), r.where, label(r.effect), r.amount].filter(Boolean).join(' · '),
      enabled: true,
      stat: [],
      tag: r.selector === 'tag' ? r.who : '',
    })
  }
  return rules
}
function links(rows: ReturnType<typeof references>) {
  return rows.map((r, i) => (
    <div key={i} className="unit-effect">
      <b>{templateLabel(r.name)}</b> {r.tag && <small> · {r.tag}</small>}
      {!r.enabled && <strong> · {l('Désactivée', 'Disabled')}</strong>}
      <p>{r.text}</p>
    </div>
  ))
}
function ruleTags(a: Astra) {
  const tags = new Set(a.rules.rules.filter((r) => r.selector === 'tag').map((r) => r.who))
  for (const r of a.rules.language?.rules ?? []) if (r.by === 'tag') tags.add(r.who)
  return a.keywords.filter((k) => tags.has(k))
}

const shortName = (id: Stat) => {
  const i = unitStats.findIndex((k) => k === id)
  return i >= 0
    ? l(['M', 'E', 'Sv', 'PV', 'Cd', 'CO'][i], ['M', 'T', 'Sv', 'W', 'Ld', 'OC'][i])
    : id
}
export function StatGuide({ a, update }: BookProps) {
  const list = bookStatistics(a.rules)
  const available = [...unitStats, ...equipmentStats].filter((id) => !list.some((v) => v.id === id))
  const edit = (f: (items: StatDefinition[]) => void) =>
    update((x) => {
      const items = bookStatistics(x.rules)
      f(items)
      x.rules.statistics = items
    })
  return (
    <details className="stat-guide">
      <summary>
        {l('Référentiel des statistiques', 'Statistic reference')} · {list.length}
      </summary>
      {!list.length && (
        <p>
          {l(
            'Aucune statistique sélectionnée. Ajoutez celles à afficher sur vos fiches.',
            'No statistics selected. Add the ones to display on your sheets.',
          )}
        </p>
      )}
      {available.length > 0 && (
        <select
          aria-label={l('Ajouter une statistique', 'Add statistic')}
          value=""
          onChange={(e) => {
            const id = available.find((v) => v === e.target.value)
            if (id) edit((items) => items.push({ id }))
          }}
        >
          <option value="" disabled>
            {l('Ajouter une statistique…', 'Add a statistic…')}
          </option>
          {[unitStats, equipmentStats].map((group, i) => (
            <optgroup key={i} label={i ? l('Équipement', 'Equipment') : l('Unité', 'Unit')}>
              {group
                .filter((id) => available.includes(id))
                .map((id) => (
                  <option key={id} value={id}>
                    {w(id)} · {id}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      )}
      {list.length > 0 && (
        <small>
          {l(
            'Les valeurs initiales concernent les nouveaux profils. Retirer une statistique masque sa référence et conserve les valeurs des fiches et les règles de jeu.',
            'Defaults apply to new profiles. Removing a reference preserves existing values and gameplay rules.',
          )}
        </small>
      )}
      {list.map(({ id, label, short, initial }, i) => {
        const [min, max, base] = statRange(id)
        function patch(v: Partial<StatDefinition>) {
          edit((items) => Object.assign(items[i], v))
        }
        function move(j: number) {
          edit((items) => {
            const [item] = items.splice(i, 1)
            items.splice(j, 0, item)
          })
        }
        return (
          <details key={id} open>
            <summary>
              {label || w(id)} · {id}
            </summary>
            <div className="as-row">
              <button disabled={i === 0} onClick={() => move(i - 1)}>
                {l('Monter', 'Move up')}
              </button>
              <button disabled={i === list.length - 1} onClick={() => move(i + 1)}>
                {l('Descendre', 'Move down')}
              </button>
              <button onClick={() => edit((items) => items.splice(i, 1))}>
                {l('Retirer la statistique', 'Remove statistic')}
              </button>
            </div>
            <div className="as-grid">
              <Text
                name={l('Libellé', 'Label')}
                max={32}
                empty
                value={label ?? w(id).replace(/ X\+?$/, '')}
                on={(v) => patch({ label: v || undefined })}
              />
              <Text
                name={l('Abréviation', 'Abbreviation')}
                max={8}
                empty
                value={short ?? shortName(id)}
                on={(v) => patch({ short: v || undefined })}
              />
              <Num
                name={l('Valeur initiale', 'Default value')}
                min={min}
                max={max}
                value={initial ?? base}
                on={(initial) => patch({ initial })}
              />
            </div>
            <Text
              name={l('Précision du livre de règles', 'Rule Book note')}
              value={a.rules.statNotes?.[id] ?? ''}
              max={400}
              empty
              on={(note) =>
                update((x) => {
                  const notes = (x.rules.statNotes ??= {})
                  if (note) notes[id] = note
                  else delete notes[id]
                })
              }
            />
            {definition(id)}
            {links(
              (a.rules.language?.rules ?? [])
                .filter(
                  (r) =>
                    r.key === id || [...r.conditions, ...r.except].flat().some((c) => c.key === id),
                )
                .map((r) => ({
                  name: r.name,
                  text: summary(r),
                  enabled: r.enabled,
                  stat: [id],
                  tag: r.who,
                })),
            )}
          </details>
        )
      })}
    </details>
  )
}
function StatInfo({ a, id, p }: { a: Astra; id: Stat; p: AstraProfile }) {
  const rows = [
    ...references(a, p),
    ...Array.from(new Set(p.gear.map((g) => g.keyword))).flatMap((tag) =>
      tag && !p.tags.includes(tag) ? references(a, p, tag) : [],
    ),
  ]
  return (
    <div className="unit-info">
      <small>
        {templateLabel(a.rules.name)} · {id}
      </small>
      <b>{bookStatistics(a.rules).find((v) => v.id === id)?.label || w(id)}</b>
      {definition(id)}
      {a.rules.statNotes?.[id] && <p>{a.rules.statNotes[id]}</p>}
      {links(rows.filter((r) => r.stat.includes(id)))}
    </div>
  )
}

export function ArmyContents({
  a,
  p,
  pick,
}: {
  a: Astra
  p: AstraProfile
  pick: (id: string) => void
}) {
  const [filter, set] = useState('')
  const units = a.army.profiles.filter((q) => q.role === 'figure')
  return (
    <details className="army-contents" open>
      <summary>
        {l('Sommaire', 'Contents')} · {units.length} {l('unités', 'units')}
      </summary>
      <input
        type="search"
        aria-label={l('Rechercher une unité', 'Find a unit')}
        placeholder={l('Unité, collection ou équipement…', 'Unit, collection or equipment…')}
        value={filter}
        onChange={(e) => set(e.target.value)}
      />
      <div className="unit-list">
        {units
          .filter((q) =>
            [q.name, q.folder, ...q.gear.map((v) => v.name)].some((s) =>
              templateLabel(s).toLowerCase().includes(filter.toLowerCase()),
            ),
          )
          .map((q) => (
            <button
              key={q.id}
              aria-pressed={q.id === p.id}
              onClick={() => {
                pick(q.id)
                requestAnimationFrame(() =>
                  document.getElementById('army-sheet')?.scrollIntoView({ block: 'start' }),
                )
              }}
            >
              <b>{templateLabel(q.name)}</b>
              <span>{q.points ?? 0} pts</span>
              <small>
                {q.members ?? 1} × · {templateLabel(q.folder)} ·{' '}
                {q.gear.map((g) => templateLabel(g.name)).join(', ')}
              </small>
            </button>
          ))}
      </div>
    </details>
  )
}

export function UnitStats({
  a,
  p,
  put,
}: {
  a: Astra
  p: AstraProfile
  put: (v: Partial<AstraProfile>) => void
}) {
  const [focus, set] = useState<Stat>()
  const stats = bookStatistics(a.rules).filter(
    (v): v is StatDefinition & { id: (typeof unitStats)[number] } =>
      unitStats.some((k) => k === v.id),
  )
  const tags = ruleTags(a)
  const abilities = references(a, p)
  const equipped = [
    ...new Set(
      p.gear.flatMap((g) => (g.keyword && !p.tags.includes(g.keyword) ? [g.keyword] : [])),
    ),
  ].flatMap((k) => references(a, p, k))
  return (
    <div className="unit-top">
      <section>
        <div className="unit-heading">
          <h3>{templateLabel(p.name)}</h3>
          <Num name="Points" max={99999} value={p.points ?? 0} on={(points) => put({ points })} />
        </div>
        <div className="unit-stats">
          {stats.map(({ id, label, short }) => {
            const [min, max, fallback] = statRange(id)
            return (
              <div key={id}>
                <button
                  title={w(id)}
                  aria-pressed={focus === id}
                  onClick={() => set(focus === id ? undefined : id)}
                >
                  {short || shortName(id)} <BookOpen size={13} aria-hidden />
                </button>
                <Num
                  name={label || w(id).replace(/ X\+?$/, '')}
                  min={min}
                  max={max}
                  value={
                    id === 'STA01'
                      ? p.speed
                      : id === 'STA04'
                        ? p.health
                        : (p.traits?.[id] ?? fallback)
                  }
                  on={(v) =>
                    put(
                      id === 'STA01'
                        ? { speed: v }
                        : id === 'STA04'
                          ? { health: v }
                          : { traits: { ...p.traits, [id]: v } },
                    )
                  }
                />
              </div>
            )
          })}
        </div>
        {!stats.length ? (
          <small>
            {l(
              'Sélectionnez les statistiques dans le livre de règles.',
              'Select statistics in the Rule Book.',
            )}
          </small>
        ) : focus && stats.some((v) => v.id === focus) ? (
          <StatInfo a={a} p={p} id={focus} />
        ) : (
          <small>
            {l(
              'Cliquez sur une abréviation pour consulter la règle.',
              'Select a heading to inspect its rule.',
            )}
          </small>
        )}
      </section>
      <section>
        <h4>
          {l('Aptitudes', 'Abilities')} · {templateLabel(a.rules.name)}
        </h4>
        {tags.length > 0 && (
          <div className="as-row">
            {tags.map((t) => (
              <button
                key={t}
                aria-pressed={p.tags.includes(t)}
                onClick={() =>
                  put({ tags: p.tags.includes(t) ? p.tags.filter((v) => v !== t) : [...p.tags, t] })
                }
              >
                {t}
              </button>
            ))}
          </div>
        )}
        {links(abilities)}
        {equipped.length > 0 && (
          <>
            <small>{l('Accordées par l’équipement', 'Granted by equipment')}</small>
            {links(equipped)}
          </>
        )}
        {Object.keys(p.traits ?? {})
          .filter((k) => !k.startsWith('STA'))
          .map((k) => (
            <details key={k}>
              <summary>{w(k)}</summary>
              {definition(k)}
            </details>
          ))}
        {!abilities.length && !equipped.length && (
          <p>
            {l(
              'Dans le livre de règles, ciblez un mot-clé puis attribuez-le à cette unité.',
              'Target a keyword in the Rule Book, then assign it to this unit.',
            )}
          </p>
        )}
      </section>
    </div>
  )
}

// Older books keep equipment only on profiles. Include those items without mutating the draft.
function inventory(a: Astra) {
  const entries = new Map<string, { item: AstraGear; id?: string; users: AstraProfile[] }>()
  for (const { item, id } of a.army.arsenal ?? [])
    entries.set(builder.equipmentKey(item), { id, item, users: [] })
  for (const p of a.army.profiles) {
    if (p.role !== 'figure') continue
    for (const item of p.gear) {
      const key = builder.equipmentKey(item)
      const entry = entries.get(key)
      if (!entry) entries.set(key, { item, users: [p] })
      else if (!entry.users.includes(p)) entry.users.push(p)
    }
  }
  return [...entries.values()]
}
export function Arsenal({ a, p, update, items }: ProfileProps & { items: AstraGear[] }) {
  const all = inventory(a)
  return (
    <details className="army-inventory">
      <summary>
        {l('Arsenal de l’armée', 'Army arsenal')} · {all.length}
      </summary>
      <p>
        {l(
          'Les réserves restent dans le livre, même sans porteur.',
          'Reserve items stay in the book even without a bearer.',
        )}
      </p>
      <select
        aria-label={l('Importer dans l’arsenal', 'Import into arsenal')}
        value=""
        onChange={(e) => {
          const item = items[Number(e.target.value)]
          if (item) update((x) => builder.stock(x, item))
        }}
      >
        <option value="" disabled>
          {l('Importer depuis le catalogue…', 'Import from catalog…')}
        </option>
        {items.map((g, i) => (
          <option key={i} value={i}>
            {g.name}
          </option>
        ))}
      </select>
      {all.map(({ item: g, users, id }) => {
        const k = builder.equipmentKey(g)
        const used = a.army.profiles.some((q) =>
          q.wargear?.some((o) => id && o.choices.includes(id)),
        )
        return (
          <div className="as-row" key={k}>
            <b>{templateLabel(g.name)}</b>
            <small>
              {g.keyword} · {g.dice}d{g.sides} · {g.range} / {g.damage}
            </small>
            <span>
              {users.map((u) => templateLabel(u.name)).join(', ') || l('Réserve', 'Reserve')}
            </span>
            {p.role === 'figure' && (
              <button
                disabled={p.gear.length >= 8}
                onClick={() =>
                  update((x) => {
                    builder.stock(x, g)
                    x.army.profiles.find((q) => q.id === p.id)!.gear.push(structuredClone(g))
                  })
                }
              >
                {l('Équiper', 'Equip')} · {templateLabel(p.name)}
              </button>
            )}
            {id && !users.length && (
              <button
                disabled={used}
                onClick={() =>
                  update((x) => {
                    x.army.arsenal = x.army.arsenal?.filter((o) => o.id !== id)
                  })
                }
              >
                {l('Retirer', 'Remove')}
              </button>
            )}
          </div>
        )
      })}
    </details>
  )
}
export function GearRules({
  a,
  p,
  v,
  gear,
}: {
  a: Astra
  p: AstraProfile
  v: AstraGear
  gear: (v: Partial<AstraGear>) => void
}) {
  const [focus, set] = useState<Stat>()
  return (
    <div>
      <label>
        {l('Règle du porteur', 'Bearer rule')} · {templateLabel(a.rules.name)}
        <select
          value={v.keyword ?? ''}
          onChange={(e) => gear({ keyword: e.target.value || undefined })}
        >
          <option value="">{l('Aucun mot-clé', 'No keyword')}</option>
          {[...new Set([...ruleTags(a), ...(v.keyword ? [v.keyword] : [])])].map((t) => (
            <option key={t} value={t}>
              {t} ·{' '}
              {references(a, p, t)
                .map((r) => r.name)
                .join(', ') || l('Sans règle', 'No rule')}
            </option>
          ))}
        </select>
      </label>
      {v.keyword && links(references(a, p, v.keyword))}
      <div className="as-row">
        {bookStatistics(a.rules)
          .filter((v) => equipmentStats.some((k) => k === v.id))
          .map(({ id, label, short }) => (
            <button
              key={id}
              aria-pressed={focus === id}
              onClick={() => set(focus === id ? undefined : id)}
            >
              {short ? short + ' · ' : ''}
              {label || w(id)} <BookOpen size={13} aria-hidden />
            </button>
          ))}
      </div>
      {focus && bookStatistics(a.rules).some((v) => v.id === focus) && (
        <StatInfo a={a} p={p} id={focus} />
      )}
      {Object.keys(v.traits ?? {}).map((k) => (
        <details key={k}>
          <summary>{w(k)}</summary>
          {definition(k)}
        </details>
      ))}
    </div>
  )
}

export function Wargear({ a, p, update }: ProfileProps) {
  const all = inventory(a)
  return (
    <section className="wargear-options">
      <h4>{l('Options d’équipement', 'Wargear options')}</h4>
      <Num
        name={l('Personnages dans l’unité', 'Models in unit')}
        min={1}
        max={a.army.maxMembers}
        value={p.members ?? 1}
        on={(n) =>
          update((x) => {
            x.army.profiles.find((q) => q.id === p.id)!.members = n
          })
        }
      />
      <small>
        {l('Maximum défini dans Formation et cohésion', 'Maximum set in Formation and cohesion')} ·{' '}
        {a.army.maxMembers}
      </small>
      <p>
        {l(
          'Sélectionnez les remplacements autorisés pour chaque emplacement. Échanger modifie le profil de toute l’unité.',
          'Choose allowed replacements per slot. Swapping changes the profile for the whole unit.',
        )}
      </p>
      {p.gear.map((g, slot) => {
        const choices = p.wargear?.find((o) => o.slot === slot)?.choices ?? []
        return (
          <details key={slot}>
            <summary>
              {slot + 1} · {templateLabel(g.name)} →{' '}
              {choices
                .map((id) => templateLabel(a.army.arsenal!.find((e) => e.id === id)!.item.name))
                .join(', ') || l('Fixe', 'Fixed')}
            </summary>
            {all
              .filter(({ item }) => builder.equipmentKey(g) !== builder.equipmentKey(item))
              .map(({ item: v, id }) => {
                const k = builder.equipmentKey(v)
                const allowed = !!id && choices.includes(id)
                return (
                  <div key={k} className="as-row">
                    <button
                      aria-pressed={allowed}
                      onClick={() =>
                        update((x) =>
                          builder.toggleAlternative(
                            x,
                            x.army.profiles.find((q) => q.id === p.id)!,
                            slot,
                            v,
                          ),
                        )
                      }
                    >
                      {templateLabel(v.name)} · {v.range} / {v.damage}
                    </button>
                    {allowed && (
                      <button
                        onClick={() =>
                          update((x) =>
                            builder.swapEquipment(
                              x,
                              x.army.profiles.find((q) => q.id === p.id)!,
                              slot,
                              id!,
                            ),
                          )
                        }
                      >
                        {l('Échanger', 'Swap')}
                      </button>
                    )}
                  </div>
                )
              })}
          </details>
        )
      })}
    </section>
  )
}
