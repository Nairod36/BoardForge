import { BotLauncher } from './Bots'
import { VariantSummary } from './VariantRules'
import { Heart, Shield, Swords, Trophy, Users, Play, Link2 } from 'lucide-react'
import type { GameState } from '@tableverse/game-schema'
import { duel } from '@tableverse/asset-library'
import { useEditor } from '@tableverse/editor'
import { canRecharge, duelCard } from '@tableverse/engine'
import { gameText, translate as t } from './i18n'
import { Button } from './controls'
import { Invitation, useRoom, copyInvite } from './Rooms'
import { PlayerList } from './Social'

export function DuelDemo({ online, close }: { online?: () => void; close: () => void }) {
  const play = useEditor((s) => s.play)
  return (
    <div className="duel-demo">
      <div className="duel-fan" aria-hidden>
        <i>J♠</i>
        <i>K♥</i>
        <i>6♣</i>
      </div>
      <div>
        <small>{t('2 joueurs · 52 cartes')}</small>
        <h3>{t('Duel des remparts')}</h3>
        <p>{t('Brisez le bouclier adverse, puis réduisez les points de vie à zéro.')}</p>
      </div>
      <div className="duel-launch">
        {online && (
          <Button variant="default" onClick={online}>
            <Users />
            {t('Jouer en ligne')}
          </Button>
        )}
        <Button
          variant="outline"
          onClick={() => {
            const d = duel()
            d.settings.seed = 1 + Math.floor(Math.random() * 2147483646)
            play(true, d)
            close()
          }}
        >
          <Play />
          {t('Jouer en local')}
        </Button>
      </div>
    </div>
  )
}

function useDuelName(s: GameState) {
  const view = useRoom((r) => r.view)
  return (seat: number) => view?.presence[seat]?.name || t(s.players[seat].name)
}

export function DuelControls({ game: s }: { game: GameState }) {
  const { view, room, retrying } = useRoom()
  const send = useEditor((e) => e.send)
  const name = useDuelName(s)
  const me = view?.seat ?? s.active
  const waiting = view && view.connected < 2
  const can = me >= 0 && !waiting && !retrying && (me === s.active || s.winner !== null)
  const attack = duelCard(s, s.active, 'attack').data
  const target = duelCard(s, 1 - s.active, 'shield').data.power > 0 ? t('Bouclier') : t('Vie')
  const charges = s.players[s.active].recharges
  const guard = canRecharge(s, s.active)
  return (
    <div className="duel-controls">
      <strong role="status" style={{ color: s.players[s.winner ?? s.active].color }}>
        {s.winner !== null ? (
          <>
            <Trophy />
            {name(s.winner)} {t('a gagné !')}
          </>
        ) : retrying ? (
          t('Reconnexion…')
        ) : waiting ? (
          t('En attente de votre ami')
        ) : (
          <>
            {view && can ? t('À vous de jouer') : name(s.active) + ' ' + t('joue')} · {attack.name}{' '}
            → {target}
          </>
        )}
      </strong>
      {waiting && room && me >= 0 ? (
        <>
          <Button variant="default" onClick={() => copyInvite(room.roomId)}>
            <Link2 />
            {t('Copier le lien d’invitation')}
          </Button>
          <BotLauncher />
        </>
      ) : s.winner !== null ? null : (
        me >= 0 && (
          <div className="row">
            <Button
              variant="default"
              disabled={!can}
              onClick={() => send({ type: 'duel', choice: 'strike' })}
            >
              <Swords />
              {t('Attaquer')} · {attack.power}
            </Button>
            <Button
              variant="outline"
              disabled={!can || !guard}
              onClick={() => send({ type: 'duel', choice: 'guard' })}
            >
              <Shield />
              {t('Recharger')} · {charges}/{s.duelVariant?.values.recharges ?? 2}
            </Button>
          </div>
        )
      )}
      {can && s.winner === null && !guard && (
        <small>
          {charges
            ? t('Il faut une carte plus forte que votre bouclier.')
            : t('Aucune recharge disponible.')}
        </small>
      )}
    </div>
  )
}

export function DuelPanel({ game: s }: { game: GameState }) {
  const view = useRoom((r) => r.view)
  const name = useDuelName(s)
  return (
    <>
      <h2>
        <Swords /> {t('Partie · Tour')} {s.turn}
      </h2>
      <div className="scroll">
        <Invitation />
        <div className="duel-score">
          {(view?.seat === 1 ? [0, 1] : [1, 0]).map((i) => (
            <div
              key={i}
              style={{ borderLeftColor: s.players[i].color }}
              data-active={i === (s.winner ?? s.active)}
            >
              <strong style={{ color: s.players[i].color }}>
                {name(i)}
                {view?.seat === i ? ' ' + t('(vous)') : ''}
              </strong>
              <div className="row">
                <span title={t('Attaque')}>
                  <Swords />
                  {duelCard(s, i, 'attack').data.power}
                </span>
                <span title={t('Bouclier')}>
                  <Shield />
                  {duelCard(s, i, 'shield').data.power}
                </span>
                <span title={t('Vie')}>
                  <Heart />
                  {s.players[i].health}
                </span>
              </div>
            </div>
          ))}
        </div>
        {view && <PlayerList />}
        <div className="duel-rules">
          <h3>{t('Comment jouer')}</h3>
          {s.duelVariant && <VariantSummary id="duel" settings={s.duelVariant} />}
          <p>
            {t(
              'Attaquez le bouclier horizontal. Même si le coup le brise, la vie reste intacte. À zéro PV, la partie est perdue.',
            )}
          </p>
          <p>
            {s.duelVariant?.values.recharges !== undefined
              ? t(
                  'Vous pouvez remplacer votre bouclier par une carte plus forte s’il vous reste une recharge.',
                )
              : t(
                  'Deux fois par manche, vous pouvez remplacer votre bouclier par votre carte d’attaque si elle est plus forte.',
                )}
          </p>
          <p>
            {s.duelVariant
              ? 'Après chaque action, piochez puis passez la main. Figures · ' +
                (s.duelVariant.values.face ?? 10) +
                ' · As · ' +
                (s.duelVariant.values.ace ?? 11)
              : t(
                  'Chaque action donne une nouvelle carte et passe la main. Les figures valent 10, les as 11.',
                )}
          </p>
          {!!s.events.length && <h3>{t('Derniers coups')}</h3>}
          {s.events.slice(0, 6).map((e) => (
            <p key={e.revision}>
              <b style={{ color: s.players[e.player].color }}>{name(e.player)}</b> ·{' '}
              {gameText(e.message)}
            </p>
          ))}
        </div>
      </div>
    </>
  )
}
