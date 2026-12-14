import { translate } from './i18n'
import { useState, useRef, useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import {
  Workflow,
  UsersRound,
  Boxes,
  Waypoints,
  Sparkles,
  MessageSquare,
  Layers,
  Shapes,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Copy,
  Undo2,
  Redo2,
  X,
  BookOpen,
  Check,
  Grip,
  Flag,
} from 'lucide-react'
import { useEditor } from '@tableverse/editor'
import { uid } from '@tableverse/shared'
import {
  type GameDefinition,
  type Skill,
  type Story,
  type Test,
  type Reward,
  type Workshop,
  type Law,
  type Card,
  type CardPower,
  type Stage,
  type Variant,
  type Combo,
  type SpecialCard,
  mechanicOptions as permitted,
  workshop,
  initialTest,
  initialReward,
  initialLaw,
  defaultStage,
  phaseActions,
  moments,
  operations,
  metrics,
  signs,
  where,
  cardPowers,
  comboKinds,
  skillTypes,
  units,
  galePowers,
  galeSymbols,
  galeFace,
  pokerNames,
} from '@tableverse/game-schema'
import { NumberBox } from './controls'
import { Knobs } from './VariantRules'
import './mechanics.css'

type Mutation = (d: GameDefinition) => void
const edit = (fn: Mutation) => useEditor.getState().edit('Mécaniques', fn)
const change = (fn: (w: Workshop) => void) => edit((d) => fn((d.settings.workshop ??= workshop())))
const tune = (fn: (v: Variant) => void) =>
  edit((d) => fn((d.settings.variant ??= { values: {}, guide: '', rules: [] })))
const series = (n: number) => Array.from({ length: n }, (_, i) => i)
function swap<T>(list: T[], i: number, k: number) {
  const t = list[i]
  list[i] = list[k]
  list[k] = t
}
function Field({
  name,
  value,
  set,
  max = 48,
  large = false,
  optional = false,
}: {
  name: string
  value: string
  set: (s: string) => void
  max?: number
  large?: boolean
  optional?: boolean
}) {
  const props = {
    'aria-label': name,
    maxLength: max,
    defaultValue: value,
    onBlur: (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const x = e.target.value.trim()
      if (x || optional) set(x)
      else e.target.value = value
    },
  }
  return (
    <label>
      {name}
      {large ? (
        <textarea key={value} rows={3} {...props} />
      ) : (
        <input
          key={value}
          {...props}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
          }}
        />
      )}
    </label>
  )
}
function Num({
  name,
  value,
  set,
  min = 0,
  max = 99,
}: {
  name: string
  value: number
  set: (n: number) => void
  min?: number
  max?: number
}) {
  return (
    <label>
      {name}
      <NumberBox
        label={name}
        min={min}
        max={max}
        step={1}
        value={value}
        onChange={(n) => set(Math.round(n))}
      />
    </label>
  )
}
function Pick<K extends string>({
  name,
  value,
  choices,
  customNames = false,
  set,
}: {
  name: string
  value: K
  choices: Partial<Record<K, string>>
  customNames?: boolean
  set: (v: K) => void
}) {
  return (
    <label>
      {name}
      <select aria-label={name} value={value} onChange={(e) => set(e.target.value as K)}>
        {Object.entries(choices).map(([k, v]) => (
          <option value={k} key={k}>
            {customNames && k !== '' ? String(v) : translate(String(v))}
          </option>
        ))}
      </select>
    </label>
  )
}
function Toggle({
  label,
  value,
  set,
}: {
  label: string
  value: boolean
  set: (v: boolean) => void
}) {
  return (
    <label className="mk-check">
      <input type="checkbox" checked={value} onChange={(e) => set(e.target.checked)} />
      {label}
    </label>
  )
}
function Tool({
  label,
  run,
  disabled,
  children,
}: {
  label: string
  run: () => void
  disabled?: boolean
  children: ReactNode
}) {
  return (
    <button
      type="button"
      className="mk-icon"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={run}
    >
      {children}
    </button>
  )
}
function Remove({
  run,
  label = 'Supprimer',
  disabled,
}: {
  run: () => void
  label?: string
  disabled?: boolean
}) {
  return (
    <Tool label={label} disabled={disabled} run={run}>
      <Trash2 />
    </Tool>
  )
}
function Sort({ i, n, set }: { i: number; n: number; set: (k: number) => void }) {
  return (
    <>
      <Tool label={translate('Monter')} disabled={i === 0} run={() => set(i - 1)}>
        <ArrowUp />
      </Tool>
      <Tool label={translate('Descendre')} disabled={i === n - 1} run={() => set(i + 1)}>
        <ArrowDown />
      </Tool>
    </>
  )
}
function Add({
  children,
  run,
  disabled,
}: {
  children: ReactNode
  run: () => void
  disabled?: boolean
}) {
  return (
    <button className="mk-add" type="button" onClick={run} disabled={disabled}>
      <Plus />
      {children}
    </button>
  )
}
function Hint({ children }: { children: ReactNode }) {
  return (
    <div className="mk-hint">
      <BookOpen />
      {children}
    </div>
  )
}
function Rows({ children }: { children: ReactNode }) {
  return <div className="mk-row">{children}</div>
}
function filtered<T extends Record<string, string>>(r: T, keys: string[]) {
  return Object.fromEntries(Object.entries(r).filter(([k]) => keys.includes(k))) as Partial<T>
}
function Tests({
  list,
  set,
  dialogue,
}: {
  list: Test[]
  set: (x: Test[]) => void
  dialogue?: boolean
}) {
  const d = useEditor((s) => s.doc)
  const stats = permitted(d).stats.filter((k) => !dialogue || !['cell', 'roll'].includes(k))
  return (
    <>
      {list.map((t, i) => {
        const patch = (p: Partial<Test>) => set(list.map((v, k) => (k === i ? { ...v, ...p } : v)))
        return (
          <Rows key={i}>
            <Pick
              name={translate('Critère')}
              choices={filtered(metrics, stats)}
              value={t.stat}
              set={(stat) => patch({ stat })}
            />
            <Pick
              name={translate('Comparaison')}
              choices={signs}
              value={t.op}
              set={(op) => patch({ op })}
            />
            <Num
              name={translate('Seuil')}
              min={-9999}
              max={9999}
              value={t.value}
              set={(value) => patch({ value })}
            />
            <Remove
              label={translate('Retirer la condition')}
              run={() => set(list.filter((_, k) => k !== i))}
            />
          </Rows>
        )
      })}
      <Add
        disabled={list.length >= (dialogue ? 4 : 6)}
        run={() => set([...list, { ...initialTest }])}
      >
        {translate('Ajouter une condition')}
      </Add>
    </>
  )
}
function Effect({
  r,
  set,
  children,
}: {
  r: Reward
  set: (x: Reward) => void
  children?: ReactNode
}) {
  const d = useEditor((s) => s.doc)
  const terminal = r.kind === 'win' || r.kind === 'defeat'
  return (
    <Rows>
      <Pick
        name={translate('Conséquence')}
        choices={filtered(operations, permitted(d).effects)}
        value={r.kind}
        set={(kind) => set({ kind, target: 'self', amount: 1 })}
      />
      {r.kind !== 'reverse' && (
        <Pick
          name={translate('Pour')}
          choices={terminal ? filtered(where, ['self', 'opponent']) : where}
          value={r.target}
          set={(target) => set({ ...r, target })}
        />
      )}
      {!terminal && r.kind !== 'reverse' && (
        <Num
          name={translate('Quantité')}
          min={r.kind === 'draw' ? 1 : -100}
          max={100}
          value={r.amount}
          set={(amount) => set({ ...r, amount })}
        />
      )}
      {children}
    </Rows>
  )
}
const describe = (r: Reward) =>
  operations[r.kind] +
  (r.kind === 'reverse'
    ? ''
    : (['win', 'defeat'].includes(r.kind) ? '' : ' (' + r.amount + ')') + ' · ' + where[r.target])
function Laws({ w }: { w: Workshop }) {
  const d = useEditor((s) => s.doc),
    allowed = permitted(d)
  const [current, select] = useState(0)
  const i = Math.min(current, Math.max(w.laws.length - 1, 0)),
    r = w.laws[i]
  const add = (law: Law) => {
    change((m) => m.laws.push(structuredClone(law)))
    select(w.laws.length)
  }
  const update = (fn: (x: Law) => void) => change((m) => fn(m.laws[i]))
  const patch = (p: Partial<Law>) => update((x) => Object.assign(x, p))
  return (
    <>
      <Hint>
        {translate(
          'Les règles se lisent de haut en bas après un coup valide. La première victoire ou défaite met fin à la partie. Une fin prévue par le modèle reste prioritaire.',
        )}
      </Hint>
      <div className="mk-list">
        {w.laws.map((x, k) => (
          <button key={k} aria-pressed={k === i} onClick={() => select(k)}>
            {k + 1} · {x.name}
          </button>
        ))}
        <Add
          disabled={w.laws.length >= 24}
          run={() =>
            add({
              ...initialLaw,
              name: 'Règle ' + (w.laws.length + 1),
              tests: [],
              then: [initialReward],
            })
          }
        >
          {translate('Nouvelle règle')}
        </Add>
      </div>
      {!r ? (
        <div className="mk-empty">
          <Flag />
          <h3>{translate('Choisissez un point de départ')}</h3>
          <p>{translate('Ces exemples deviennent des règles modifiables.')}</p>
          <Add run={() => add(initialLaw)}>{translate('Gagner à 10 points')}</Add>
          <Add
            run={() =>
              add({
                ...initialLaw,
                name: 'Dernier tour',
                on: 'end',
                tests: [
                  { stat: 'turn', op: '>', value: 12 },
                  { stat: 'points', op: '<', value: 5 },
                ],
                then: [{ ...initialReward, kind: 'defeat' }],
              })
            }
          >
            {translate('Perdre après 12 tours sous 5 points')}
          </Add>
          {allowed.events.includes('play') && (
            <Add
              run={() =>
                add({
                  ...initialLaw,
                  name: 'Prime de carte',
                  on: 'play',
                  tests: [],
                  then: [initialReward, { ...initialReward, kind: 'xp' }],
                })
              }
            >
              {translate('Récompenser une carte jouée')}
            </Add>
          )}
        </div>
      ) : (
        <>
          <Rows>
            <Field
              name={translate('Nom de la règle')}
              value={r.name}
              set={(name) => patch({ name })}
            />
            <Sort
              i={i}
              n={w.laws.length}
              set={(k) => {
                change((m) => swap(m.laws, i, k))
                select(k)
              }}
            />
            <Tool label={translate('Dupliquer')} disabled={w.laws.length >= 24} run={() => add(r)}>
              <Copy />
            </Tool>
            <Remove
              label={translate('Supprimer la règle')}
              run={() => change((m) => m.laws.splice(i, 1))}
            />
          </Rows>
          <section className="mk-block">
            <h3>
              <b>1</b> {translate('Quand')}
            </h3>
            <Rows>
              <Pick
                name={translate('Événement')}
                value={r.on}
                choices={filtered(moments, allowed.events)}
                set={(on) => patch({ on, card: '' })}
              />
              {r.on === 'play' && (
                <Field
                  name={
                    d.settings.edition === 'gale'
                      ? translate('Symbole ou nom avec couleur · vide pour tous')
                      : translate('Nom exact de carte · vide pour toutes')
                  }
                  optional
                  max={70}
                  value={r.card}
                  set={(card) => patch({ card })}
                />
              )}
            </Rows>
            <Toggle
              label={translate('Une seule fois par joueur')}
              value={r.once}
              set={(once) => patch({ once })}
            />
          </section>
          <section className="mk-block">
            <h3>
              <b>2</b> {translate('Si')}
            </h3>
            {r.tests.length > 1 && (
              <Pick
                name={translate('Conditions à remplir')}
                choices={{ all: 'Toutes', any: 'Au moins une' }}
                value={r.mode}
                set={(mode) => patch({ mode })}
              />
            )}
            <Tests list={r.tests} set={(tests) => patch({ tests })} />
          </section>
          <section className="mk-block">
            <h3>
              <b>3</b> {translate('Alors')}
            </h3>
            {r.then.map((x, k) => (
              <Effect key={k} r={x} set={(v) => update((l) => (l.then[k] = v))}>
                <Remove
                  label={translate('Retirer la conséquence')}
                  disabled={r.then.length === 1}
                  run={() => update((l) => l.then.splice(k, 1))}
                />
              </Effect>
            ))}
            <Add
              disabled={r.then.length === 6}
              run={() => update((l) => l.then.push({ ...initialReward }))}
            >
              {translate('Ajouter une conséquence')}
            </Add>
          </section>
          <div className="mk-recap">
            <strong>
              {moments[r.on]} {r.card}
            </strong>
            {r.tests.length > 0 && (
              <span>
                {r.tests
                  .map((t) => metrics[t.stat] + ' ' + signs[t.op] + ' ' + t.value)
                  .join(r.mode === 'all' ? ' et ' : ' ou ')}
              </span>
            )}
            <span>→ {r.then.map(describe).join(' puis ')}</span>
          </div>
        </>
      )}
    </>
  )
}
export function Pattern({ value, set }: { value: number[]; set: (v: number[]) => void }) {
  return (
    <div className="mk-pattern">
      <div className="mk-grid" aria-label={translate('Déplacements autorisés')}>
        {series(49).map((i) => (
          <button
            key={i}
            type="button"
            aria-label={'Décalage ' + ((i % 7) - 3) + ', ' + (Math.floor(i / 7) - 3)}
            aria-pressed={value.includes(i)}
            disabled={i === 24 || (value.length === 1 && value.includes(i))}
            onClick={() => set(value.includes(i) ? value.filter((k) => k !== i) : [...value, i])}
          >
            {i === 24 ? <Shapes /> : value.includes(i) ? '●' : ''}
          </button>
        ))}
      </div>
      <div className="mk-list">
        {Object.entries({
          Croix: [17, 23, 25, 31],
          Diagonales: [16, 18, 30, 32],
          Cavalier: [9, 11, 15, 19, 29, 33, 37, 39],
          Voisinage: [16, 17, 18, 23, 25, 30, 31, 32],
        }).map(([k, x]) => (
          <button key={k} type="button" onClick={() => set(x)}>
            {translate(k)}
          </button>
        ))}
      </div>
    </div>
  )
}
function Pieces({ d }: { d: GameDefinition }) {
  const piece = d.settings.variant?.piece
  const figures = d.entities.filter((e) => e.components.Unit)
  const [id, select] = useState(figures[0]?.id)
  const entity = figures.find((x) => x.id === id) ?? figures[0]
  const chess = d.settings.edition === 'chess'
  if (chess)
    return (
      <>
        <Hint>
          {translate(
            'La nouvelle pièce remplace un type de pièce des deux camps. Tracez ses sauts du côté des blancs. Les noirs jouent avec le motif retourné.',
          )}
        </Hint>
        {!piece ? (
          <Add
            run={() =>
              tune(
                (v) =>
                  (v.piece = {
                    name: 'Éclaireur',
                    replace: '2',
                    pattern: [9, 11, 23, 25, 31],
                    capture: 'same',
                  }),
              )
            }
          >
            {translate('Inventer une pièce')}
          </Add>
        ) : (
          <>
            <Rows>
              <Field
                name={translate('Nom de la pièce')}
                value={piece.name}
                set={(name) => tune((v) => (v.piece!.name = name))}
              />
              <Pick
                name={translate('Remplace')}
                value={piece.replace}
                choices={{ 2: 'Cavalier', 3: 'Fou', 4: 'Tour', 5: 'Dame' }}
                set={(replace) => tune((v) => (v.piece!.replace = replace))}
              />
              <Pick
                name={translate('Prises')}
                value={piece.capture}
                choices={{
                  same: 'Comme le mouvement',
                  orthogonal: 'En croix · 1 case',
                  diagonal: 'En diagonale · 1 case',
                  none: 'Aucune',
                }}
                set={(capture) => tune((v) => (v.piece!.capture = capture))}
              />
            </Rows>
            <Pattern
              value={piece.pattern}
              set={(pattern) => tune((v) => (v.piece!.pattern = pattern))}
            />
            <button className="mk-link" onClick={() => tune((v) => delete v.piece)}>
              {translate('Revenir aux pièces classiques')}
            </button>
          </>
        )}
      </>
    )
  const template = d.settings.edition
  const names =
    d.settings.campaign?.roster.map((r) => r.name) ??
    (template === 'armada' || template === 'basalt' || template === 'courier'
      ? units[template]
      : undefined)
  if (names) {
    const role = Number(id ?? 0)
    const pattern = d.settings.variant?.movement?.find((x) => x.role === role)?.pattern
    const save = (pattern?: number[]) =>
      tune((v) => {
        v.movement = (v.movement ?? []).filter((t) => t.role !== role)
        if (pattern) v.movement.push({ role, pattern })
      })
    return (
      <>
        <Hint>
          {translate(
            'Le motif remplace le déplacement normal de cette figurine pour tous les camps. Chaque saut doit arriver sur une case libre et accessible.',
          )}
        </Hint>
        <Pick
          name={translate('Figurine')}
          value={String(role)}
          customNames={!!d.settings.campaign}
          choices={Object.fromEntries(names.map((n, i) => [i, n]))}
          set={select}
        />
        <Toggle
          label={translate('Déplacements dessinés')}
          value={!!pattern}
          set={(on) => save(on ? [17, 23, 25, 31] : undefined)}
        />
        {pattern && <Pattern value={pattern} set={save} />}
      </>
    )
  }
  if (!entity)
    return (
      <Hint>
        {translate(
          'Ajoutez une figurine au plateau puis choisissez « Unité » dans sa rubrique Escarmouche pour dessiner ses déplacements.',
        )}
      </Hint>
    )
  const value = entity.components.Unit!.pattern
  const set = (pattern?: number[]) =>
    edit((d) => {
      const u = d.entities.find((e) => e.id === entity.id)!.components.Unit!
      if (pattern) u.pattern = pattern
      else delete u.pattern
    })
  return (
    <>
      <Hint>
        {translate(
          'Le centre représente la figurine. Chaque case activée autorise un saut direct si la destination est libre. Le haut correspond au haut du plateau.',
        )}
      </Hint>
      <Pick
        name={translate('Figurine')}
        value={entity.id}
        customNames
        choices={Object.fromEntries(figures.map((e) => [e.id, e.name]))}
        set={select}
      />
      <Toggle
        label={translate('Déplacements dessinés')}
        value={!!value}
        set={(on) => set(on ? [17, 23, 25, 31] : undefined)}
      />
      {value && <Pattern value={value} set={set} />}
    </>
  )
}
function Phases({ d, w }: { d: GameDefinition; w: Workshop }) {
  const phases = d.settings.phases ?? ['Action']
  function update(fn: (labels: string[], steps: Stage[]) => void) {
    edit((doc) => {
      const a = doc.settings,
        book = (a.workshop ??= workshop())
      a.turns = true
      a.phases ??= ['Action']
      if (!book.steps.length) book.steps = a.phases.map(defaultStage)
      fn(a.phases, book.steps)
    })
  }
  return (
    <>
      <Hint>
        {translate(
          'Un tour suit ces étapes dans l’ordre. « Obligatoire » impose de passer à l’étape suivante avant de terminer le tour. Une limite de 0 laisse le nombre d’actions libre.',
        )}
      </Hint>
      {!w.steps.length && (
        <Add run={() => update(() => {})}>{translate('Organiser les phases de ce projet')}</Add>
      )}
      {w.steps.map((step, i) => {
        const patch = (p: Partial<Stage>) => update((_, steps) => Object.assign(steps[i], p))
        return (
          <section className="mk-block" key={i}>
            <Rows>
              <Field
                name={'Phase ' + (i + 1)}
                max={70}
                value={phases[i]}
                set={(v) => update((a) => (a[i] = v))}
              />
              <Num
                name={translate('Limite d’actions')}
                max={50}
                value={step.limit}
                set={(limit) => patch({ limit })}
              />
              <Sort
                i={i}
                n={phases.length}
                set={(k) =>
                  update((labels, steps) => {
                    swap(labels, i, k)
                    swap(steps, i, k)
                  })
                }
              />
              <Remove
                disabled={phases.length === 1}
                run={() =>
                  update((labels, steps) => {
                    labels.splice(i, 1)
                    steps.splice(i, 1)
                  })
                }
              />
            </Rows>
            <div className="mk-list">
              {Object.entries(phaseActions).map(([key, name]) => {
                const k = key as Stage['allow'][number],
                  on = step.allow.includes(k)
                return (
                  <button
                    key={k}
                    aria-pressed={on}
                    onClick={() =>
                      patch({ allow: on ? step.allow.filter((v) => v !== k) : [...step.allow, k] })
                    }
                  >
                    {translate(name)}
                  </button>
                )
              })}
            </div>
            {i < phases.length - 1 && (
              <Toggle
                label={translate('Étape obligatoire')}
                value={step.required}
                set={(required) => patch({ required })}
              />
            )}
          </section>
        )
      })}
      <Add
        disabled={phases.length >= 20}
        run={() =>
          update((labels, steps) => {
            labels.push('Phase ' + (labels.length + 1))
            steps.push(defaultStage())
          })
        }
      >
        {translate('Ajouter une phase')}
      </Add>
      {!!w.steps.length && (
        <button className="mk-link" onClick={() => change((w) => (w.steps = []))}>
          {translate('Désactiver les restrictions')}
        </button>
      )}
    </>
  )
}

function Cards({ d, w }: { d: GameDefinition; w: Workshop }) {
  const [deckId, select] = useState(''),
    [slot, pick] = useState(0)
  const decks = d.entities.filter((e) => !!e.components.Deck)
  const deck = decks.find((e) => e.id === deckId) ?? decks[0]
  if (!deck)
    return (
      <Hint>
        {translate(
          'Placez un paquet sur le plateau depuis la bibliothèque d’objets pour créer des cartes et leurs réactions.',
        )}
      </Hint>
    )
  const cards = deck.components.Deck!.cards,
    i = Math.min(slot, Math.max(0, cards.length - 1)),
    card = cards[i]
  const mod = card?.ability
  function update(fn: (list: Card[]) => void) {
    edit((d) => {
      const w = (d.settings.workshop ??= workshop())
      const list = d.entities.find((e) => e.id === deck.id)!.components.Deck!.cards
      fn(list)
      if (list.some((c) => isReply(c))) w.react = true
    })
  }
  const patch = (p: Partial<Card>) => update((list) => Object.assign(list[i], p))
  function power(p: Partial<CardPower>) {
    patch({ ability: { kind: 'none', match: 'free', amount: 1, end: false, ...mod, ...p } })
  }
  return (
    <>
      <Hint>
        {translate(
          'Les pouvoirs s’ajoutent aux effets du paquet. Pour une réaction, choisissez une carte de défense puis activez les réponses hors tour.',
        )}
      </Hint>
      <Rows>
        <Pick
          name={translate('Paquet')}
          value={deck.id}
          customNames
          choices={Object.fromEntries(decks.map((e) => [e.id, e.name]))}
          set={(v) => {
            select(v)
            pick(0)
          }}
        />
        {card && (
          <Pick
            name={translate('Carte')}
            value={String(i)}
            customNames
            choices={Object.fromEntries(cards.map((c, k) => [k, k + 1 + ' · ' + c.name]))}
            set={(v) => pick(+v)}
          />
        )}
      </Rows>
      <Toggle
        label={translate('Réponses hors tour aux dégâts et pénalités')}
        value={w.react}
        set={(react) => change((w) => (w.react = react))}
      />
      <div className="mk-list">
        {(['penalty', 'counter', 'shield', 'retaliate'] as const).map((kind, k) => (
          <Add
            key={kind}
            disabled={cards.length >= 250}
            run={() => {
              update((list) =>
                list.push({
                  name: ['Rafale +2', 'Miroir ×2', 'Abri', 'Riposte'][k],
                  effect: 'none',
                  power: 0,
                  cost: 0,
                  ability: { kind, amount: [2, 2, 1, 3][k], match: 'free', end: false },
                }),
              )
              pick(cards.length)
            }}
          >
            {['Rafale +2', 'Miroir ×2', 'Abri', 'Riposte'][k]}
          </Add>
        ))}
      </div>
      {card && (
        <section className="mk-block">
          <Rows>
            <Field
              name={translate('Nom de carte')}
              max={70}
              value={card.name}
              set={(name) => patch({ name })}
            />
            <Pick
              name={translate('Pouvoir')}
              value={mod?.kind ?? 'none'}
              choices={cardPowers}
              set={(kind) => power({ kind })}
            />
            <Num
              name={translate('Coût')}
              value={card.cost}
              max={100}
              set={(cost) => patch({ cost })}
            />
          </Rows>
          <Rows>
            {mod && !['none', 'reverse', 'wild', 'shield'].includes(mod.kind) && (
              <Num
                name={mod.kind === 'counter' ? translate('Multiplicateur') : translate('Intensité')}
                min={1}
                max={20}
                value={mod.amount}
                set={(amount) => power({ amount })}
              />
            )}
            {!isReply(card) && (
              <Pick
                name={translate('Pose autorisée')}
                choices={{
                  free: 'Libre',
                  either: 'Famille ou valeur',
                  family: 'Même famille',
                  rank: 'Même valeur',
                }}
                value={mod?.match ?? 'free'}
                set={(match) => power({ match })}
              />
            )}
          </Rows>
          {!isReply(card) && (
            <>
              <Rows>
                <Field
                  name={translate('Famille')}
                  max={70}
                  optional
                  value={card.family ?? ''}
                  set={(family) => patch({ family: family || undefined })}
                />
                <Field
                  name={translate('Valeur')}
                  max={70}
                  optional
                  value={card.rank ?? ''}
                  set={(rank) => patch({ rank: rank || undefined })}
                />
              </Rows>
              <Toggle
                label={translate('Finir le tour après la pose')}
                value={!!mod?.end}
                set={(end) => power({ end })}
              />
            </>
          )}
          <div className="mk-recap">
            {card.name} ·{' '}
            {mod ? translate(cardPowers[mod.kind]) : translate('Sans pouvoir supplémentaire')}{' '}
            {mod?.kind === 'counter' ? '× ' + mod.amount : ''}
            {isReply(card) && (
              <span>
                {w.react
                  ? translate(
                      'Jouable uniquement en réponse à une pénalité ou une attaque de carte.',
                    )
                  : translate('Réactions désactivées. Cette carte ne sera pas jouable.')}
              </span>
            )}
          </div>
          {mod && (
            <button className="mk-link" onClick={() => update((list) => delete list[i].ability)}>
              {translate('Retirer le pouvoir')}
            </button>
          )}
        </section>
      )}
    </>
  )
}
export function isReply(c: Card) {
  return !!c.ability && ['counter', 'shield', 'retaliate'].includes(c.ability.kind)
}
function Weather({ d }: { d: GameDefinition }) {
  const v = d.settings.variant,
    values = v?.values ?? {},
    specials = v?.specials ?? []
  const [slot, pick] = useState(0)
  const current = specials.find((c) => c.slot === slot)
  const card = galeFace(slot < 6 ? slot * 2 : slot + 6, v)
  const update = (p: Partial<SpecialCard>) =>
    tune((v) => {
      const rows = (v.specials ??= [])
      const old = rows.find((x) => x.slot === slot)
      if (old) Object.assign(old, p)
      else
        rows.push({
          slot,
          name: card.symbol,
          amount: card.amount,
          kind: (
            [
              'plain',
              'plain',
              'plain',
              'plain',
              'plain',
              'penalty',
              'reverse',
              'skip',
              'shield',
              'again',
            ] as const
          )[slot],
          ...p,
        })
    })
  const set = (k: string, n: number) => tune((v) => (v.values[k] = n))
  return (
    <>
      <Hint>
        {translate(
          'Choisissez un symbole du paquet pour en faire une nouvelle carte spéciale dans les quatre couleurs. La Boussole neutre reste disponible.',
        )}
      </Hint>
      <Rows>
        <Num
          name={translate('Cartes par rafale')}
          min={1}
          max={12}
          value={values.burden ?? 2}
          set={(v) => set('burden', v)}
        />
        <Num
          name={translate('Multiplicateur du renvoi')}
          min={1}
          max={4}
          value={values.multiplier ?? 1}
          set={(v) => set('multiplier', v)}
        />
      </Rows>
      <Toggle
        label={translate('Inverser le sens au renvoi')}
        value={values.flip !== 0}
        set={(v) => set('flip', +v)}
      />
      <div className="mk-recap">
        <strong>
          {values.reflect === 0
            ? translate('Abri annule la pénalité')
            : 'Abri renvoie ' + (values.multiplier ?? 1) + ' fois le cumul'}
        </strong>
        <span>
          {translate('Pour deux cartes +')}
          {values.burden ?? 2} →{' '}
          {values.reflect === 0
            ? 'rejouez'
            : '+' + 2 * (values.burden ?? 2) * (values.multiplier ?? 1)}{' '}
          {translate('· plafond de 250 cartes, dans la limite du paquet.')}
        </span>
      </div>
      <div className="mk-list">
        {galeSymbols.slice(0, 10).map((s, i) => (
          <button key={i} aria-pressed={slot === i} onClick={() => pick(i)}>
            {specials.find((c) => c.slot === i)?.name ?? (i === 5 ? '+' + (values.burden ?? 2) : s)}
          </button>
        ))}
      </div>
      <section className="mk-block">
        <Rows>
          <Field
            name={translate('Nom de carte')}
            value={card.symbol}
            set={(name) => update({ name })}
          />
          <Pick
            name={translate('Pouvoir')}
            value={
              current?.kind ??
              (
                [
                  'plain',
                  'plain',
                  'plain',
                  'plain',
                  'plain',
                  'penalty',
                  'reverse',
                  'skip',
                  'shield',
                  'again',
                ] as const
              )[slot]
            }
            choices={galePowers}
            set={(kind) =>
              update({
                kind,
                name:
                  current?.name ??
                  (kind === 'penalty'
                    ? '+' + card.amount
                    : kind === 'plain'
                      ? galeSymbols[slot]
                      : galePowers[kind]),
              })
            }
          />
          {card.rank === 5 && (
            <Num
              name={translate('Cartes ajoutées')}
              min={1}
              max={12}
              value={card.amount}
              set={(amount) =>
                update({
                  amount,
                  name: current && !/^\+\d+$/.test(current.name) ? current.name : '+' + amount,
                })
              }
            />
          )}
        </Rows>
        {current && (
          <button
            className="mk-link"
            onClick={() => tune((v) => (v.specials = specials.filter((c) => c.slot !== slot)))}
          >
            {translate('Restaurer le symbole d’origine')}
          </button>
        )}
      </section>
    </>
  )
}
function Poker({ v }: { v?: Variant }) {
  const order = v?.ranking ?? series(9),
    combos = v?.combos ?? []
  return (
    <>
      <Hint>
        {translate(
          'La combinaison de plus grande priorité l’emporte. Les combinaisons classiques ont une priorité de 0 à 80. À égalité, la première combinaison est conservée.',
        )}
      </Hint>
      <div className="mk-ranking">
        {order.map((n, i) => (
          <div key={n}>
            <b>{10 * i}</b>
            <span>{translate(pokerNames[n])}</span>
            <Sort i={i} n={9} set={(k) => tune((v) => swap((v.ranking ??= series(9)), i, k))} />
          </div>
        ))}
      </div>
      {combos.map((c, i) => {
        const patch = (p: Partial<Combo>) => tune((v) => Object.assign(v.combos![i], p))
        return (
          <section className="mk-block" key={i}>
            <Rows>
              <Field
                name={translate('Combinaison')}
                value={c.name}
                set={(name) => patch({ name })}
              />
              <Num
                name={translate('Priorité')}
                max={100}
                value={c.priority}
                set={(priority) => patch({ priority })}
              />
              <Remove run={() => tune((v) => v.combos!.splice(i, 1))} />
            </Rows>
            <Rows>
              <Pick
                name={translate('Motif')}
                value={c.kind}
                choices={comboKinds}
                set={(kind) => patch({ kind, threshold: kind === 'sum' ? 40 : 2 })}
              />
              <Num
                name={c.kind === 'sum' ? translate('Somme · As = 14') : 'Minimum'}
                min={c.kind === 'sum' ? 11 : 1}
                max={
                  c.kind === 'sum'
                    ? 69
                    : c.kind === 'pairs'
                      ? 2
                      : ['rank', 'aces', 'distinct'].includes(c.kind)
                        ? 4
                        : 5
                }
                value={c.threshold}
                set={(threshold) => patch({ threshold })}
              />
            </Rows>
          </section>
        )
      })}
      <Add
        disabled={combos.length === 12}
        run={() =>
          tune((v) =>
            (v.combos ??= []).push({ name: 'Trois as', kind: 'aces', threshold: 3, priority: 55 }),
          )
        }
      >
        {translate('Nouvelle combinaison')}
      </Add>
    </>
  )
}
function Roles({ w }: { w: Workshop }) {
  return (
    <>
      <Hint>
        {translate(
          'Chaque joueur choisit sa classe une seule fois. Les ressources servent à utiliser des compétences. L’expérience permet d’apprendre de nouveaux talents.',
        )}
      </Hint>
      <Num
        name={translate('Expérience en fin de tour')}
        max={100}
        value={w.experience}
        set={(experience) => change((m) => (m.experience = experience))}
      />
      {w.roles.map((r, i) => (
        <section className="mk-block" key={r.id}>
          <Rows>
            <Field
              name={translate('Classe')}
              value={r.name}
              set={(name) => change((w) => (w.roles[i].name = name))}
            />
            <Num
              name={translate('Ressources de départ')}
              max={100}
              value={r.gold}
              set={(n) => change((w) => (w.roles[i].gold = n))}
            />
            <Num
              name={translate('Expérience initiale')}
              max={999}
              value={r.xp}
              set={(n) => change((w) => (w.roles[i].xp = n))}
            />
            <Remove
              label={translate('Supprimer la classe')}
              run={() =>
                change((w) => {
                  w.roles.splice(i, 1)
                  for (const s of w.skills) if (s.role === r.id) delete s.role
                })
              }
            />
          </Rows>
          <p>
            {w.skills
              .filter((s) => s.role === r.id)
              .map((s) => s.name)
              .join(' · ') || 'Accès aux talents communs'}
          </p>
        </section>
      ))}
      <Add
        disabled={w.roles.length === 12}
        run={() =>
          change((w) =>
            w.roles.push({ id: uid(), name: 'Classe ' + (w.roles.length + 1), gold: 3, xp: 1 }),
          )
        }
      >
        {translate('Ajouter une classe')}
      </Add>
    </>
  )
}
function Skills({ w, d }: { w: Workshop; d: GameDefinition }) {
  const { area, draw } = permitted(d)
  const [index, select] = useState(0)
  const i = Math.min(index, Math.max(0, w.skills.length - 1)),
    s = w.skills[i]
  const patch = (p: Partial<Skill>) => change((m) => Object.assign(m.skills[i], p))
  const areaSkill = s && ['restore', 'blast'].includes(s.effect)
  const paths = (s: Skill): string => {
    const p = w.skills.find((q) => q.id === s.parent)
    return p ? paths(p) + ' → ' + s.name : s.name
  }
  const add = (parent?: Skill) => {
    change((m) =>
      m.skills.push({
        id: uid(),
        name: 'Talent ' + (m.skills.length + 1),
        parent: parent?.id,
        role: parent?.role,
        power: 2,
        cost: 0,
        range: 3,
        radius: 1,
        xp: parent ? 1 : 0,
        turns: 1,
        cooldown: 0,
        effect: area ? 'restore' : 'score',
      }),
    )
    select(w.skills.length)
  }
  return (
    <>
      <Hint>
        {translate(
          'Chaque talent s’apprend une fois. Un effet de trois tours s’applique immédiatement, puis au début des deux prochains tours du joueur. La recharge compte les tours complets à attendre.',
        )}
      </Hint>
      {(permitted(d).free ||
        ['citadels', 'rift', 'basalt', 'armada'].includes(d.settings.edition ?? '')) && (
        <section className="mk-block">
          <Toggle
            label={translate('Autoriser les ripostes hors tour')}
            value={!!w.riposte}
            set={(v) =>
              change((w) => {
                if (v) w.riposte = { power: 1, range: 2 }
                else delete w.riposte
              })
            }
          />
          {w.riposte && (
            <>
              <p>
                {translate(
                  'Après une attaque, la figurine visée peut riposter si elle est encore debout et à portée. En campagne, la fenêtre se ferme au changement de manche.',
                )}
              </p>
              <Rows>
                <Num
                  name={translate('Dégâts de riposte')}
                  value={w.riposte.power}
                  min={1}
                  max={10}
                  set={(v) => change((w) => (w.riposte!.power = v))}
                />
                <Num
                  name={translate('Portée de riposte')}
                  value={w.riposte.range}
                  min={1}
                  max={12}
                  set={(v) => change((w) => (w.riposte!.range = v))}
                />
              </Rows>
            </>
          )}
        </section>
      )}
      <div className="mk-tree">
        {w.skills.map((x, k) => (
          <button key={x.id} aria-pressed={i === k} onClick={() => select(k)}>
            {paths(x)}
            <small>{x.xp} XP</small>
          </button>
        ))}
      </div>
      <div className="mk-list">
        <Add disabled={w.skills.length === 24} run={() => add()}>
          {translate('Nouveau talent')}
        </Add>
        {s && (
          <Add disabled={w.skills.length === 24} run={() => add(s)}>
            {translate('Prolonger cette branche')}
          </Add>
        )}
      </div>
      {s && (
        <section className="mk-block">
          <Rows>
            <Field
              name={translate('Nom du talent')}
              value={s.name}
              set={(name) => patch({ name })}
            />
            <Pick
              name={translate('Classe')}
              value={s.role ?? ''}
              customNames
              choices={{ '': 'Toutes', ...Object.fromEntries(w.roles.map((x) => [x.id, x.name])) }}
              set={(role) =>
                change((w) => {
                  w.skills[i].role = role || undefined
                  delete w.skills[i].parent
                  for (const t of w.skills)
                    if (t.parent === s.id && role && t.role !== role) delete t.parent
                })
              }
            />
            <Remove
              label={translate('Supprimer le talent')}
              run={() =>
                change((w) => {
                  w.skills.splice(i, 1)
                  for (const x of w.skills) if (x.parent === s.id) delete x.parent
                })
              }
            />
          </Rows>
          <Rows>
            <Pick
              name={translate('Talent requis')}
              customNames
              value={s.parent ?? ''}
              choices={{
                '': 'Aucun',
                ...Object.fromEntries(
                  w.skills
                    .slice(0, i)
                    .filter((x) => !x.role || x.role === s.role)
                    .map((x) => [x.id, x.name]),
                ),
              }}
              set={(parent) => patch({ parent: parent || undefined })}
            />
            <Num
              name={translate('Coût en XP')}
              max={999}
              value={s.xp}
              set={(xp) => patch({ xp })}
            />
          </Rows>
          <Rows>
            <Pick
              name={translate('Effet')}
              value={s.effect}
              choices={filtered(skillTypes, [
                'gain',
                'score',
                ...(area ? ['restore', 'blast'] : []),
                ...(!d.settings.edition ? ['heal'] : []),
                ...(draw ? ['draw'] : []),
              ])}
              set={(effect) => patch({ effect })}
            />
            <Num
              name={translate('Puissance')}
              min={1}
              max={30}
              value={s.power}
              set={(power) => patch({ power })}
            />
          </Rows>
          {areaSkill && (
            <>
              <Rows>
                <Num
                  name={translate('Portée')}
                  max={12}
                  value={s.range}
                  set={(range) => patch({ range })}
                />
                <Num
                  name={translate('Rayon')}
                  max={5}
                  value={s.radius}
                  set={(radius) => patch({ radius })}
                />
              </Rows>
              <p>
                {translate(
                  'Le rayon s’étend autour de la figurine choisie. Les soins ciblent les alliés et les dégâts touchent les adversaires.',
                )}
              </p>
            </>
          )}
          <Rows>
            <Num
              name={translate('Ressources par usage')}
              value={s.cost}
              set={(cost) => patch({ cost })}
            />
            <Num
              name={translate('Durée')}
              min={1}
              max={6}
              value={s.turns}
              set={(turns) => patch({ turns })}
            />
            <Num
              name={translate('Recharge')}
              max={20}
              value={s.cooldown}
              set={(cooldown) => patch({ cooldown })}
            />
          </Rows>
        </section>
      )}
    </>
  )
}

function Stories({ w }: { w: Workshop }) {
  const [index, select] = useState(0)
  const i = Math.min(index, Math.max(0, w.stories.length - 1)),
    s = w.stories[i]
  const update = (f: (story: Story) => void) => change((w) => f(w.stories[i]))
  const add = (linked?: number) => {
    const id = uid()
    change((w) => {
      w.stories.push({
        id,
        speaker: 'Guide',
        line: 'Que faites-vous ensuite ?',
        choices: [{ title: 'Continuer', tests: [], reward: initialReward }],
      })
      if (linked !== undefined) w.stories[i].choices[linked].next = id
    })
    select(w.stories.length)
  }
  return (
    <>
      <Hint>
        {translate(
          'Chaque joueur démarre à la première scène. Ses réponses ouvrent des scènes différentes. Une réponse sans condition évite de le bloquer.',
        )}
      </Hint>
      <div className="mk-list">
        {w.stories.map((x, k) => (
          <button key={x.id} aria-pressed={i === k} onClick={() => select(k)}>
            {k + 1} · {x.speaker}
          </button>
        ))}
        <Add run={() => add()} disabled={w.stories.length === 32}>
          {translate('Nouvelle scène')}
        </Add>
      </div>
      {s && (
        <>
          <Rows>
            <Field
              name={translate('Personnage')}
              value={s.speaker}
              set={(v) => update((s) => (s.speaker = v))}
            />
            <Remove
              label={translate('Supprimer la scène')}
              run={() =>
                change((w) => {
                  w.stories.splice(i, 1)
                  for (const scene of w.stories)
                    for (const c of scene.choices) if (c.next === s.id) delete c.next
                })
              }
            />
          </Rows>
          <Field
            name={translate('Texte du dialogue')}
            max={400}
            large
            value={s.line}
            set={(v) => update((s) => (s.line = v))}
          />
          {s.choices.map((x, k) => {
            const patch = (p: Partial<Story['choices'][number]>) =>
              update((s) => Object.assign(s.choices[k], p))
            return (
              <section className="mk-block" key={k}>
                <Rows>
                  <Field
                    name={translate('Réponse') + ' ' + (k + 1)}
                    value={x.title}
                    set={(title) => patch({ title })}
                  />
                  <Remove
                    disabled={s.choices.length === 1}
                    run={() => update((s) => s.choices.splice(k, 1))}
                  />
                </Rows>
                <Tests dialogue list={x.tests} set={(tests) => patch({ tests })} />
                <Effect r={x.reward} set={(reward) => patch({ reward })} />
                <Rows>
                  <Pick
                    name={translate('Suite du dialogue')}
                    customNames
                    value={x.next ?? ''}
                    choices={{
                      '': 'Fin du dialogue',
                      ...Object.fromEntries(
                        w.stories.slice(i + 1).map((v, k) => [v.id, i + k + 2 + ' · ' + v.speaker]),
                      ),
                    }}
                    set={(next) => patch({ next: next || undefined })}
                  />
                  <Add disabled={w.stories.length === 32} run={() => add(k)}>
                    {translate('Créer la suite')}
                  </Add>
                </Rows>
              </section>
            )
          })}
          {s.choices.every((c) => c.tests.length > 0) && (
            <p role="status">
              {translate(
                'Toutes les réponses ont une condition. Prévoyez une issue accessible à tous.',
              )}
            </p>
          )}
          <Add
            disabled={s.choices.length === 6}
            run={() =>
              update((s) =>
                s.choices.push({ title: 'Autre choix', tests: [], reward: { ...initialReward } }),
              )
            }
          >
            {translate('Ajouter une réponse')}
          </Add>
        </>
      )}
    </>
  )
}
export default function Workbench({ close }: { close: () => void }) {
  const { doc: d, undo, past, future, status, notice, play } = useEditor()
  const w = d.settings.workshop ?? workshop()
  const id = d.settings.edition,
    free = permitted(d).free
  const template = id ?? (d.settings.duel ? 'duel' : undefined)
  const group = [
    { name: 'Règles', icon: Workflow, count: w.laws.length, content: <Laws w={w} /> },
    ...(template
      ? [
          {
            name: id === 'go' ? 'Goban' : 'Modèle',
            icon: Shapes,
            count: undefined,
            content: (
              <>
                {id === 'go' && (
                  <Hint>
                    {translate(
                      'Choisissez la taille du plateau, la règle de capture et le décompte final. Le komi est ajouté aux points des blancs.',
                    )}
                  </Hint>
                )}
                <Knobs id={template} />
              </>
            ),
          },
        ]
      : []),
    ...(id === 'gale' || free
      ? [
          {
            name: 'Cartes',
            icon: Layers,
            count:
              id === 'gale'
                ? d.settings.variant?.specials?.length
                : d.entities.filter((e) => e.components.Deck).length,
            content: id === 'gale' ? <Weather d={d} /> : <Cards d={d} w={w} />,
          },
        ]
      : []),
    ...(id === 'poker'
      ? [
          {
            name: 'Combinaisons',
            icon: Layers,
            count: d.settings.variant?.combos?.length,
            content: <Poker v={d.settings.variant} />,
          },
        ]
      : []),
    ...(id === 'chess' || permitted(d).area || id === 'courier'
      ? [{ name: 'Déplacements', icon: Grip, count: undefined, content: <Pieces d={d} /> }]
      : []),
    ...(free
      ? [
          {
            name: 'Phases',
            icon: Waypoints,
            count: w.steps.length,
            content: <Phases d={d} w={w} />,
          },
        ]
      : []),
    { name: 'Classes', icon: UsersRound, count: w.roles.length, content: <Roles w={w} /> },
    {
      name: 'Compétences',
      icon: Sparkles,
      count: w.skills.length,
      content: <Skills d={d} w={w} />,
    },
    { name: 'Dialogues', icon: MessageSquare, count: w.stories.length, content: <Stories w={w} /> },
  ]
  const [tab, choose] = useState(group[0].name),
    panel = group.find((t) => t.name === tab) ?? group[0]
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  return createPortal(
    <dialog
      ref={dialog}
      className="mk"
      aria-label={translate('Mécaniques')}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onKeyDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        if (e.target === dialog.current) close()
      }}
    >
      <div className="mk-wrap">
        <div className="mk-top">
          <span>
            <Boxes />
          </span>
          <div>
            <strong>{translate('Mécaniques')}</strong>
            <small>{d.metadata.name}</small>
          </div>
          <Tool
            label={translate('Annuler la modification')}
            disabled={!past.length}
            run={() => undo()}
          >
            <Undo2 />
          </Tool>
          <Tool
            label={translate('Rétablir la modification')}
            disabled={!future.length}
            run={() => undo(true)}
          >
            <Redo2 />
          </Tool>
          <Tool label={translate('Fermer les mécaniques')} run={close}>
            <X />
          </Tool>
        </div>
        <div className="mk-body">
          <nav aria-label={translate('Rubriques de création')}>
            {group.map(({ name, icon: Icon, count }) => (
              <button
                key={name}
                onClick={(e) => {
                  choose(name)
                  e.currentTarget.scrollIntoView({ inline: 'center', block: 'nearest' })
                }}
                aria-pressed={panel.name === name}
              >
                <Icon />
                <span>{translate(name)}</span>
                {!!count && <small aria-hidden>{count}</small>}
              </button>
            ))}
          </nav>
          <div className="mk-page" key={panel.name}>
            <h2>{translate(panel.name)}</h2>
            {panel.content}
          </div>
        </div>
        <div className="mk-footer">
          <span role="status">
            <Check />
            {translate(notice || status)}
          </span>
          <button className="mk-link" onClick={close}>
            {translate('Retour à l’atelier')}
          </button>
          <button
            className="mk-test"
            onClick={() => {
              close()
              play(true)
            }}
          >
            {translate('Tester le jeu')}
          </button>
        </div>
      </div>
    </dialog>,
    document.body,
  )
}
