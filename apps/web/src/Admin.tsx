import { LanguagePicker } from './LanguagePicker'
import { translate, locale, useLocale } from './i18n'
import { useCallback, useEffect, useState } from 'react'
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Flag,
  Gamepad2,
  LayoutDashboard,
  LogOut,
  RefreshCw,
  Shield,
  ShieldOff,
  Trash2,
  Users,
  ShoppingBag,
  Star,
  Crown,
  Shirt,
} from 'lucide-react'
import { Button } from './controls'
import { Logo } from './Logo'
import { AppVersion } from './Version'
import { call } from './adminApi'
import { GradesTab, ProgressTab, ShopTab, SkinsTab, UserPanel } from './AdminShop'
import { GradeBadge } from './Shop'
import './admin.css'

type Stats = Record<
  | 'users'
  | 'newUsers'
  | 'admins'
  | 'projects'
  | 'releases'
  | 'hidden'
  | 'reports'
  | 'flags'
  | 'posts'
  | 'messages',
  number
>
type Person = { id: string; name: string; alias: string | null }
type User = Person & {
  display: string
  points: number
  level: number
  grade: { name: string; color: string } | null
  email: string
  role: string
  createdAt: string
  _count: { projects: number; releases: number; sessions: number }
}
type Release = {
  id: string
  name: string
  visibility: string
  hidden: boolean
  catalogEdition: string | null
  createdAt: string
  owner: Person
  _count: { reports: number; gems: number; reviews: number }
}
type Reports = {
  games: {
    reason: string
    createdAt: string
    reporter: Person
    release: { id: string; name: string; hidden: boolean }
  }[]
  social: {
    id: string
    reason: string
    createdAt: string
    reporter: Person
    post: { id: string; body: string; author: Person } | null
    message: { id: string; body: string; sender: Person } | null
  }[]
}
type Tab = 'overview' | 'users' | 'releases' | 'reports' | 'progress' | 'shop' | 'grades' | 'skins'

const who = (p: Person) => p.alias || p.name
const date = (value: string) =>
  new Date(value).toLocaleString(locale, {
    dateStyle: 'short',
    timeStyle: 'short',
  })

export function AdminPage() {
  const language = useLocale()
  useEffect(() => {
    document.title = 'BoardForge · Admin'
  }, [language])
  const [state, setState] = useState<'loading' | 'denied' | 'ready'>('loading')
  const [tab, setTab] = useState<Tab>('overview')
  const [notice, setNotice] = useState('')
  useEffect(() => {
    call<{ admin: boolean }>('me')
      .then((r) => setState(r.admin ? 'ready' : 'denied'))
      .catch(() => setState('denied'))
  }, [])
  const flash = useCallback((text: string) => {
    setNotice(text)
    window.setTimeout(() => setNotice(''), 3500)
  }, [])
  if (state !== 'ready')
    return (
      <main className="link-window">
        <section>
          <Logo />
          <LanguagePicker />
          <h1>Administration</h1>
          <p>
            {state === 'loading'
              ? translate('Vérification de votre compte…')
              : translate(
                  'Accès réservé aux administrateurs. Connectez-vous avec un compte administrateur sur le studio, puis rechargez cette page.',
                )}
          </p>
          <Button variant="outline" onClick={() => location.assign('/')}>
            <ArrowLeft />
            {translate('Retour au studio')}
          </Button>
        </section>
      </main>
    )
  const tabs: [Tab, string, typeof Users][] = [
    ['overview', 'Vue d’ensemble', LayoutDashboard],
    ['users', 'Utilisateurs', Users],
    ['releases', 'Jeux publiés', Gamepad2],
    ['reports', 'Signalements', Flag],
    ['progress', 'Progression', Star],
    ['shop', 'Boutique', ShoppingBag],
    ['grades', 'Grades', Crown],
    ['skins', 'Skins', Shirt],
  ]
  return (
    <div className="admin-page">
      <aside>
        <Logo />
        <strong className="admin-badge">
          <Shield /> Admin
        </strong>
        <nav>
          {tabs.map(([id, label, Icon]) => (
            <Button key={id} variant={tab === id ? 'active' : 'ghost'} onClick={() => setTab(id)}>
              <Icon />
              {translate(label)}
            </Button>
          ))}
        </nav>
        <LanguagePicker />
        <AppVersion detailed />
        <Button variant="outline" onClick={() => location.assign('/')}>
          <LogOut />
          {translate('Retour au studio')}
        </Button>
      </aside>
      <main>
        {tab === 'overview' && <Overview go={setTab} />}
        {tab === 'users' && <UsersTab flash={flash} />}
        {tab === 'releases' && <ReleasesTab flash={flash} />}
        {tab === 'reports' && <ReportsTab flash={flash} />}
        {tab === 'progress' && <ProgressTab flash={flash} />}
        {tab === 'shop' && <ShopTab flash={flash} />}
        {tab === 'grades' && <GradesTab flash={flash} />}
        {tab === 'skins' && <SkinsTab flash={flash} />}
      </main>
      {notice && (
        <div role="status" className="toast">
          {notice}
        </div>
      )}
    </div>
  )
}

function Overview({ go }: { go: (tab: Tab) => void }) {
  const [stats, setStats] = useState<Stats>()
  const [error, setError] = useState('')
  const load = () =>
    call<Stats>('stats')
      .then(setStats)
      .catch((e: Error) => setError(e.message))
  useEffect(() => void load(), [])
  const cards: [keyof Stats, string, Tab?][] = [
    ['users', 'Comptes', 'users'],
    ['newUsers', 'Inscrits (24 h)', 'users'],
    ['admins', 'Administrateurs', 'users'],
    ['projects', 'Projets sauvegardés'],
    ['releases', 'Jeux publiés', 'releases'],
    ['hidden', 'Jeux masqués', 'releases'],
    ['reports', 'Signalements de jeux', 'reports'],
    ['flags', 'Signalements sociaux', 'reports'],
    ['posts', 'Publications sociales'],
    ['messages', 'Messages privés'],
  ]
  return (
    <>
      <header>
        <h1>{translate('Vue d’ensemble')}</h1>
        <Button variant="outline" onClick={() => void load()}>
          <RefreshCw /> {translate('Actualiser')}
        </Button>
      </header>
      {error && <p className="admin-error">{error}</p>}
      <div className="admin-stats">
        {cards.map(([key, label, target]) => (
          <button key={key} disabled={!target} onClick={() => target && go(target)}>
            <span>{translate(label)}</span>
            <strong>{stats ? (stats[key] ?? 0).toLocaleString(locale) : '—'}</strong>
          </button>
        ))}
      </div>
    </>
  )
}

function usePaged<T>(route: string, key: string) {
  const [q, setQ] = useState('')
  const [page, setPage] = useState(0)
  const [data, setData] = useState<{
    total: number
    size: number
    items: T[]
  }>()
  const [error, setError] = useState('')
  const load = useCallback(() => {
    setError('')
    const params = new URLSearchParams({ q, page: String(page) })
    return call<Record<string, unknown> & { total: number; size: number }>(route + '?' + params)
      .then((r) => setData({ total: r.total, size: r.size, items: r[key] as T[] }))
      .catch((e: Error) => setError(e.message))
  }, [route, key, q, page])
  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 250)
    return () => clearTimeout(timer)
  }, [load])
  const pages = data ? Math.max(1, Math.ceil(data.total / data.size)) : 1
  const search = (
    <div className="admin-tools">
      <input
        type="search"
        placeholder={translate('Rechercher…')}
        value={q}
        onChange={(e) => {
          setQ(e.target.value)
          setPage(0)
        }}
      />
      <span>{data ? data.total + ' ' + translate('résultat(s)') : '…'}</span>
      <Button variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}>
        {translate('Précédent')}
      </Button>
      <span>
        {page + 1} / {pages}
      </span>
      <Button variant="outline" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>
        {translate('Suivant')}
      </Button>
    </div>
  )
  return { items: data?.items ?? [], error, load, search }
}

function UsersTab({ flash }: { flash: (t: string) => void }) {
  const { items, error, load, search } = usePaged<User>('users', 'users')
  const [open, setOpen] = useState<User>()
  const act = async (fn: () => Promise<unknown>, done: string) => {
    try {
      await fn()
      flash(done)
      await load()
    } catch (e) {
      flash((e as Error).message)
    }
  }
  return (
    <>
      <header>
        <h1>{translate('Utilisateurs')}</h1>
      </header>
      {search}
      {error && <p className="admin-error">{error}</p>}
      <table className="admin-table">
        <thead>
          <tr>
            <th>{translate('Nom')}</th>
            <th>{translate('E-mail')}</th>
            <th>{translate('Rôle')}</th>
            <th>{translate('Niv.')}</th>
            <th>Points</th>
            <th>{translate('Projets')}</th>
            <th>{translate('Jeux')}</th>
            <th>Sessions</th>
            <th>{translate('Inscription')}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {items.map((u) => (
            <tr key={u.id}>
              <td>
                <button className="admin-link" onClick={() => setOpen(u)}>
                  <strong>{u.display}</strong>
                </button>
                {u.display !== u.name && <small>{u.name}</small>}
              </td>
              <td>{u.email}</td>
              <td>
                <span className={'admin-role is-' + u.role}>
                  {u.role === 'user' ? translate('Utilisateur') : u.role}
                </span>{' '}
                {u.grade && <GradeBadge grade={u.grade} />}
              </td>
              <td>
                <span className="admin-level">{u.level}</span>
              </td>
              <td>{u.points.toLocaleString(locale)}</td>
              <td>{u._count.projects}</td>
              <td>{u._count.releases}</td>
              <td>{u._count.sessions}</td>
              <td>{date(u.createdAt)}</td>
              <td className="admin-actions">
                <Button
                  size="small"
                  variant="outline"
                  title={
                    u.role === 'admin'
                      ? translate('Retirer les droits admin')
                      : translate('Passer administrateur')
                  }
                  onClick={() => {
                    const role = u.role === 'admin' ? 'user' : 'admin'
                    if (
                      confirm(
                        (role === 'admin'
                          ? translate('Promouvoir') + ' '
                          : translate('Rétrograder') + ' ') +
                          u.display +
                          ' ?',
                      )
                    )
                      void act(
                        () =>
                          call(`users/${encodeURIComponent(u.id)}/role`, {
                            role,
                          }),
                        translate('Rôle mis à jour.'),
                      )
                  }}
                >
                  {u.role === 'admin' ? <ShieldOff /> : <Shield />}
                </Button>
                <Button
                  size="small"
                  variant="outline"
                  title={translate('Déconnecter partout')}
                  disabled={!u._count.sessions}
                  onClick={() =>
                    void act(
                      () => call(`users/${encodeURIComponent(u.id)}/sessions/revoke`, {}),
                      translate('Sessions révoquées.'),
                    )
                  }
                >
                  <LogOut />
                </Button>
                <Button
                  size="small"
                  variant="danger"
                  title={translate('Supprimer le compte')}
                  disabled={u.role === 'admin'}
                  onClick={() => {
                    const confirmEmail = prompt(
                      translate(
                        'Suppression définitive du compte, de ses projets et jeux publiés. Tapez l’e-mail du compte pour confirmer :',
                      ) +
                        ' ' +
                        u.email,
                    )
                    if (confirmEmail)
                      void act(
                        () =>
                          call(`users/${encodeURIComponent(u.id)}/delete`, {
                            confirm: confirmEmail.trim(),
                          }),
                        translate('Compte supprimé.'),
                      )
                  }}
                >
                  <Trash2 />
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {open && (
        <UserPanel
          id={open.id}
          display={open.display}
          flash={flash}
          close={() => {
            setOpen(undefined)
            void load()
          }}
        />
      )}
    </>
  )
}

function ReleasesTab({ flash }: { flash: (t: string) => void }) {
  const { items, error, load, search } = usePaged<Release>('releases', 'releases')
  const toggle = async (r: Release) => {
    try {
      await call(`releases/${r.id}/hidden`, { hidden: !r.hidden })
      flash(r.hidden ? translate('Jeu de nouveau visible.') : translate('Jeu masqué.'))
      await load()
    } catch (e) {
      flash((e as Error).message)
    }
  }
  return (
    <>
      <header>
        <h1>{translate('Jeux publiés')}</h1>
      </header>
      {search}
      {error && <p className="admin-error">{error}</p>}
      <table className="admin-table">
        <thead>
          <tr>
            <th>{translate('Jeu')}</th>
            <th>{translate('Auteur')}</th>
            <th>{translate('Visibilité')}</th>
            <th>{translate('Gemmes')}</th>
            <th>{translate('Avis')}</th>
            <th>{translate('Signal.')}</th>
            <th>{translate('Publié')}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {items.map((r) => (
            <tr key={r.id} className={r.hidden ? 'muted' : ''}>
              <td>
                <a href={'/?game=' + r.id} target="_blank" rel="noreferrer">
                  {r.name}
                </a>
                {r.catalogEdition && <small>{translate('Catalogue')}</small>}
              </td>
              <td>{who(r.owner)}</td>
              <td>
                {translate(r.visibility)}
                {r.hidden && <small>{translate('masqué')}</small>}
              </td>
              <td>{r._count.gems}</td>
              <td>{r._count.reviews}</td>
              <td className={r._count.reports ? 'admin-alert' : ''}>{r._count.reports}</td>
              <td>{date(r.createdAt)}</td>
              <td className="admin-actions">
                <Button
                  size="small"
                  variant="outline"
                  title={r.hidden ? translate('Rendre visible') : translate('Masquer')}
                  onClick={() => void toggle(r)}
                >
                  {r.hidden ? <Eye /> : <EyeOff />}
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}

function ReportsTab({ flash }: { flash: (t: string) => void }) {
  const [data, setData] = useState<Reports>()
  const [error, setError] = useState('')
  const load = () =>
    call<Reports>('reports')
      .then(setData)
      .catch((e: Error) => setError(e.message))
  useEffect(() => void load(), [])
  const act = async (fn: () => Promise<unknown>, done: string) => {
    try {
      await fn()
      flash(done)
      await load()
    } catch (e) {
      flash((e as Error).message)
    }
  }
  return (
    <>
      <header>
        <h1>{translate('Signalements')}</h1>
        <Button variant="outline" onClick={() => void load()}>
          <RefreshCw /> {translate('Actualiser')}
        </Button>
      </header>
      {error && <p className="admin-error">{error}</p>}
      <h2>
        {translate('Jeux (')}
        {data?.games.length ?? '…'})
      </h2>
      <div className="admin-list">
        {data?.games.length === 0 && <p>{translate('Aucun signalement.')}</p>}
        {data?.games.map((r) => (
          <article key={r.release.id + r.reporter.id}>
            <div>
              <strong>{r.release.name}</strong>{' '}
              {r.release.hidden && <small>{translate('masqué')}</small>}
              <p>{r.reason}</p>
              <small>
                {translate('par')} {who(r.reporter)} · {date(r.createdAt)}
              </small>
            </div>
            <div className="admin-actions">
              <Button
                size="small"
                variant="outline"
                onClick={() =>
                  void act(
                    () =>
                      call(`releases/${r.release.id}/hidden`, {
                        hidden: !r.release.hidden,
                      }),
                    r.release.hidden ? translate('Jeu visible.') : translate('Jeu masqué.'),
                  )
                }
              >
                {r.release.hidden ? <Eye /> : <EyeOff />}
                {r.release.hidden ? translate('Réafficher') : translate('Masquer')}
              </Button>
              <Button
                size="small"
                variant="ghost"
                onClick={() =>
                  void act(
                    () =>
                      call('reports/dismiss', {
                        releaseId: r.release.id,
                        userId: r.reporter.id,
                      }),
                    translate('Signalement classé.'),
                  )
                }
              >
                {translate('Classer')}
              </Button>
            </div>
          </article>
        ))}
      </div>
      <h2>
        {translate('Social (')}
        {data?.social.length ?? '…'})
      </h2>
      <div className="admin-list">
        {data?.social.length === 0 && <p>{translate('Aucun signalement.')}</p>}
        {data?.social.map((r) => {
          const target = r.post
            ? {
                kind: 'posts',
                id: r.post.id,
                body: r.post.body,
                author: r.post.author,
              }
            : r.message
              ? {
                  kind: 'messages',
                  id: r.message.id,
                  body: r.message.body,
                  author: r.message.sender,
                }
              : undefined
          return (
            <article key={r.id}>
              <div>
                <strong>
                  {target
                    ? (target.kind === 'posts' ? translate('Publication') : 'Message') +
                      ' ' +
                      translate('de') +
                      ' ' +
                      who(target.author)
                    : translate('Contenu supprimé')}
                </strong>
                {target && <blockquote>{target.body}</blockquote>}
                <p>{r.reason}</p>
                <small>
                  {translate('par')} {who(r.reporter)} · {date(r.createdAt)}
                </small>
              </div>
              <div className="admin-actions">
                {target && (
                  <Button
                    size="small"
                    variant="danger"
                    onClick={() =>
                      confirm(translate('Supprimer ce contenu ?')) &&
                      void act(
                        () => call(`${target.kind}/${target.id}/delete`, {}),
                        translate('Contenu supprimé.'),
                      )
                    }
                  >
                    <Trash2 /> {translate('Supprimer')}
                  </Button>
                )}
                <Button
                  size="small"
                  variant="ghost"
                  onClick={() =>
                    void act(
                      () => call('reports/dismiss', { socialReportId: r.id }),
                      translate('Signalement classé.'),
                    )
                  }
                >
                  {translate('Classer')}
                </Button>
              </div>
            </article>
          )
        })}
      </div>
    </>
  )
}
