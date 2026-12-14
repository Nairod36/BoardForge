import { translate } from './i18n'
import { useState, type ReactNode } from 'react'
import { Shuffle, UsersRound } from 'lucide-react'
import { balancedTeams, teamNames, type Team } from '@tableverse/game-schema'
import { GameShelf, type Choice } from './GameShelf'
import './teams.css'

export function TablePicker({
  players,
  launch,
  children,
}: {
  players: string[]
  launch: (game: Choice, teams?: Team[]) => void
  children: ReactNode
}) {
  const n = players.length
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
                      aria-label={'Équipe de ' + name}
                      value={teams[i]}
                      onChange={(e) => {
                        const next = teams.slice()
                        next[i] = e.target.value as Team
                        assign(next)
                      }}
                    >
                      {teamNames.slice(0, count).map((team) => (
                        <option key={team}>{team}</option>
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
                  : 'Placez ' + n / count + ' joueurs dans chaque équipe pour lancer la partie.'}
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
        onPick={(game) => launch(game, count ? teams : undefined)}
      />
    </>
  )
}
