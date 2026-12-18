import { useState } from 'react'
import { translate } from './i18n'
import {
  banknotes,
  scene,
  ports,
  portPrice,
  evidenceNames,
  type Match,
  type Move,
} from '@tableverse/game-schema'
import './parlor.css'
export function Parlor({
  m,
  seat,
  can,
  choose,
  balance,
}: {
  m: Match
  seat: number
  can: boolean
  balance: number
  choose: (move: Move, input?: string) => void
}) {
  const p = m.parlor!
  const [clue, set] = useState('')
  const [bid, setBid] = useState('')
  const notes = p.notes?.[seat] ?? []
  const hint = (
    {
      tarot: 'Choisissez un contrat ou une carte sur le tapis.',
      scopa:
        'Glissez une carte au centre. Si plusieurs prises sont possibles, choisissez une somme.',
      battlecards: 'As fort · En cas d’égalité, une carte cachée puis une carte visible.',
      quays: 'Touchez un terrain pour consulter son titre et gérer vos bâtiments.',
      lexicon:
        'Choisissez la case et le sens, puis touchez les lettres à ajouter. Les lettres du plateau sont incluses automatiquement.',
      visions: 'Choisissez un indice puis une illustration.',
      alibis: 'Lancez les dés et touchez une destination en vert.',
    } as Record<string, string>
  )[m.id]
  return (
    <small className="parlor-help">
      {p.phase === 'Acheter ou vendre aux enchères'
        ? 'Terrain libre · Passez pour laisser la banque ouvrir les enchères.'
        : p.phase === 'Enchères du port'
          ? ports[m.tokens[m.lead]] +
            ' · ' +
            (p.bidder === undefined
              ? 'Aucune offre'
              : 'J' + (p.bidder + 1) + ' propose ' + p.offer + ' ◉')
          : p.clue
            ? '« ' + p.clue + ' »'
            : p.note || translate(hint)}
      {p.phase === 'Enchères du port' && can && m.choices.length > 1 && (
        <span className="dream-input" onKeyDown={(e) => e.stopPropagation()}>
          <input
            type="number"
            aria-label="Montant proposé"
            placeholder={'Dès ' + ((p.offer ?? 0) + 1)}
            min={(p.offer ?? 0) + 1}
            max={balance}
            value={bid}
            onChange={(e) => setBid(e.target.value)}
          />
          <button
            type="button"
            disabled={
              !/^[1-9]\d{0,8}$/.test(bid) || Number(bid) <= (p.offer ?? 0) || Number(bid) > balance
            }
            onClick={() => {
              choose(m.choices[0], bid)
              setBid('')
            }}
          >
            Enchérir
          </button>
        </span>
      )}
      {p.reveal && (
        <details className="dream-results">
          <summary>Voir les votes</summary>
          {p.reveal.map((x) => (
            <div key={x.card}>
              {x.card === p.answer ? '★ ' : ''}
              {scene(x.card)} · {x.seat === -1 ? 'Neutre' : 'J' + (x.seat + 1)} ←{' '}
              {x.votes.map((i) => 'J' + (i + 1)).join(', ') || '—'}
            </div>
          ))}
        </details>
      )}
      {m.id === 'alibis' && notes.length > 0 && (
        <span>
          {' '}
          {(p.shown?.[seat] ?? -1) >= 0 && (
            <> · Carte montrée : {evidenceNames[p.shown![seat]]}</>
          )}{' '}
          · Carnet privé — {notes.map((c) => evidenceNames[c]).join(', ')}
        </span>
      )}
      {m.id === 'visions' && can && !p.clue && m.choices.length > 0 && (
        <span className="dream-input" onKeyDown={(e) => e.stopPropagation()}>
          <input
            aria-label="Indice libre"
            placeholder="Votre indice…"
            value={clue}
            maxLength={80}
            onChange={(e) => set(e.target.value)}
          />
          <button
            type="button"
            disabled={!clue.trim()}
            onClick={() => {
              choose(m.choices[0], clue.trim())
              set('')
            }}
          >
            Donner l’indice
          </button>
        </span>
      )}
    </small>
  )
}

export function Bank({
  m,
  seat,
  players,
  name,
  active,
}: {
  active: number
  m: Match
  seat: number
  players: { points: number }[]
  name: (i: number) => string
}) {
  const [open, show] = useState(false)
  const p = m.parlor!,
    wallet = players[seat]?.points
  const account = (i: number) => (i === -1 ? 'Banque' : name(i))
  const bills = wallet === undefined ? [] : banknotes(wallet)
  const free = m.owners.filter((v, i) => v === -1 && portPrice[i]).length
  return (
    <aside
      className="port-bank"
      onKeyDown={(e) => {
        if (e.key === 'Escape') show(false)
      }}
    >
      <button type="button" aria-expanded={open} onClick={() => show(!open)}>
        <span>Banque {open ? '−' : '+'}</span>
        {wallet !== undefined && (
          <strong aria-live="polite">{wallet.toLocaleString('fr-FR')} ◉</strong>
        )}
      </button>
      {open && (
        <section>
          {wallet !== undefined && (
            <>
              <h3>Mes billets</h3>
              <div className="port-cash">
                {bills.map(({ value, count }) => (
                  <span key={value}>
                    <b data-note={value}>{value}</b> × {count}
                  </span>
                ))}
              </div>
              {p.insolvent?.includes(seat) ? (
                <p>Faillite</p>
              ) : (
                p.debt && active === seat && <p>Dette en cours · {p.debt.sum} ◉</p>
              )}
            </>
          )}
          <h3>Banque · {free} terrains libres</h3>
          {players.map((x, i) => (
            <div className="port-account" key={i}>
              <span>{name(i)}</span>
              <b>{x.points} ◉</b>
            </div>
          ))}
          <h3>Dernières opérations</h3>
          {p.payments?.map((tx, i) => (
            <div className="port-account" key={i}>
              <span>
                {tx.reason}
                <small>
                  {account(tx.from)} → {account(tx.to)}
                </small>
              </span>
              <b>
                {tx.from === seat && seat >= 0 ? '−' : tx.to === seat && seat >= 0 ? '+' : ''}
                {tx.value} ◉
              </b>
            </div>
          ))}
        </section>
      )}
    </aside>
  )
}
