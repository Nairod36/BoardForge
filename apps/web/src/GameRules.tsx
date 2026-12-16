import { useEffect, useRef } from 'react'
import { BookOpen, Goal, Hand, Lightbulb } from 'lucide-react'
import { edition } from '@tableverse/asset-library'
import {
  collection,
  isCampaign,
  isAdventure,
  millLines,
  millRings,
  partyCards,
  partyRules,
  value,
  type Match,
  type Title,
  type Variant,
} from '@tableverse/game-schema'
import { translate as t } from './i18n'
import { Modal } from './controls'
import { isProjectGame, projectRules, type ProjectGame } from './projectRules'
import { VariantSummary } from './VariantRules'
import './gameRules.css'

type Game = Title | ProjectGame
type Sheet = { id: Game; name: string; match?: Match; duel?: Variant }

const focus: Partial<Record<Game, string>> = {
  hearts: 'Le pli',
  oldmaid: 'Exemple de paire',
  gofish: 'Quand rejouer',
  kalah: 'La dernière graine',
  boxes: 'Le décompte',
  draughts: 'Prises et déplacements',
  eight: 'Le 8 et le joker',
  president: 'Exemple',
  battle: 'En cas d’égalité',
  blackjack: 'Valeur des cartes',
  rummy: 'Exemple de main gagnante',
  gale: 'Répondre à un +2',
  aurora: 'L’éclipse',
  pyramid: 'Si on vous conteste',
  atolls: 'Bonus de liaison',
  citadels: 'Le décompte',
  rift: 'Livrer un noyau',
  briar: 'Réussir une épreuve',
  masque: 'Recouper les indices',
}
const more: Partial<Record<Game, string>> = {
  hearts: 'Premier pli, échanges et grand chelem',
  kalah: 'Fin de partie et décompte',
  draughts: 'Promotion et partie nulle',
  eight: 'Cartes spéciales',
  president: 'Ordre des cartes',
  blackjack: 'Banque et gains',
  poker: 'Combinaisons et mises',
  rummy: 'L’as et la limite de tours',
  gale: 'Contre-Rafale et cartes spéciales',
  aurora: 'Même nombre',
  citadels: 'Terrain et combat',
  rift: 'Terrain et combat',
  briar: 'Entraide et dangers',
  masque: 'Soupçon et défaite',
  path: 'Le sprint',
  kingdom: 'Revenus et mines',
  arcane: 'La tempête',
}

// Use the same 24 points and 16 lines as the board, including the gap in the middle.
function MillExample() {
  const x = (n: number) => 12 + (n % 7) * 16
  const y = (n: number) => 12 + Math.floor(n / 7) * 16
  const top = millLines[0]
  return (
    <svg
      viewBox="0 0 120 120"
      className="mill-example"
      role="img"
      aria-label={t('Trois pions dorés forment un moulin sur le côté supérieur du plateau.')}
    >
      <rect x="1" y="1" width="118" height="118" rx="14" fill="#10353c" stroke="#316166" />
      {millLines.map(([a, , b]) => (
        <line
          key={a + '-' + b}
          x1={x(a)}
          y1={y(a)}
          x2={x(b)}
          y2={y(b)}
          stroke="#83b5ac"
          strokeWidth="1.5"
        />
      ))}
      <path d="M12 12 H108" stroke="#ffcc72" strokeWidth="4" strokeLinecap="round" />
      {millRings.flat().map((n) =>
        top.includes(n) ? (
          <g key={n} transform={'translate(' + x(n) + ' ' + y(n) + ')'}>
            <circle cy="1.5" r="7" fill="#794129" />
            <circle r="6.5" fill="#ffbf59" stroke="#fff2b0" strokeWidth="1.6" />
            <path
              d="M-3.5 -1 Q-2 -4 1 -3.5"
              fill="none"
              stroke="#fff1ba"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </g>
        ) : (
          <circle key={n} cx={x(n)} cy={y(n)} r="2.9" fill="#0c202a" stroke="#a8d1c6" />
        ),
      )}
    </svg>
  )
}

function Details({ label, lines }: { label: string; lines: string[] }) {
  if (!lines.length) return null
  return (
    <details>
      <summary>{label}</summary>
      {lines.map((line) => (
        <p key={line}>{t(line)}</p>
      ))}
    </details>
  )
}

// The opening three paragraphs cover the goal, the turn and the key mechanic.
// The catalogue previews the standard chip game. Workshop tables can use points instead.
function paragraphs(id: Game, match?: Match) {
  if (isProjectGame(id)) return projectRules[id]
  const rules = collection[id].rules
  if (match && !match.stakes) {
    if (id === 'poker')
      return [
        'Ayez la meilleure main de 5 cartes. Chaque manche gagnée vaut 1 point. Le meilleur score après 3 manches gagne.',
        'Échangez jusqu’à 3 cartes, puis validez. Les cartes de remplacement ne peuvent pas être échangées à nouveau.',
        'Sans mises, les joueurs comparent leurs mains dès que tout le monde a validé.',
        ...rules.slice(3, -2),
        'À égalité, chaque gagnant marque le point de la manche.',
      ]
    if (id === 'blackjack')
      return [
        'Battez la banque sans dépasser 21. Le meilleur score gagne après 5 manches.',
        'Tirez une carte pour augmenter votre total ou restez pour le conserver. Au-delà de 21, vous perdez la manche.',
        rules[2],
        rules[3],
        'Le meilleur score gagne. Un blackjack gagnant vaut 3 points, une autre victoire 2 et une égalité 1.',
      ]
  }
  return rules
}

export function GameRules({ id, name, match, duel }: Sheet) {
  const [goal, turn, mechanic, ...rest] = paragraphs(id, match)
  const book =
    match?.mission?.book ?? (isCampaign(id) ? edition(id, 2).settings.campaign : undefined)
  const chips = (id === 'blackjack' || id === 'poker') && (!match || match.stakes)
  const jump = !match || value(match, 'fly', 1)
  return (
    <section className="game-guide">
      <h3>{name}</h3>
      {duel && <VariantSummary id="duel" settings={duel} />}
      {id === 'mills' && (
        <div className="mill-definition">
          <MillExample />
          <div>
            <h4>{t('Un moulin, c’est quoi ?')}</h4>
            <p>{t(mechanic)}</p>
          </div>
        </div>
      )}
      <div>
        <h4>
          <Goal />
          {t('But du jeu')}
        </h4>
        <p>{t(goal)}</p>
        {book && (
          <small>
            {t('Manches')} · {book.rounds}
            {' · '}
            {t(
              isAdventure(book.mode) ? (book.mode === 'masque' ? 'Soupçon' : 'Menace') : 'Objectif',
            )}{' '}
            · {book.goal}
          </small>
        )}
      </div>
      <div>
        <h4>
          <Hand />
          {t('À votre tour')}
        </h4>
        <p>{t(turn)}</p>
      </div>
      {id === 'mills' ? (
        <>
          <div>
            <h4>
              <Lightbulb />
              {t('Prendre un pion')}
            </h4>
            <p>{t(rest[0])}</p>
          </div>
          <Details
            label={jump ? t('Saut et partie nulle') : t('Partie nulle')}
            lines={rest.slice(jump ? 1 : 2)}
          />
        </>
      ) : (
        <>
          <div>
            <h4>
              <Lightbulb />
              {t(focus[id] ?? 'À retenir')}
            </h4>
            <p>{t(mechanic)}</p>
          </div>
          {id === 'chess' ? (
            <>
              <Details label={t('Déplacement des pièces')} lines={rest.slice(0, 3)} />
              <Details label={t('Roque, prise en passant et partie nulle')} lines={rest.slice(3)} />
            </>
          ) : partyCards(id) ? (
            <small>{t(partyRules)}</small>
          ) : (
            <Details
              label={
                id === 'poker' && !chips
                  ? t('Les combinaisons')
                  : t(more[id] ?? 'Détails et exceptions')
              }
              lines={duel ? [] : rest}
            />
          )}
        </>
      )}
      {chips && (
        <small>
          {t(
            'Les jetons sont propres à cette partie, sans valeur réelle et sans achat. Le solde ne se transfère pas.',
          )}
        </small>
      )}
    </section>
  )
}

export function RuleDialog({ close, ...sheet }: Sheet & { close: () => void }) {
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const opener = document.activeElement
    panel.current?.focus({ preventScroll: true })
    return () => {
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true })
    }
  }, [])
  return (
    <Modal title={t('Règles')} close={close}>
      <div
        tabIndex={-1}
        ref={panel}
        className="rule-reader"
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation()
            close()
          }
        }}
      >
        <GameRules {...sheet} />
      </div>
    </Modal>
  )
}

export function RulesButton({ name, show }: { name: string; show: () => void }) {
  const label = t('Règles') + ' · ' + name
  return (
    <button
      type="button"
      className="guide-open"
      aria-label={label}
      title={label}
      aria-haspopup="dialog"
      onClick={show}
    >
      <BookOpen />
      <span>{t('Règles')}</span>
    </button>
  )
}
