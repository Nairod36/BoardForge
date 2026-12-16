import { useHeartbeat } from './Visits'
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter, useLocation, useNavigate } from 'react-router'
import { WifiOff } from 'lucide-react'
import { Home } from './Home'
import { Salon } from './Salon'
import { Results } from './Results'
import { leave, MaintenanceNotice, useRoom } from './Rooms'
import { Button, Modal } from './controls'
import { translate as t, useLocale } from './i18n'
import '@fontsource-variable/inter/index.css'
import './style.css'
import './community.css'
import './immersive.css'
import './player.css'

function Player() {
  useHeartbeat()
  useLocale()
  const view = useRoom((s) => s.view)
  const [offline, setOffline] = useState(!navigator.onLine)
  const [confirm, ask] = useState(false)
  const { pathname } = useLocation()
  const navigate = useNavigate()
  useEffect(() => {
    const online = () => setOffline(false),
      lost = () => setOffline(true)
    window.addEventListener('online', online)
    window.addEventListener('offline', lost)
    return () => {
      window.removeEventListener('online', online)
      window.removeEventListener('offline', lost)
    }
  }, [])
  useEffect(() => {
    document.querySelector('.community')?.scrollTo(0, 0)
    // Android Back closes one layer at a time. Never silently leave a live game.
    const back = () => {
      const close = document.querySelectorAll<HTMLButtonElement>(
        '.shade .dialog > h2 button, dialog[open] button[aria-label="' + t('Fermer') + '"]',
      )
      if (close.length) {
        close[close.length - 1].click()
        return true
      }
      if (document.querySelector('dialog[open]')) {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
        return true
      }
      if (document.querySelector('.project-panel .panel-close')) {
        document.querySelector<HTMLButtonElement>('.project-panel .panel-close')?.click()
        return true
      }
      if (useRoom.getState().view) {
        ask(true)
        return true
      }
      if (pathname !== '/') {
        navigate('/')
        return true
      }
      return false
    }
    const runtime = window as Window & { boardforgeBack?: () => boolean }
    runtime.boardforgeBack = back
    return () => {
      delete runtime.boardforgeBack
    }
  }, [pathname, navigate])
  return (
    <>
      {view ? (
        <>
          <Salon view={view} />
          {view.game.winner !== null && (
            <Results key={view.game.revision} game={view.game} view={view} />
          )}
          {confirm && (
            <Modal title={t('Quitter le salon')} close={() => ask(false)}>
              <div className="return-actions">
                <Button onClick={() => ask(false)}>{t('Annuler')}</Button>
                <Button
                  variant="default"
                  onClick={() => {
                    ask(false)
                    leave()
                  }}
                >
                  {t('Quitter')}
                </Button>
              </div>
            </Modal>
          )}
        </>
      ) : (
        <Home games={pathname === '/games' || pathname === '/games/community'} />
      )}
      <MaintenanceNotice />
      {offline && (
        <div className="connection-warning" role="alert">
          <WifiOff size={18} />
          {t('Connexion perdue')}
          <Button onClick={() => location.reload()}>{t('Réessayer')}</Button>
        </div>
      )}
    </>
  )
}
const root = document.querySelector<HTMLElement>('#root[data-player="1"]')
if (root && !root.dataset.loaded) {
  document.documentElement.classList.add('player-app')
  root.dataset.loaded = '1'
  createRoot(root).render(
    <MemoryRouter>
      <Player />
    </MemoryRouter>,
  )
}
