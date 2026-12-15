import { translate } from './i18n'
import { useEditor } from '@tableverse/editor'
import { Plus, Trash2, Copy, RotateCcw } from 'lucide-react'
import {
  knobs,
  goSizes,
  galeSymbols,
  galePowers,
  pokerNames,
  cellCount,
  cardIds,
  value,
  events,
  goals,
  audiences,
  initialRule,
  enabledEffects,
  enabledEvents,
  describeRule,
  face,
  type GameDefinition,
  type Title,
  type Variant,
  type ExtraRule,
  teamNames,
  supportsTeams,
} from '@tableverse/game-schema'
import { Button, NumberBox, Icon } from './controls'
import './variant.css'

type Template = Title | 'duel'
export const variant = (d: GameDefinition) =>
  (d.settings.variant ??= { values: {}, rules: [], guide: '' })
export function VariantSummary({ id, settings }: { id: Template; settings: Variant }) {
  return (
    <div className="variant-summary">
      {settings.specials?.map((c) => (
        <p key={c.slot}>
          {translate(galeSymbols[c.slot])} {translate('devient')} {c.name} ·{' '}
          {translate(galePowers[c.kind])}
          {c.kind === 'penalty' ? ' · +' + c.amount : ''}
        </p>
      ))}
      {settings.ranking && (
        <p>
          {translate('De la plus faible à la plus forte ·')}{' '}
          {settings.ranking.map((i) => translate(pokerNames[i])).join(' → ')}
        </p>
      )}
      {settings.piece && (
        <p>
          {translate('Nouvelle pièce ·')} {settings.piece.name}
        </p>
      )}
      {settings.combos?.map((c, i) => (
        <p key={i}>
          {c.name} {translate('· priorité')} {c.priority}
        </p>
      ))}
      {settings.guide && <p>{settings.guide}</p>}
      {Object.entries(settings.values).map(([key, n]) => {
        const field = knobs[id][key]
        return (
          field && (
            <div key={key}>
              {translate(field.label)} ·{' '}
              <strong>{field.options ? translate(field.options[n]) : n}</strong>
            </div>
          )
        )
      })}
      {settings.rules.map((rule, i) => (
        <p key={i}>{describeRule(rule)}</p>
      ))}
    </div>
  )
}
export function TeamSettings({ id }: { id: Title }) {
  const { doc, edit } = useEditor()
  const n = doc.players.length
  if (!supportsTeams(id, n)) return null
  const sides = doc.settings.teams
  return (
    <section className="variant-team">
      <label>
        {translate('Formation')}
        <select
          aria-label={translate('Formation')}
          value={sides ? new Set(sides).size : 0}
          onChange={(e) => {
            const count = +e.target.value
            edit('Formation', (d) => {
              if (!count) delete d.settings.teams
              else d.settings.teams = d.players.map((_, i) => teamNames[i % count])
            })
          }}
        >
          <option value={0}>{translate('Chacun pour soi')}</option>
          <option value={2}>{n === 4 ? translate('2 contre 2') : translate('3 contre 3')}</option>
          {n === 6 && <option value={3}>{translate('3 duos')}</option>}
        </select>
      </label>
      {sides && (
        <p>
          {sides.map((t, i) => 'J' + (i + 1) + ' · ' + t).join(' / ')}
          {translate(
            '. Les équipiers partagent leurs mains et leurs victoires. En salon, l’hôte confirme les équipes.',
          )}
        </p>
      )}
    </section>
  )
}
function editRule(f: (v: Variant) => void) {
  useEditor.getState().edit('Règles de variante', (d) => f(variant(d)))
}
export function Knobs({ id }: { id: Template }) {
  const config = useEditor((s) => s.doc.settings)
  return (
    <div className="variant-knobs">
      <div className="variant-head">
        <h3>{translate('Règles du modèle')}</h3>
        <Icon
          title={translate('Rétablir les paramètres')}
          onClick={() => editRule((v) => (v.values = {}))}
        >
          <RotateCcw />
        </Icon>
      </div>
      <div className="variant-fields">
        {Object.entries(knobs[id]).map(([key, field]) => {
          if (key === 'buyIn' && config.variant?.rules.length)
            return (
              <p key={key}>
                {translate('Retirez les règles supplémentaires pour activer les mises.')}
              </p>
            )
          if (config.variant?.values.buyIn && ['reward', 'natural'].includes(key)) return null
          const n = value(config, key, field.initial)
          const change = (x: number) =>
            editRule((v) => {
              if (x === field.initial) delete v.values[key]
              else v.values[key] = x
            })
          return (
            <label key={key} data-edited={field.initial !== n}>
              {translate(field.label)}
              {field.options ? (
                <select
                  value={n}
                  aria-label={translate(field.label)}
                  onChange={(e) => change(+e.target.value)}
                >
                  {field.options.map((o, i) => (
                    <option key={i} value={i}>
                      {translate(o)}
                    </option>
                  ))}
                </select>
              ) : (
                <NumberBox
                  label={translate(field.label)}
                  min={field.min}
                  max={field.max}
                  step={field.step}
                  value={n}
                  onChange={change}
                />
              )}
            </label>
          )
        })}
      </div>
    </div>
  )
}
export function Triggers({ id }: { id: Template }) {
  const size = useEditor((s) => s.doc.settings.variant?.values.size ?? 2)
  const settings = useEditor((s) => s.doc.settings.variant)
  const rules = settings?.rules ?? []
  if (settings?.values.buyIn)
    return (
      <p>{translate('Pour ajouter des règles de score, réglez les jetons de départ sur zéro.')}</p>
    )
  return (
    <div className="variant-triggers">
      <h3>
        {translate('Règles supplémentaires ·')} {rules.length}/16
      </h3>
      <p>
        {translate(
          'Chaque règle s’applique après un coup valide, dans l’ordre de la liste. Une victoire du jeu de base reste prioritaire.',
        )}
      </p>
      {rules.map((r, i) => {
        const update = (patch: Partial<ExtraRule>) =>
          editRule((v) => Object.assign(v.rules[i], patch))
        return (
          <section className="variant-rule" key={i}>
            <div className="variant-head">
              <strong>
                {translate('Règle')} {i + 1}
              </strong>
              <Icon
                title={translate('Dupliquer la règle')}
                disabled={rules.length === 16}
                onClick={() => editRule((v) => v.rules.splice(i + 1, 0, { ...r }))}
              >
                <Copy />
              </Icon>
              <Icon
                title={translate('Supprimer la règle')}
                onClick={() => editRule((v) => v.rules.splice(i, 1))}
              >
                <Trash2 />
              </Icon>
            </div>
            <div className="variant-fields">
              <label>
                {translate('Déclencheur')}
                <select
                  aria-label={translate('Déclencheur')}
                  value={r.event}
                  onChange={(e) =>
                    update({ event: e.target.value as ExtraRule['event'], cell: -1, card: -1 })
                  }
                >
                  {enabledEvents(id).map((k) => (
                    <option value={k} key={k}>
                      {translate(events[k])}
                    </option>
                  ))}
                </select>
              </label>
              {r.event === 'card' && (
                <label>
                  {translate('Carte')}
                  <select value={r.card} onChange={(e) => update({ card: +e.target.value })}>
                    <option value={-1}>{translate('Toutes')}</option>
                    {cardIds(id).map((c) => (
                      <option value={c} key={c}>
                        {id !== 'duel' && face(id, c, settings)} {translate('· n°')}
                        {c + 1}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {['drop', 'move', 'push', 'heal'].includes(r.event) && (
                <label>
                  {translate('Case d’arrivée')}
                  <select value={r.cell} onChange={(e) => update({ cell: +e.target.value })}>
                    <option value={-1}>{translate('Toutes')}</option>
                    {Array.from(
                      { length: id === 'go' ? goSizes[size] ** 2 : cellCount(id) },
                      (_, c) => (
                        <option key={c} value={c}>
                          {translate('Case')} {c + 1}
                        </option>
                      ),
                    )}
                  </select>
                </label>
              )}
              <label>
                {translate('Fréquence · toutes les N fois')}
                <NumberBox
                  label={translate('Fréquence')}
                  min={1}
                  max={100}
                  step={1}
                  value={r.every}
                  onChange={(every) => update({ every })}
                />
              </label>
              <label>
                {translate('Points requis')}
                <NumberBox
                  label={translate('Points requis')}
                  min={0}
                  max={999}
                  step={1}
                  value={r.minPoints}
                  onChange={(minPoints) => update({ minPoints })}
                />
              </label>
              <label>
                {translate('Effet')}
                <select
                  aria-label={translate('Effet')}
                  value={r.effect}
                  onChange={(e) =>
                    update({ effect: e.target.value as ExtraRule['effect'], target: 'actor' })
                  }
                >
                  {enabledEffects(id).map((k) => (
                    <option value={k} key={k}>
                      {translate(goals[k])}
                    </option>
                  ))}
                </select>
              </label>
              {['points', 'lose', 'draw'].includes(r.effect) && (
                <>
                  <label>
                    {translate('Cible')}
                    <select
                      aria-label={translate('Cible')}
                      value={r.target}
                      onChange={(e) => update({ target: e.target.value as ExtraRule['target'] })}
                    >
                      {Object.entries(audiences).map(([k, n]) => (
                        <option value={k} key={k}>
                          {translate(n)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {translate('Quantité')}
                    <NumberBox
                      label={translate('Quantité')}
                      min={1}
                      max={50}
                      step={1}
                      value={r.amount}
                      onChange={(amount) => update({ amount })}
                    />
                  </label>
                </>
              )}
            </div>
            <p>{describeRule(r)}</p>
          </section>
        )
      })}
      <Button
        variant="outline"
        disabled={rules.length >= 16}
        onClick={() => editRule((v) => v.rules.push({ ...initialRule }))}
      >
        <Plus /> {translate('Ajouter une règle')}
      </Button>
    </div>
  )
}
