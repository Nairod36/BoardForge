import { useState } from 'react'
import { translate } from './i18n'
import { evidenceNames, type Match, type Move } from '@tableverse/game-schema'
import './parlor.css'
export function Parlor({
  m,
  seat,
  can,
  choose,
}: {
  m: Match
  seat: number
  can: boolean
  choose: (move: Move, input?: string) => void
}) {
  const p = m.parlor!
  const [clue, set] = useState('')
  const notes = p.notes?.[seat] ?? []
  const hint = (
    {
      tarot: 'Choisissez un contrat ou une carte sur le tapis.',
      scopa:
        'Glissez une carte au centre. Si plusieurs prises sont possibles, choisissez une somme.',
      battlecards: 'As fort · En cas d’égalité, une carte cachée puis une carte visible.',
      quays: 'Touchez un terrain pour consulter son titre et gérer vos bâtiments.',
      lexicon:
        'Choisissez la première case et le sens, puis composez le mot entier. Touchez le mot pour effacer.',
      visions: 'Choisissez un indice puis une illustration.',
      alibis: 'Lancez les dés et touchez une destination en vert.',
    } as Record<string, string>
  )[m.id]
  return (
    <small className="parlor-help">
      {p.clue ? '« ' + p.clue + ' »' : p.note || translate(hint)}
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
