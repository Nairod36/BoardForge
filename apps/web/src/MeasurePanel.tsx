import { Circle, Triangle, Ruler, X, Magnet, RotateCcw } from 'lucide-react'
import type { Board, Entity } from '@tableverse/game-schema'
import { distances, obstructed, inTemplate, type Measure } from '@tableverse/shared'
import { translate as t } from './i18n'
import { Icon } from './controls'

export function MeasurePanel({
  value: m,
  board,
  entities,
  set,
}: {
  value: Measure
  board: Board
  entities: Entity[]
  set: (v?: Measure) => void
}) {
  const d = m.from && m.to ? distances(board, m.from, m.to) : undefined
  const blocked =
    m.from &&
    m.to &&
    obstructed(
      board,
      m.from,
      m.to,
      entities
        .filter((e) => !e.hidden && e.components.Obstacle)
        .map((e) => e.components.Transform.position),
    )
  const count =
    d && m.shape !== 'line'
      ? entities.filter(
          (e) =>
            !e.hidden &&
            e.components.Unit?.health &&
            inTemplate(m.shape, m.from!, m.to!, e.components.Transform.position),
        ).length
      : undefined
  const n = (v: number) => Number(v.toFixed(2))
  return (
    <div className="measure-ui">
      <div className="row">
        {(
          [
            ['line', 'Distance', Ruler],
            ['circle', 'Disque', Circle],
            ['cone', 'Cône à 60°', Triangle],
          ] as const
        ).map(([shape, label, I]) => (
          <Icon
            key={shape}
            title={t(label)}
            active={shape === m.shape}
            onClick={() => set({ ...m, shape })}
          >
            <I />
          </Icon>
        ))}
        <Icon
          title={t('Viser les centres')}
          active={m.snap}
          onClick={() => set({ shape: m.shape, snap: !m.snap })}
        >
          <Magnet />
        </Icon>
        <Icon
          title={t('Effacer la mesure')}
          disabled={!m.from}
          onClick={() => set({ shape: m.shape, snap: m.snap })}
        >
          <RotateCcw />
        </Icon>
        <Icon title={t('Fermer la règle')} onClick={() => set()}>
          <X />
        </Icon>
      </div>
      {d && (
        <output>
          <b>
            {m.shape === 'line' ? '' : t('Rayon') + ' · '}
            {n(d.cm)} cm · {n(d.inches)}″
          </b>
          <span>
            {n(d.cells)} {t('cases')}
            {d.steps !== undefined ? ' · ' + d.steps + ' ' + t('pas sur grille') : ''}
          </span>
          {d.vertical !== 0 && (
            <span>
              Δ {n(d.vertical)} cm · 3D {n(d.space)} cm
            </span>
          )}
          {m.shape === 'line' && blocked && (
            <span>{t(board.blockSight ? 'Ligne de vue bloquée' : 'Obstacle traversé')}</span>
          )}
          {count !== undefined && (
            <span>
              {t('Unités dans la zone')} · {count}
            </span>
          )}
        </output>
      )}
      <small>
        {t(
          !m.from
            ? 'Glissez ou cliquez sur deux points.'
            : m.fixed
              ? 'Cliquez pour mesurer à nouveau.'
              : 'Cliquez pour fixer la mesure.',
        )}
      </small>
    </div>
  )
}
