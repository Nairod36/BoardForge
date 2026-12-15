import { gameText, translate } from './i18n'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Hand, Layers, Megaphone, Undo2, Zap, UsersRound, Send } from 'lucide-react'
import { cardInk, type Play } from '@tableverse/renderer'
import type { RoomView } from '@tableverse/networking'
import {
  type Match,
  chessNames,
  address,
  allied,
  value,
  face,
  galeFace,
  galeInk,
  galeMarks,
  galeSuit,
  skyInk,
} from '@tableverse/game-schema'
import { useRoom } from './Rooms'
import { Button } from './controls'
import './feltActions.css'

// Available even while watching the table from the room. Never grant control
// of a hand, the deck or a colour picker to an out-of-turn player.
export function GaleSignal({ view, play }: { view: RoomView; play: Play }) {
  const { game, seat } = view
  const m = game.match!
  const target = m.classic?.exposed
  const recover = target === seat
  const early = play.can && m.choices.find((o) => o.label === 'Rafale !')
  const room = useRoom((s) => s.room)
  const name = target === undefined ? '' : view.presence[target]?.name || game.players[target].name
  const counter = target !== undefined && !recover && seat >= 0 && !allied(m, seat, target)
  function signal() {
    if (
      target === undefined ||
      seat < 0 ||
      !room?.connection.isOpen ||
      useRoom.getState().view !== view
    )
      return
    room.send('intent', {
      revision: game.revision,
      action: { type: 'gale', choice: recover ? 'recover' : 'counter' },
    })
  }
  useEffect(() => {
    if (!counter && !recover && !early) return
    function key(e: KeyboardEvent) {
      if (
        e.defaultPrevented ||
        e.repeat ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.isComposing ||
        document.querySelector('[role="dialog"],dialog[open]') ||
        (e.target instanceof HTMLElement &&
          e.target.closest('input,textarea,select,[contenteditable]'))
      )
        return
      const k = e.key.toLowerCase()
      if ((k === 'c' && counter) || (k === 'r' && recover)) signal()
      else if (k === 'r' && early) play.choose(early)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  if (target === undefined && !early) return null
  return (
    <div className="gale-signal" data-exposed={target !== undefined}>
      {target !== undefined && (
        <div className="gale-warning" role="status" aria-live="assertive">
          <strong>{recover ? translate('Dernière carte !') : name}</strong>
          <div>
            {recover
              ? translate('Annoncez avant le contre')
              : counter
                ? 'Une carte · contre +' + value(m, 'counter', 2)
                : translate('Une carte sans annonce')}
          </div>
        </div>
      )}
      {counter && (
        <Button
          className="gale-challenge"
          aria-keyshortcuts="C"
          aria-label={translate('Contre-Rafale !')}
          onClick={signal}
        >
          <Zap aria-hidden="true" />
          {translate('Contre-Rafale !')}
          <kbd>C</kbd>
        </Button>
      )}
      {(recover || early) && (
        <Button
          className="gale-shout"
          aria-keyshortcuts="R"
          aria-label={translate('Rafale !')}
          onClick={() => (early ? play.choose(early) : signal())}
        >
          <Megaphone aria-hidden="true" />
          {translate('Rafale !')}
          <kbd>R</kbd>
        </Button>
      )}
    </div>
  )
}

function cardText(m: Match, card: number) {
  if (m.id === 'gale') {
    const { rank, symbol, amount } = galeFace(card, m.variant),
      suit = galeSuit(card)
    const effect =
      rank < 5
        ? ['Même couleur ou même symbole', 'Même couleur', 'Même symbole', 'Pose libre'][
            value(m, 'matching', 0)
          ]
        : [
            translate('Ajoute') + ' ' + amount + ' ' + translate('au cumul'),
            value(m, 'reverse', 1) ? 'Inverse le sens du jeu' : 'Fin du tour',
            value(m, 'barrier', 1) ? 'Saute le prochain joueur' : 'Fin du tour',
            m.classic?.debt
              ? value(m, 'reflect', 1)
                ? translate('Renvoie le cumul de +') +
                  Math.min(250, m.classic.debt * value(m, 'multiplier', 1)) +
                  ' ' +
                  translate('au dernier expéditeur') +
                  (value(m, 'flip', 1) ? ' ' + translate('et inverse le sens') : '')
                : 'Annule le cumul et vous fait rejouer'
              : 'Abri sans cumul · fin du tour',
            value(m, 'extra', 1) ? 'Permet de rejouer' : 'Fin du tour',
            'Choisissez la prochaine couleur',
          ][rank - 5]
    return {
      ink: galeInk[suit] ?? '#d8b3ff',
      label:
        (galeMarks[suit] ?? '✧') +
        ' ' +
        (galeFace(card, m.variant).custom ? symbol : translate(symbol)),
      effect: translate(effect),
    }
  }
  const label = m.id === 'masks' ? 'Mise ' + card : face(m.id, card, m.variant)
  const ink =
    m.id === 'aurora'
      ? skyInk[Math.floor(card / 13)]
      : m.classic && /[♥♦]/.test(label)
        ? '#ff9c94'
        : undefined
  let effect = ''
  if (m.id === 'aurora' && m.table.length) {
    const top = m.table[0]
    if (card >= 52) effect = 'Choisissez le ciel'
    else if (top < 52 && top % 13 === card % 13)
      effect = 'Pioche du voisin · ' + value(m, 'draw', 1)
    else if (value(m, 'eclipse', 1) && top < 52 && (top % 13) + (card % 13) === 12)
      effect = 'Éclipse · changez de sens et rejouez'
  }
  if (m.id === 'eight') {
    if (card >= 52 || card % 13 === 6) effect = 'Choisissez la couleur'
    else
      effect =
        (
          {
            0: value(m, 'draw', 2) ? 'Le suivant pioche ' + value(m, 'draw', 2) + ' et passe' : '',
            9: value(m, 'barrier', 1) ? 'Saute le prochain joueur' : 'Fin du tour',
            12: value(m, 'reverse', 1) ? 'Inverse le sens' : '',
          } as Record<number, string>
        )[card % 13] ?? ''
  }
  return { ink, label, effect }
}

function PocketCard({ m, card }: { m: Match; card: number }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, 256, 352)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    cardInk(ctx, m.id, card, m.variant)
  }, [m.id, m.variant, card])
  return <canvas ref={canvas} aria-hidden width={256} height={352} />
}
function cardVerb(m: Match) {
  return m.id === 'gofish'
    ? 'Demander'
    : m.id === 'hearts' && m.classic?.outgoing
      ? 'Transmettre'
      : m.id === 'poker'
        ? 'Échanger'
        : m.id === 'rummy'
          ? 'Défausser'
          : m.id === 'masks'
            ? 'Miser'
            : 'Jouer'
}
export function SelectionHint({ m, play, fallback }: { m: Match; play: Play; fallback?: string }) {
  const { card, source } = play.inspection ?? {}
  if (card !== undefined && m.classic) {
    const move = m.choices.find((o) => o.card === card)
    const text = cardText(m, card)
    if (move)
      return (
        <div className="play-inspect" key={card}>
          <PocketCard m={m} card={card} />
          {text.effect && <div>{gameText(text.effect)}</div>}
          <Button variant="default" onClick={() => play.choose(move)}>
            {translate(cardVerb(m))} · {text.label}
          </Button>
        </div>
      )
  }
  if (source !== undefined && ['chess', 'draughts', 'mills'].includes(m.id)) {
    const moves = m.choices.filter((o) => o.from === source && o.cell !== undefined)
    const square = (cell: number) =>
      m.id === 'chess' ? 'abcdefgh'[cell % 8] + (8 - Math.floor(cell / 8)) : address(cell, m.width)
    const title =
      m.id === 'chess'
        ? translate(chessNames[Math.abs(m.tiles[source])] ?? 'Pièce')
        : translate('Pion')
    if (moves.length)
      return (
        <div className="piece-inspect" key={source}>
          <strong>
            {title} {square(source)}
          </strong>{' '}
          <span aria-hidden>→</span>
          <div role="group" aria-label={translate('Destinations possibles')}>
            {moves.map((move, k) => (
              <button type="button" key={k} onClick={() => play.choose(move)}>
                {square(move.cell!)}
              </button>
            ))}
          </div>
        </div>
      )
  }
  return <div className="felt-tip">{fallback}</div>
}
function HandStrip({ m, play }: { m: Match; play: Play }) {
  const hand = m.hands[play.seat]
  const [held, select] = useState<number>()
  const [onlyLegal, filter] = useState(false)
  const legal = new Set(
    play.can ? m.choices.map((o) => o.card).filter((card) => card !== undefined) : [],
  )
  const count = hand.filter((card) => legal.has(card)).length
  const selected = held === undefined ? undefined : hand[held]
  const move = play.can && selected !== undefined && m.choices.find((o) => o.card === selected)
  const action = cardVerb(m)
  return (
    <div className="felt-hand">
      <div className="felt-fan" role="group" aria-label={translate('Mes cartes')}>
        {hand.map((card, i) => {
          const ok = legal.has(card)
          if (onlyLegal && !ok) return null
          const { ink, label, effect } = cardText(m, card)
          return (
            <button
              type="button"
              key={i}
              aria-pressed={held === i}
              data-playable={ok}
              data-turn={play.can}
              aria-label={
                (m.id === 'masks' ? label : face(m.id, card, m.variant)) +
                (ok ? ' ' + translate('· jouable') : '')
              }
              title={effect || label}
              style={{ '--card-ink': ink } as CSSProperties}
              onClick={() => select(held === i ? undefined : i)}
            >
              {m.classic ? (
                <>
                  <PocketCard m={m} card={card} />
                  <span>{label}</span>
                </>
              ) : (
                label
              )}
            </button>
          )
        })}
      </div>
      {selected === undefined ? (
        <div className="felt-help">
          {count && count < hand.length ? (
            <Button variant="outline" aria-pressed={onlyLegal} onClick={() => filter(!onlyLegal)}>
              {onlyLegal
                ? translate('Toute la main')
                : count +
                  (count === 1
                    ? ' ' + translate('carte jouable')
                    : ' ' + translate('cartes jouables'))}
            </Button>
          ) : count ? (
            translate('Sélectionnez une carte')
          ) : m.teams ? (
            translate('Visible par votre équipe')
          ) : (
            translate('Main privée')
          )}
        </div>
      ) : (
        <div className="felt-help" role="status">
          <div>
            {play.can && !move
              ? translate('Carte indisponible')
              : m.id === 'thirteen' && move
                ? gameText(move.detail ?? '')
                : cardText(m, selected).effect || face(m.id, selected, m.variant)}
          </div>
          {move && (
            <Button variant="default" onClick={() => play.choose(move)}>
              {translate(action)} · {m.id === 'masks' ? selected : face(m.id, selected, m.variant)}
            </Button>
          )}
        </div>
      )}
    </div>
  )
}

type TeamHandsProps = { m: Match; play: Play; name: (i: number) => string }
function TeamHands({ m, play, name }: TeamHandsProps) {
  const room = useRoom((s) => s.room)
  const [mark, select] = useState<{ owner: number; index: number }>()
  const owner = mark?.owner
  const suggestion = mark && cardText(m, m.hands[mark.owner][mark.index])
  function signal() {
    if (
      !room?.connection.isOpen ||
      owner === undefined ||
      !mark ||
      !suggestion ||
      !allied(m, owner, play.seat)
    )
      return
    const card = m.hands[owner][mark.index]
    const label = m.id === 'masks' ? suggestion.label : face(m.id, card, m.variant)
    room.send(
      'teamChat',
      (owner === play.seat ? 'Je propose de jouer ' : name(owner) + ', je te suggère ') +
        label +
        '.',
    )
    select(undefined)
  }
  return (
    <div
      className="felt-hand team-hands"
      aria-label={translate('Mains de mon équipe')}
      role="region"
    >
      {m.hands.map(
        (hand, i) =>
          allied(m, play.seat, i) && (
            <div key={i} className="team-row">
              <strong title={name(i)}>
                {i === play.seat ? translate('Vous') : name(i)} · {hand.length}
              </strong>
              <div className="felt-fan" role="group" aria-label={'Cartes de ' + name(i)}>
                {hand.length === 0
                  ? translate('Main vide')
                  : hand.map((card, k) => {
                      const { label, ink, effect } = cardText(m, card)
                      const active = owner === i && mark?.index === k
                      return (
                        <button
                          type="button"
                          key={k}
                          aria-pressed={active}
                          aria-label={
                            translate('Signaler') +
                            ' ' +
                            (m.id === 'masks' ? label : face(m.id, card, m.variant))
                          }
                          title={effect || label}
                          style={{ '--card-ink': ink } as CSSProperties}
                          onClick={() => select(active ? undefined : { owner: i, index: k })}
                        >
                          {label}
                        </button>
                      )
                    })}
              </div>
            </div>
          ),
      )}
      <div className="felt-help">
        {suggestion ? (
          <Button variant="default" onClick={signal}>
            <Send size={14} /> {translate('Suggérer à l’équipe ·')} {gameText(suggestion.label)}
          </Button>
        ) : (
          'Sélectionnez une carte pour la suggérer en privé.'
        )}
      </div>
    </div>
  )
}
export function StakeControl({ m, choose }: { m: Match; choose: Play['choose'] }) {
  const wagers = m.choices.filter((o) => o.amount !== undefined)
  const [amount, set] = useState(
    String(wagers.find((o) => o.amount! >= 20)?.amount ?? wagers[0]?.amount ?? 0),
  )
  if (!wagers.length) return null
  const pick = wagers.find((o) => o.amount === Number(amount))
  const low = wagers[0].amount!,
    high = wagers[wagers.length - 1].amount!
  const step = m.id === 'poker' ? 5 : 2
  const label = translate(wagers[0].label === 'Miser' ? 'Placer la mise' : wagers[0].label)
  return (
    <div className="stake-control">
      <input
        type="range"
        min={low}
        max={high}
        step={step}
        aria-label={translate('Régler la mise')}
        value={pick?.amount ?? low}
        onChange={(e) => set(e.target.value)}
      />
      <input
        type="number"
        inputMode="numeric"
        min={low}
        max={high}
        step={step}
        aria-label={translate('Montant en jetons')}
        value={amount}
        onChange={(e) => set(e.target.value)}
      />
      <Button onClick={() => set(String(high))}>Max</Button>
      <Button variant="default" disabled={!pick} onClick={() => pick && choose(pick)}>
        {label}
      </Button>
      {!pick && (
        <b role="alert">
          {low} – {high} (×{step})
        </b>
      )}
    </div>
  )
}
export function FeltActions({ m, play, revision, name }: TeamHandsProps & { revision: number }) {
  const [mode, setMode] = useState<'hand' | 'team'>()
  const open = mode === 'hand'
  const team = m.teams?.[play.seat]
  const share = team && !m.width && m.handSizes.some((n) => n > 0)
  const hand = m.hands[play.seat]
  const hasHand = !!hand?.length && !m.social && !m.width && !m.classic?.result
  const actions = play.can
    ? m.choices.filter(
        (o) =>
          o.amount === undefined &&
          o.card === undefined &&
          o.cell === undefined &&
          m.id !== 'tides' &&
          m.id !== 'oldmaid' &&
          o.label !== 'Rafale !',
      )
    : []
  if (!hasHand && !share && !actions.length && !(play.can && m.stakes)) return null
  return (
    <>
      <div className="felt-extra">
        {play.can && m.id === 'oldmaid' && (
          <div className="blind-fan" role="group" aria-label={translate('Cartes cachées')}>
            {m.choices.map((o, i) => (
              <button
                key={i}
                aria-label={translate('Carte') + ' ' + (i + 1)}
                type="button"
                onClick={() => play.choose(o)}
              >
                {i + 1}
              </button>
            ))}
          </div>
        )}
        {play.can && m.stakes && <StakeControl key={revision} m={m} choose={play.choose} />}
        {hasHand && (
          <Button
            aria-expanded={open}
            className="open-hand"
            onClick={() => setMode(open ? undefined : 'hand')}
          >
            <Hand aria-hidden="true" />
            {translate('Ma main ·')} {hand.length}
          </Button>
        )}
        {share && (
          <Button
            aria-expanded={mode === 'team'}
            className="open-hand"
            data-team={team}
            onClick={() => setMode(mode === 'team' ? undefined : 'team')}
          >
            <UsersRound aria-hidden="true" /> {translate('Équipe ·')} {team}
          </Button>
        )}
        {actions.map((o) => {
          const draw = o.label === 'Piocher',
            flip = o.label === 'Retourner'
          const pass =
            m.id === 'go' &&
            o.label === 'Passer' &&
            (m.classic?.passes ?? 0) + 1 >= value(m, 'passes', 2)
          return (
            <Button
              key={o.label}
              variant="default"
              data-gale={m.id === 'gale' ? o.label : undefined}
              aria-label={
                draw
                  ? translate('Piocher une carte')
                  : flip
                    ? translate('Retourner la carte')
                    : undefined
              }
              data-action={
                draw || flip
                  ? 'draw'
                  : pass || o.label.startsWith('Encaisser +')
                    ? 'warning'
                    : undefined
              }
              onClick={() => play.choose(o)}
            >
              {draw && <Layers aria-hidden="true" />}
              {flip && <Undo2 aria-hidden="true" />}
              {pass
                ? translate('Passer et compter')
                : o.label.startsWith('Encaisser +')
                  ? translate('Encaisser') + o.label.slice('Encaisser'.length)
                  : m.social?.phase === 'claim' && o.label.startsWith('Défier J')
                    ? translate('Défier') + ' ' + name(Number(o.label.slice(-1)) - 1)
                    : m.id === 'gofish' && o.slot !== undefined
                      ? name(o.slot)
                      : gameText(o.label)}
              {o.detail && ' · ' + gameText(o.detail)}
              {o.label === 'Suivre' &&
                m.stakes &&
                ' +' + (Math.max(...m.stakes.paid) - m.stakes.paid[play.seat])}
              {o.label === 'Doubler' && m.stakes && ' +' + m.stakes.paid[play.seat]}
            </Button>
          )
        })}
      </div>
      {share && mode === 'team' && <TeamHands key={revision} m={m} play={play} name={name} />}
      {hasHand && open && <HandStrip key={revision} m={m} play={play} />}
    </>
  )
}
