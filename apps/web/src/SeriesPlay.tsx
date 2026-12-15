import { useEditor } from '@tableverse/editor'
import type { Board, Card, GameState } from '@tableverse/game-schema'
import { series, controller } from '@tableverse/engine'
import { Dices, Flag, Shield, Zap, Gem, Crown, Castle, Check, Sparkles } from 'lucide-react'
import { Button } from './controls'
import { locale, translate as t, gameText, sideLabel } from './i18n'
import './series.css'

const l = (fr: string, en: string) => (locale === 'fr' ? fr : en)
export function spellText(c: Card) {
  switch (c.family) {
    case 'mark':
      return l('1 dégât et marque la cible', '1 damage and mark the target')
    case 'burst':
      return l('3 dégâts, 6 en consommant la marque', '3 damage, or spend the mark for 6')
    case 'ward':
      return l('Fixe le bouclier à 4', 'Set your shield to 4')
    case 'echo':
      return l('1 dégât et pioche une carte', '1 damage and draw one')
    case 'pierce':
      return l('Brise le bouclier puis inflige 2 dégâts', 'Break the shield, then deal 2')
    default:
      return l('Vole jusqu’à 2 PV', 'Steal up to 2 HP')
  }
}
export function seriesScore(s: GameState, i: number) {
  const p = s.players[i],
    v = s.variables
  switch (s.series) {
    case 'path':
      return p.progress + '/' + v.finish + ' · ' + p.gold + ' ◆'
    case 'arcane':
      return p.health + '♥ ' + v['ward' + i] + '◇ ' + p.gold + '✦' + (v['mark' + i] ? '◎' : '')
    case 'kingdom':
      return p.points + (p.points === 1 ? ' pt · ' : ' pts · ') + p.gold + ' ' + t('or')
    default:
      return p.points + ' / 7'
  }
}
type Props = { s: GameState; board: Board; can: boolean; me: number; compact?: boolean }
export function RelayStrip({ s, board }: Pick<Props, 's' | 'board'>) {
  return (
    <div className="relay-strip">
      {series.relays(s).map((e, i) => {
        const holder = controller(board, s.entities, e),
          hot = i === s.variables.hot
        return (
          <div
            key={e.id}
            data-hot={hot}
            style={{
              borderBottomColor: holder === undefined ? '#79778c' : s.players[holder].color,
            }}
          >
            {t(['Nord', 'Centre', 'Sud'][i])} <b>+{hot ? 2 : 1}</b>
            <small>{holder === undefined ? '—' : sideLabel(s.players[holder].name)}</small>
          </div>
        )
      })}
    </div>
  )
}
export function SeriesPlay({ s, board, me, can, compact }: Props) {
  const { select, selected, send } = useEditor()
  const active = s.active,
    p = s.players[active],
    v = s.variables
  const legal = can ? series.moves(board, s) : []
  const round = series.round(s)
  const end = () => send({ type: 'end' })
  const last = s.events[0]
  const intro = (
    <div className="series-turn">
      <span>
        {t('Manche')} {round}
        {s.series === 'kingdom' ? ' / 9' : ''}
      </span>
      <b style={{ color: p.color }}>{can ? t('À vous de jouer') : sideLabel(p.name)}</b>
    </div>
  )
  const track = (
    <div className="series-track">
      {s.players.map((q, i) => (
        <div key={i} style={{ borderLeftColor: q.color }}>
          <span>{sideLabel(q.name)}</span>
          <b>{seriesScore(s, i)}</b>
        </div>
      ))}
    </div>
  )
  const history = last && (
    <small role="status" className="series-last">
      {sideLabel(s.players[last.player].name)} · {gameText(last.message)}
    </small>
  )
  if (s.series === 'path') {
    const roll = legal.find((a) => a.type === 'roll')
    const risk = v.rolls > 0
    const hint = risk
      ? l('Sur 1 ou 2, tu perds l’avance du tour.', 'Roll 1 or 2 and lose this turn’s progress.')
      : l('Premier lancer sans risque.', 'First roll is safe.')
    return (
      <div className="series-play">
        {!compact && (
          <>
            {intro}
            {track}
            <p>
              {l(
                'Atteins le drapeau. Arrête-toi sur une case violette pour gagner un cristal ◆. Un sprint en coûte un et termine ton tour.',
                'Reach the flag. Stop on violet to earn a crystal ◆. A sprint costs one and ends your turn.',
              )}
            </p>
            {history}
          </>
        )}
        {can && (
          <>
            <strong>
              {risk ? '+' + (p.progress - v.origin) + ' · ' : ''}
              {v.rolls === 3 ? l('Dernier lancer atteint', 'Roll limit reached') : hint}
            </strong>
            <div className="series-actions">
              {roll && (
                <Button variant={risk ? 'outline' : 'default'} onClick={() => send(roll)}>
                  <Dices />
                  {risk ? l('Relancer', 'Risk it') : l('Lancer', 'Roll')}
                </Button>
              )}
              {risk && (
                <Button variant="default" onClick={end}>
                  <Check />
                  {l('Garder', 'Bank')}
                </Button>
              )}
              {legal.some((a) => a.type === 'choose') && (
                <Button variant="outline" onClick={() => send({ type: 'choose', index: 0 })}>
                  <Zap />
                  Sprint +2
                </Button>
              )}
            </div>
          </>
        )}
      </div>
    )
  }
  if (s.series === 'kingdom') {
    const { regions, income } = series.provinces(board, s)
    const tile = regions.find((r) => selected.includes(r.e.id))
    const order = (r: (typeof regions)[number]) =>
      r.own ? l('Fortifier', 'Fortify') : r.neutral ? l('Annexer', 'Annex') : l('Envahir', 'Raid')
    const confirm =
      tile && can ? (
        <div className="series-order">
          <strong>
            {tile.name} ·{' '}
            {tile.mine
              ? l('Mine', 'Mine')
              : tile.points === 3
                ? l('Couronne', 'Crown')
                : l('Province', 'Province')}{' '}
            · {tile.points} pt{tile.points === 1 ? '' : 's'}
          </strong>
          {!tile.accessible ? (
            <small>
              {tile.own && tile.fort
                ? l('Déjà fortifiée', 'Already fortified')
                : l('Relie cette province au château.', 'Connect this province to your castle.')}
            </small>
          ) : (
            <Button
              variant="default"
              disabled={p.gold < tile.cost}
              onClick={() => {
                send({ type: 'claim', id: tile.e.id })
                select('')
              }}
            >
              <Flag />
              {order(tile)} · {tile.cost} {t('or')}
            </Button>
          )}
        </div>
      ) : null
    return (
      <div className="series-play">
        {!compact && (
          <>
            {intro}
            {track}
            <p>
              {l(
                'Un ordre par tour. Après 9 manches, seules les provinces reliées au château comptent. Vise la couronne ou coupe les routes adverses.',
                'One order per turn. After 9 rounds, only provinces linked to your castle count. Claim the crown or cut rival routes.',
              )}
            </p>
            <div className="realm-map">
              {regions.map((r) => {
                const { i, j } = series.coordinate(board, r.e),
                  owner = r.e.components.Ownership
                return (
                  <button
                    key={r.name}
                    aria-pressed={r === tile}
                    data-legal={can && r.accessible && r.cost <= p.gold}
                    style={{
                      gridRow: j,
                      gridColumn: 2 * i + 1 + (j % 2) + ' / span 2',
                      color: owner === undefined ? '#d2cadd' : s.players[owner].color,
                    }}
                    title={r.name + ' · ' + order(r) + ' · ' + r.cost + ' ' + t('or')}
                    onClick={() => select(r.e.id)}
                  >
                    {r.fort ? (
                      <Shield />
                    ) : r.mine ? (
                      <Gem />
                    ) : r.points === 3 ? (
                      <Crown />
                    ) : (
                      <Castle />
                    )}
                    {r.name}
                  </button>
                )
              })}
            </div>
            <small>
              {l(
                'Couronne 3 pts · Province 1 pt · Mine +1 or (max. +1). Une fortification porte le prix d’un raid de 3 à 5 or.',
                'Crown 3 pts · Province 1 pt · Mine +1 gold (max +1). Fortifying raises the raid cost from 3 to 5 gold.',
              )}
            </small>
            <small>
              {l('Revenu actuel', 'Current income')} · {income} {t('or')}
            </small>
          </>
        )}
        {can && (
          <>
            {confirm || (
              <strong>{l('Choisis un jeton sur le plateau.', 'Pick a token on the board.')}</strong>
            )}
            <Button variant="outline" onClick={end}>
              {l('Épargner', 'Save')} +2 {t('or')}
            </Button>
          </>
        )}
        {!compact && history}
      </div>
    )
  }
  if (s.series === 'ether')
    return (
      <div className="series-play">
        <strong>
          {l('Relais double', 'Double relay')} · {t(['Nord', 'Centre', 'Sud'][v.hot])} ·{' '}
          {s.actions!.remaining}/2
        </strong>
        {can && (
          <div className="series-actions">
            {legal
              .filter((a) => a.type === 'claim' && selected.includes(a.id))
              .map((a) => (
                <Button key="heal" variant="outline" onClick={() => send(a)}>
                  {l('Soin +1', 'Heal +1')}
                </Button>
              ))}
            <Button variant="default" onClick={end}>
              {t('Terminer le tour')}
            </Button>
          </div>
        )}
      </div>
    )
  const draw = legal.find((a) => a.type === 'draw')
  const hand = s.players[me]?.hand
  return (
    <div className="series-play">
      {!compact && (
        <>
          {intro}
          {track}
          <small>
            {l('Vie ♥ · Bouclier ◇ · Mana ✦ · Marque ◎', 'Life ♥ · Shield ◇ · Mana ✦ · Mark ◎')}
          </small>
          {history}
          <p>
            {l(
              'Réduis la vie adverse à zéro. Chaque tour apporte une carte et 3 mana. Garde au moins 1 mana pour repartir à 4. Une pioche gratuite par tour, 6 cartes en main.',
              'Bring your rival to zero life. Start each turn with a new card and 3 mana. Save at least 1 mana to start with 4. One free draw per turn, 6 cards in hand.',
            )}
          </p>
          <strong>
            {l(
              'Tempête dès la manche 9, −3 PV chacun par manche.',
              'Storm from round 9, both lose 3 HP per round.',
            )}
          </strong>
        </>
      )}
      {hand && (
        <>
          <div className="series-actions">
            {compact && <strong>{s.players[me].gold} ✦</strong>}
            <Button variant="outline" disabled={!draw} onClick={() => draw && send(draw)}>
              {t('Piocher ·')} {series.book(s, me)?.components.Deck?.cards.length}
            </Button>
            <Button variant="default" disabled={!can} onClick={end}>
              {t('Terminer le tour')}
            </Button>
          </div>
          {!compact &&
            hand.map((c, index) => (
              <button
                className="series-spell hand-card"
                key={index}
                disabled={!can || c.cost > p.gold}
                onClick={() => send({ type: 'play', index })}
              >
                <Sparkles />
                <b>
                  {t(c.name)} · {c.cost} ✦
                </b>
                <small>{spellText(c)}</small>
              </button>
            ))}
        </>
      )}
    </div>
  )
}
