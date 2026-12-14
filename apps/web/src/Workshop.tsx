import { playerOnly } from './platform'
import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { openDraft, useEditor } from '@tableverse/editor'
import { useRoom } from './Rooms'
import { MemberDialog } from './Wardrobe'
import { Button, Modal } from './controls'
import { translate as t } from './i18n'
import { Logo } from './Logo'
import './workshop.css'

type Access = { state: 'checking' | 'unavailable' | 'guest' } | { state: 'member'; account: string }
// Only the web session can open an account's draft. Avatar/Discord and seat
// credentials deliberately never participate in this check.
export function useWorkshopSession(enabled = true) {
  const [access, set] = useState<Access>({ state: 'checking' })
  const [stamp, change] = useState(0)
  const refresh = () => change((n) => n + 1)
  useEffect(() => {
    let sequence = 0
    if (playerOnly || !enabled) {
      set({ state: 'checking' })
      return
    }
    const check = async (reset = false) => {
      const current = ++sequence
      if (reset) set({ state: 'checking' })
      try {
        const r = await fetch('/api/workshop', {
          cache: 'no-store',
          signal: AbortSignal.timeout(10000),
        })
        const data = r.ok ? await r.json() : null
        if (current !== sequence) return
        if (r.status === 401) set({ state: 'guest' })
        else if (typeof data?.account === 'string' && data.account)
          set({ state: 'member', account: data.account })
        else set({ state: 'unavailable' })
      } catch {
        if (current === sequence) set({ state: 'unavailable' })
      }
    }
    const resume = () => {
      if (!document.hidden) void check()
    }
    const reset = () => void check(true)
    const storage = (e: StorageEvent) => {
      if (e.key === 'boardforge.session-change') reset()
    }
    void check(true)
    const interval = setInterval(resume, 60000)
    window.addEventListener('storage', storage)
    window.addEventListener('workshop-session', reset)
    window.addEventListener('focus', resume)
    window.addEventListener('pageshow', resume)
    document.addEventListener('visibilitychange', resume)
    return () => {
      sequence++
      clearInterval(interval)
      window.removeEventListener('storage', storage)
      window.removeEventListener('workshop-session', reset)
      window.removeEventListener('focus', resume)
      window.removeEventListener('pageshow', resume)
      document.removeEventListener('visibilitychange', resume)
    }
  }, [stamp, enabled])
  return { access, refresh }
}
export function Workshop({ children }: { children: ReactNode }) {
  const { access, refresh } = useWorkshopSession()
  const [loaded, mark] = useState<string>()
  const navigate = useNavigate()
  const close = () => navigate('/', { replace: true })
  const id = access.state === 'member' ? access.account : undefined
  useEffect(() => {
    if (!id) return
    openDraft(id)
    mark(id)
    return () => {
      if (!useRoom.getState().room) useEditor.getState().play(false)
      openDraft(undefined)
      mark(undefined)
    }
  }, [id])
  if (id && loaded === id) return <>{children}</>
  return (
    <div className="workshop-lock">
      <Logo />
      {access.state === 'guest' ? (
        <MemberDialog workshop={refresh} close={close} dress={refresh} />
      ) : access.state === 'unavailable' ? (
        <Modal title={t('Atelier')} close={close}>
          <p>
            {t('Impossible de vérifier votre session. Votre brouillon reste sur cet appareil.')}
          </p>
          <Button variant="default" onClick={refresh}>
            {t('Réessayer')}
          </Button>
        </Modal>
      ) : (
        <p role="status">{t('Vérification de votre session…')}</p>
      )}
    </div>
  )
}
