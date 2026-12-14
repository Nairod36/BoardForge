import { useEffect, useState } from 'react'
import { translate as t } from './i18n'
import './version.css'

export const appVersion: string = import.meta.env.BOARDFORGE_VERSION ?? 'dev'
type Build = { release?: string; builtAt?: string }

// Written by the web image at deployment time. Absent in local and portable builds.
let pending: Promise<Build> | undefined
export function loadBuild() {
  pending ??= fetch('/version.json', { cache: 'no-store' })
    .then((r) =>
      r.ok && r.headers.get('content-type')?.includes('json') ? (r.json() as Promise<Build>) : {},
    )
    .catch(() => ({}))
  return pending
}

export function useBuild() {
  const [build, setBuild] = useState<Build>({})
  useEffect(() => {
    let live = true
    void loadBuild().then((b) => live && setBuild(b))
    return () => {
      live = false
    }
  }, [])
  return build
}

const formatDate = (iso: string) => {
  const date = new Date(iso)
  return isNaN(date.getTime())
    ? ''
    : date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

export function AppVersion({ detailed = false }: { detailed?: boolean }) {
  const { release, builtAt } = useBuild()
  const commit = release && /^[a-f0-9]{7,40}$/.test(release) ? release.slice(0, 7) : ''
  const date = builtAt ? formatDate(builtAt) : ''
  const title = [
    'BoardForge v' + appVersion,
    release && t('Révision') + ' ' + release,
    date && t('Mise à jour') + ' ' + date,
  ]
    .filter(Boolean)
    .join('\n')
  return (
    <p className={'app-version' + (detailed ? ' detailed' : '')} title={title}>
      <strong>v{appVersion}</strong>
      {commit && (
        <a
          href={'https://github.com/Nairod36/BoardForge/commit/' + release}
          target="_blank"
          rel="noopener noreferrer"
        >
          {commit}
        </a>
      )}
      {date && (
        <span>
          {detailed ? t('Mise à jour') + ' ' : ''}
          {date}
        </span>
      )}
    </p>
  )
}
