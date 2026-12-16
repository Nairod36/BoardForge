import { useEffect } from 'react'
import type { Board, GameState } from '@tableverse/game-schema'
import { standing, controller, options } from '@tableverse/engine'
import { useEditor } from '@tableverse/editor'
import { ModelPicture } from './ModelLibraries'
import { ArrowRight, Sparkles, RotateCcw, Trophy, Heart } from 'lucide-react'
import { translate as t } from './i18n'
import { RelayStrip } from './SeriesPlay'
import { localized } from './i18n'
import { Button } from './controls'

export function Squad({
  game: s,
  me,
  can,
  board,
  description,
  online,
}: {
  game: GameState
  me: number
  can: boolean
  board: Board
  description: string
  online: boolean
}) {
  const { select, selected, send, play } = useEditor()
  const team = me < 0 ? s.active : me
  const units = s.entities.filter((e) => standing(e) && e.components.Ownership === team)
  const piece = units.find((e) => selected.includes(e.id))
  const other = s.entities.find(
    (e) => e.id === selected[0] && standing(e) && e.components.Ownership !== team,
  )
  const unit = piece?.components.Unit
  const choices = piece && options(board, s.entities, piece, s.runtime)
  const relays = s.entities.filter((e) => e.components.Objective)
  const points = relays.map((e) => controller(board, s.entities, e))
  const ready = can && (s.actions?.remaining ?? 1) > 0
  useEffect(() => {
    if (units[0] && can) select(units[0].id)
  }, [s.active, can, team])
  return (
    <div className="squad">
      {s.winner !== null ? (
        <h3>
          <Trophy />
          {s.winner < 0
            ? t('Égalité')
            : (s.match?.mission?.reason ?? s.players[s.winner].name + ' ' + t('a gagné !'))}
        </h3>
      ) : (
        <h3>
          {s.players[s.active].name} {t('joue')}
        </h3>
      )}
      <div className="scores">
        {s.players.map((p, i) => (
          <div key={i} style={{ borderTopColor: p.color }}>
            <small>{p.name}</small>
            <b>
              {p.points} {p.points === 1 ? 'pt' : 'pts'}
            </b>
            <small>
              {points.filter((o) => o === i).length} {t('relais')}
            </small>
          </div>
        ))}
      </div>
      {s.series === 'ether' ? (
        <>
          <RelayStrip s={s} board={board} />
          <p>
            {localized(
              '7 points ou élimination. Après chaque manche, un relais rapporte 1 point, celui en surbrillance 2. Il faut être seul à une case ou moins. Le bonus se déplace. Limite de 8 manches.',
              '7 points or elimination. Each round a relay scores 1 point, the highlighted one 2. Be the only side within one tile. The bonus rotates. Limit of 8 rounds.',
            )}
          </p>
        </>
      ) : (
        <details>
          <summary>{t('Comment gagner ?')}</summary>
          <p>{description}</p>
        </details>
      )}
      {s.winner === null && (
        <>
          {s.actions && (
            <div className="row">
              <b>{t('Actions restantes')}</b>
              <div className="spacer" />
              {s.actions.remaining} / {s.actions.limit}
            </div>
          )}
          <div className="roster">
            {units.map((e) => (
              <button key={e.id} aria-pressed={piece === e} onClick={() => select(e.id)}>
                <ModelPicture mesh={e.components.Mesh} />
                {e.name}
                <small>
                  <Heart />
                  {e.components.Unit!.health}
                </small>
              </button>
            ))}
          </div>
          {unit && piece && (
            <div className="unit-stats">
              <small>
                {t('Pas')} {unit.steps}
              </small>
              <small>
                {t('Portée')} {unit.range}
              </small>
              {!s.series && <small>D6 ≥ {unit.threshold}</small>}
              <small>
                −{unit.power} {t('PV')}
              </small>
            </div>
          )}
          <p>
            {!can
              ? t('En attente du tour actif.')
              : !ready
                ? t('Vous avez joué vos actions. Terminez le tour pour marquer vos points.')
                : !piece
                  ? t('Sélectionnez une de vos unités.')
                  : t(
                      'Cliquez sur une case turquoise pour avancer ou sur une unité cerclée de rouge pour lancer une impulsion.',
                    )}
          </p>
          {other && (
            <small>
              {other.name} · {other.components.Unit!.health} {t('PV')}
            </small>
          )}
          {ready &&
            piece &&
            choices?.targets.map((e) => (
              <Button
                key={e.id}
                variant="outline"
                onClick={() => send({ type: 'pulse', id: piece.id, target: e.id })}
              >
                <Sparkles />
                {t('Impulsion')} · {e.name}
              </Button>
            ))}
          {ready &&
            s.series === 'ether' &&
            piece &&
            unit &&
            !s.used.includes('claim') &&
            unit.health < Number(piece.components.CustomProperties?.maxHp) && (
              <Button variant="outline" onClick={() => send({ type: 'claim', id: piece.id })}>
                {localized('Soin +1 PV · 1 action', 'Heal +1 HP · 1 action')}
              </Button>
            )}
          <Button
            variant="default"
            disabled={!can || s.runtime?.menu?.canEnd === false}
            onClick={() => send({ type: 'end' })}
          >
            {t('Terminer le tour')} <ArrowRight />
          </Button>
        </>
      )}
      {!online && (
        <Button
          onClick={() => {
            play(true)
            select(
              useEditor
                .getState()
                .game?.entities.find((e) => standing(e) && e.components.Ownership === 0)?.id ?? '',
            )
          }}
        >
          <RotateCcw />
          {t('Recommencer')}
        </Button>
      )}
    </div>
  )
}
