import { useEffect } from 'react'
import { Link } from 'react-router'
import { ChevronRight, Star, Trophy } from 'lucide-react'
import { levelOf, type GameLevel } from '@tableverse/game-schema'
import { useIdentity } from './identity'
import { translate as t } from './i18n'
import { loadProgress, useProgress } from './progressStore'
import './progress.css'

export function LevelBadge({ xp, level }: { xp?: number; level?: number }) {
  const value = level ?? levelOf(xp ?? 0).level
  return (
    <span className="level-badge" title={t('Niveau du compte')}>
      {t('Niv.')} {value}
    </span>
  )
}

function Bar({ xp, big = false }: { xp: number; big?: boolean }) {
  const { level, into, cost, ratio } = levelOf(xp)
  return (
    <div className={'level-bar' + (big ? ' big' : '')}>
      <div className="level-head">
        <strong>
          {t('Niveau')} {level}
        </strong>
        <small>
          {into} / {cost} XP
        </small>
      </div>
      <div className="level-track">
        <span style={{ width: Math.round(ratio * 100) + '%' }} />
      </div>
    </div>
  )
}

function GameRow({ game }: { game: GameLevel }) {
  const { level, ratio } = levelOf(game.xp)
  return (
    <li>
      <span className="game-level">{level}</span>
      <div>
        <strong>{game.name}</strong>
        <div className="level-track small">
          <span style={{ width: Math.round(ratio * 100) + '%' }} />
        </div>
        <small>
          {game.played} {t('parties')} · {game.won} {t('victoires')} · {game.xp} XP
        </small>
      </div>
    </li>
  )
}

/** Compact card for the account dialog. */
export function ProgressCard({ close }: { close?: () => void }) {
  const { authenticated } = useIdentity()
  const progress = useProgress((s) => s.progress)
  useEffect(() => {
    if (authenticated) void loadProgress()
  }, [authenticated])
  if (!authenticated || !progress) return null
  return (
    <div className="progress-card">
      <Bar xp={progress.xp} />
      {progress.games.length > 0 && (
        <ul className="game-levels">
          {progress.games.slice(0, 3).map((g) => (
            <GameRow key={g.gameKey} game={g} />
          ))}
        </ul>
      )}
      <Link to="/progress" onClick={close}>
        {t('Ma progression')} <ChevronRight />
      </Link>
    </div>
  )
}

export function ProgressPage({ login }: { login: () => void }) {
  const { authenticated } = useIdentity()
  const progress = useProgress((s) => s.progress)
  useEffect(() => {
    if (authenticated) void loadProgress()
  }, [authenticated])
  if (!authenticated)
    return (
      <section className="progress-page">
        <h1>{t('Ma progression')}</h1>
        <p>{t('Connectez-vous pour gagner de l’expérience en jouant.')}</p>
        <button className="btn btn-primary btn-text" onClick={login}>
          {t('Se connecter')}
        </button>
      </section>
    )
  if (!progress)
    return (
      <section className="progress-page">
        <h1>{t('Ma progression')}</h1>
        <p>{t('Chargement…')}</p>
      </section>
    )
  const s = progress.settings
  return (
    <section className="progress-page">
      <h1>
        <Star /> {t('Ma progression')}
      </h1>
      <div className="progress-hero">
        <Bar xp={progress.xp} big />
        <p>
          {s.enabled
            ? t('Chaque partie en ligne terminée rapporte') +
              ' ' +
              s.playXp +
              ' XP' +
              (s.winXp ? ', +' + s.winXp + ' XP ' + t('en cas de victoire') : '') +
              '. ' +
              t('Parties récompensées aujourd’hui :') +
              ' ' +
              progress.today +
              ' / ' +
              s.dailyGames +
              '.'
            : t('Les récompenses de partie sont suspendues pour le moment.')}
        </p>
        <small>
          {t(
            'Seuls les jeux publiés comptent, avec au moins deux joueurs connectés. Pensez à être connecté à votre compte avant de rejoindre la table.',
          )}
        </small>
      </div>
      <h2>
        <Trophy /> {t('Niveau par jeu')}
      </h2>
      {progress.games.length ? (
        <ul className="game-levels wide">
          {progress.games.map((g) => (
            <GameRow key={g.gameKey} game={g} />
          ))}
        </ul>
      ) : (
        <p>{t('Terminez une partie en ligne pour débloquer votre premier niveau de jeu.')}</p>
      )}
    </section>
  )
}
