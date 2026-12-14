import { playerOnly } from './platform'
import { ExternalLink } from 'lucide-react'
import { translate as t } from './i18n'
import './legal.css'

export const documents = [
  ['conditions', 'Conditions d’utilisation'],
  ['confidentialite', 'Politique de confidentialité'],
] as const

export function LegalLinks({ compact = false }: { compact?: boolean }) {
  if (!import.meta.env.BOARDFORGE_LEGAL) return null
  return (
    <nav
      className={compact ? 'legal-inline' : 'legal-footer'}
      aria-label={t('Conditions et confidentialité')}
    >
      {!compact && <span>BoardForge</span>}
      {documents.map(([page, title]) => (
        <a
          key={page}
          href={'/' + page + '.html'}
          target={playerOnly ? '_self' : '_blank'}
          rel="noopener noreferrer"
        >
          {t(title)} <ExternalLink size={13} />
        </a>
      ))}
    </nav>
  )
}
