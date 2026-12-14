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
} from 'lucide-react'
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
  new Date(date).toLocaleString('fr-FR', {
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
                <Trash2 /> Supprimer
              </button>
            ) : (
              <button onClick={() => show('Signaler')}>
                <Flag /> Signaler
              </button>
            ))}
          {friend && (
            <button onClick={() => show('Retirer de mes amis')}>
              <UserRoundMinus /> Retirer de mes amis
            </button>
          )}
          {other && (
            <button onClick={() => show('Bloquer')}>
              <ShieldBan /> Bloquer
            </button>
          )}
        </div>
      </details>
      {modal && (
        <Modal title={modal} close={() => show(undefined)}>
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
                Motif du signalement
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
                  ? 'Cette suppression est définitive.'
                  : modal === 'Bloquer'
                    ? 'Vous ne verrez plus les publications de ' +
                      person?.name +
                      ' et vous ne pourrez plus vous écrire.'
                    : 'Vous et ' + person?.name + ' ne pourrez plus vous écrire.'}
              </p>
            )}
            <Button disabled={busy || (modal === 'Signaler' && !reason.trim())} variant="default">
              {modal}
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
      {blocked ? (
        <Button disabled={busy} onClick={() => act('unblock')}>
          Débloquer
        </Button>
      ) : (
        <>
          {friend ? (
            <Button onClick={() => talk(p)}>
              <MessageCircle /> Écrire
            </Button>
          ) : pending ? (
            <Button disabled={busy} onClick={() => act('remove')}>
              Annuler la demande
            </Button>
          ) : incoming ? (
            <>
              <Button disabled={busy} variant="default" onClick={() => act('accept')}>
                Accepter
              </Button>
              <Button disabled={busy} onClick={() => act('remove')}>
                Refuser
              </Button>
            </>
          ) : (
            <Button disabled={busy} onClick={() => act('invite')}>
              <UserRoundPlus /> Ajouter
            </Button>
          )}
          <More person={p} />
        </>
      )}
    </div>
  )
}
function People() {
  const { data } = useHub()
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
      <h2>Trouver un joueur</h2>
      <label className="hub-search">
        <Search />
        <input
          type="search"
          maxLength={32}
          value={raw}
          onChange={(e) => change(e.target.value)}
          placeholder="Pseudo ou code à 8 caractères"
          aria-label="Chercher un joueur"
        />
      </label>
      {raw.trim() ? (
        q.length < 2 ? (
          <p>Entrez au moins deux caractères.</p>
        ) : results.isPending ? (
          <p>Recherche…</p>
        ) : results.isError ? (
          <p>Recherche indisponible.</p>
        ) : results.data.length ? (
          list(results.data)
        ) : (
          <Blank
            title="Aucun joueur trouvé"
            detail="Vérifiez le pseudo ou demandez son code à votre ami."
          />
        )
      ) : (
        <>
          {!!data.incoming.length && (
            <>
              <h3>Demandes reçues · {data.incoming.length}</h3>
              {list(data.incoming)}
            </>
          )}
          <h3>Mes amis · {data.friends.length}</h3>
          {data.friends.length ? (
            list(data.friends)
          ) : (
            <Blank
              title="Retrouvez vos partenaires de jeu"
              detail="Recherchez leur pseudo ou partagez votre code de joueur."
            />
          )}
          {!!data.outgoing.length && (
            <>
              <h3>Demandes envoyées</h3>
              {list(data.outgoing)}
            </>
          )}
          {!!data.blocked.length && (
            <>
              <h3>Joueurs bloqués</h3>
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
        <button aria-label="Toutes les conversations" onClick={back}>
          <ChevronLeft />
        </button>
        <Face p={p} />
        <More person={p} />
      </header>
      <div role="log" className="hub-log">
        {hasNextPage && <Button onClick={() => fetchNextPage()}>Messages précédents</Button>}
        {isError ? (
          <Blank title="Conversation inaccessible" />
        ) : isPending ? (
          'Chargement…'
        ) : !messages.length ? (
          <Blank title={'Dites bonjour à ' + p.name} detail="Cette discussion est privée." />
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
          aria-label="Message privé"
          value={body}
          onChange={(e) => type(e.target.value)}
          maxLength={1200}
          placeholder={'Écrire à ' + p.name + '…'}
        />
        <Button aria-label="Envoyer" variant="default" disabled={busy || !body.trim()}>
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
        <Button onClick={() => pages.fetchNextPage()}>Commentaires précédents</Button>
      )}
      {pages.isError ? (
        <p>Discussion inaccessible.</p>
      ) : (
        pages.data?.pages
          .flatMap((p) => p.items)
          .reverse()
          .map((m) => (
            <div className="hub-comment" key={m.id}>
              <Portrait person={m.author} />
              <div>
                <b>{m.author.name}</b> <time>{stamp(m.createdAt)}</time>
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
          aria-label="Votre commentaire"
          value={body}
          onChange={(e) => type(e.target.value)}
          maxLength={600}
          placeholder="Écrire un commentaire…"
        />
        <Button aria-label="Commenter" variant="default" disabled={busy || !body.trim()}>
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
            <button onClick={() => talk(author)} aria-label={'Écrire à ' + author.name}>
              <MessageCircle />
            </button>
          ) : (
            !pending && (
              <button
                disabled={busy}
                onClick={() => send({ kind: 'contact', target: author.id, action: 'invite' })}
                aria-label={'Ajouter ' + author.name}
              >
                <UserRoundPlus />
              </button>
            )
          ))}
        <More person={author} own={own} id={item.id} type="post" />
      </header>
      <time>
        {stamp(item.createdAt)} ·{' '}
        {item.friendsOnly ? (
          <>
            <LockKeyhole /> Amis
          </>
        ) : (
          <>
            <Globe2 /> Membres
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
              JEU PUBLIÉ · {release.players} JOUEURS · {release.duration} MIN
            </small>
            <strong>{release.name}</strong>
            <span>{release.summary}</span>
          </div>
          <ArrowUpRight />
        </a>
      )}
      {result && (
        <div className="hub-feature hub-trophy">
          <Trophy />
          <div>
            <small>RÉSULTAT PARTAGÉ · {result.players} JOUEURS</small>
            <strong>
              {outcomes[result.outcome]} · {result.game}
            </strong>
            <span>{result.turns} coups</span>
          </div>
        </div>
      )}
      <footer>
        <button
          disabled={busy}
          aria-label="J’aime"
          aria-pressed={item.liked}
          onClick={() => send({ kind: 'like', postId: item.id, active: !item.liked })}
        >
          <Heart fill={item.liked ? 'currentColor' : 'none'} /> {item.likes || 'J’aime'}
        </button>
        <button aria-expanded={open} onClick={() => show(!open)}>
          <MessageCircle />{' '}
          {item.replies
            ? item.replies + (item.replies === 1 ? ' commentaire' : ' commentaires')
            : 'Commenter'}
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
            aria-label="Nouvelle publication"
            maxLength={1600}
            placeholder="Une création, une partie mémorable…"
            value={body}
            onChange={(e) => type(e.target.value)}
          />
        </div>
        {attach && (
          <div className="hub-attach">
            <input
              type="search"
              aria-label="Rechercher mes jeux"
              placeholder="Chercher parmi mes jeux publics"
              value={search}
              maxLength={32}
              onChange={(e) => {
                pick('')
                change(e.target.value)
              }}
            />
            {games.isPending ? (
              'Chargement…'
            ) : games.isError ? (
              'Jeux indisponibles'
            ) : games.data.length ? (
              <select
                aria-label="Jeu à partager"
                value={release}
                onChange={(e) => pick(e.target.value)}
              >
                <option value="">Choisir un jeu public</option>
                {games.data.map((g) => (
                  <option value={g.id} key={g.id}>
                    {g.name} · {g.players} joueurs
                  </option>
                ))}
              </select>
            ) : (
              <p>
                {q ? 'Aucun jeu trouvé.' : 'Aucun jeu public.'}{' '}
                <Link to="/studio">Ouvrir l’atelier</Link>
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
            <Gamepad2 /> Joindre un jeu
          </button>
          <Audience friends={friends} change={access} />
          <Button
            variant="default"
            disabled={busy || (!body.trim() && !release) || (attach && !release)}
            type="submit"
          >
            <Send /> Publier
          </Button>
        </footer>
      </form>
      <div className="hub-filter">
        <button aria-pressed={!filter} onClick={() => scope(false)}>
          Communauté
        </button>
        <button aria-pressed={filter} onClick={() => scope(true)}>
          Mes amis
        </button>
        <button aria-label="Actualiser le fil" onClick={() => pages.refetch()}>
          <RefreshCw />
        </button>
      </div>
      {pages.isPending ? (
        <p>Chargement du fil…</p>
      ) : pages.isError ? (
        <Blank title="Fil indisponible" detail="Actualisez la page dans un instant." />
      ) : !pages.data.pages[0].items.length ? (
        <Blank
          title={
            filter ? 'Aucune nouvelle de vos amis' : 'Le fil attend votre première publication'
          }
          detail="Publiez un jeu ou partagez un résultat depuis l’écran de fin de partie."
        />
      ) : (
        pages.data.pages.flatMap((p) => p.items).map((item) => <Story key={item.id} item={item} />)
      )}
      {pages.hasNextPage && (
        <Button disabled={pages.isFetchingNextPage} onClick={() => pages.fetchNextPage()}>
          Voir plus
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
      if (action.kind === 'contact' || action.kind === 'message')
        await cache.invalidateQueries({ queryKey: ['contacts'] })
      if (action.kind === 'contact') cache.removeQueries({ type: 'inactive' })
      if (action.kind === 'report') notify('Signalement transmis.')
      else if (action.kind === 'contact' && action.action === 'invite') notify('Demande envoyée.')
      else if (action.kind === 'post') notify('Publication partagée.')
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
      notify('Action impossible. Vérifiez vos droits ou actualisez la page.')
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
        <h1>Social</h1>
        <nav aria-label="Espace social">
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
                {k}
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
              <h2>Messages privés</h2>
              {data.friends.length ? (
                data.friends.map((p) => <Contact short key={p.id} p={p} />)
              ) : (
                <>
                  <Blank
                    title="Pas encore de conversation"
                    detail="Ajoutez un ami pour lui écrire en privé."
                  />
                  <Button onClick={() => go('Amis')}>Trouver un joueur</Button>
                </>
              )}
            </section>
          )}
        </main>
        <aside>
          <section className="hub-card hub-id">
            <Face p={data.me} />
            <button
              aria-label="Copier mon code"
              title="Copier mon code"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText('#' + data.me.id.slice(0, 8))
                  copy(true)
                  setTimeout(() => copy(false), 2400)
                } catch {
                  notify('Mon code · #' + data.me.id.slice(0, 8))
                }
              }}
            >
              {copied ? <Check /> : <Copy />} {copied ? 'Copié' : 'Mon code'}
            </button>
          </section>
          {section !== 'Amis' && (
            <section className="hub-card hub-roster">
              <header>
                <h2>
                  Mes amis <small>{data.friends.length}</small>
                </h2>
                <button aria-label="Ajouter un ami" onClick={() => go('Amis')}>
                  <UserRoundPlus />
                </button>
              </header>
              {!!data.incoming.length && (
                <Button onClick={() => go('Amis')}>
                  {data.incoming.length} demande(s) reçue(s)
                </Button>
              )}
              {data.friends.slice(0, 7).map((p) => (
                <Contact p={p} short key={p.id} />
              ))}
              {!data.friends.length && <p>Invitez un joueur avec son pseudo ou son code.</p>}
              <button className="hub-all" onClick={() => go('Amis')}>
                {data.friends.length ? 'Voir tous mes amis' : 'Trouver un joueur'} <ArrowUpRight />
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
    refetchInterval: 20000,
  })
  if (contacts.isPending) return <p>Ouverture de l’espace social…</p>
  if (contacts.isError)
    return (
      <Button
        onClick={() => {
          void readIdentity()
          void contacts.refetch()
        }}
      >
        Reconnexion à Social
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
          <h1>Social</h1>
          <p>Retrouvez vos amis, échangez des messages et partagez vos jeux avec la communauté.</p>
          <Button variant="default" onClick={login}>
            Se connecter pour participer
          </Button>
        </section>
      )}
    </div>
  )
}
