import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Eye } from 'lucide-react'
import type { RoomView } from '@tableverse/networking'
import { Portrait } from './Portrait'
import { spectatorSlots, spectatorName } from './Rooms'
import { translate as t } from './i18n'
import { useVoice } from './voice'

// The hand, score strip and video player all resize independently of the window.
// Measure in canvas coordinates, including when the TV takes the top of a phone.
export function useTableInsets(enabled: boolean, hand: boolean, measuring: boolean) {
  const stage = useRef<HTMLDivElement>(null)
  const [padding, set] = useState({ top: 0, bottom: 0 })
  useLayoutEffect(() => {
    const host = stage.current
    const page = host?.closest('.at-table')
    if (!enabled || !host || !page) return
    const upper = Array.from(page.querySelectorAll('.felt-bar,.felt-view,.felt-scores'))
    const lower = Array.from(
      page.querySelectorAll('.felt-status,.hand-actions,.card-rack,.duel-controls'),
    )
    const measure = () => {
      const area = host.getBoundingClientRect()
      const top = Math.max(0, ...upper.map((el) => el.getBoundingClientRect().bottom - area.top))
      const bottom = Math.max(0, ...lower.map((el) => area.bottom - el.getBoundingClientRect().top))
      set((old) => (old.top === top && old.bottom === bottom ? old : { top, bottom }))
    }
    measure()
    const resize = new ResizeObserver(measure)
    for (const el of [host, ...upper, ...lower]) resize.observe(el)
    window.addEventListener('resize', measure)
    return () => {
      resize.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [enabled, hand, measuring])
  return { stage, padding }
}

// Names and portraits remain available even when deliberately zooming in on a piece.
export function TablePeople({ view, score }: { view: RoomView; score?: (i: number) => ReactNode }) {
  const { game, seat, presence, hall } = view
  const talking = useVoice((s) => s.talking)
  const occupied = new Set(Object.values(hall?.slots ?? {}))
  const around = Object.keys(hall?.presence ?? {})
    .map(Number)
    .filter((id) => !occupied.has(id))
  const watchers = spectatorSlots(view)
  const order = game.players.map((_, i) => i)
  if (seat > 0) order.unshift(...order.splice(seat, 1))
  const spectators = watchers.map((id) => ({
    person: presence[id],
    id,
    name: presence[id].name || spectatorName(id),
  }))
  const nearby = around.map((id) => ({
    person: hall!.presence[id],
    id,
    name: hall!.presence[id].name || (id < 0 ? spectatorName(id) : t('Joueur') + ' ' + (id + 1)),
  }))
  const visitors = [...spectators, ...nearby]
  if (seat < 0)
    visitors.sort(
      (a, b) => Number(b.person === presence[seat]) - Number(a.person === presence[seat]),
    )
  return (
    <div className="felt-scores" aria-label={t('Participants')} role="list">
      {visitors.length > 0 && (
        <div className="watching" role="listitem" title={visitors.map((v) => v.name).join(', ')}>
          <Eye size={14} />
          {visitors.map(({ person, id, name }, index) => (
            <i
              key={(index < spectators.length ? 's' : 'h') + id}
              title={name}
              role="img"
              aria-label={name + (person === presence[seat] ? ' ' + t('(vous)') : '')}
              data-self={person === presence[seat]}
            >
              <Portrait person={person} />
            </i>
          ))}
        </div>
      )}
      {order.map((i) => {
        const p = game.players[i],
          person = presence[i]
        const name = person?.name || p.name
        return (
          <div
            key={i}
            className="score-seat"
            data-team={game.match?.teams?.[i]}
            data-exposed={game.match?.id === 'gale' && game.match.classic?.exposed === i}
            role="listitem"
            data-self={seat === i}
            style={{ color: p.color }}
            data-active={
              game.winner === null
                ? game.active === i
                : (game.match?.victors.includes(i) ?? game.winner === i)
            }
            data-speaking={talking.includes(i)}
          >
            {person && <Portrait person={person} />}
            <div>
              <b title={name}>
                {game.match?.teams && <em>{game.match.teams[i]}</em>}
                {seat === i ? (
                  <>
                    {t('Vous')}
                    <span className="seat-name"> · {name}</span>
                  </>
                ) : (
                  name
                )}
                {game.match?.sealed[i] !== undefined && game.match.sealed[i] !== -1 ? ' ✓' : ''}
              </b>
              {score && (
                <span className="seat-score" key={p.points}>
                  {score(i)}
                </span>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
