import { playerOnly } from './platform'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Check, Crown, DoorOpen, House, RotateCcw, Trophy, X } from 'lucide-react'
import { useEditor } from '@tableverse/editor'
import { astra } from '@tableverse/engine'
import {
  teamWin,
  totals,
  collection,
  face,
  galeInk,
  galeSuit,
  type GameState,
} from '@tableverse/game-schema'
import type { RoomView } from '@tableverse/networking'
import { Portrait } from './Portrait'
import { leave, sendTable, useRoom } from './Rooms'
import { inDiscord } from './DiscordActivity'
import { translate as t } from './i18n'
import './results.css'
import { useIdentity } from './identity'
import { ShareResult } from './ShareResult'

function Laurels() {
  return (
    <svg aria-hidden="true" className="laurels" viewBox="0 0 240 134">
      <defs>
        <linearGradient id="gilt" x1="0" x2="0.5" y2="1">
          <stop stopColor="#fffbd0" />
          <stop offset=".5" stopColor="#ffdd75" />
          <stop offset="1" stopColor="#dc893a" />
        </linearGradient>
      </defs>
      {[-1, 1].map((s) => (
        <g key={s} fill="url(#gilt)" transform={'translate(120 0) scale(' + s + ' 1)'}>
          <path d="M17 125 Q82 119 83 53" stroke="url(#gilt)" fill="none" strokeWidth="2" />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <g key={i} transform={'rotate(' + i * 13 + ' 14 55) translate(83 55)'}>
              <path d="M0 2Q2 -13 16 -22Q16 -6 0 2M0 3Q0 -10 -12 -16Q-13 -4 0 3" />
            </g>
          ))}
          <path d="M103 45l2 7 7 2-7 2-2 7-2-7-7-2 7-2z M74 8l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" />
        </g>
      ))}
    </svg>
  )
}
function score(game: GameState, i: number) {
  if (game.series === 'arcane') return game.players[i].health + ' ' + t('PV')
  if (game.series === 'path') return game.players[i].progress + '/' + game.variables.finish
  const m = game.match
  if (m && ['oldmaid', 'gale', 'eight', 'aurora', 'president'].includes(m.id)) {
    const n = m.handSizes[i]
    return n + ' ' + t(n > 1 ? 'cartes' : 'carte')
  }
  if (
    (m &&
      m.id !== 'prism' &&
      (!m.classic ||
        [
          'hearts',
          'boxes',
          'kalah',
          'gofish',
          'poker',
          'reversi',
          'blackjack',
          'battle',
          'go',
          'rummy',
        ].includes(m.id))) ||
    (!m && game.players.some((p) => p.points !== 0))
  )
    return Number(game.players[i].points.toFixed(2)) + ' pts'
  return ''
}
export function Results({ game, view }: { game: GameState; view?: RoomView }) {
  const logged = useIdentity((s) => s.authenticated)
  const dialog = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(true)
  const room = useRoom((s) => s.room),
    retry = useRoom((s) => s.retrying),
    maintenance = useRoom((s) => s.maintenance)
  const notice = useEditor((s) => s.notice)
  const { players, match: m } = game,
    me = view?.seat,
    result = view?.result
  const party = m?.mission?.outcome
  const winners = game.astra
    ? astra.victors(game)
    : (m?.victors.length ? m.victors : [game.winner!]).filter((i) => i >= 0)
  const teamVictory = game.astra ? winners.length > 1 : m && teamWin(m)
  const tied = game.astra
      ? game.winner === -1
      : !party && m?.id !== 'oldmaid' && !teamVictory && winners.length > 1,
    first = winners[0] ?? 0
  const profile = (i: number) => result?.players[i] ?? view?.presence[i]
  const name = (i: number) => profile(i)?.name || t(players[i].name)
  const observing = me !== undefined && me < 0
  const won = party ? party === 'won' : me !== undefined && winners.includes(me)
  const invited = result?.ready.length ?? 0
  const requested = me !== undefined && !!result?.ready.includes(me)
  const full = !view || view.connected === players.length
  const offline = view && (retry || !room?.connection.isOpen)
  const host = view?.salon && view.salon.host === me
  const available = host || view?.playingAt !== undefined
  const title = party
    ? won
      ? 'Victoire collective !'
      : 'Mission échouée'
    : t(
        tied
          ? 'Égalité !'
          : won
            ? teamVictory
              ? 'Victoire en équipe !'
              : 'Victoire !'
            : observing || !view
              ? 'Partie terminée'
              : 'Belle partie !',
      )
  const last = m?.id === 'gale' && m.handSizes[first] === 0 ? m.table[0] : undefined
  const label =
    m && !m.mission && !m.variant
      ? collection[m.id].name
      : (view?.metadata.name ??
        (useEditor.getState().preview ?? useEditor.getState().doc).metadata.name)
  useEffect(() => {
    if (!open) return
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [open])
  function quit() {
    if (!view) return useEditor.getState().play(false)
    leave()
    if (!playerOnly && !inDiscord && (location.search || location.hash)) location.assign('/')
  }
  function restart() {
    if (game.duel) return useEditor.getState().send({ type: 'duel', choice: 'again' })
    if (!view) return useEditor.getState().play(true)
    room?.send('rematch', { revision: game.revision, ready: !requested })
  }
  function back() {
    if (host) sendTable({ kind: 'return', revision: game.revision })
    else room?.send('stand')
  }
  if (!open)
    return (
      <button className="result-reopen" onClick={() => setOpen(true)}>
        <Trophy />
        {t('Résultats')}
        {invited > 0 && ' · ' + invited + '/' + players.length}
      </button>
    )
  return (
    <dialog
      ref={dialog}
      className="result-dialog"
      aria-labelledby="result-title"
      onCancel={(e) => {
        e.preventDefault()
        setOpen(false)
      }}
    >
      <div className="result-scroll">
        <header>
          {party !== 'lost' && (
            <div className="result-shimmer" aria-hidden="true">
              {Array.from({ length: 42 }, (_, i) => (
                <i
                  key={i}
                  style={
                    {
                      left: ((i * 37) % 100) + '%',
                      animationDelay: ((i * 23) % 30) / 27 + 's',
                      animationDuration: 1.55 + (i % 5) * 0.24 + 's',
                      background: ['#ffda75', '#9284ff', '#65fada', '#ff91b7'][i % 4],
                    } as CSSProperties
                  }
                />
              ))}
            </div>
          )}
          <div className="result-kicker">
            {t(label)} <span>·</span> {t('Partie')} {result?.round ?? 1}
          </div>
          <button
            type="button"
            className="result-close"
            title={t('Voir le plateau')}
            aria-label={t('Voir le plateau')}
            onClick={() => setOpen(false)}
          >
            <X />
          </button>
          {party !== 'lost' && (
            <div className="result-medal">
              <Laurels />
              <div
                className="result-winner"
                style={{ backgroundColor: tied ? '#53428b' : players[first].color }}
              >
                {party || teamVictory || tied || !view ? (
                  <Trophy />
                ) : (
                  <Portrait person={profile(first) ?? { animal: 'fox' }} />
                )}
              </div>
              <Crown className="result-crown" />
            </div>
          )}
          <h1 id="result-title">{title}</h1>
          <p>
            {party ? (
              m?.mission?.reason
            ) : m?.id === 'oldmaid' &&
              winners.length === players.length - 1 &&
              !m.variant?.values.first ? (
              <>
                {t('Pouilleux')} · {name(players.findIndex((_, i) => !winners.includes(i)))}
              </>
            ) : teamVictory ? (
              <>
                {t('Équipe')} {game.astra ? players[first].team : m!.teams![first]} ·{' '}
                {winners.map(name).join(' ' + t('et') + ' ')}
              </>
            ) : tied ? (
              game.astra ? (
                label
              ) : (
                winners.map(name).join(' · ')
              )
            ) : won ? (
              t('Vous remportez la partie !')
            ) : (
              <>
                <b>{name(first)}</b> {t('remporte la partie !')}
              </>
            )}
          </p>
          {!party && m?.mission?.reason && <p>{m.mission.reason}</p>}
        </header>
        {game.astra && (
          <div className="result-recap">
            {astra.scoreSides(game).map(({ seat, points }) => (
              <span key={seat}>
                {players[seat].team || name(seat)} · {points} pts
              </span>
            ))}
          </div>
        )}
        {m && (
          <div className="result-recap">
            <span>
              {game.turn - 1} {t('coups joués')}
            </span>
            {m.teams &&
              !['prism', 'gale', 'eight', 'president', 'aurora'].includes(m.id) &&
              [...new Set(m.teams)].map((team) => (
                <span data-team={team} key={team}>
                  {team} · {Number(totals(m, players)[m.teams!.indexOf(team)].toFixed(2))} pts
                </span>
              ))}
            {last !== undefined && (
              <span>
                {t('Dernière carte')}{' '}
                <b style={{ color: galeInk[galeSuit(last)] ?? '#dfcaff' }}>{face('gale', last)}</b>
              </span>
            )}
          </div>
        )}
        <ul>
          {[...winners, ...players.map((_, i) => i).filter((i) => !winners.includes(i))].map(
            (i) => (
              <li key={i} data-victor={winners.includes(i)}>
                <span className="result-face" style={{ background: players[i].color }}>
                  {profile(i) ? <Portrait person={profile(i)!} /> : i + 1}
                </span>
                <strong>
                  {m?.teams && <em data-team={m.teams[i]}>{m.teams[i]} · </em>}
                  {name(i)}
                </strong>
                {i === me && <small>{t('Vous')}</small>}
                {winners.includes(i) && <Crown aria-label={t('Vainqueur')} />}
                <span className="result-score">{score(game, i)}</span>
                {result && result.round > 1 && (
                  <span className="result-wins" title={t('Victoires dans cette série')}>
                    <Trophy />
                    {result.wins[i]}
                  </span>
                )}
                {result?.ready.includes(i) && (
                  <Check className="result-ready" aria-label={t('Prêt à rejouer')} />
                )}
              </li>
            ),
          )}
        </ul>
        {!playerOnly && logged && !inDiscord && view && !observing && (
          <div className="share-footer">
            <ShareResult
              result={{
                game: (view.metadata.name || label).slice(0, 80),
                outcome: tied ? 'tie' : won ? 'victory' : 'defeat',
                players: players.length,
                turns: Math.max(0, game.turn - 1),
              }}
            />
          </div>
        )}
      </div>
      <div className="result-footer">
        {view && !observing && (
          <div className="result-status" role="status">
            {notice ||
              t(
                offline
                  ? 'Reconnexion…'
                  : maintenance
                    ? 'Mise à jour en cours'
                    : !full
                      ? 'Il manque un joueur pour la revanche.'
                      : game.duel
                        ? 'Le perdant commencera la revanche.'
                        : invited
                          ? 'Revanche demandée'
                          : 'La revanche démarre quand tout le monde accepte.',
              )}
            {!game.duel && invited > 0 && full && !offline && !maintenance
              ? ' · ' + invited + '/' + players.length
              : ''}
          </div>
        )}
        <div className="result-actions">
          <button type="button" onClick={quit}>
            <DoorOpen />
            {t('Quitter')}
          </button>
          {!observing && (
            <button
              type="button"
              className="result-primary"
              disabled={!!offline || (!requested && (!full || !!maintenance))}
              onClick={restart}
            >
              <RotateCcw />
              {t(
                game.duel
                  ? 'Revanche'
                  : requested
                    ? 'Annuler ma demande'
                    : invited
                      ? 'Accepter la revanche'
                      : 'Recommencer',
              )}
            </button>
          )}
        </div>
        {available && (
          <button type="button" className="result-back" disabled={!!offline} onClick={back}>
            <House />
            {t(host ? 'Retour au salon pour tous' : 'Retour au salon')}
          </button>
        )}
      </div>
    </dialog>
  )
}
