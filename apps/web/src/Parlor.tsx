import { translate } from './i18n'
import type { Match } from '@tableverse/game-schema'
import './parlor.css'
export function Parlor({ m }: { m: Match }) {
  const p = m.parlor!
  const note = p.clue ? '« ' + p.clue + ' »' : p.note
  return (
    <small className="parlor-help">
      {note ||
        translate(
          (
            {
              tarot: 'Choisissez un contrat ou une carte sur le tapis.',
              scopa:
                'Glissez une carte au centre. Si plusieurs prises sont possibles, choisissez une somme.',
              battlecards: 'Jouez une rune face cachée. Les deux runes se retournent ensemble.',
              quays: 'Touchez un port accessible, puis choisissez votre action au centre.',
              lexicon: 'Composez un mot avec les lettres proposées sur la table.',
              visions: 'Choisissez un indice puis une illustration.',
              alibis: 'Sélectionnez un élément de chaque colonne.',
            } as Record<string, string>
          )[m.id],
        )}
    </small>
  )
}
