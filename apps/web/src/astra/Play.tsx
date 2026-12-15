import { useEffect, useMemo, useState } from 'react'
import { DiceTray, type SceneProps } from '@tableverse/renderer'
import { useEditor } from '@tableverse/editor'
import { entity } from '@tableverse/asset-library'
import type {
  AstraAction,
  Board,
  GameState,
  Formation,
  Vec,
  GameEvent,
} from '@tableverse/game-schema'
import { astra as A } from '@tableverse/engine'
import { nearest } from '@tableverse/shared'
import { locale } from '../i18n'
import './astra.css'

export const l = (fr: string, en: string) => (locale === 'fr' ? fr : en)
export const at = (b: Board, p: Vec) => {
  const q = nearest(b, p[0], p[2])
  return q.i + q.j * b.cols
}
const reasons: Record<string, string> = {
  ability: 'Capacité',
  'Grid mismatch': 'Grille incompatible',
  Profile: 'Profil incompatible',
  'Already used': 'Déjà utilisée ce tour',
  'Outside zone': 'Hors de la zone requise',
  'Full health': 'PV au maximum',
  'Board edge': 'Bord du plateau',
  'Individual limit': 'Quota individuel atteint',
  'Unit limit': 'Quota de l’unité atteint',
  'Squad limit': 'Quota de l’escadron atteint',
  'Unavailable this phase': 'Indisponible pendant cette phase',
  Inactive: 'Inactif',
  Cohesion: 'Cohésion',
  Composition: 'Composition',
  Occupied: 'Case occupée',
  Budget: 'Budget dépassé',
  Range: 'Hors de portée',
  Access: 'Accès interdit',
  Width: 'Pont trop étroit',
  Height: 'Dénivelé',
  Headroom: 'Hauteur insuffisante',
  Relief: 'Relief',
  'Bridge · stop': 'Arrêt interdit sur le pont',
  'Blocked path': 'Trajet bloqué',
  'Line of sight': 'Vue bloquée',
  Unreachable: 'Inaccessible',
  'Adjacent only': 'Case voisine requise',
  'No surface': 'Aucun appui',
  individual: 'Figurine',
  unit: 'Unité',
  squad: 'Escadron',
  enter: 'Entrée',
  leave: 'Sortie',
  pass: 'Passage',
  stop: 'Arrêt',
  cross: 'Traversée',
  interact: 'Interaction',
  deploy: 'Déploiement',
  hit: 'Réussite',
  miss: 'Échec',
  open: 'Ouverture',
  hide: 'Masquer',
  reveal: 'Révéler',
  inspire: 'Bonus au jet',
  slow: 'Ralentir',
  stun: 'Immobiliser',
  heal: 'Soigner',
  harm: 'Retirer des PV',
  remove: 'Dissiper',
  figure: 'Figurine',
  prop: 'Décor',
  solid: 'Obstacle',
  wall: 'Mur',
  building: 'Bâtiment',
  bridge: 'Pont',
  door: 'Porte',
  stairs: 'Escalier',
  phase: 'Phase',
  turn: 'Tour',
  choice: 'Au choix',
  profile: 'Profil',
  object: 'Objet',
  tag: 'Mot-clé',
  public: 'Public',
  all: 'Tous',
  axis: 'Axe',
  cells: 'Cases',
}
export const label = (word: string) =>
  word
    .split(' · ')
    .map((v) => l(reasons[v] ?? v, v))
    .join(' · ')
function Rolls({ event }: { event: GameEvent }) {
  const dice = event.rolls!.flatMap((r) =>
    r.values.map((value) => ({ value, sides: r.sides, color: r.color })),
  )
  const [page, go] = useState(0),
    pageDice = dice.slice(page * 10, page * 10 + 10)
  const entities = pageDice.map(({ sides, value, color }, i) => {
    const d = entity('die', [
      ((i % 5) - (Math.min(pageDice.length, 5) - 1) / 2) * 1.2,
      0,
      (Math.floor(i / 5) - (pageDice.length > 5 ? 0.5 : 0)) * 1.2,
    ])
    d.id = 'die-' + i
    d.components.Mesh.color = color
    d.components.Dice = { sides, value }
    return d
  })
  return (
    <section className="as-rolls">
      <div style={{ height: 126 }}>
        <DiceTray key={page} entities={entities} revision={event.revision} />
      </div>
      {dice.length > 10 && (
        <button onClick={() => go((page + 1) % Math.ceil(dice.length / 10))}>
          {page + 1} / {Math.ceil(dice.length / 10)} →
        </button>
      )}
      {event.rolls!.map((roll, i) => (
        <p key={i}>
          {roll.name} · {roll.item} · d{roll.sides} <b>{roll.values.join(' / ')}</b>{' '}
          {sign(roll.bonus)} ≥ {roll.threshold} → {roll.hits} ✓
        </p>
      ))}
    </section>
  )
}
const sign = (v: number) => (v > 0 ? '+' + v : v || '')
const symbols: Record<string, string> = {
  hide: '◐',
  reveal: '☼',
  inspire: '✦',
  slow: '↓',
  stun: 'ϟ',
}
export function useAstraPlay(
  b: Board,
  s: GameState | undefined,
  seat: number,
  enabled: boolean,
  preview = false,
) {
  const selected = useEditor((t) => t.selected[0])
  const [over, hover] = useState<number>(),
    [target, aim] = useState(''),
    [gear, equip] = useState<Record<string, number>>({}),
    [mode, toggle] = useState<Formation>('individual'),
    [upper, level] = useState(true)
  const [tray, show] = useState<number>()
  const a = s?.astra?.books,
    e = s?.entities.find((o) => o.id === selected && A.live(o)),
    active =
      !!e && e.components.Ownership === seat && enabled && s?.active === seat && s.winner === null
  const g =
    a?.mode === 'skirmish'
      ? 'individual'
      : a?.army.activation === 'choice'
        ? mode !== 'individual' && e && !A.piece(e)[mode]
          ? 'individual'
          : mode
        : (a?.army.activation ?? 'individual')
  const plan = useMemo(
    () => (a && e && s && active ? A.routes(b, s, e, g) : undefined),
    [s, b, e, g, a, active],
  )
  const event = s?.events[0]
  useEffect(() => {
    aim('')
    equip({})
    hover(undefined)
  }, [selected, s?.revision, seat])
  useEffect(() => {
    if (event?.rolls && event.revision === s?.revision) show(event.revision)
    else show(undefined)
  }, [s?.revision, seat])
  if (!s?.astra || !a) return
  const { select, send } = useEditor.getState(),
    area = b.cols * b.rows
  const price = (kind: AstraAction['kind']) => e && A.actionCost(s, e, g, kind)
  const action = (kind: AstraAction['kind'], extra: Partial<AstraAction> = {}) => {
    if (!e || !active) return
    send({
      type: 'astra',
      kind,
      group: g,
      id: e.id,
      revision: s.revision,
      ...extra,
    })
  }
  const dest = (n: number) =>
    upper && (plan?.map.has(n + area) || plan?.errors.has(n + area)) ? n + area : n
  const paths = plan
    ? [...plan.map].filter(([n]) => n === dest(n % area) && !plan.errors.has(n))
    : []
  const k = over === undefined ? undefined : dest(over),
    path = k === undefined ? undefined : plan?.map.get(k)
  const straight = e && over !== undefined ? A.count(b, A.piece(e).at, over) : 0
  const reason =
    plan?.reason ||
    (k !== undefined && e && k !== A.node(b, e)
      ? plan?.errors.get(k) || (!path ? 'Unreachable' : '')
      : '')
  const opponent = s.entities.find((t) => t.id === target && active)
  const gate = opponent && A.profile(a, opponent).role === 'door'
  const attacks = opponent && e && !gate ? A.volley(b, s, e, opponent, g, gear) : []
  const allowed = attacks.filter((x) => !x.reason)
  const pool = new Map<number, number>()
  for (const x of allowed) pool.set(x.item.sides, (pool.get(x.item.sides) ?? 0) + x.item.dice)
  const available =
    e && active
      ? s.entities.filter(
          (t) =>
            (A.live(t) && !A.team(s, seat, t.components.Ownership!)) ||
            (A.profile(a, t).role === 'door' && !A.piece(t).open),
        )
      : []
  const badges = Object.fromEntries(
    Object.entries(s.astra.stats)
      .filter(([, v]) => v.status.length)
      .map(([id, v]) => [
        id,
        {
          icons: [...new Set(v.status.map((x) => symbols[x.kind] ?? '✦'))].join(' '),
          text: v.status
            .map((x) => {
              const duration = x.left
                ? x.left + l(' tour(s)', ' turn(s)')
                : x.source
                  ? l('Jusqu’à la sortie', 'Until exit')
                  : '∞'
              return x.name + ' · ' + label(x.kind) + ' ×' + x.amount + ' · ' + duration
            })
            .join('\n'),
        },
      ]),
  )
  function pick(id: string, p: Vec) {
    const o = s!.entities.find((o) => o.id === id)
    if (o && available.includes(o)) {
      aim(id)
      show(undefined)
      return
    }
    if (o && A.live(o)) {
      select(id)
      aim('')
      show(undefined)
      return
    }
    const n = o && A.profile(a!, o).role === 'bridge' ? A.piece(o).at : at(b, p)
    hover(n)
    if (plan?.map.has(dest(n)) && !plan.errors.has(dest(n))) action('move', { dest: dest(n) })
  }
  const objectives = a.field.zones
    .filter((z) => z.objective && z.cells.length)
    .map((z) => ({ z, control: A.control(s, z) }))
  const sideName = (i: number) => s.players[i].team || s.players[i].name
  const tactical: SceneProps['tactical'] = {
    objectives: objectives.map(({ z, control }) => ({
      point: A.center(b, z.cells[0]),
      color: control.state === 'held' ? s.players[control.seat].color : '#ffce72',
      name: z.name,
      points: z.objective!.points,
    })),
    select: pick,
    hover: (p) => hover(at(b, p)),
    paths: path ? Object.values(path.positions) : [],
    badges,
  }
  const last = s.events.find((v) => v.revision === tray && v.rolls)
  const groups = (['individual', 'unit', 'squad'] as const).filter(
    (x) => x === 'individual' || (a.mode === 'wargame' && e && A.piece(e)[x]),
  )
  const cost = price('move')
  const doorError =
    gate && e
      ? A.formation(s, e, g)
          .map((o) =>
            A.count(b, A.piece(o).at, A.piece(e).at) > a.army.cohesion
              ? 'Cohesion'
              : A.interaction(b, s, o, opponent, g),
          )
          .sort()[0]
      : ''
  const panel = (
    <div className="as-panel">
      <div className="as-row">
        <b style={{ color: s.players[s.active].color }}>{s.players[s.active].name}</b>
        <span>
          {s.phases[s.phase]} · {l('Tour', 'Turn')} {s.turn}
        </span>
      </div>
      {!preview && objectives.length > 0 && (
        <section className="as-objective">
          <strong>{l('Contrôle en fin de manche', 'Control at round end')}</strong>
          {objectives.map(({ z, control }, i) => (
            <div key={i} className="as-row">
              <span>
                ⚑ {z.name} · +{z.objective!.points}
              </span>
              <b
                style={{
                  color: control.state === 'held' ? s.players[control.seat].color : undefined,
                }}
              >
                {control.state === 'held'
                  ? sideName(control.seat)
                  : control.state === 'contested'
                    ? l('Disputé', 'Contested')
                    : l('Libre', 'Vacant')}
              </b>
            </div>
          ))}
        </section>
      )}
      {!preview && (
        <details>
          <summary>
            {l('Objectif', 'Objective')} · {l('Manche', 'Round')}{' '}
            {Math.ceil(s.turn / s.players.length)}
            {a.rules.rounds ? ' / ' + a.rules.rounds : ''}
          </summary>
          <p>
            {l(
              'Éliminez les camps adverses. Points par élimination',
              'Eliminate the opposing sides. Points per elimination',
            )}{' '}
            · {a.rules.eliminationPoints ?? 1}
            {a.rules.goal ? ' · ' + a.rules.goal + ' pts' : ''}
          </p>
          {A.scoreSides(s).map(({ seat: i, points }) => (
            <small key={i} style={{ color: s.players[i].color }}>
              {sideName(i)} · {points} pts
            </small>
          ))}
        </details>
      )}
      <div className="as-row">
        {s.entities
          .filter((o) => A.live(o) && o.components.Ownership === seat)
          .map((o) => (
            <button
              key={o.id}
              aria-pressed={e === o}
              onClick={() => {
                select(o.id)
                aim('')
                show(undefined)
              }}
            >
              {o.name} · {o.components.Unit!.health} ♥
            </button>
          ))}
      </div>
      {!active && (
        <p>
          {s.winner !== null
            ? s.winner < 0
              ? l('Égalité', 'Draw')
              : l('Victoire de ', 'Winner · ') + sideName(s.winner)
            : enabled
              ? l('Sélectionnez une figurine.', 'Select a miniature.')
              : l('En attente du joueur actif', 'Waiting for the active player')}
        </p>
      )}
      {e && (
        <>
          <strong>
            {e.name} · {e.components.Unit!.health} ♥
          </strong>
          {badges[e.id] && <small style={{ whiteSpace: 'pre-line' }}>{badges[e.id].text}</small>}
        </>
      )}
      {active && e && cost && (
        <>
          {a.army.activation === 'choice' && (
            <div className="as-row">
              {groups.map((x) => (
                <button key={x} aria-pressed={g === x} onClick={() => toggle(x)}>
                  {label(x)}
                </button>
              ))}
            </div>
          )}
          <small>
            {l('Actions restantes', 'Actions left')} · {cost.left}
            {a.mode === 'wargame' &&
              ' · ' + label('unit') + ' ' + cost.unit + ' · ' + label('squad') + ' ' + cost.squad}
          </small>
          <p>
            {l('Déplacement', 'Move')} · {cost.price} {l('PA', 'AP')} · {plan?.budget}{' '}
            {l('points de mouvement', 'movement points')}
          </p>
          {a.army.profiles.some((p) => p.role === 'bridge' && p.under) && (
            <button onClick={() => level(!upper)}>
              {upper ? l('Sur le pont', 'On deck') : l('Sous le pont', 'Underpass')} ⇅
            </button>
          )}
          <output aria-live="polite">
            {over !== undefined && plan ? (
              <>
                {straight} {straight === 1 ? l('case', 'cell') : l('cases', 'cells')} ·{' '}
                {path?.steps ?? 0} {l('pas', path?.steps === 1 ? 'step' : 'steps')} ·{' '}
                {path?.cost ?? 0}/{plan.budget} · {l('reste', 'left')}{' '}
                {plan.budget - (path?.cost ?? 0)}{' '}
                {path?.extra.some(Boolean) && ' (+' + path.extra.reduce((n, v) => n + v, 0) + ')'}
              </>
            ) : (
              l('Survolez une case. Cliquez pour avancer.', 'Hover a tile. Click to move.')
            )}
            {reason && <strong className="as-error">{label(reason)}</strong>}
          </output>
          {path && path.extra.some(Boolean) && (
            <div className="as-costs">
              {path.extra.map(
                (extra, i) =>
                  extra > 0 && (
                    <small key={i}>
                      {l('Pas', 'Step')} {i + 1} · {l('case', 'tile')}{' '}
                      {A.loc(b, path.nodes[i + 1]) + 1} · +{extra} {l('PM', 'MP')}
                    </small>
                  ),
              )}
            </div>
          )}
          {!preview &&
            a.rules.rules.map((rule, i) => {
              if (rule.when !== 'ability') return null
              const options = A.abilityPlan(b, s, e, g, i)
              if (!options.length || options.every((x) => x.reason === 'Profile')) return null
              const ready = options.filter((x) => !x.reason)
              return (
                <section key={i} className="as-power">
                  <div className="as-row">
                    <strong>{rule.name}</strong>
                    <small>
                      {label(rule.effect)} ×{rule.amount}
                      {rule.duration ? ' · ' + rule.duration + l(' tour(s)', ' turn(s)') : ''}
                    </small>
                  </div>
                  {options.map((x) => (
                    <small key={x.e.id}>
                      {x.e.name} · {x.reason ? label(x.reason) : '✓'}
                    </small>
                  ))}
                  <button
                    disabled={!ready.length}
                    onClick={() => action('ability', { ability: i })}
                  >
                    {l('Activer', 'Activate')} · {price('ability')!.price} {l('PA', 'AP')}
                  </button>
                </section>
              )
            })}
          {!preview && (
            <details open={!!opponent}>
              <summary>{l('Cibles et portes', 'Targets and gates')}</summary>
              <div className="as-row">
                {available.map((t) => (
                  <button
                    key={t.id}
                    aria-pressed={opponent === t}
                    onClick={() => {
                      aim(t.id)
                      show(undefined)
                    }}
                  >
                    {t.name} {A.piece(t).at + 1}
                  </button>
                ))}
              </div>
              {opponent && (
                <>
                  <b>{opponent.name}</b>
                  {gate ? (
                    <>
                      <small>{label(doorError ?? '')}</small>
                      <button
                        className="as-go"
                        disabled={doorError !== ''}
                        onClick={() => action('open', { target })}
                      >
                        {l('Ouvrir', 'Open')} · {price('open')!.price} {l('PA', 'AP')}
                      </button>
                    </>
                  ) : (
                    <>
                      {attacks.map(({ e: o, item, reason, index, bonus, distance }) => (
                        <section key={o.id}>
                          <div className="as-row">
                            <b>{o.name}</b>
                            <select
                              aria-label={o.name}
                              value={index}
                              onChange={(v) =>
                                equip({
                                  ...gear,
                                  [o.id]: Number(v.target.value),
                                })
                              }
                            >
                              {A.profile(a, o).gear.map((q, i) => (
                                <option key={i} value={i}>
                                  {q.name}
                                </option>
                              ))}
                            </select>
                          </div>
                          <small>
                            {+distance.toFixed(1)}/{item.range} {label(a.rules.distance)} ·{' '}
                            {reason ? (
                              label(reason)
                            ) : (
                              <>
                                {item.dice}d{item.sides} {sign(bonus)} ≥ {item.threshold} → −
                                {item.damage} ♥ / ✓
                              </>
                            )}
                          </small>
                        </section>
                      ))}
                      {A.ordered(a)
                        .filter(
                          (r) =>
                            ['hit', 'miss'].includes(r.when) &&
                            A.matches(r, A.profile(a, opponent), opponent) &&
                            (!r.where ||
                              [
                                ...A.profile(a, opponent).tags,
                                ...A.zones(b, s, opponent, A.piece(opponent).at).flatMap(
                                  (z) => z.tags,
                                ),
                              ].includes(r.where)),
                        )
                        .map((r, i) => (
                          <small key={i}>
                            {label(r.when)} · {r.name} → {label(r.effect)} ×{r.amount}
                          </small>
                        ))}
                      <button
                        className="as-go"
                        disabled={!allowed.length}
                        onClick={() => action('attack', { target, gear })}
                      >
                        {l('Lancer', 'Roll')} {[...pool].map(([s, n]) => n + 'd' + s).join(' + ')} ·{' '}
                        {price('attack')!.price} {l('PA', 'AP')}
                      </button>
                    </>
                  )}
                </>
              )}
            </details>
          )}
        </>
      )}
      {!preview && (
        <>
          {last && (
            <>
              <div className="as-row">
                <b>{l('Table de dés', 'Dice tray')}</b>
                <button onClick={() => show(undefined)}>×</button>
              </div>
              <Rolls event={last} key={last.revision} />
            </>
          )}
          <div className="as-row">
            {s.phase + 1 < s.phases.length && (
              <button
                disabled={!enabled || s.winner !== null}
                onClick={() => send({ type: 'phase' })}
              >
                {l('Phase suivante', 'Next phase')}
              </button>
            )}
            <button disabled={!enabled || s.winner !== null} onClick={() => send({ type: 'end' })}>
              {l('Fin du tour', 'End turn')} →
            </button>
          </div>
          {event && <p>{event.message}</p>}
          {event?.type === 'end' && event.trace.map((line, i) => <small key={i}>{line}</small>)}
          <details>
            <summary>
              {l('Journal', 'History')} · {s.events.length}
            </summary>
            {s.events.map((ev) => (
              <section key={ev.revision}>
                <b>
                  #{ev.revision} {ev.message}
                </b>
                {ev.rolls && (
                  <button onClick={() => show(ev.revision)}>
                    {l('Voir les dés', 'View dice')}
                  </button>
                )}
                {ev.trace.map((msg, i) => (
                  <small key={i}>{label(msg)}</small>
                ))}
              </section>
            ))}
          </details>
        </>
      )}
    </div>
  )
  return {
    panel,
    tactical,
    destinations: paths.map(([, path]) => path.positions[e!.id].at(-1)!),
    targets: opponent ? [opponent.id] : [],
  }
}
