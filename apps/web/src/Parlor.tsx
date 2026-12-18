import { useState } from 'react'
import { translate } from './i18n'
import { dossier, type Match, type Move } from '@tableverse/game-schema'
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
      quays: 'Touchez un port pour y construire ou choisissez une action au centre.',
      lexicon:
        'Choisissez la première case et le sens, puis composez le mot entier. Touchez le mot pour effacer.',
      visions: 'Choisissez un indice puis une illustration.',
      alibis: 'Choisissez un lieu à droite ou préparez une accusation finale.',
    } as Record<string, string>
  )[m.id]
  return (
    <small className="parlor-help">
      {p.clue ? '« ' + p.clue + ' »' : p.note || translate(hint)}
      {m.id === 'alibis' && notes.length > 0 && (
        <span>
          {' '}
          · Carnet privé —{' '}
          {notes
            .map((c) => dossier((c % 4) * 4 ** (2 - Math.floor(c / 4)))[Math.floor(c / 4)])
            .join(', ')}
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
