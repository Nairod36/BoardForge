import { useState } from 'react'
import { collection, parlorFace, ports, type GameState, type Move } from '@tableverse/game-schema'
import './parlor.css'
type Props = {
  game: GameState
  seat: number
  can: boolean
  choose: (move: Move) => void
  name: (seat: number) => string
}
export function Parlor({ game, seat, can, choose, name }: Props) {
  const m = game.match!,
    p = m.parlor!,
    id = m.id
  const [filter, setFilter] = useState('')
  const face = (c: number) => parlorFace(id, c)
  const hand = m.hands[seat] ?? []
  const ended = game.winner !== null
  const group = (label: string, cards: number[]) =>
    cards.length > 0 && (
      <div className="parlor-group">
        <small>{label}</small>
        {cards.map((c, i) => (
          <span key={i} className={/[♥♦]/.test(face(c)) ? 'red' : ''}>
            {face(c)}
          </span>
        ))}
      </div>
    )
  const unit = id === 'battlecards' ? 'PV' : id === 'quays' ? '◉' : 'pts'
  const searchable = m.choices.length > 15 && (id === 'alibis' || id === 'lexicon')
  return (
    <section
      className="parlor"
      aria-label={collection[id].name}
      style={{
        backgroundImage:
          'radial-gradient(ellipse at top,' + collection[id].accent + '30,transparent 68%)',
      }}
    >
      <div className="parlor-inner">
        <div className="parlor-players">
          {game.players.map((x, i) => (
            <div
              key={i}
              aria-current={!ended && game.active === i}
              style={{ borderTopColor: x.color }}
            >
              <strong>
                J{i + 1} · {name(i)}
                {i === seat ? ' (vous)' : ''}
              </strong>
              <span>
                {x.points} {unit}
                {id === 'tarot' && ' · ' + m.tricks[i] + ' plis'}
                {id === 'scopa' && ' · ' + m.sets[i].length + ' prises'}
                {id === 'battlecards' && m.tokens[i] > 0 && ' · ϟ +4'}
                {id === 'visions' && i === m.lead && ' · Rêveur'}
              </span>
            </div>
          ))}
        </div>
        <h2 role="status">
          {ended
            ? m.victors.map(name).join(' & ') + ' · Victoire'
            : (game.active === seat ? 'À vous' : name(game.active)) + ' · ' + p.phase}
        </h2>
        {p.clue && <h3>« {p.clue} »</h3>}
        {p.note && <p>{p.note}</p>}
        {id === 'quays' && (
          <div className="parlor-ports">
            {ports.map((port, i) => (
              <div key={port} style={{ borderColor: game.players[m.owners[i]]?.color }}>
                <b>
                  {i + 1} · {port}
                </b>
                <small>
                  {!i
                    ? '+5 ◉'
                    : m.owners[i] < 0
                      ? 'Libre'
                      : 'J' + (m.owners[i] + 1) + ' · ' + '◆'.repeat(m.tiles[i])}
                </small>
                <div>
                  {m.tokens.map(
                    (pos, j) =>
                      pos === i && (
                        <span key={j} style={{ color: game.players[j].color }}>
                          {' '}
                          ⚓J{j + 1}
                        </span>
                      ),
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
        {id === 'alibis' && (
          <div className="parlor-log">
            <b>{p.clues?.length} hypothèses possibles</b>
            {m.history.map((i, j) => (
              <div key={i}>
                {face(i)} · {m.tiles[j]}/3
              </div>
            ))}
          </div>
        )}
        {id === 'tarot' && group('Dernier pli', m.history)}
        {group(
          id === 'tarot'
            ? p.phase === 'Écarter six cartes'
              ? 'Chien'
              : 'Pli · J' + (m.lead + 1) + ' ouvre'
            : id === 'lexicon'
              ? 'Lettres bonus'
              : id === 'battlecards'
                ? 'Dernier duel'
                : 'Sur la table',
          m.market,
        )}
        {game.events[0] && (
          <p className="parlor-last">
            {name(game.events[0].player)} · {game.events[0].message}
          </p>
        )}
        {group('Votre main', hand)}
        {id === 'battlecards' && (
          <small>
            Lame 5 · Garde −6 et riposte 2 · Rayon 3 imparable · Source +4 PV · Charge +4 à la
            prochaine attaque
          </small>
        )}
        {can && !ended && (
          <div className="parlor-actions">
            {searchable && (
              <input
                type="search"
                aria-label="Filtrer les choix"
                placeholder="Filtrer les choix…"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              />
            )}
            {m.choices
              .filter(
                (move) => !searchable || move.label.toLowerCase().includes(filter.toLowerCase()),
              )
              .map((move, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => {
                    setFilter('')
                    choose(move)
                  }}
                >
                  {move.label}
                </button>
              ))}
          </div>
        )}
      </div>
    </section>
  )
}
