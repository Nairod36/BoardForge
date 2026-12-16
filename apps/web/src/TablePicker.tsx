import { translate } from './i18n'
import { useState, type ReactNode } from 'react'
import { Shuffle, UsersRound } from 'lucide-react'
import { balancedTeams, teamNames, type Team } from '@tableverse/game-schema'
import { GameShelf, type Choice } from './GameShelf'
import './teams.css'

export function TablePicker({
  players: seated,
  launch,
  children,
}: {
  players: string[]
  launch: (game: Choice, teams: Team[] | undefined, seats: number) => void
  children: ReactNode
}) {
  const min = Math.max(2, seated.length)
  const [n, setSeats] = useState(min)
  const players = Array.from(
    { length: n },
    (_, i) => seated[i] ?? translate('Place libre') + ' ' + (i + 1),
  )
  const [count, setCount] = useState(0)
  const [teams, assign] = useState<Team[]>([])
  const ready = !count || (new Set(teams).size === count && balancedTeams(teams, n))
  function form(size: number) {
    setCount(size)
    assign(size ? players.map((_, i) => teamNames[i % size]) : [])
  }
  function shuffle() {
    const order = players.map((_, i) => teamNames[i % count])
    for (let i = n - 1; i > 0; i--) {
      const other = Math.floor(Math.random() * (i + 1))
      const tmp = order[other]
      order[other] = order[i]
      order[i] = tmp
    }
    assign(order)
  }
  return (
    <>
      {min < 6 && (
        <label className="team-capacity">
          {translate('Places à table')}
          <select
            value={n}
            onChange={(e) => {
              setSeats(Number(e.target.value))
              form(0)
            }}
          >
            {Array.from({ length: 7 - min }, (_, i) => (
              <option key={i} value={min + i}>
                {min + i}
              </option>
            ))}
          </select>
          <small>
            {translate('Complétez la table avec des amis ou des robots après le lancement.')}
          </small>
        </label>
      )}
      {n === 4 || n === 6 ? (
        <section className="team-picker" aria-label={translate('Mode de jeu')}>
          <div className="team-switch">
            <strong>
              <UsersRound size={17} /> {translate('Mode de jeu')}
            </strong>
            <button aria-pressed={!count} onClick={() => form(0)}>
              {translate('Chacun pour soi')}
            </button>
            <button aria-pressed={count === 2} onClick={() => form(2)}>
              {n === 4 ? translate('2 contre 2') : translate('3 contre 3')}
            </button>
            {n === 6 && (
              <button aria-pressed={count === 3} onClick={() => form(3)}>
                {translate('3 duos')}
              </button>
            )}
            {!!count && (
              <button type="button" onClick={shuffle}>
                <Shuffle size={15} /> {translate('Mélanger')}
              </button>
            )}
          </div>
          {!!count && (
            <>
              <div className="team-members">
                {players.map((name, i) => (
                  <label key={i} data-team={teams[i]}>
                    <span title={name}>{name}</span>
                    <select
                      aria-label={translate('Équipe de') + ' ' + name}
                      value={teams[i]}
                      onChange={(e) => {
                        const next = teams.slice()
                        next[i] = e.target.value as Team
                        assign(next)
                      }}
                    >
                      {teamNames.slice(0, count).map((team) => (
                        <option key={team} value={team}>
                          {translate(team)}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
              <p role="status" data-ready={ready}>
                {ready
                  ? translate(
                      'Victoire commune, mains partagées et discussion privée entre équipiers. Choisissez un jeu compatible.',
                    )
                  : translate('Joueurs requis par équipe') + ' · ' + n / count}
              </p>
            </>
          )}
        </section>
      ) : (
        <p className="team-hint">
          <UsersRound size={16} />{' '}
          {translate('À 4 ou 6 joueurs, vous pouvez aussi former des équipes.')}
        </p>
      )}
      {!count && children}
      <GameShelf
        count={n}
        teams={!!count}
        locked={!ready}
        onPick={(game) => launch(game, count ? teams : undefined, n)}
      />
    </>
  )
}
