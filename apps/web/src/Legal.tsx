import { useState } from 'react'
import { createPortal } from 'react-dom'
import { ExternalLink, ShieldCheck } from 'lucide-react'
import { Button, Modal } from './controls'
import { showDocument } from './DiscordActivity'
import { translate as t } from './i18n'
import { documents } from './LegalLinks'

// Let Discord present its external link prompt without navigating away from the session.
export function LegalMenu() {
  const [open, setOpen] = useState(false)
  const [failed, setFailed] = useState('')
  if (!import.meta.env.BOARDFORGE_LEGAL) return null
  const label = t('Conditions et confidentialité')
  return (
    <>
      <Button
        aria-label={label}
        title={label}
        variant="outline"
        onClick={() => {
          setFailed('')
          setOpen(true)
        }}
      >
        <ShieldCheck />
      </Button>
      {open &&
        createPortal(
          <Modal title={label} close={() => setOpen(false)}>
            <div className="legal-menu">
              {documents.map(([page, title]) => (
                <Button
                  variant="outline"
                  key={page}
                  onClick={async () => {
                    setFailed('')
                    try {
                      await showDocument(page)
                    } catch {
                      setFailed('https://boardforge.duckdns.org/' + page + '.html')
                    }
                  }}
                >
                  {t(title)} <ExternalLink />
                </Button>
              ))}
              {failed && (
                <label>
                  {t('Lien à ouvrir dans votre navigateur')}
                  <input readOnly value={failed} onFocus={(e) => e.currentTarget.select()} />
                </label>
              )}
            </div>
          </Modal>,
          document.body,
        )}
    </>
  )
}
