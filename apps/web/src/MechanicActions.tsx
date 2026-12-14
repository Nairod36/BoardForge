import { useState } from 'react'
import { useEditor } from '@tableverse/editor'
import { skillChoices } from '@tableverse/engine'
import {
  type Board,
  type GameState,
  type GameAction,
  cardPowers,
  skillTypes,
  phaseActions,
} from '@tableverse/game-schema'
import { Sparkles, X } from 'lucide-react'
import { Icon } from './controls'
import './mechanics.css'

type Props = { game: GameState; seat: number; board: Board; disabled?: boolean }
export function MechanicMenu(props: Props) {
  const [open, set] = useState(false)
  const { game, seat } = props,
    r = game.runtime
  if (!r || seat < 0 || game.winner !== null || (!r.menu && !r.pending)) return null
  return (
    <>
      <Icon title="Talents et dialogues" active={open} onClick={() => set(!open)}>
        {open ? <X /> : <Sparkles />}
      </Icon>
      {(open || r.pending) && (
        <div className="mk-float">
          <MechanicActions {...props} />
        </div>
      )}
    </>
  )
}
export function MechanicActions({ game: s, seat, board, disabled }: Props) {
  const send = useEditor((e) => e.send)
  const r = s.runtime,
    p = s.players[seat],
    menu = r?.menu
  if (!r || !p || s.winner !== null) return null
  const j = r.journeys[seat]
  const run = (
    kind: Extract<GameAction, { type: 'craft' }>['kind'],
    index: number,
    source?: string,
    target?: string,
  ) =>
    send({ type: 'craft', kind, index, ...(source !== undefined ? { source, target } : {}) }, seat)
  if (r.pending) {
    const hit = r.pending
    if (hit.kind === 'riposte')
      return (
        <div className="mk-live" role="status">
          <strong>Riposte · {s.players[hit.seat].name}</strong>
          {hit.seat === seat ? (
            <>
              <button className="mk-primary" disabled={disabled} onClick={() => run('reply', 0)}>
                Riposter · {hit.value} dégâts
              </button>
              <button disabled={disabled} onClick={() => run('reply', -1)}>
                Laisser passer
              </button>
            </>
          ) : (
            <small>En attente de la riposte…</small>
          )}
        </div>
      )
    return (
      <div className="mk-live" role="status">
        <strong>
          {s.players[hit.seat].name} · {hit.value}{' '}
          {hit.kind === 'draw' ? 'cartes à piocher' : 'dégâts'}
        </strong>
        {seat === hit.seat ? (
          <>
            <small>
              Réagissez à l’action de {s.players[hit.source].name} avant de reprendre le tour.
            </small>
            {p.hand.map(
              (c, i) =>
                c.ability &&
                ['counter', 'shield', 'retaliate'].includes(c.ability.kind) && (
                  <button
                    className="mk-primary"
                    key={i}
                    disabled={disabled || p.gold < c.cost}
                    onClick={() => run('reply', i)}
                  >
                    {c.name} · {cardPowers[c.ability.kind]}{' '}
                    {c.ability.kind === 'counter' ? '×' + c.ability.amount : ''}
                    {c.cost ? ' · ' + c.cost + ' or' : ''}
                  </button>
                ),
            )}
            <button disabled={disabled} onClick={() => run('reply', -1)}>
              Encaisser
            </button>
          </>
        ) : (
          <small>En attente de sa réponse…</small>
        )}
      </div>
    )
  }
  if (!menu || s.active !== seat) return null
  const { roles, skills, dialogue, allowed, phase } = menu
  const role = roles.find((x) => x.id === j.role)
  const limit = !!phase?.limit && r.spent >= phase.limit
  const canSkill = !phase || phase.allow.includes('skill')
  const canTalk = !phase || phase.allow.includes('dialogue')
  return (
    <div className="mk-live">
      <div className="mk-stats">
        <strong>{role?.name ?? p.name}</strong>
        <span>{j.xp} XP</span>
        <span>{p.gold} or</span>
        <span>{p.points} pts</span>
        {!!j.counter && <span>Compteur · {j.counter}</span>}
      </div>
      {phase && (
        <div>
          <strong className="mk-stage">
            {s.phases[s.phase]} {phase.limit ? ' · ' + r.spent + '/' + phase.limit : ''}
          </strong>
          <small>
            {limit
              ? 'Limite atteinte'
              : phase.allow.map((a) => phaseActions[a]).join(' · ') || 'Aucune action prévue'}
          </small>
          {s.entities.some((e) => e.components.Unit) && s.phase < s.phases.length - 1 && (
            <button disabled={disabled} onClick={() => send({ type: 'phase' })}>
              Phase suivante
            </button>
          )}
        </div>
      )}
      {roles.length > 0 && !role && (
        <div>
          <strong>Choisir ma classe</strong>
          {roles.map((x, i) => (
            <button disabled={disabled} key={x.id} onClick={() => run('role', i)}>
              {x.name} · +{x.xp} XP · +{x.gold} or
            </button>
          ))}
        </div>
      )}
      {dialogue && canTalk && (
        <div>
          <strong>{dialogue.speaker}</strong>
          <span>{dialogue.line}</span>
          {dialogue.choices.map((x, i) => (
            <button
              key={i}
              disabled={disabled || limit || !allowed.includes(i)}
              onClick={() => run('dialogue', i)}
            >
              {x.title}
              {!allowed.includes(i) ? ' · condition non remplie' : ''}
            </button>
          ))}
        </div>
      )}
      {skills.map((x, i) => {
        if (x.role && x.role !== j.role) return null
        const learned = j.learned.includes(x.id)
        const required =
          x.parent && !j.learned.includes(x.parent)
            ? skills.find((v) => v.id === x.parent)
            : undefined
        const cooldown = Math.max(0, (j.ready[i] ?? 0) - j.tick)
        const off =
          disabled ||
          !!cooldown ||
          p.gold < x.cost ||
          !canSkill ||
          limit ||
          (s.actions?.remaining ?? 1) <= 0
        const area = ['blast', 'restore'].includes(x.effect)
        const choices = learned && area && !off ? skillChoices(s, board, seat, x) : []
        return (
          <details key={x.id} open={learned || undefined}>
            <summary>
              {x.name} ·{' '}
              {learned ? (cooldown ? cooldown + ' tour(s)' : x.cost + ' or') : x.xp + ' XP'}
            </summary>
            <small>
              {skillTypes[x.effect]} · {x.power}{' '}
              {area ? ' · portée ' + x.range + ' · rayon ' + x.radius : ''} · {x.turns} tour(s)
            </small>
            {!learned ? (
              <button
                disabled={disabled || !!required || x.xp > j.xp}
                onClick={() => run('learn', i)}
              >
                {required ? 'Requiert ' + required.name : 'Apprendre · ' + x.xp + ' XP'}
              </button>
            ) : !area ? (
              <button disabled={off} onClick={() => run('skill', i)}>
                Utiliser {x.name}
              </button>
            ) : choices.length ? (
              <div>
                {choices.map((c) => (
                  <button
                    key={c.source + '-' + c.target}
                    onClick={() => run('skill', i, c.source, c.target)}
                  >
                    {c.label} · {c.area.length} cible(s)
                  </button>
                ))}
              </div>
            ) : (
              <p>{off ? 'Indisponible ce tour' : 'Activez une figurine à portée de la cible.'}</p>
            )}
          </details>
        )
      })}
    </div>
  )
}
