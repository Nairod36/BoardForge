import { useState } from 'react'
import { Bot } from 'lucide-react'
import { Button } from './controls'
import { useRoom } from './Rooms'
import { translate as t } from './i18n'
import { inDiscord } from './DiscordActivity'
import './bots.css'

export const botLabels = { easy: 'Facile', medium: 'Moyen', hard: 'Difficile' } as const
type Level = keyof typeof botLabels

/** Offered while a table waits for players: fills every empty seat with computer players. */
export function BotLauncher() {
  const { room, view, retrying } = useRoom()
  const [level, setLevel] = useState<Level>('medium')
  const [sent, setSent] = useState(false)
  if (
    !room ||
    !view ||
    retrying ||
    inDiscord ||
    view.salon?.waiting ||
    view.seat < 0 ||
    view.game.winner !== null ||
    view.connected >= view.game.players.length
  )
    return null
  const missing = view.game.players.length - view.connected
  return (
    <div className="bot-launcher">
      <p>
        <Bot />
        {missing > 1
          ? t('Personne d’autre ? Complétez la table avec') + ' ' + missing + ' ' + t('robots.')
          : t('Personne d’autre ? Complétez la table avec un robot.')}
      </p>
      <div className="bot-levels" role="radiogroup" aria-label={t('Niveau des robots')}>
        {(Object.keys(botLabels) as Level[]).map((l) => (
          <button
            key={l}
            role="radio"
            aria-checked={level === l}
            className={level === l ? 'active' : undefined}
            onClick={() => setLevel(l)}
          >
            {t(botLabels[l])}
          </button>
        ))}
      </div>
      <Button
        variant="default"
        disabled={sent}
        onClick={() => {
          setSent(true)
          room.send('bots', { level })
          setTimeout(() => setSent(false), 2000)
        }}
      >
        <Bot />
        {t('Jouer avec des robots')}
      </Button>
    </div>
  )
}
