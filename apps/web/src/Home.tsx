import { incomingInvite, readInvite } from './invites'
import { playerOnly } from './platform'
import { LegalLinks } from './LegalLinks'
import { AppVersion } from './Version'
import { ShopPage } from './Shop'
import { ProgressPage } from './Progress'
import { loadShop, useShop } from './shopStore'
import { Customize, sizes, template } from './Club'
import type { Decor } from '@tableverse/game-schema'
import { Portrait } from './Portrait'
import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { SocialHub } from './SocialHub'
import {
  ArrowRight,
  Box,
  Check,
  ChevronRight,
  DoorOpen,
  Eye,
  Gamepad2,
  Globe2,
  MessagesSquare,
  ShoppingBag,
  History,
  House,
  KeyRound,
  LoaderCircle,
  Lock,
  LogIn,
  Plus,
  RefreshCw,
  Search,
  Shirt,
  UsersRound,
  X,
} from 'lucide-react'
import { useEditor } from '@tableverse/editor'
import { SalonName, spectatorLimit, type RoomListing } from '@tableverse/networking'
import { gameDisplayName, type Profile } from '@tableverse/game-schema'
import { LanguagePicker } from './LanguagePicker'
import { translate as t } from './i18n'
import { readIdentity, useIdentity } from './identity'
import { connect, directory, forget, saved, type Join } from './Rooms'
import { MemberDialog, PortraitEditor } from './Wardrobe'
import { Button, Icon, Modal } from './controls'
import { Logo } from './Logo'
import { MeetingTable } from './MeetingTable'
import {
  GameShelf,
  definitionFor,
  canChoosePlacement,
  choosePlacement,
  type Choice,
} from './GameShelf'

const visitor: Profile = { name: '', animal: 'fox' }

function Directory({
  enter,
  busy,
}: {
  enter: (id: string, spectate?: boolean) => void
  busy: boolean
}) {
  const [rooms, setRooms] = useState<RoomListing[]>([])
  const [state, status] = useState('loading'),
    [tick, reload] = useState(0)
  const [filter, search] = useState('')
  useEffect(() => {
    const ctl = new AbortController()
    let timer = 0
    async function load() {
      try {
        const rows = await directory(ctl.signal)
        if (!ctl.signal.aborted) {
          setRooms(rows)
          status('ready')
        }
      } catch {
        if (!ctl.signal.aborted) status('error')
      }
      if (!ctl.signal.aborted) timer = window.setTimeout(load, 12000)
    }
    void load()
    return () => {
      ctl.abort()
      window.clearTimeout(timer)
    }
  }, [tick])
  const results = rooms.filter((r) =>
    (r.salon?.name + ' ' + r.name).toLowerCase().includes(filter.trim().toLowerCase()),
  )
  return (
    <section className="room-directory">
      <div className="section-head">
        <h2>
          {t('Salons publics')}
          <span className="count">{rooms.length}</span>
        </h2>
        <div className="row">
          <div className="finder">
            <Search />
            <input
              type="search"
              aria-label={t('Chercher un salon')}
              value={filter}
              onChange={(e) => search(e.target.value)}
              placeholder={t('Salon ou jeu…')}
            />
          </div>
          <Icon
            title={t('Actualiser')}
            onClick={() => {
              status('loading')
              reload(tick + 1)
            }}
          >
            <RefreshCw className={state === 'loading' ? 'spinning' : ''} />
          </Icon>
        </div>
      </div>
      {state === 'error' && <p role="alert">{t('Annuaire indisponible')}</p>}
      {!results.length ? (
        <div className="empty-lounge">
          <div>
            <UsersRound />
          </div>
          <div>
            <b>
              {t(
                state === 'loading'
                  ? 'Chargement…'
                  : state === 'error'
                    ? 'Connexion aux salons interrompue'
                    : filter
                      ? 'Aucun salon trouvé'
                      : 'Aucun salon public ouvert',
              )}
            </b>
            <p>
              {t(
                state === 'error'
                  ? 'Actualisez la liste pour réessayer.'
                  : filter
                    ? 'Essayez un autre nom ou un autre jeu.'
                    : 'Créez un salon public pour que les autres joueurs puissent vous rejoindre.',
              )}
            </p>
          </div>
        </div>
      ) : (
        <div className="lounge-rows">
          {results.map((r) => {
            const resume = saved().some((s) => s.id === r.id)
            return (
              <article key={r.id} className="lounge-row">
                <div className="table-icon">
                  <UsersRound />
                </div>
                <div className="table-title">
                  <b>{r.salon?.name ?? r.name}</b>
                  <small>
                    {r.salon?.waiting && r.salon.decor
                      ? t(sizes[r.salon.decor.layout]) +
                        ' · ' +
                        r.salon.decor.layout +
                        ' ' +
                        t(r.salon.decor.layout === 1 ? 'table' : 'tables')
                      : r.salon?.waiting
                        ? t('Choix du jeu')
                        : r.salon
                          ? r.name
                          : t('Partie directe')}
                  </small>
                </div>
                <span className="live-label" data-open={!!r.available}>
                  <i />
                  {t(r.salon?.waiting ? 'Au salon' : r.available ? 'Places libres' : 'En partie')}
                </span>
                <span className="attendance">
                  <UsersRound />
                  {r.connected}/{r.capacity}
                </span>
                <Button
                  variant="outline"
                  title={t('Observer cette salle')}
                  disabled={busy || r.spectators >= spectatorLimit}
                  onClick={() => enter(r.id, true)}
                >
                  <Eye />
                  {t('Observer')} · {r.spectators}
                </Button>
                <Button
                  variant="default"
                  disabled={busy || (!r.available && !resume)}
                  onClick={() => enter(r.id)}
                >
                  {t(resume ? 'Reprendre' : r.available ? 'Rejoindre' : 'Complet')}
                  <ArrowRight />
                </Button>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}

type Dialog = 'join' | 'new' | 'account' | 'avatar' | 'recent' | ''
export function Home({ games }: { games: boolean }) {
  const { profile = visitor, authenticated } = useIdentity()
  const { pathname } = useLocation()
  const social = !playerOnly && pathname === '/social'
  const shopPage = !playerOnly && pathname === '/shop'
  const progressPage = !playerOnly && pathname === '/progress'
  const shop = useShop((s) => s.state)
  const showShop = !!shop && (shop.enabled || shop.preview)
  const notice = useEditor((e) => e.notice)
  const [code, setCode] = useState(incomingInvite)
  const [dialog, show] = useState<Dialog>(
    code
      ? 'join'
      : !playerOnly && new URLSearchParams(location.search).has('account')
        ? 'account'
        : '',
  )
  const [busy, start] = useState(false),
    [error, fail] = useState('')
  const [name, rename] = useState(''),
    [open, list] = useState(false),
    [game, pick] = useState<Choice>()
  const [style, design] = useState<Decor>(template)
  const [recent, setRecent] = useState(saved)
  useEffect(() => {
    void readIdentity()
  }, [])
  useEffect(() => {
    if (!playerOnly) void loadShop(authenticated)
  }, [authenticated])
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) close()
    }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  })
  function close() {
    if (busy) return
    show('')
    fail('')
    if (location.search) history.replaceState(history.state, '', location.pathname + location.hash)
  }
  const [seats, setSeats] = useState(2)
  function create(choice?: Choice) {
    setSeats(2)
    fail('')
    rename(
      choice && choice.id !== 'custom' && !choice.release ? t(choice.name) : (choice?.name ?? ''),
    )
    pick(choice)
    list(false)
    show('new')
  }
  async function join(params: Join) {
    if (busy) return
    fail('')
    start(true)
    try {
      await connect(params)
      if (location.search)
        history.replaceState(history.state, '', location.pathname + location.hash)
    } catch {
      fail(t('Salon inaccessible. Vérifiez le code et les places disponibles.'))
      start(false)
    }
  }
  function enter(text: string, spectate = false) {
    const { id, inviteTable } = readInvite(text)
    void join({
      id,
      inviteTable,
      token: spectate ? undefined : saved().find((s) => s.id === id)?.token,
      spectate,
    })
  }
  const openPersonal = () => {
    if (!authenticated) show('account')
    else void join({ personal: true })
  }
  const { id, inviteTable } = readInvite(code)
  return (
    <div className="community">
      <header className="community-bar">
        <div className="wrap">
          <Link to="/" aria-label="BoardForge">
            <Logo />
          </Link>
          <nav>
            <Link
              to="/"
              aria-current={!games && !social && !shopPage && !progressPage ? 'page' : undefined}
            >
              <UsersRound />
              {t('Salons')}
            </Link>
            <Link to="/games" aria-current={games ? 'page' : undefined}>
              <Gamepad2 />
              {t('Jeux')}
            </Link>
            {playerOnly ? (
              <button disabled={busy} onClick={openPersonal}>
                <House />
                {t('Mon salon')}
              </button>
            ) : (
              <>
                <Link to="/social" aria-current={social ? 'page' : undefined}>
                  <MessagesSquare />
                  {t('Social')}
                </Link>
                {(showShop || shopPage) && (
                  <Link to="/shop" aria-current={shopPage ? 'page' : undefined}>
                    <ShoppingBag />
                    {t('Boutique')}
                  </Link>
                )}
                <Link to="/studio">
                  <Box />
                  {t('Atelier')}
                </Link>
              </>
            )}
          </nav>
          <div className="account-area">
            <LanguagePicker />
            <button
              className="wardrobe-link"
              onClick={() => show('avatar')}
              title={t('Mon avatar')}
              aria-label={t('Mon avatar')}
            >
              <Portrait person={profile} />
              <Shirt />
            </button>
            <Button
              variant="outline"
              onClick={() => show('account')}
              title={t(authenticated ? 'Mon compte' : 'Se connecter')}
            >
              {authenticated ? (
                profile.name || t('Mon compte')
              ) : (
                <>
                  <LogIn />
                  {t('Se connecter')}
                </>
              )}
            </Button>
          </div>
        </div>
      </header>
      <div className="wrap home-content">
        {social ? (
          <SocialHub logged={authenticated} login={() => show('account')} />
        ) : shopPage ? (
          <ShopPage login={() => show('account')} />
        ) : progressPage ? (
          <ProgressPage login={() => show('account')} />
        ) : games ? (
          <section className="all-games">
            <h1>{t('Choisir un jeu')}</h1>
            <p>{t('Sélectionnez un jeu pour ouvrir un salon et inviter vos amis.')}</p>
            <GameShelf onPick={create} />
          </section>
        ) : (
          <>
            <section className="welcome">
              <div className="night-sky" aria-hidden>
                <i />
                <i />
                <i />
                <i />
              </div>
              <div className="welcome-table" aria-hidden>
                {/* Opening an invitation should not allocate a second WebGL scene. */}
                {playerOnly ? (
                  <div className="pair">
                    <Portrait person={{ animal: 'fox' }} />
                    <Portrait person={profile.animal === 'fox' ? { animal: 'girl' } : profile} />
                  </div>
                ) : (
                  !(code && dialog === 'join') && <MeetingTable />
                )}
              </div>
              <div className="welcome-copy">
                <h1>
                  {t('On joue')} <em>{t('ensemble ?')}</em>
                </h1>
                <p>
                  {t(
                    'Retrouvez vos amis autour d’une table ou rejoignez un salon de la communauté.',
                  )}
                </p>
                <div className="row">
                  <Button variant="default" onClick={() => create()}>
                    <Plus />
                    {t('Créer un salon')}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setCode('')
                      fail('')
                      show('join')
                    }}
                  >
                    <KeyRound />
                    {t(playerOnly ? 'Rejoindre' : 'Rejoindre par code')}
                  </Button>
                </div>
              </div>
            </section>
            {!playerOnly && (
              <button className="my-space" disabled={busy} onClick={openPersonal}>
                <span>
                  <House />
                </span>
                <span>
                  <b>{t('Mon salon')}</b>
                  <small>
                    {t(
                      authenticated
                        ? 'Retrouvez votre décor et invitez vos amis.'
                        : 'Connectez-vous pour créer votre espace personnel.',
                    )}
                  </small>
                </span>
                <ChevronRight />
              </button>
            )}
            {recent.length > 0 && (
              <button
                className="resume"
                onClick={() => {
                  fail('')
                  show('recent')
                }}
              >
                <History />
                {t('Mes salons récents')} <span>{gameDisplayName(recent[0].name)}</span>
                <ChevronRight />
              </button>
            )}
            <Directory enter={enter} busy={busy} />
            <section className="quick-games">
              <div className="section-head">
                <h2>{t('Jeux à découvrir')}</h2>
                <Link to="/games">
                  {t('Tous les jeux')}
                  <ArrowRight />
                </Link>
              </div>
              <GameShelf compact onPick={create} />
            </section>
          </>
        )}
        <LegalLinks />
        <AppVersion />
        {!dialog && error && (
          <div role="alert" className="home-error">
            <span>{error}</span>
            <Icon title={t('Fermer')} onClick={() => fail('')}>
              <X />
            </Icon>
          </div>
        )}
        {busy && !dialog && (
          <div role="status" className="toast">
            {t('Connexion…')}
          </div>
        )}
      </div>
      {dialog === 'new' && (
        <Modal title={t('Créer un salon')} close={close}>
          <form
            className="member-form"
            onSubmit={(e) => {
              e.preventDefault()
              if (SalonName.safeParse(name).success)
                void join({
                  salon: name.trim(),
                  decor: !game ? { ...style, name: name.trim() } : undefined,
                  open,
                  definition: game ? definitionFor(game, seats) : undefined,
                  versionId: game?.versionId,
                  seats: game?.edition ? seats : undefined,
                })
            }}
          >
            <label>
              {t('Nom du salon')}
              <input
                autoFocus
                required
                maxLength={48}
                value={name}
                onChange={(e) => rename(e.target.value)}
                placeholder={t('La table des amis')}
              />
            </label>
            {game && canChoosePlacement(game) && (
              <label>
                {t('Placement des armées')}
                <select
                  value={game.definition?.settings.astra?.field.starts ? 'players' : 'fixed'}
                  onChange={(e) => pick(choosePlacement(game, e.target.value === 'players'))}
                >
                  <option value="fixed">{t('Positions fixes')}</option>
                  <option value="players">{t('Placement par les joueurs')}</option>
                </select>
              </label>
            )}
            {game && (game.edition || game.id === 'path') && (
              <label>
                {t('Places à remplir pour commencer')}
                <select value={seats} onChange={(e) => setSeats(+e.target.value)}>
                  {Array.from({ length: game.players - 1 }, (_, i) => (
                    <option key={i} value={i + 2}>
                      {i + 2} {t('joueurs')}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {!game && <Customize value={style} set={design} />}
            <div className="audience">
              {[false, true].map((isPublic) => (
                <button
                  key={String(isPublic)}
                  type="button"
                  aria-pressed={open === isPublic}
                  onClick={() => list(isPublic)}
                >
                  {isPublic ? <Globe2 /> : <Lock />}
                  <b>{t(isPublic ? 'Public' : 'Privé')}</b>
                  {isPublic === open && <Check />}
                  <small>
                    {t(isPublic ? 'Visible dans les salons publics' : 'Sur invitation uniquement')}
                  </small>
                </button>
              ))}
            </div>
            <p>
              {game
                ? t('Jeu') +
                  ' · ' +
                  (game.id !== 'custom' && !game.release ? t(game.name) : game.name) +
                  ' · ' +
                  (game.edition || game.id === 'path' ? seats : game.players) +
                  ' ' +
                  t('joueurs')
                : t('Invitez vos amis et choisissez un jeu ensemble une fois à table.')}
            </p>
            {error && <p role="alert">{error}</p>}
            <Button
              variant="default"
              type="submit"
              disabled={busy || !SalonName.safeParse(name).success}
            >
              {busy ? <LoaderCircle className="spinning" /> : <DoorOpen />}
              {t('Ouvrir le salon')}
            </Button>
          </form>
        </Modal>
      )}
      {dialog === 'join' && (
        <Modal title={t('Rejoindre un salon')} close={close}>
          <form
            className="member-form"
            onSubmit={(e) => {
              e.preventDefault()
              if (id) enter(code)
            }}
          >
            <label>
              {t('Code ou lien d’invitation')}
              {inviteTable !== undefined && ' · ' + t('Table') + ' ' + (inviteTable + 1)}
              <input
                autoFocus
                aria-label={t('Code de salle')}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder={t('Collez le lien ou le code')}
              />
            </label>
            {error && <p role="alert">{error}</p>}
            <Button variant="default" disabled={busy || !id} type="submit">
              <DoorOpen />
              {t('Rejoindre')}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy || !id}
              onClick={() => enter(code, true)}
            >
              <Eye />
              {t('Observer')}
            </Button>
          </form>
        </Modal>
      )}
      {dialog === 'recent' && (
        <Modal title={t('Mes salons récents')} close={close}>
          <p>
            {t(
              'Retrouvez un siège réservé sur cet appareil pendant sept jours après la dernière activité.',
            )}
          </p>
          {error && <p role="alert">{error}</p>}
          {recent.map((s) => (
            <div key={s.id} className="row">
              <Button className="room-row" disabled={busy} onClick={() => enter(s.id)}>
                <History />
                {gameDisplayName(s.name)} · {s.id.slice(-6)}
              </Button>
              <Icon
                title={t('Retirer de la liste')}
                onClick={() => {
                  forget(s.id)
                  setRecent(saved())
                }}
              >
                <X />
              </Icon>
            </div>
          ))}
        </Modal>
      )}
      {dialog === 'avatar' && <PortraitEditor current={profile} close={close} />}
      {dialog === 'account' && <MemberDialog close={close} dress={() => show('avatar')} />}
      {notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
    </div>
  )
}
