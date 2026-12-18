import { useEffect, useMemo, useState } from 'react'
import { RollLine } from '../ActionRecap'
import { dieResult, resultColors } from '@tableverse/game-schema'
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
import { locale, localized as l, translate, sideLabel, templateLabel } from '../i18n'
import { w, describeWords } from './wordLabels'
import './astra.css'

export { l }
export const at = (b: Board, p: Vec) => {
  const q = nearest(b, p[0], p[2])
  return q.i + q.j * b.cols
}
const reasons: Record<string, string> = {
  'Invalid starting areas': 'Zones de départ manquantes, superposées ou hors du plateau',
  'Outside starting area': 'Hors de la zone de départ du camp',
  'Deployment in progress': 'Placement des armées en cours',
  'Not your miniature': 'Cette figurine appartient à un autre camp',
  'Incomplete army': 'Il reste des figurines à placer',
  'Army ready': 'Armée prête',
  'Not placed': 'Figurine en réserve',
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
    .map((v) =>
      describeWords(
        locale === 'ja' && !Object.hasOwn(reasons, v)
          ? templateLabel(v)
          : l(Object.hasOwn(reasons, v) ? reasons[v] : templateLabel(v), translate(sideLabel(v))),
      ),
    )
    .join(' · ')
function journal(message: string) {
  const text = label(message)
  if (locale === 'ja')
    return text
      .replace(/(\d+) steps? · (\d+(?:\.\d+)?) MP$/, '$1歩 · 移動力$2')
      .split(' → ')
      .map(templateLabel)
      .join(' → ')
  if (locale !== 'fr') return text
  return text
    .replace(/(\d+) steps? · (\d+(?:\.\d+)?) MP$/, '$1 pas · $2 PM')
    .replace(/(\d+) HP$/, '$1 PV')
    .split(' → ')
    .map(templateLabel)
    .join(' → ')
}
function Rolls({ event }: { event: GameEvent }) {
  const dice = event.rolls!.flatMap((r) =>
    r.values.map((value, i) => ({ value, sides: r.sides, color: resultColors[dieResult(r, i)] })),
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
        <RollLine key={i} roll={roll} />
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
      !!e &&
      !s?.astra?.deployment &&
      !s?.astra?.allocation &&
      e.components.Ownership === seat &&
      enabled &&
      s?.active === seat &&
      s.winner === null
  const scouting = s?.astra?.scouting
  const g =
    scouting || a?.mode === 'skirmish'
      ? 'individual'
      : a?.army.activation === 'choice'
        ? mode !== 'individual' && e && !A.piece(e)[mode]
          ? 'individual'
          : mode
        : (a?.army.activation ?? 'individual')
  // Each click saves a complete path so undo removes one waypoint, not one tile.
  const [drafts, setDrafts] = useState<number[][]>()
  const prefix = drafts?.at(-1)
  const plan = useMemo(
    () => (a && e && s && active ? A.routes(b, s, e, g, false, prefix) : undefined),
    [s, b, e, g, a, active, prefix],
  )
  const event = s?.events[0]
  useEffect(() => {
    setDrafts(undefined)
  }, [selected, s?.revision, seat, g, active])
  useEffect(() => {
    aim('')
    equip({})
    hover(undefined)
  }, [selected, s?.revision, seat])
  useEffect(() => {
    if (event?.rolls && event.revision === s?.revision) show(event.revision)
    else show(undefined)
  }, [s?.revision, seat])
  const deployment = useDeployment(b, s, seat, enabled, selected)
  if (deployment) return deployment
  if (!s?.astra || !a) return
  const { select, send } = useEditor.getState(),
    area = b.cols * b.rows
  const price = (kind: Exclude<AstraAction['kind'], 'allocate' | 'advance'>) =>
    e && A.actionCost(s, e, g, kind)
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
  const end = prefix?.at(-1)
  const locked = end === undefined ? undefined : plan?.map.get(end)
  const canExtend = (n: number) => {
    const route = plan?.map.get(n)
    return !!route && route.cost <= plan!.budget && !prefix?.includes(n)
  }
  const paths = plan
    ? [...plan.map].filter(
        ([n]) => n === dest(n % area) && (drafts ? canExtend(n) : !plan.errors.has(n)),
      )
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
    e && active && !scouting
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
              return (
                describeWords(templateLabel(x.name)) +
                ' · ' +
                label(x.kind) +
                ' ×' +
                x.amount +
                ' · ' +
                duration
              )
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
    const cell = dest(n)
    const route = plan?.map.get(cell)
    if (!route) return
    if (drafts) {
      if (canExtend(cell)) setDrafts([...drafts, route.nodes.slice(1)])
    } else if (!plan?.errors.has(cell)) action('move', { dest: cell })
  }
  const objectives = a.field.zones
    .filter((z) => z.objective && z.cells.length)
    .map((z) => ({ z, control: A.control(s, z) }))
  const sideName = (i: number) => s.players[i].team || sideLabel(s.players[i].name)
  const tactical: SceneProps['tactical'] = {
    objectives: objectives.map(({ z, control }) => ({
      point: A.center(b, z.cells[0]),
      color: control.state === 'held' ? s.players[control.seat].color : '#ffce72',
      name: z.name,
      points: z.objective!.points,
    })),
    select: pick,
    hover: (p) => hover(at(b, p)),
    paths: Object.values(
      (k !== undefined && canExtend(k) ? path : (locked ?? path))?.positions ?? {},
    ),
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
  const sprint = e ? A.advanceReason(s, e, g) : ''
  const pending = s.astra.allocation
  const allocation = pending ? A.candidates(s) : []
  const flags = e ? s.astra.stats[e.id]?.memory : undefined
  const panel = (
    <div className="as-panel">
      <div className="as-row">
        <b style={{ color: s.players[s.active].color }}>
          {templateLabel(s.players[s.active].name)}
        </b>
        <span>
          {templateLabel(s.phases[s.phase])} · {l('Tour', 'Turn')} {s.turn}
        </span>
      </div>
      {scouting && (
        <section className="as-objective">
          <b>{l('Éclaireurs · avant le premier tour', 'Scouts · before turn one')}</b>
          <p>
            {l('Déplacez un éclaireur gratuitement ou passez.', 'Move a scout for free or pass.')}
          </p>
        </section>
      )}
      {!preview && objectives.length > 0 && (
        <section className="as-objective">
          <strong>{l('Contrôle en fin de manche', 'Control at round end')}</strong>
          {objectives.map(({ z, control }, i) => (
            <div key={i} className="as-row">
              <span>
                ⚑ {templateLabel(z.name)} · +{z.objective!.points}
                <small style={{ display: 'block' }}>
                  {[
                    z.seat >= 0 ? sideName(z.seat) : '',
                    z.keyword ? templateLabel(z.keyword) : '',
                    z.objective!.mode === 'majority'
                      ? l('Majorité', 'Majority')
                      : l('Sans rival', 'Uncontested'),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </small>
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
          .filter(
            (o) =>
              A.live(o) &&
              o.components.Ownership === seat &&
              (!scouting || s.astra!.stats[o.id].memory?.free),
          )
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
              {templateLabel(o.name)} · {o.components.Unit!.health} ♥
            </button>
          ))}
      </div>
      {pending && (
        <section className="as-power">
          <b>{l('Allocation · choisissez la figurine', 'Allocation · choose a miniature')}</b>
          <p>
            {pending.pool.reduce((n, v) => n + v.count, 0)}{' '}
            {l(
              'blessure(s) à résoudre. Priorité aux blessés, chef en dernier.',
              'wound(s) left. Wounded models first, leader last.',
            )}
          </p>
          {allocation.map((o) => (
            <button
              key={o.id}
              disabled={!enabled || seat !== s.active}
              onClick={() =>
                send({
                  type: 'astra',
                  kind: 'allocate',
                  group: 'individual',
                  id: o.id,
                  revision: s.revision,
                })
              }
            >
              {templateLabel(o.name)} · {A.piece(o).at + 1} · {o.components.Unit!.health} ♥
            </button>
          ))}
        </section>
      )}
      {!pending && !active && (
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
            {templateLabel(e.name)} · {e.components.Unit!.health} ♥
          </strong>
          {a.rules.language && (
            <div className="kw-history">
              {Object.entries(A.traitsOf(s, e)).map(([k, v]) => (
                <span key={k}>{w(k).replace(/\bX\b/, String(v))}</span>
              ))}
              {flags?.free && (
                <span>
                  {l('Déplacement gratuit', 'Free move')} · {flags.free}
                </span>
              )}
              {[...new Set(flags?.turn)].map((k) => (
                <span key={k}>{w('done.' + k)}</span>
              ))}
              {flags?.flags?.map((f) => (
                <span key={f.key}>
                  {templateLabel(f.name)} · {f.value ? '＋' : '−'} {w(f.key)}
                </span>
              ))}
            </div>
          )}
          {badges[e.id] && <small style={{ whiteSpace: 'pre-line' }}>{badges[e.id].text}</small>}
        </>
      )}
      {active && e && cost && (
        <>
          {!scouting && a.army.activation === 'choice' && (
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
            {l('Déplacement', 'Move')} · {g === 'individual' && flags?.free ? 0 : cost.price}{' '}
            {l('PA', 'AP')} · {plan?.budget} {l('points de mouvement', 'movement points')}
          </p>
          <div className="as-row">
            <button
              aria-pressed={!drafts}
              onClick={() => {
                setDrafts(undefined)
                hover(undefined)
              }}
            >
              {l('Trajet direct', 'Direct route')}
            </button>
            <button aria-pressed={!!drafts} onClick={() => setDrafts(drafts ?? [])}>
              {l('Points de passage', 'Waypoints')}
            </button>
          </div>
          {drafts && plan && (
            <>
              <small>
                {l(
                  'Cliquez sur les cases à traverser, puis validez le déplacement.',
                  'Click tiles along your route, then confirm the move.',
                )}
              </small>
              <p aria-live="polite">
                {[A.node(b, e), ...drafts.map((d) => d.at(-1)!)]
                  .map((n) => String(A.loc(b, n) + 1) + (n >= area ? ' ↑' : ''))
                  .join(' → ')}{' '}
                · {locked?.cost ?? 0}/{plan.budget} {l('PM', 'MP')}
              </p>
              {end !== undefined && plan.errors.has(end) && (
                <small className="as-error">
                  {label(plan.errors.get(end)!)} ·{' '}
                  {l('Continuez le trajet.', 'Continue the route.')}
                </small>
              )}
              <div className="as-row">
                <button
                  disabled={!drafts.length}
                  onClick={() => {
                    setDrafts(drafts.slice(0, -1))
                    hover(undefined)
                  }}
                >
                  {l('Annuler la dernière étape', 'Undo waypoint')}
                </button>
                <button
                  disabled={!locked || end === undefined || plan.errors.has(end)}
                  onClick={() => action('move', { dest: end, route: prefix })}
                >
                  {l('Valider le déplacement', 'Confirm move')}
                </button>
              </div>
            </>
          )}
          {a.rules.language && !preview && !flags?.free && (
            <div className="as-row">
              <button disabled={!!sprint} onClick={() => action('advance')}>
                {l('Avance', 'Advance')} · {flags?.advance ? '+' + flags.advance : '+1d6'}
              </button>
              {sprint && !flags?.advance && <small>{label(sprint)}</small>}
            </div>
          )}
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
            ) : drafts ? (
              l('Survolez pour prévisualiser.', 'Hover to preview.')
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
            !scouting &&
            a.rules.rules.map((rule, i) => {
              if (rule.when !== 'ability') return null
              const options = A.abilityPlan(b, s, e, g, i)
              if (!options.length || options.every((x) => x.reason === 'Profile')) return null
              const ready = options.filter((x) => !x.reason)
              return (
                <section key={i} className="as-power">
                  <div className="as-row">
                    <strong>{templateLabel(rule.name)}</strong>
                    <small>
                      {label(rule.effect)} ×{rule.amount}
                      {rule.duration ? ' · ' + rule.duration + l(' tour(s)', ' turn(s)') : ''}
                    </small>
                  </div>
                  {options.map((x) => (
                    <small key={x.e.id}>
                      {templateLabel(x.e.name)} · {x.reason ? label(x.reason) : '✓'}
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
          {!preview && !scouting && (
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
                    {templateLabel(t.name)} {A.piece(t).at + 1}
                  </button>
                ))}
              </div>
              {opponent && (
                <>
                  <b>{templateLabel(opponent.name)}</b>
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
                      {attacks.map(({ e: o, item, reason, index, bonus, distance, detail }) => (
                        <section key={o.id}>
                          <div className="as-row">
                            <b>{templateLabel(o.name)}</b>
                            <select
                              aria-label={templateLabel(o.name)}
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
                                  {templateLabel(q.name)}
                                </option>
                              ))}
                            </select>
                          </div>
                          <small>
                            {+distance.toFixed(1)}/{item.range} {label(a.rules.distance)} ·{' '}
                            {reason ? (
                              label(reason)
                            ) : detail ? (
                              <span className="kw-preview">
                                <b>
                                  {detail.dice}d6 · {w('JET01')}{' '}
                                  {detail.autoHit ? '✓' : item.threshold + '+ ' + sign(bonus)}
                                </b>
                                {w('JET02')}{' '}
                                {detail.autoWound
                                  ? '✓'
                                  : detail.wound + '+ ' + sign(detail.woundBonus)}{' '}
                                · {detail.strength} / {detail.toughness}
                                <br />
                                {w('JET03')}{' '}
                                {detail.autoSave || detail.save === 1 ? '✓' : detail.save + '+'} · −
                                {detail.ignore ? 0 : item.damage} ♥
                                {(detail.pen > 0 || detail.cover > 0) && (
                                  <span>
                                    {w('STA11').replace(/\bX\b/, String(detail.pen))} · {w('TER11')}{' '}
                                    {detail.cover}
                                  </span>
                                )}
                                {detail.notes.map((n, i) => (
                                  <span key={i}>{label(n)}</span>
                                ))}
                              </span>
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
                            {label(r.when)} · {templateLabel(r.name)} → {label(r.effect)} ×
                            {r.amount}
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
            {!scouting && !pending && s.phase + 1 < s.phases.length && (
              <button
                disabled={!enabled || s.winner !== null}
                onClick={() => send({ type: 'phase' })}
              >
                {l('Phase suivante', 'Next phase')}
              </button>
            )}
            <button
              disabled={!!pending || !enabled || s.winner !== null}
              onClick={() => send({ type: 'end' })}
            >
              {scouting ? l('Passer les éclaireurs', 'Skip scouts') : l('Fin du tour', 'End turn')}{' '}
              →
            </button>
          </div>
          {event && <p>{journal(event.message)}</p>}
          {event?.type === 'end' && event.trace.map((line, i) => <small key={i}>{line}</small>)}
          <details>
            <summary>
              {l('Journal', 'History')} · {s.events.length}
            </summary>
            {s.events.map((ev) => (
              <section key={ev.revision}>
                <b>
                  #{ev.revision} {journal(ev.message)}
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

// The workshop and a live room use the same projected, seat-specific roster.
function useDeployment(
  b: Board,
  s: GameState | undefined,
  seat: number,
  enabled: boolean,
  selected: string,
) {
  const draft = s?.astra?.deployment
  const roster = draft?.roster
  const active = enabled && seat === s?.active
  const [warning, warn] = useState('')
  const [deck, onDeck] = useState(false)
  useEffect(() => {
    warn('')
    onDeck(false)
  }, [seat, selected, s?.revision])
  const placed = new Map(s?.entities.map((e) => [e.id, e]))
  const remaining = roster?.filter((e) => !placed.has(e.id)) ?? []
  const current = roster?.find((e) => e.id === selected) ?? remaining[0]
  const options = useMemo(() => {
    const result = new Map<number, { dest: number; reason: string; point?: Vec }>()
    if (!s || !current || !active || !draft) return result
    const area = b.rows * b.cols
    const surface = A.geometry(b, s.astra!.books, s.entities)
    for (const n of s.astra!.books.field.starts![seat]) {
      const bridge = surface(n + area)
      const dest = bridge && (deck || !surface(n)) ? n + area : n
      const { reason, figure } = A.deploymentSpot(b, s, current, dest)
      result.set(n, { dest, reason, point: figure?.components.Transform.position })
    }
    return result
  }, [b, s, current, active, deck, seat, draft])
  if (!s || !roster || !draft) return
  const { select, send } = useEditor.getState()
  const player = s.players[s.active]
  const complete = !remaining.length
  const bridge = s.entities.some(
    (e) => A.profile(s.astra!.books, e).role === 'bridge' && options.has(A.piece(e).at),
  )
  const tactical: SceneProps['tactical'] = {
    hover: () => {},
    select: (id, pos) => {
      if (!active) return
      const hit = placed.get(id)
      if (hit && A.live(hit) && hit.components.Ownership === seat) {
        select(hit.id)
        return
      }
      if (!current) return
      const n = hit ? A.piece(hit).at : at(b, pos)
      const spot = options.get(n)
      if (!spot || spot.reason) {
        warn(label(spot?.reason || 'Outside starting area'))
        return
      }
      send({
        type: 'deployment',
        kind: 'place',
        revision: s.revision,
        id: current.id,
        dest: spot.dest,
      })
      select('')
    },
    cells: [...options.values()].flatMap((o) => (!o.reason && o.point ? [o.point] : [])),
  }
  const panel = (
    <div className="as-panel deployment-panel">
      <small>
        {l('Avant le premier tour', 'Before turn one')} · {s.active + 1}/{s.players.length}
      </small>
      <h3>{l('Déploiement', 'Deployment')}</h3>
      <strong style={{ color: player.color }}>{sideLabel(player.name)}</strong>
      {!active ? (
        <p role="status">
          {seat === s.active
            ? l('En attente des joueurs…', 'Waiting for players…')
            : l(
                'Ce camp place ses figurines. Les positions seront révélées quand tous les camps auront validé.',
                'This side is placing its miniatures. Positions are revealed once all sides confirm.',
              )}
        </p>
      ) : (
        <>
          <p>
            {complete
              ? l(
                  'Clique sur une figurine pour la déplacer ou confirme ton placement.',
                  'Select a miniature to move it or confirm your layout.',
                )
              : l(
                  'Choisis une figurine puis clique sur une case dorée. Les autres camps ne voient pas encore tes positions.',
                  'Choose a miniature and click a gold space. Your positions are still hidden from other sides.',
                )}
          </p>
          <strong role="status">
            {l('Figurines placées', 'Miniatures placed')} · {roster.length - remaining.length}/
            {roster.length}
          </strong>
          {warning && (
            <p role="alert" className="as-error">
              {warning}
            </p>
          )}
          <div className="deployment-roster">
            {roster.map((e, i) => {
              const q = placed.get(e.id)
              return (
                <button
                  key={e.id}
                  aria-pressed={current === e}
                  onClick={() => {
                    select(e.id)
                    warn('')
                  }}
                >
                  <span>
                    {i + 1}. {templateLabel(e.name)}
                  </span>
                  <small>{q ? '✓ #' + (A.piece(q).at + 1) : l('En réserve', 'Reserve')}</small>
                </button>
              )
            })}
          </div>
          {bridge && (
            <label className="as-flag">
              <input type="checkbox" checked={deck} onChange={(ev) => onDeck(ev.target.checked)} />
              {l('Sur le pont', 'On deck')}
            </label>
          )}
          {current && placed.has(current.id) && (
            <button
              onClick={() => {
                send({ type: 'deployment', kind: 'reserve', id: current.id, revision: s.revision })
              }}
            >
              {l('Remettre en réserve', 'Return to reserve')}
            </button>
          )}
          <button
            onClick={() => {
              select('')
              send({ type: 'deployment', kind: 'default', revision: s.revision })
            }}
          >
            {l('Placement par défaut', 'Default layout')}
          </button>
          <button
            className="as-go"
            disabled={!complete}
            onClick={() => {
              select('')
              send({ type: 'deployment', kind: 'ready', revision: s.revision })
            }}
          >
            {l('Valider mon déploiement', 'Confirm deployment')}
          </button>
        </>
      )}
    </div>
  )
  return { tactical, panel, targets: [], destinations: [] }
}
