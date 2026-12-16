import { translate } from './i18n'
import { useEffect, useRef, useState, createContext, useContext } from 'react'
import { Link } from 'react-router'
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
  useInfiniteQuery,
  useQueryClient,
} from '@tanstack/react-query'
import {
  UsersRound,
  UserRoundPlus,
  MessagesSquare,
  Send,
  Heart,
  MessageCircle,
  Newspaper,
  Gamepad2,
  Globe2,
  Check,
  Copy,
  Search,
  LockKeyhole,
  Flag,
  Trash2,
  ArrowUpRight,
  ShieldBan,
  Trophy,
  RefreshCw,
  UserRoundMinus,
  Ellipsis,
  ChevronLeft,
  ShieldCheck,
} from 'lucide-react'
import { Visit } from './Visits'
import { GradeBadge } from './Shop'
import { LevelBadge } from './Progress'
import { gameDisplayName } from '@tableverse/game-schema'
import type {
  Contacts,
  Person,
  SocialAction,
  Page,
  FeedItem,
  Message,
  SharedGame,
} from '@tableverse/game-schema'
import { Button, Modal } from './controls'
import { Portrait } from './Portrait'
import { readIdentity } from './identity'
import { Audience, outcomes } from './ShareResult'
import { request } from './Projects'
import './hub.css'

type Section = 'Fil' | 'Amis' | 'Messages'
type Props = {
  data: Contacts
  send: (a: SocialAction) => Promise<boolean>
  busy: boolean
  talk: (person: Person) => void
  go: (s: Section) => void
}
const Hub = createContext<Props>(null!)
const useHub = () => useContext(Hub)
const labels = { Fil: Newspaper, Amis: UsersRound, Messages: MessagesSquare }
const stamp = (date: string) =>
  new Date(date).toLocaleString(translate('fr-FR'), {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
function Face({ p }: { p: Person }) {
  return (
    <div className="hub-person">
      <Portrait person={p} />
      <div>
        <strong title={p.name}>{p.name}</strong>
        <small>#{p.id.slice(0, 8)}</small>
      </div>
    </div>
  )
}
function Blank({ title, detail }: { title: string; detail?: string }) {
  return (
    <div className="hub-blank">
      <strong>{title}</strong>
      {detail && <span>{detail}</span>}
    </div>
  )
}
function More({
  person,
  own,
  type,
  id,
}: {
  person?: Person
  own?: boolean
  type?: 'message' | 'post'
  id?: string
}) {
  const { data, send, busy } = useHub()
  const [modal, show] = useState<'Signaler' | 'Supprimer' | 'Bloquer' | 'Retirer de mes amis'>()
  const [reason, set] = useState('')
  const other = person && person.id !== data.me.id
  const friend = other && data.friends.some((f) => f.id === person.id)
  return (
    <>
      <details
        className="hub-more"
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false
        }}
      >
        <summary aria-label="Options">
          <Ellipsis />
        </summary>
        <div
          onClick={(e) => {
            e.currentTarget.parentElement!.removeAttribute('open')
          }}
        >
          {type &&
            id &&
            (own ? (
              <button onClick={() => show('Supprimer')}>
                <Trash2 /> {translate('Supprimer')}
              </button>
            ) : (
              <button onClick={() => show('Signaler')}>
                <Flag /> {translate('Signaler')}
              </button>
            ))}
          {friend && (
            <button onClick={() => show('Retirer de mes amis')}>
              <UserRoundMinus /> {translate('Retirer de mes amis')}
            </button>
          )}
          {other && (
            <button onClick={() => show('Bloquer')}>
              <ShieldBan /> {translate('Bloquer')}
            </button>
          )}
        </div>
      </details>
      {modal && (
        <Modal title={translate(modal)} close={() => show(undefined)}>
          <form
            className="member-form"
            onSubmit={async (e) => {
              e.preventDefault()
              const ok = await send(
                modal === 'Signaler'
                  ? { kind: 'report', type: type!, id: id!, reason }
                  : modal === 'Supprimer'
                    ? { kind: 'delete', type: type!, id: id! }
                    : {
                        kind: 'contact',
                        target: person!.id,
                        action: modal === 'Bloquer' ? 'block' : 'remove',
                      },
              )
              if (ok) {
                show(undefined)
                set('')
              }
            }}
          >
            {modal === 'Signaler' ? (
              <label>
                {translate('Motif du signalement')}
                <textarea
                  required
                  rows={3}
                  maxLength={400}
                  value={reason}
                  onChange={(e) => set(e.target.value)}
                />
              </label>
            ) : (
              <p>
                {modal === 'Supprimer'
                  ? translate('Cette suppression est définitive.')
                  : modal === 'Bloquer'
                    ? translate('Vous ne verrez plus les publications de') +
                      ' ' +
                      person?.name +
                      ' ' +
                      translate('et vous ne pourrez plus vous écrire.')
                    : translate('Vous et') +
                      ' ' +
                      person?.name +
                      ' ' +
                      translate('ne pourrez plus vous écrire.')}
              </p>
            )}
            <Button disabled={busy || (modal === 'Signaler' && !reason.trim())} variant="default">
              {translate(modal)}
            </Button>
          </form>
        </Modal>
      )}
    </>
  )
}
function Contact({ p, short = false }: { p: Person; short?: boolean }) {
  const { data, send, talk, busy } = useHub()
  const friend = data.friends.find((f) => f.id === p.id)
  const pending = data.outgoing.some((f) => f.id === p.id)
  const incoming = data.incoming.some((f) => f.id === p.id)
  const blocked = data.blocked.some((f) => f.id === p.id)
  const act = (action: Extract<SocialAction, { kind: 'contact' }>['action']) =>
    send({ kind: 'contact', target: p.id, action })
  if (short && friend)
    return (
      <button className="hub-contact" onClick={() => talk(p)}>
        <Face p={p} />
        {friend.unread > 0 ? <b>{friend.unread}</b> : <MessageCircle />}
      </button>
    )
  return (
    <div className="hub-contact">
      <Face p={p} />
      {friend && <Visit friend={friend} me={data.me.id} send={send} manage />}
      {blocked ? (
        <Button disabled={busy} onClick={() => act('unblock')}>
          {translate('Débloquer')}
        </Button>
      ) : (
        <>
          {friend ? (
            <Button onClick={() => talk(p)}>
              <MessageCircle /> {translate('Écrire')}
            </Button>
          ) : pending ? (
            <Button disabled={busy} onClick={() => act('remove')}>
              {translate('Annuler la demande')}
            </Button>
          ) : incoming ? (
            <>
              <Button disabled={busy} variant="default" onClick={() => act('accept')}>
                {translate('Accepter')}
              </Button>
              <Button disabled={busy} onClick={() => act('remove')}>
                {translate('Refuser')}
              </Button>
            </>
          ) : (
            <Button disabled={busy} onClick={() => act('invite')}>
              <UserRoundPlus /> {translate('Ajouter')}
            </Button>
          )}
          <More person={p} />
        </>
      )}
    </div>
  )
}
function People() {
  const { data, send, busy } = useHub()
  const [raw, change] = useState('')
  const [q, search] = useState('')
  useEffect(() => {
    const id = setTimeout(() => search(raw.trim()), 300)
    return () => clearTimeout(id)
  }, [raw])
  const results = useQuery({
    queryKey: ['people', data.me.id, q],
    enabled: q.length >= 2,
    queryFn: () =>
      request<Person[]>('social?page=people&viewer=' + data.me.id + '&q=' + encodeURIComponent(q)),
  })
  const list = (people: Person[]) => people.map((p) => <Contact key={p.id} p={p} />)
  return (
    <section className="hub-card">
      <h2>{translate('Trouver un joueur')}</h2>
      <label className="hub-search">
        <Search />
        <input
          type="search"
          maxLength={32}
          value={raw}
          onChange={(e) => change(e.target.value)}
          placeholder={translate('Pseudo ou code à 8 caractères')}
          aria-label={translate('Chercher un joueur')}
        />
      </label>
      {raw.trim() ? (
        q.length < 2 ? (
          <p>{translate('Entrez au moins deux caractères.')}</p>
        ) : results.isPending ? (
          <p>{translate('Recherche…')}</p>
        ) : results.isError ? (
          <p>{translate('Recherche indisponible.')}</p>
        ) : results.data.length ? (
          list(results.data)
        ) : (
          <Blank
            title={translate('Aucun joueur trouvé')}
            detail={translate('Vérifiez le pseudo ou demandez son code à votre ami.')}
          />
        )
      ) : (
        <>
          <label className="visit-privacy">
            <input
              type="checkbox"
              checked={!!data.privateRoom}
              disabled={busy}
              onChange={(e) => void send({ kind: 'privacy', privateRoom: e.target.checked })}
            />
            {translate('Profil privé · masquer ma présence et mon salon')}
          </label>
          <p>
            {translate(
              'Vos proches peuvent rejoindre les salons que vous accueillez sans demander. En privé, seul un lien partagé permet de vous retrouver.',
            )}
          </p>
          {!!data.incoming.length && (
            <>
              <h3>
                {translate('Demandes reçues ·')} {data.incoming.length}
              </h3>
              {list(data.incoming)}
            </>
          )}
          <h3>
            {translate('Mes amis ·')} {data.friends.length}
          </h3>
          {data.friends.length ? (
            list(data.friends)
          ) : (
            <Blank
              title={translate('Retrouvez vos partenaires de jeu')}
              detail={translate('Recherchez leur pseudo ou partagez votre code de joueur.')}
            />
          )}
          {!!data.outgoing.length && (
            <>
              <h3>{translate('Demandes envoyées')}</h3>
              {list(data.outgoing)}
            </>
          )}
          {!!data.blocked.length && (
            <>
              <h3>{translate('Joueurs bloqués')}</h3>
              {list(data.blocked)}
            </>
          )}
        </>
      )}
    </section>
  )
}
function usePages<T>(page: 'feed' | 'messages' | 'thread', target = '', friends = false) {
  const { data } = useHub()
  return useInfiniteQuery({
    queryKey: [page, data.me.id, target, friends],
    initialPageParam: '',
    queryFn: ({ pageParam }) =>
      request<Page<T>>(
        'social?' +
          new URLSearchParams({
            page,
            viewer: data.me.id,
            friends: friends ? '1' : '0',
            ...(target ? { target } : {}),
            ...(pageParam ? { before: pageParam } : {}),
          }),
      ),
    getNextPageParam: (p) => p.next,
    refetchInterval: (q) =>
      (q.state.data?.pages.length ?? 0) > 3 || page === 'thread'
        ? false
        : page === 'messages'
          ? 5500
          : 45000,
    refetchIntervalInBackground: false,
  })
}
function Conversation({ p, back }: { p: Person; back: () => void }) {
  const { data, send, busy } = useHub()
  const [body, type] = useState('')
  const {
    data: pages,
    hasNextPage,
    fetchNextPage,
    isError,
    isPending,
  } = usePages<Message>('messages', p.id)
  const messages = pages?.pages.flatMap((page) => page.items).reverse() ?? []
  const end = useRef<HTMLDivElement>(null)
  const latest = messages.at(-1)?.id
  const read = [...messages].reverse().find((m) => m.senderId === p.id)?.id
  const cache = useQueryClient()
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' })
  }, [latest])
  useEffect(() => {
    if (!read) return
    const mark = () => {
      if (document.hasFocus())
        void request('social', {
          viewer: data.me.id,
          action: { kind: 'read', target: p.id, last: read },
        })
          .then(() => cache.invalidateQueries({ queryKey: ['contacts'] }))
          .catch(() => {})
    }
    mark()
    window.addEventListener('focus', mark)
    return () => window.removeEventListener('focus', mark)
  }, [read, p.id, data.me.id, cache])
  return (
    <section className="hub-card hub-thread">
      <header>
        <button aria-label={translate('Toutes les conversations')} onClick={back}>
          <ChevronLeft />
        </button>
        <Face p={p} />
        <More person={p} />
      </header>
      <div role="log" className="hub-log">
        {hasNextPage && (
          <Button onClick={() => fetchNextPage()}>{translate('Messages précédents')}</Button>
        )}
        {isError ? (
          <Blank title={translate('Conversation inaccessible')} />
        ) : isPending ? (
          translate('Chargement…')
        ) : !messages.length ? (
          <Blank
            title={translate('Dites bonjour à') + ' ' + p.name}
            detail={translate('Cette discussion est privée.')}
          />
        ) : (
          messages.map((m) => (
            <div key={m.id} data-mine={m.senderId === data.me.id}>
              <div>
                <p dir="auto">{m.body}</p>
                <time>{stamp(m.createdAt)}</time>
              </div>
              <More type="message" id={m.id} own={m.senderId === data.me.id} />
            </div>
          ))
        )}
        <div ref={end} />
      </div>
      <form
        className="hub-reply"
        onSubmit={async (e) => {
          e.preventDefault()
          if (await send({ kind: 'message', target: p.id, body })) type('')
        }}
      >
        <input
          aria-label={translate('Message privé')}
          value={body}
          onChange={(e) => type(e.target.value)}
          maxLength={1200}
          placeholder={translate('Écrire à') + ' ' + p.name + '…'}
        />
        <Button aria-label={translate('Envoyer')} variant="default" disabled={busy || !body.trim()}>
          <Send />
        </Button>
      </form>
    </section>
  )
}
function Comments({ id }: { id: string }) {
  const { data, send, busy } = useHub()
  const [body, type] = useState('')
  const pages = usePages<FeedItem>('thread', id)
  return (
    <div className="hub-comments">
      {pages.hasNextPage && (
        <Button onClick={() => pages.fetchNextPage()}>
          {translate('Commentaires précédents')}
        </Button>
      )}
      {pages.isError ? (
        <p>{translate('Discussion inaccessible.')}</p>
      ) : (
        pages.data?.pages
          .flatMap((p) => p.items)
          .reverse()
          .map((m) => (
            <div className="hub-comment" key={m.id}>
              <Portrait person={m.author} />
              <div>
                <b>{m.author.name}</b>{' '}
                {m.admin && (
                  <span className="hub-admin">
                    <ShieldCheck /> Admin
                  </span>
                )}{' '}
                {m.grade && <GradeBadge grade={m.grade} />}{' '}
                {m.level !== undefined && <LevelBadge level={m.level} />}{' '}
                <time>{stamp(m.createdAt)}</time>
                <p dir="auto">{m.body}</p>
              </div>
              <More type="post" person={m.author} id={m.id} own={m.author.id === data.me.id} />
            </div>
          ))
      )}
      <form
        className="hub-reply"
        onSubmit={async (e) => {
          e.preventDefault()
          if (await send({ kind: 'comment', postId: id, body })) type('')
        }}
      >
        <input
          aria-label={translate('Votre commentaire')}
          value={body}
          onChange={(e) => type(e.target.value)}
          maxLength={600}
          placeholder={translate('Écrire un commentaire…')}
        />
        <Button
          aria-label={translate('Commenter')}
          variant="default"
          disabled={busy || !body.trim()}
        >
          <Send />
        </Button>
      </form>
    </div>
  )
}
function Story({ item }: { item: FeedItem }) {
  const { data, send, busy, talk } = useHub()
  const [open, show] = useState(false)
  const { author, release, result } = item
  const own = author.id === data.me.id
  const friend = data.friends.some((f) => f.id === author.id)
  const pending = [...data.incoming, ...data.outgoing].some((f) => f.id === author.id)
  return (
    <article className="hub-card hub-story">
      <header>
        <Face p={author} />
        {!own &&
          (friend ? (
            <button
              onClick={() => talk(author)}
              aria-label={translate('Écrire à') + ' ' + author.name}
            >
              <MessageCircle />
            </button>
          ) : (
            !pending && (
              <button
                disabled={busy}
                onClick={() => send({ kind: 'contact', target: author.id, action: 'invite' })}
                aria-label={translate('Ajouter') + ' ' + author.name}
              >
                <UserRoundPlus />
              </button>
            )
          ))}
        <More person={author} own={own} id={item.id} type="post" />
      </header>
      <time>
        {item.level !== undefined && (
          <>
            <LevelBadge level={item.level} />{' '}
          </>
        )}
        {stamp(item.createdAt)} ·{' '}
        {item.friendsOnly ? (
          <>
            <LockKeyhole /> {translate('Amis')}
          </>
        ) : (
          !item.admin && (
            <>
              <Globe2 /> {translate('Membres')}
            </>
          )
        )}
        {item.admin && (
          <>
            {item.friendsOnly && ' · '}
            <span className="hub-admin">
              <ShieldCheck /> Admin
            </span>
          </>
        )}
        {item.grade && (
          <>
            {' · '}
            <GradeBadge grade={item.grade} />
          </>
        )}
      </time>
      {item.body && (
        <p className="hub-copy" dir="auto">
          {item.body}
        </p>
      )}
      {release && (
        <a className="hub-feature" href={'/?game=' + release.id}>
          <Gamepad2 />
          <div>
            <small>
              {translate('JEU PUBLIÉ ·')} {release.players} {translate('JOUEURS ·')}{' '}
              {release.duration} MIN
            </small>
            <strong>{gameDisplayName(release.name)}</strong>
            <span>{release.summary}</span>
          </div>
          <ArrowUpRight />
        </a>
      )}
      {result && (
        <div className="hub-feature hub-trophy">
          <Trophy />
          <div>
            <small>
              {translate('RÉSULTAT PARTAGÉ ·')} {result.players} {translate('JOUEURS')}
            </small>
            <strong>
              {translate(outcomes[result.outcome])} · {gameDisplayName(result.game)}
            </strong>
            <span>
              {result.turns} {translate('coups')}
            </span>
          </div>
        </div>
      )}
      <footer>
        <button
          disabled={busy}
          aria-label={translate('J’aime')}
          aria-pressed={item.liked}
          onClick={() => send({ kind: 'like', postId: item.id, active: !item.liked })}
        >
          <Heart fill={item.liked ? 'currentColor' : 'none'} /> {item.likes || translate('J’aime')}
        </button>
        <button aria-expanded={open} onClick={() => show(!open)}>
          <MessageCircle />{' '}
          {item.replies
            ? item.replies + (item.replies === 1 ? ' commentaire' : ' commentaires')
            : translate('Commenter')}
        </button>
      </footer>
      {open && <Comments id={item.id} />}
    </article>
  )
}
function Feed() {
  const { data, send, busy } = useHub()
  const [body, type] = useState('')
  const [friends, access] = useState(true)
  const [filter, scope] = useState(false)
  const [attach, show] = useState(false)
  const [release, pick] = useState('')
  const [search, change] = useState('')
  const [q, set] = useState('')
  useEffect(() => {
    const id = setTimeout(() => set(search.trim()), 320)
    return () => clearTimeout(id)
  }, [search])
  const games = useQuery({
    queryKey: ['games', data.me.id, q],
    enabled: attach,
    queryFn: () =>
      request<SharedGame[]>(
        'social?page=games&viewer=' + data.me.id + '&q=' + encodeURIComponent(q),
      ),
  })
  const pages = usePages<FeedItem>('feed', '', filter)
  return (
    <>
      <form
        className="hub-card hub-composer"
        onSubmit={async (e) => {
          e.preventDefault()
          if (
            await send({
              kind: 'post',
              body,
              friendsOnly: friends,
              releaseId: release || undefined,
            })
          ) {
            show(false)
            pick('')
            type('')
            change('')
          }
        }}
      >
        <div className="hub-compose">
          <Portrait person={data.me} />
          <textarea
            rows={2}
            aria-label={translate('Nouvelle publication')}
            maxLength={1600}
            placeholder={translate('Une création, une partie mémorable…')}
            value={body}
            onChange={(e) => type(e.target.value)}
          />
        </div>
        {attach && (
          <div className="hub-attach">
            <input
              type="search"
              aria-label={translate('Rechercher mes jeux')}
              placeholder={translate('Chercher parmi mes jeux publics')}
              value={search}
              maxLength={32}
              onChange={(e) => {
                pick('')
                change(e.target.value)
              }}
            />
            {games.isPending ? (
              translate('Chargement…')
            ) : games.isError ? (
              'Jeux indisponibles'
            ) : games.data.length ? (
              <select
                aria-label={translate('Jeu à partager')}
                value={release}
                onChange={(e) => pick(e.target.value)}
              >
                <option value="">{translate('Choisir un jeu public')}</option>
                {games.data.map((g) => (
                  <option value={g.id} key={g.id}>
                    {gameDisplayName(g.name)} · {g.players} {translate('joueurs')}
                  </option>
                ))}
              </select>
            ) : (
              <p>
                {q ? translate('Aucun jeu trouvé.') : translate('Aucun jeu public.')}{' '}
                <Link to="/studio">{translate('Ouvrir l’atelier')}</Link>
              </p>
            )}
          </div>
        )}
        <footer>
          <button
            type="button"
            aria-pressed={attach}
            onClick={() => {
              show(!attach)
              pick('')
            }}
          >
            <Gamepad2 /> {translate('Joindre un jeu')}
          </button>
          <Audience friends={friends} change={access} />
          <Button
            variant="default"
            disabled={busy || (!body.trim() && !release) || (attach && !release)}
            type="submit"
          >
            <Send /> {translate('Publier')}
          </Button>
        </footer>
      </form>
      <div className="hub-filter">
        <button aria-pressed={!filter} onClick={() => scope(false)}>
          {translate('Communauté')}
        </button>
        <button aria-pressed={filter} onClick={() => scope(true)}>
          {translate('Mes amis')}
        </button>
        <button aria-label={translate('Actualiser le fil')} onClick={() => pages.refetch()}>
          <RefreshCw />
        </button>
      </div>
      {pages.isPending ? (
        <p>{translate('Chargement du fil…')}</p>
      ) : pages.isError ? (
        <Blank
          title={translate('Fil indisponible')}
          detail={translate('Actualisez la page dans un instant.')}
        />
      ) : !pages.data.pages[0].items.length ? (
        <Blank
          title={
            filter
              ? translate('Aucune nouvelle de vos amis')
              : translate('Le fil attend votre première publication')
          }
          detail={translate(
            'Publiez un jeu ou partagez un résultat depuis l’écran de fin de partie.',
          )}
        />
      ) : (
        pages.data.pages.flatMap((p) => p.items).map((item) => <Story key={item.id} item={item} />)
      )}
      {pages.hasNextPage && (
        <Button disabled={pages.isFetchingNextPage} onClick={() => pages.fetchNextPage()}>
          {translate('Voir plus')}
        </Button>
      )}
    </>
  )
}
function Main({ data }: { data: Contacts }) {
  const [section, go] = useState<Section>('Fil')
  const [peer, choose] = useState('')
  const [busy, pending] = useState(false)
  const [notice, notify] = useState('')
  const [copied, copy] = useState(false)
  const cache = useQueryClient()
  const talk = (p: Person) => {
    choose(p.id)
    go('Messages')
  }
  const active = data.friends.find((p) => p.id === peer)
  const badges = {
    Fil: 0,
    Amis: data.incoming.length,
    Messages: data.friends.reduce((sum, f) => sum + f.unread, 0),
  }
  async function send(action: SocialAction) {
    if (busy) return false
    pending(true)
    notify('')
    try {
      await request('social', { viewer: data.me.id, action })
      if (
        action.kind === 'contact' ||
        action.kind === 'message' ||
        action.kind === 'visit' ||
        action.kind === 'privacy'
      )
        await cache.invalidateQueries({ queryKey: ['contacts'] })
      if (action.kind === 'contact') cache.removeQueries({ type: 'inactive' })
      if (action.kind === 'report') notify(translate('Signalement transmis.'))
      else if (action.kind === 'contact' && action.action === 'invite')
        notify(translate('Demande envoyée.'))
      else if (action.kind === 'post') notify(translate('Publication partagée.'))
      await cache.invalidateQueries({
        predicate: (q) => {
          const key = q.queryKey[0]
          if (key === 'contacts') return false
          if (action.kind === 'message' || (action.kind === 'delete' && action.type === 'message'))
            return key === 'messages'
          if (action.kind === 'comment')
            return key === 'feed' || (key === 'thread' && q.queryKey[2] === action.postId)
          return key === 'feed' || key === 'thread' || action.kind === 'contact'
        },
      })
      return true
    } catch {
      notify(translate('Action impossible. Vérifiez vos droits ou actualisez la page.'))
      void cache.invalidateQueries({ queryKey: ['contacts'] })
      return false
    } finally {
      pending(false)
    }
  }
  useEffect(() => {
    const id = setTimeout(() => notify(''), 4500)
    return () => clearTimeout(id)
  }, [notice])
  return (
    <Hub.Provider value={{ data, send, busy, talk, go }}>
      <div className="hub-heading">
        <h1>{translate('Social')}</h1>
        <nav aria-label={translate('Espace social')}>
          {(Object.keys(labels) as Section[]).map((k) => {
            const Symbol = labels[k]
            return (
              <button
                key={k}
                aria-pressed={section === k}
                onClick={() => {
                  go(k)
                  choose('')
                }}
              >
                <Symbol />
                {translate(k)}
                {badges[k] > 0 && <b>{badges[k]}</b>}
              </button>
            )
          })}
        </nav>
      </div>
      <div className="hub-layout">
        <main>
          {section === 'Fil' ? (
            <Feed />
          ) : section === 'Amis' ? (
            <People />
          ) : active ? (
            <Conversation p={active} back={() => choose('')} key={active.id} />
          ) : (
            <section className="hub-card">
              <h2>{translate('Messages privés')}</h2>
              {data.friends.length ? (
                data.friends.map((p) => <Contact short key={p.id} p={p} />)
              ) : (
                <>
                  <Blank
                    title={translate('Pas encore de conversation')}
                    detail={translate('Ajoutez un ami pour lui écrire en privé.')}
                  />
                  <Button onClick={() => go('Amis')}>{translate('Trouver un joueur')}</Button>
                </>
              )}
            </section>
          )}
        </main>
        <aside>
          <section className="hub-card hub-id">
            <Face p={data.me} />
            <button
              aria-label={translate('Copier mon code')}
              title={translate('Copier mon code')}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText('#' + data.me.id.slice(0, 8))
                  copy(true)
                  setTimeout(() => copy(false), 2400)
                } catch {
                  notify(translate('Mon code · #') + data.me.id.slice(0, 8))
                }
              }}
            >
              {copied ? <Check /> : <Copy />} {copied ? translate('Copié') : translate('Mon code')}
            </button>
          </section>
          {section !== 'Amis' && (
            <section className="hub-card hub-roster">
              <header>
                <h2>
                  {translate('Mes amis')} <small>{data.friends.length}</small>
                </h2>
                <button aria-label={translate('Ajouter un ami')} onClick={() => go('Amis')}>
                  <UserRoundPlus />
                </button>
              </header>
              {!!data.incoming.length && (
                <Button onClick={() => go('Amis')}>
                  {data.incoming.length} {translate('demande(s) reçue(s)')}
                </Button>
              )}
              {data.friends.slice(0, 7).map((p) => (
                <Contact p={p} short key={p.id} />
              ))}
              {!data.friends.length && (
                <p>{translate('Invitez un joueur avec son pseudo ou son code.')}</p>
              )}
              <button className="hub-all" onClick={() => go('Amis')}>
                {data.friends.length
                  ? translate('Voir tous mes amis')
                  : translate('Trouver un joueur')}{' '}
                <ArrowUpRight />
              </button>
            </section>
          )}
        </aside>
      </div>
      {notice && (
        <div role="status" className="toast">
          {notice}
        </div>
      )}
    </Hub.Provider>
  )
}
function Connected() {
  const contacts = useQuery({
    queryKey: ['contacts'],
    queryFn: () => request<Contacts>('social'),
    refetchInterval: 10000,
  })
  if (contacts.isPending) return <p>{translate('Ouverture de l’espace social…')}</p>
  if (contacts.isError)
    return (
      <Button
        onClick={() => {
          void readIdentity()
          void contacts.refetch()
        }}
      >
        {translate('Reconnexion à Social')}
      </Button>
    )
  return <Main data={contacts.data} key={contacts.data.me.id} />
}
export function SocialHub({ logged, login }: { logged: boolean; login: () => void }) {
  const [cache, change] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  )
  useEffect(() => {
    const reset = () => {
      cache.clear()
      change(new QueryClient({ defaultOptions: { queries: { retry: false } } }))
      void readIdentity()
    }
    const storage = (e: StorageEvent) => {
      if (e.key === 'boardforge.session-change') reset()
    }
    window.addEventListener('storage', storage)
    return () => {
      window.removeEventListener('storage', storage)
      cache.clear()
    }
  }, [cache, logged])
  return (
    <div className="social-hub">
      {logged ? (
        <QueryClientProvider client={cache}>
          <Connected />
        </QueryClientProvider>
      ) : (
        <section className="hub-gate hub-card">
          <MessagesSquare />
          <h1>{translate('Social')}</h1>
          <p>
            {translate(
              'Retrouvez vos amis, échangez des messages et partagez vos jeux avec la communauté.',
            )}
          </p>
          <Button variant="default" onClick={login}>
            {translate('Se connecter pour participer')}
          </Button>
        </section>
      )}
    </div>
  )
}
