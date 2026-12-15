import { useCallback, useEffect, useState } from 'react'
import { Blocks, Dices, X } from 'lucide-react'
import { objectTools as tools, useEditor } from '@tableverse/editor'
import type { Entity, GameDefinition } from '@tableverse/game-schema'
import type { SceneProps } from '@tableverse/renderer'
import { NumberBox } from './controls'
import { locale, templateLabel, translate } from './i18n'
import './objectTools.css'

type Mode = 'repeat' | 'stretch' | 'stack' | 'generate'
type Preview = { doc: GameDefinition; entities: Entity[]; missing?: number; added?: number }
const l = (fr: string, en: string) => (locale === 'fr' ? fr : en)
const rule = (id: string): tools.ScatterRule => ({
  id,
  count: 4,
  frequency: 50,
  spacing: 2,
  maxHeight: 3,
})

export function useObjectTools(enabled: boolean, activate: () => void) {
  const { doc, selected, edit, notify } = useEditor()
  const e =
    enabled && selected.length === 1
      ? doc.entities.find((q) => q.id === selected[0] && !q.hidden && !q.locked)
      : undefined
  const [action, set] = useState<Mode>()
  const [axis, direction] = useState<tools.Axis>()
  const [snap, magnet] = useState(true)
  const [seed, reseed] = useState(doc.settings.seed)
  const [reroll, setReroll] = useState(false)
  const [rules, configure] = useState<tools.ScatterRule[]>([])
  const [preview, show] = useState<Preview>()
  const [sizes, resize] = useState(() => new Map<string, tools.Bounds>())
  const onBounds = useCallback<NonNullable<SceneProps['onBounds']>>((id, box) => {
    if (!useEditor.getState().doc.entities.some((o) => o.id === id)) return
    resize((old) => {
      const prior = old.get(id)
      if (prior && prior.min.every((v, i) => v === box.min[i] && prior.max[i] === box.max[i]))
        return old
      return new Map(old).set(id, box)
    })
  }, [])
  useEffect(() => {
    set(undefined)
    show(undefined)
    direction(undefined)
    configure([])
  }, [e?.id])
  useEffect(() => {
    show(undefined)
  }, [doc])
  useEffect(() => {
    if (!action) return
    const cancel = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        show(undefined)
        set(undefined)
      }
    }
    window.addEventListener('keydown', cancel)
    return () => window.removeEventListener('keydown', cancel)
  }, [action])
  if (!e) return
  const active = action && preview?.doc === doc ? preview : undefined
  const generating = action === 'generate'
  const plan = doc.settings.scenery
  const saved = plan?.rules.find((r) => r.id === e.id)
  const canRoll = tools.isScenery(e) && !doc.settings.edition && !doc.settings.duel
  const ready = rules.length > 0 && rules.every((r) => sizes.has(r.id) || plan?.bounds[r.id])
  const assembly = !!action && !generating
  const box = sizes.get(e.id)
  const frame = box && tools.footprint(e.components.Transform, box)
  const side = axis ?? (frame && frame.radii[2] > frame.radii[0] ? 2 : 0)
  const support = tools.isSupport(doc, e)
  const scene: Partial<SceneProps> = { onBounds }
  const name = templateLabel(e.name)
  const setMode = (next?: Mode) => {
    show(undefined)
    set(next)
    if (next) activate()
    if (next === 'generate') {
      setReroll(!!saved)
      configure(saved && plan ? plan.rules : [rule(e.id)])
      reseed(saved && plan ? plan.seed : doc.settings.seed)
    }
  }
  function apply(entities: Entity[], title: string) {
    if (doc !== useEditor.getState().doc) return
    edit(title, (d) => {
      tools.commitObjects(d, entities)
      if (!generating) return
      if (reroll) {
        const bounds: Record<string, tools.Bounds> = {}
        for (const q of d.entities) {
          const box = sizes.get(q.id) ?? plan?.bounds[q.id]
          if (box) bounds[q.id] = box
          if (rules.some((r) => r.id === q.id)) tools.pin(q)
        }
        d.settings.scenery = { seed, rules, bounds }
      } else if (saved) delete d.settings.scenery
    })
    if (doc !== useEditor.getState().doc) {
      show(undefined)
      if (generating && reroll)
        notify(l('Règles enregistrées avec le plateau.', 'Rules saved with the board.'))
    }
  }
  function propose(n: number) {
    reseed(n)
    const removed =
      reroll && plan
        ? plan.rules
            .filter((old) => !rules.some((r) => r.id === old.id))
            .map((old) => ({ ...old, count: 0 }))
        : []
    const allSizes = new Map([...Object.entries(plan?.bounds ?? {}), ...sizes])
    show({ doc, ...tools.scatterObjects(doc, [...rules, ...removed], n, allSizes) })
  }
  if (active) scene.entities = active.entities
  if (assembly && action !== 'stack') {
    scene.selection = []
    scene.tool = 'select'
    scene.snap = false
    if (snap) scene.align = (id, t) => (id === e.id ? tools.align(doc, e, t, sizes) : t)
    if (frame && box)
      scene.handles = frame.ends(side).map((point, i) => ({
        point,
        name:
          (action === 'stretch'
            ? l('Étirer le segment', 'Stretch segment')
            : l('Répéter le segment', 'Repeat segment')) +
          ' · ' +
          (i + 1),
        drag(to, done) {
          const list = tools.extendObject(doc, e, box, side, i, to, action === 'stretch')
          if (list === doc.entities) {
            show(undefined)
            return
          }
          if (done) apply(list, l('Assemblage', 'Assembly'))
          else show({ doc, entities: list })
        },
        cancel: () => show(undefined),
      }))
  }
  if (action === 'stack') {
    scene.tactical = {
      hover() {},
      select(id) {
        const base = doc.entities.find((q) => q.id === id)
        if (!base || base.id === e.id || !tools.isSupport(doc, base)) {
          notify(
            l(
              'Cliquez sur un autre objet défini comme support.',
              'Click another object marked as a support.',
            ),
          )
          return
        }
        edit(l('Empiler', 'Stack'), (d) => {
          if (
            !tools.stackObject(
              d,
              d.entities.find((q) => q.id === e.id)!,
              d.entities.find((q) => q.id === id)!,
              sizes,
            )
          )
            throw Error(l('Empilement impossible.', 'Unable to stack.'))
        })
        if (doc !== useEditor.getState().doc) setMode()
      },
    }
  } else if (generating && active) {
    scene.tactical = { hover() {}, select() {} }
    scene.selection = []
    scene.onDrop = () => {}
  }
  const others = doc.entities.filter(
    (q) =>
      !q.hidden &&
      !q.locked &&
      (!reroll || (tools.isScenery(q) && !q.components.CustomProperties?.bfScatter)) &&
      !rules.some((r) => r.id === q.id),
  )
  const change = (next: tools.ScatterRule[]) => {
    configure(next)
    show(undefined)
  }
  const panel = (
    <div className="object-tools">
      <div className="object-actions">
        <button
          type="button"
          aria-pressed={assembly}
          onClick={() => setMode(assembly ? undefined : 'repeat')}
        >
          <Blocks size={15} />
          {l('Assembler', 'Assemble')}
        </button>
        <button
          type="button"
          aria-pressed={generating}
          onClick={() => setMode(generating ? undefined : 'generate')}
        >
          <Dices size={15} />
          {l('Générer', 'Generate')}
          {saved && (
            <span
              className="plan-dot"
              aria-hidden="true"
              title={l('À chaque partie', 'Every game')}
            />
          )}
        </button>
      </div>
      {assembly && (
        <>
          <strong>{name}</strong>
          <div className="object-actions">
            {(['repeat', 'stretch', 'stack'] as const).map((m, i) => (
              <button type="button" key={m} aria-pressed={action === m} onClick={() => setMode(m)}>
                {[l('Répéter', 'Repeat'), l('Étirer', 'Stretch'), l('Empiler', 'Stack')][i]}
              </button>
            ))}
          </div>
          {action === 'stack' ? (
            <p>
              {l(
                'Cliquez sur un support dans la scène. Pour en préparer un, sélectionnez-le d’abord et activez « Utiliser comme support ».',
                'Click a support in the scene. To prepare a support, select it first and enable “Use as support”.',
              )}
            </p>
          ) : (
            <>
              <div className="object-actions">
                <span>{l('Axe', 'Axis')}</span>
                {([0, 2] as const).map((n) => (
                  <button
                    type="button"
                    key={n}
                    aria-pressed={n === side}
                    onClick={() => direction(n)}
                  >
                    {n === 0 ? 'X' : 'Z'}
                  </button>
                ))}
              </div>
              <p>
                {l(
                  'Tirez une poignée violette. Déplacez l’objet pour le raccorder à une autre pièce.',
                  'Drag a purple handle. Move the object to snap it to another piece.',
                )}
              </p>
              <label>
                <input
                  type="checkbox"
                  checked={snap}
                  onChange={(ev) => magnet(ev.target.checked)}
                />
                {l('Raccord automatique', 'Snap endpoints')}
              </label>
            </>
          )}
          <label>
            <input
              type="checkbox"
              checked={support}
              onChange={(ev) => {
                const value = ev.currentTarget.checked
                edit(l('Support', 'Support'), (d) =>
                  tools.setSupport(d, d.entities.find((q) => q.id === e.id)!, value),
                )
              }}
            />
            {l('Utiliser comme support', 'Use as support')}
          </label>
          {active && action === 'repeat' && (
            <output>+ {active.entities.length - doc.entities.length}</output>
          )}
        </>
      )}
      {generating && (
        <>
          {canRoll && (
            <label className="plan-choice">
              <input
                type="checkbox"
                checked={reroll}
                disabled={
                  !reroll &&
                  (rules.some(
                    (r) => !doc.entities.some((q) => q.id === r.id && tools.isScenery(q)),
                  ) ||
                    new Set([...rules, ...(plan?.rules ?? [])].map((r) => r.id)).size > 16)
                }
                onChange={(ev) => {
                  const on = ev.target.checked
                  setReroll(on)
                  change(
                    on && plan
                      ? [...rules, ...plan.rules.filter((s) => !rules.some((r) => s.id === r.id))]
                      : rules,
                  )
                }}
              />
              {l('Régénérer à chaque partie', 'Regenerate every game')}
            </label>
          )}
          <p>
            {reroll
              ? l(
                  'Appliquer enregistre ces règles avec le plateau. Les originaux restent fixes. Les copies changent de place à chaque partie.',
                  'Apply saves these rules with the board. Originals stay fixed. Copies move to new positions each game.',
                )
              : saved
                ? l(
                    'Appliquer fixe cet aperçu pour toutes les parties et désactive les règles du plateau.',
                    'Apply fixes this layout for all games and disables the board’s generation rules.',
                  )
                : l(
                    'L’original reste en place. La fréquence indique la probabilité par case.',
                    'The original stays in place. Frequency is the chance per space.',
                  )}
          </p>
          {rules.map((r) => (
            <section key={r.id}>
              <div>
                <strong>
                  {templateLabel(doc.entities.find((q) => q.id === r.id)?.name ?? '—')}
                </strong>
                {r.id !== e.id && (
                  <button
                    type="button"
                    aria-label={l('Retirer', 'Remove')}
                    onClick={() => change(rules.filter((q) => q !== r))}
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
              <div className="object-options">
                {(['count', 'frequency', 'spacing', 'maxHeight'] as const).map((key, j) => {
                  const text = [
                    l('Quantité', 'Count'),
                    l('Fréquence %', 'Frequency %'),
                    l('Distance min. (cases)', 'Min. spacing (cells)'),
                    l('Hauteur max.', 'Max height'),
                  ][j]
                  return (
                    <label key={key}>
                      {text}
                      <NumberBox
                        label={text}
                        value={r[key]}
                        min={key === 'count' ? 1 : 0}
                        max={[100, 100, 24, 3][j]}
                        step={key === 'maxHeight' ? 0.1 : 1}
                        onChange={(v) =>
                          change(
                            rules.map((s) =>
                              s === r
                                ? { ...s, [key]: key === 'maxHeight' ? v : Math.round(v) }
                                : s,
                            ),
                          )
                        }
                      />
                    </label>
                  )
                })}
              </div>
            </section>
          ))}
          {!!others.length && rules.length < 16 && (
            <select
              aria-label={l('Ajouter un objet', 'Add an object')}
              value=""
              onChange={(ev) => {
                if (ev.target.value) change([...rules, rule(ev.target.value)])
              }}
            >
              <option value="">+ {l('Ajouter un objet', 'Add an object')}</option>
              {others.map((q) => (
                <option key={q.id} value={q.id}>
                  {templateLabel(q.name)}
                </option>
              ))}
            </select>
          )}
          <label>
            {reroll ? l('Graine de l’aperçu', 'Preview seed') : l('Graine', 'Seed')}
            <NumberBox
              label={l('Graine', 'Seed')}
              min={1}
              max={2147483647}
              step={1}
              value={seed}
              onChange={(n) => {
                reseed(Math.round(n))
                show(undefined)
              }}
            />
          </label>
          <div className="object-actions">
            <button type="button" disabled={!ready} onClick={() => propose(seed)}>
              {l('Aperçu', 'Preview')}
            </button>
            <button
              type="button"
              disabled={!ready}
              onClick={() => propose((seed % 2147483647) + 1)}
            >
              {l('Relancer', 'Reroll')}
            </button>
          </div>
          {active && (
            <>
              <output>
                {l('Copies', 'Copies')} · {active.added}{' '}
                {!!active.missing && ' · ' + l('Non placées', 'Unplaced') + ' ' + active.missing}
              </output>
              <div className="object-actions">
                <button type="button" onClick={() => show(undefined)}>
                  {translate('Annuler')}
                </button>
                <button
                  type="button"
                  className="object-apply"
                  disabled={!active.added && !reroll && !saved}
                  onClick={() => apply(active.entities, l('Génération', 'Generation'))}
                >
                  {l('Appliquer', 'Apply')}
                </button>
              </div>
            </>
          )}
        </>
      )}
      {!!(e.components.CustomProperties?.bfScatter || e.components.Astra?.generated) && (
        <button
          type="button"
          onClick={() =>
            edit(l('Conserver', 'Keep'), (d) => tools.pin(d.entities.find((q) => q.id === e.id)!))
          }
        >
          {l('Conserver aux prochaines générations', 'Keep on future rolls')}
        </button>
      )}
    </div>
  )
  return { scene, panel }
}
