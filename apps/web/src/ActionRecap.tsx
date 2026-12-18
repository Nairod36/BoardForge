import { useEffect, useState, useRef } from 'react'
import { createPortal } from 'react-dom'
import { Bot, ChevronLeft, ChevronRight, Dices, Pause, Play, X, Check, Swords } from 'lucide-react'
import {
  actionPages,
  dieResult,
  pageTime,
  type GameState,
  type EnemyStep,
  type AstraRoll,
  type PublicRoll,
  type GameEvent,
} from '@tableverse/game-schema'
import type { RoomView } from '@tableverse/networking'
import { localized as l, gameText, templateLabel } from './i18n'
import { w, describeWords } from './astra/wordLabels'
import './actionRecap.css'

export function RollLine({ roll, owner }: { roll: PublicRoll | AstraRoll; owner?: string }) {
  const states = roll.values.map((_, i) => dieResult(roll, i))
  const hits = states.filter((v) => v === 'success').length
  const fails = states.filter((v) => v === 'failure').length
  const bonus = roll.bonus ?? 0
  const title =
    'item' in roll
      ? w(roll.item)
      : roll.kind === 'save'
        ? l('Sauvegarde', 'Save')
        : roll.kind === 'check'
          ? l('Test', 'Check')
          : roll.kind === 'attack'
            ? l('Attaque', 'Attack')
            : ''
  const actor = roll.name ? templateLabel(roll.name) : owner
  const status = {
    success: l('Réussite', 'Success'),
    failure: l('Échec', 'Failure'),
    ignored: l('Dé écarté', 'Discarded'),
    neutral: l('Résultat', 'Result'),
  }
  return (
    <div className="roll-line">
      <div className="roll-heading">
        <strong>{[actor, title].filter(Boolean).join(' · ')}</strong>
        <span>
          d{roll.sides}
          {bonus ? (bonus > 0 ? ' + ' : ' − ') + Math.abs(bonus) : ''}
          {hits + fails ? ' ≥ ' + roll.threshold : ''}
        </span>
        {'kind' in roll && roll.kind === 'initiative' && <b>= {roll.values[0] + bonus}</b>}
      </div>
      <div className="roll-faces">
        {roll.values.map((v, i) => {
          const state = states[i]
          return (
            <span
              key={i}
              data-result={state}
              title={status[state]}
              aria-label={v + ' · ' + status[state]}
              style={{ animationDelay: Math.min(i, 8) * 55 + 'ms' }}
            >
              {v}
              {state === 'success' ? <Check /> : state === 'failure' ? <X /> : null}
            </span>
          )
        })}
      </div>
      {hits + fails > 0 && (
        <div className="roll-counts">
          <b>
            {hits} {l(hits > 1 ? 'réussites' : 'réussite', hits === 1 ? 'success' : 'successes')}
          </b>
          <b>
            {fails} {l(fails > 1 ? 'échecs' : 'échec', fails === 1 ? 'failure' : 'failures')}
          </b>
          {states.includes('ignored') && (
            <span>{l('Dé barré = écarté', 'Crossed out = discarded')}</span>
          )}
        </div>
      )}
    </div>
  )
}

type Props = { game: GameState; presence?: RoomView['presence'] }
function relevant(event: GameEvent, presence: Props['presence']) {
  return (
    event.dice?.length ||
    event.rolls?.length ||
    event.enemies?.length ||
    presence?.[event.player]?.bot
  )
}
// Only the projected event log is used here, including when replaying an older turn.
export function ActionRecap({ game, presence }: Props) {
  const current = game.events[0]
  const [review, setReview] = useState<number>()
  const [closed, close] = useState<number>()
  const seat = game.runtime?.pending?.seat ?? game.active
  const thinking = game.winner === null && presence?.[seat]?.bot
  const history = game.events.filter((e) => relevant(e, presence))
  const selected = history.find((e) => e.revision === review)
  const live =
    current?.revision === game.revision && relevant(current, presence) ? current : undefined
  const event = selected ?? (closed === game.revision ? undefined : live)
  const name = (seat: number) =>
    presence?.[seat]?.name || game.players[seat]?.name || l('Adversaire', 'Opponent')
  if (!event && !thinking && !history.length) return null
  return createPortal(
    <div className="action-recap">
      {event ? (
        <RecapCard
          key={event.revision + '-' + !!selected}
          event={event}
          name={name}
          isBot={!!presence?.[event.player]?.bot}
          review={!!selected}
          history={history}
          choose={setReview}
          close={() => {
            setReview(undefined)
            if (!selected || event.revision === game.revision) close(game.revision)
          }}
        />
      ) : (
        <button
          className="recap-mini"
          disabled={!history.length}
          title={l('Historique des actions', 'Action history')}
          onClick={() => setReview(history[0]?.revision)}
        >
          {thinking ? (
            <>
              <Bot size={16} />
              {name(seat)} · {l('réfléchit…', 'thinking…')}
            </>
          ) : (
            <>
              <Dices size={16} />
              {l('Revoir les actions', 'Review actions')}
            </>
          )}
        </button>
      )}
    </div>,
    document.body,
  )
}
function Route({ step }: { step: EnemyStep }) {
  // Campaign coordinates run from A1 to I9.
  const point = (cell: string) => ({
    x: 5 + 10 * (cell.charCodeAt(0) - 65),
    y: 5 + 10 * (Number(cell.slice(1)) - 1),
  })
  const start = point(step.from),
    end = point(step.to),
    target = point(step.targetCell)
  return (
    <svg className="recap-grid" viewBox="0 0 90 90" aria-hidden="true">
      {Array.from({ length: 8 }, (_, i) => {
        const d = (i + 1) * 10
        return <path key={d} d={`M0 ${d}h90 M${d} 0v90`} stroke="#343e58" />
      })}
      {step.action === 'attack' && (
        <line
          x1={end.x}
          y1={end.y}
          x2={target.x}
          y2={target.y}
          stroke="#ff929c"
          strokeWidth="1.8"
          strokeDasharray="3 2"
        />
      )}
      {step.action === 'arc' ? (
        <circle cx={end.x} cy={end.y} r={30} stroke="#ff929c" fill="#ff929c22" />
      ) : (
        <rect
          x={target.x - 3.6}
          y={target.y - 3.6}
          width={7.2}
          height={7.2}
          rx="1.5"
          fill="#7ed9ff"
        />
      )}
      <line x1={start.x} y1={start.y} x2={end.x} y2={end.y} stroke="#f7c577" strokeWidth="2" />
      <circle cx={start.x} cy={start.y} r="3.5" fill="#191e2c" stroke="#f7c577" strokeWidth="1.5" />
      <circle cx={end.x} cy={end.y} r="4" fill="#f7c577" className="recap-marker" />
    </svg>
  )
}
function RecapCard({
  event,
  name,
  isBot,
  review,
  history,
  choose,
  close,
}: {
  event: GameEvent
  name: (seat: number) => string
  isBot: boolean
  review: boolean
  history: GameEvent[]
  choose: (revision: number) => void
  close: () => void
}) {
  const pages = actionPages(event)
  const [index, go] = useState(0)
  const [paused, pause] = useState(false)
  const page = pages[index]
  const step = page.step
  const duration = pageTime(page)
  // Room presence can update many times a second. Only reset the timer on a new page.
  const finish = useRef(close)
  useEffect(() => {
    finish.current = close
  }, [close])
  useEffect(() => {
    if (review || paused) return
    const timer = setTimeout(() => {
      if (index + 1 < pages.length) go(index + 1)
      else finish.current()
    }, duration)
    return () => clearTimeout(timer)
  }, [review, paused, index, duration, pages.length, finish])
  const title = step
    ? step.actor
    : page.initiative
      ? l('Initiative', 'Initiative')
      : name(event.player)
  return (
    <section className="recap-card">
      <header>
        {step ? (
          <Swords size={17} />
        ) : isBot && !page.initiative ? (
          <Bot size={18} />
        ) : (
          <Dices size={17} />
        )}
        <strong>{title}</strong>
        {pages.length > 1 && (
          <span>
            {index + 1} / {pages.length}
          </span>
        )}
        {!review && (
          <button
            aria-label={
              paused
                ? l('Reprendre la lecture', 'Resume playback')
                : l('Suspendre la lecture', 'Pause playback')
            }
            onClick={() => pause(!paused)}
          >
            {paused ? <Play /> : <Pause />}
          </button>
        )}
        <button aria-label={l('Réduire le résumé', 'Collapse recap')} onClick={close}>
          <X />
        </button>
      </header>
      <div key={index} className="recap-body" role="status" aria-live="polite">
        {step ? (
          <div className="enemy-step">
            <Route step={step} />
            <div>
              <span>{step.from === step.to ? step.to : step.from + ' → ' + step.to}</span>
              <strong>
                {step.action === 'arc'
                  ? l('Éclair de zone', 'Area lightning')
                  : step.action === 'attack'
                    ? l('Attaque', 'Attacks') + ' · ' + step.target + ' (' + step.targetCell + ')'
                    : step.action === 'move'
                      ? l('Approche', 'Approaches') +
                        ' · ' +
                        step.target +
                        ' (' +
                        step.targetCell +
                        ')'
                      : l('Reste sur place', 'Holds position')}
              </strong>
            </div>
          </div>
        ) : (
          !page.initiative && (
            <div className="recap-action">{describeWords(gameText(event.message))}</div>
          )
        )}
        {page.dice.map((roll, i) => (
          <RollLine key={i} roll={roll} owner={name(roll.seat)} />
        ))}
        {page.rolls?.map((roll, i) => (
          <RollLine key={i} roll={roll} owner={name(roll.seat ?? event.player)} />
        ))}
        {step && (step.action === 'attack' || step.action === 'arc') && (
          <div className="recap-loss">
            {step.losses.map((v) => v.name + ' −' + v.hp + l(' PV', ' HP')).join(' · ') ||
              l('Aucun dégât', 'No damage')}
          </div>
        )}
      </div>
      <footer>
        <select
          aria-label={l('Historique des actions', 'Action history')}
          value={review ? event.revision : ''}
          onChange={(e) => choose(Number(e.target.value))}
        >
          <option value="" disabled>
            {l('Historique', 'History')}
          </option>
          {history.map((e) => (
            <option key={e.revision} value={e.revision}>
              #{e.revision} · {name(e.player)} · {gameText(e.message).slice(0, 68)}
            </option>
          ))}
        </select>
        {pages.length > 1 && (
          <>
            <button
              disabled={!index}
              aria-label={l('Action précédente', 'Previous action')}
              onClick={() => go(index - 1)}
            >
              <ChevronLeft />
            </button>
            <button
              disabled={index === pages.length - 1}
              aria-label={l('Action suivante', 'Next action')}
              onClick={() => go(index + 1)}
            >
              <ChevronRight />
            </button>
          </>
        )}
      </footer>
      {!review && !paused && (
        <div
          className="recap-time"
          key={'timer' + index}
          style={{ animationDuration: duration + 'ms' }}
        />
      )}
    </section>
  )
}
