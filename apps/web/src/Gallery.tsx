import { translate } from './i18n'
import { useState, useEffect, type FormEvent } from 'react'
import { useEditor } from '@tableverse/editor'
import { gameDisplayName, parseProject } from '@tableverse/game-schema'
import {
  Gem,
  BookOpen,
  Play,
  Heart,
  Share2,
  UploadCloud,
  ArrowLeft,
  Star,
  Users,
  Flag,
  Box,
} from 'lucide-react'
import { Button, Modal } from './controls'
import { request } from './Projects'

type Profile = { authenticated: boolean; alias?: string; bio?: string; moderator?: boolean }
type Entry = {
  id: string
  name: string
  summary: string
  tags: string[]
  color: string
  duration: number
  players: number
  gemCount: number
  gemmed: boolean
  visibility: 'public' | 'unlisted' | 'private'
  owner: Profile
  createdAt: string
}
type Feedback = { comment: string; rating: number | null; favorite: boolean }
type Detail = Entry & {
  mine: boolean
  manual: string
  credits: string
  votes: number
  rating: number | null
  reviews: (Feedback & { user: Profile })[]
  own: Feedback | null
  reports: { reason: string }[]
}
type Props = {
  publicLink?: boolean
  close: () => void
  account: () => void
  launch: (id: string, publicGame: boolean) => void
}
const scopes = {
  public: 'Publique',
  private: 'Privée',
  unlisted: 'Non répertoriée',
}
function signature(d: Entry) {
  return (
    <small>
      {d.owner.alias || translate('Créateur anonyme')} · {d.players} {translate('joueurs ·')}{' '}
      {d.duration} min · {translate(scopes[d.visibility])} ·{' '}
      {new Date(d.createdAt).toLocaleDateString(translate('fr-FR'))}
    </small>
  )
}
export function Gallery({ close, account, launch, publicLink }: Props) {
  const { doc, load, notify } = useEditor()
  const [me, profile] = useState<Profile>(),
    [tab, choose] = useState('public'),
    [id, select] = useState(new URLSearchParams(location.search).get('game') || ''),
    [draft, type] = useState(''),
    [page, paginate] = useState(0)
  const [list, items] = useState<Entry[]>([]),
    [game, detail] = useState<Detail>(),
    [error, fail] = useState(''),
    [busy, wait] = useState(false),
    [tick, update] = useState(0),
    [pending, pendingSet] = useState(true)
  function go(t: string) {
    choose(t)
    select('')
    type('')
    paginate(0)
  }
  useEffect(() => {
    let live = true
    pendingSet(true)
    fail('')
    detail(undefined)
    const timer = setTimeout(
      async () => {
        try {
          const p = await request<Profile>('profile')
          if (!live) return
          profile(p)
          if (id) {
            const g = await request<Detail>('releases/' + encodeURIComponent(id))
            if (live) detail(g)
          } else if (!['publish', 'profile'].includes(tab)) {
            const entries = await request<Entry[]>(
              'releases?' + new URLSearchParams({ tab, q: draft, page: String(page) }),
            )
            if (live) items(entries)
          }
        } catch (e) {
          if (live) fail((e as Error).message)
        } finally {
          if (live) pendingSet(false)
        }
      },
      draft ? 260 : 0,
    )
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [tab, id, draft, page, tick])
  async function run(fn: () => Promise<void>) {
    wait(true)
    fail('')
    try {
      await fn()
    } catch (e) {
      fail((e as Error).message)
    } finally {
      wait(false)
    }
  }
  function form(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
    void run(async () => {
      if (data.action === 'publish') {
        const r = await request<Entry>('releases', {
          definition: doc,
          summary: data.summary,
          tags: data.tags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
          duration: Number(data.duration),
          manual: data.manual,
          credits: data.credits,
          visibility: data.visibility,
        })
        select(r.id)
        choose('mine')
        notify(translate('Version publiée'))
      } else if (data.action === 'profile') {
        await request('profile', { alias: data.alias, bio: data.bio })
        notify(translate('Profil enregistré'))
        go('mine')
      } else if (game) {
        const payload =
          data.action === 'review'
            ? {
                favorite: !!data.favorite,
                rating: data.rating ? Number(data.rating) : null,
                comment: data.comment,
              }
            : { reason: data.reason }
        await request('releases/' + game.id + '/' + data.action, payload)
        notify(
          data.action === 'review' ? translate('Avis enregistré') : translate('Signalement envoyé'),
        )
        update(tick + 1)
      }
    })
  }
  const buttons = [
    ['public', translate('Découvrir')],
    ...(me?.authenticated
      ? [
          ['favorites', translate('Favoris')],
          ['mine', translate('Mes versions')],
          ['profile', translate('Profil')],
        ]
      : []),
    ...(me?.moderator ? [['reports', translate('Signalements')]] : []),
  ]
  return (
    <Modal title={translate('Galerie de jeux')} close={close}>
      <nav className="g-nav">
        {buttons.map(([t, label]) => (
          <Button key={t} variant={tab === t && !id ? 'active' : 'ghost'} onClick={() => go(t)}>
            {label}
          </Button>
        ))}
        {me?.authenticated ? (
          publicLink ? null : (
            <Button variant="default" onClick={() => go('publish')}>
              <UploadCloud />
              {translate('Publier')}
            </Button>
          )
        ) : (
          <Button variant="outline" onClick={account}>
            {translate('Mon compte')}
          </Button>
        )}
      </nav>
      {id && (
        <Button onClick={() => select('')}>
          <ArrowLeft />
          {translate('Retour à la liste')}
        </Button>
      )}
      {error && (
        <p role="alert">
          {error}{' '}
          {id
            ? translate('Cette version peut être privée ou retirée.')
            : translate('Vérifiez la connexion au service de projets.')}
        </p>
      )}
      {id ? (
        game && (
          <article className="g-detail stack">
            <div
              className="g-hero"
              style={{ background: 'linear-gradient(115deg,' + game.color + '88,#302551)' }}
            >
              <h3>{gameDisplayName(game.name)}</h3>
              {signature(game)}
              <p>{game.owner.bio}</p>
            </div>
            <strong>{game.tags.join(' · ')}</strong>
            <p>{game.summary}</p>
            <nav className="g-nav">
              {game.visibility !== 'private' && (
                <>
                  <Button
                    variant="default"
                    onClick={() => launch(game.id, game.visibility === 'public')}
                  >
                    <Play />
                    {translate('Jouer en ligne')}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() =>
                      run(async () => {
                        await navigator.clipboard.writeText(
                          location.origin + location.pathname + '?game=' + game.id,
                        )
                        notify(translate('Lien copié'))
                      })
                    }
                  >
                    <Share2 />
                    {translate('Copier le lien')}
                  </Button>
                </>
              )}
              {game.mine && !publicLink && (
                <Button
                  variant="outline"
                  onClick={() =>
                    run(async () => {
                      load(parseProject(await request('releases/' + game.id + '/source')))
                      close()
                    })
                  }
                >
                  {translate('Restaurer dans l’atelier')}
                </Button>
              )}
            </nav>
            {game.manual && (
              <details>
                <summary>
                  <BookOpen /> {translate('Manuel de jeu')}
                </summary>
                <p>{game.manual}</p>
              </details>
            )}
            {game.credits && (
              <p>
                {translate('Crédits ·')} {game.credits}
              </p>
            )}
            {game.visibility === 'public' && (
              <Button
                variant="outline"
                aria-pressed={game.gemmed}
                disabled={busy || game.mine}
                onClick={() =>
                  me?.authenticated
                    ? run(async () => {
                        const next = await request<Pick<Detail, 'gemCount' | 'gemmed'>>(
                          'releases/' + game.id + '/gem',
                          { active: !game.gemmed },
                        )
                        detail({ ...game, ...next })
                      })
                    : account()
                }
              >
                <Gem />
                {game.gemCount} ·{' '}
                {translate(
                  game.mine
                    ? 'Gemmes reçues'
                    : game.gemmed
                      ? 'Retirer ma gemme'
                      : 'Donner une gemme',
                )}
              </Button>
            )}
            <h4>
              <Star />
              {game.votes
                ? game.rating?.toFixed(1) + ' / 5 · ' + game.votes + ' avis'
                : translate('Aucune note')}
            </h4>
            {me?.authenticated && (
              <form onSubmit={form} className="stack">
                <input type="hidden" name="action" value="review" />
                <label>
                  <Heart /> {translate('Dans mes favoris')}
                  <input name="favorite" type="checkbox" defaultChecked={game.own?.favorite} />
                </label>
                {!game.mine && (
                  <label>
                    {translate('Ma note')}
                    <select name="rating" defaultValue={game.own?.rating || ''}>
                      <option value="">{translate('Sans note')}</option>
                      {[1, 2, 3, 4, 5].map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                  </label>
                )}
                <textarea
                  aria-label={translate('Commentaire')}
                  name="comment"
                  placeholder={translate('Commentaire public…')}
                  maxLength={600}
                  defaultValue={game.own?.comment}
                />
                <Button disabled={busy} type="submit" variant="outline">
                  {translate('Enregistrer mon avis et mes favoris')}
                </Button>
              </form>
            )}
            {game.reviews.map((r, i) => (
              <p key={i}>
                <b>{r.user.alias || translate('Anonyme')}</b> · {r.comment}
              </p>
            ))}
            {me?.authenticated && !game.mine && (
              <details>
                <summary>{translate('Signaler ce jeu')}</summary>
                <form className="stack" onSubmit={form}>
                  <input type="hidden" name="action" value="report" />
                  <input
                    aria-label={translate('Motif')}
                    name="reason"
                    required
                    minLength={3}
                    maxLength={500}
                    placeholder={translate('Motif du signalement')}
                  />
                  <Button type="submit" disabled={busy}>
                    <Flag />
                    {translate('Envoyer le signalement')}
                  </Button>
                </form>
              </details>
            )}
            {game.reports.map((r, i) => (
              <p key={i}>
                {translate('Signalement ·')} {r.reason}
              </p>
            ))}
            {(game.mine || me?.moderator) && (
              <details>
                <summary>{translate('Retirer cette version')}</summary>
                <p>
                  {translate(
                    'Les parties existantes conservent leur copie. Cette version quittera la galerie et son lien ne fonctionnera plus.',
                  )}
                </p>
                <Button
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      await request('releases/' + game.id + '/withdraw', {})
                      go('public')
                    })
                  }
                >
                  {translate('Confirmer le retrait')}
                </Button>
              </details>
            )}
          </article>
        )
      ) : tab === 'publish' ? (
        <form className="stack" onSubmit={form}>
          <input type="hidden" name="action" value="publish" />
          <h3>{doc.metadata.name}</h3>
          <p>
            {translate(
              'Une version fige le projet actuel. Seules les versions publiques apparaissent dans la galerie. Toute personne ayant le lien peut jouer à une version non répertoriée. Une version privée sert de sauvegarde.',
            )}
          </p>
          <label>
            {translate('Visibilité')}
            <select name="visibility" defaultValue="private">
              {Object.entries(scopes).map(([key, text]) => (
                <option key={key} value={key}>
                  {translate(text)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {translate('Durée en minutes')}
            <input type="number" name="duration" min="1" max="1440" required defaultValue={30} />
          </label>
          <textarea
            aria-label="Description"
            name="summary"
            maxLength={600}
            required
            placeholder={translate('Description du jeu')}
            defaultValue={doc.metadata.description.slice(0, 600)}
          />
          <input
            name="tags"
            aria-label="Tags"
            placeholder={translate('Jusqu’à huit tags, séparés par une virgule')}
          />
          <textarea
            aria-label={translate('Manuel')}
            name="manual"
            maxLength={4000}
            placeholder={translate('Manuel de jeu')}
          />
          <input
            aria-label={translate('Crédits')}
            name="credits"
            maxLength={500}
            placeholder={translate('Crédits et licences')}
          />
          <Button type="submit" disabled={busy} variant="default">
            {translate('Publier cette version')}
          </Button>
        </form>
      ) : tab === 'profile' ? (
        <form className="stack" onSubmit={form}>
          <input type="hidden" name="action" value="profile" />
          <p>
            {translate(
              'Votre pseudonyme et votre présentation apparaissent sur vos créations. Votre adresse e-mail reste privée.',
            )}
          </p>
          <label>
            {translate('Pseudonyme')}
            <input
              name="alias"
              minLength={2}
              maxLength={32}
              required
              defaultValue={me?.alias || ''}
            />
          </label>
          <textarea
            name="bio"
            aria-label={translate('Présentation')}
            placeholder={translate('Présentation publique…')}
            maxLength={240}
            defaultValue={me?.bio || ''}
          />
          <Button variant="default" disabled={busy} type="submit">
            {translate('Enregistrer le profil')}
          </Button>
        </form>
      ) : (
        <>
          <input
            aria-label={translate('Rechercher un jeu')}
            placeholder={translate('Nom, créateur, tag ou description…')}
            value={draft}
            onChange={(e) => {
              type(e.target.value)
              paginate(0)
            }}
          />
          {!pending && !error && (
            <>
              <div className="g-grid">
                {list.map((d) => (
                  <button className="g-card" key={d.id} onClick={() => select(d.id)}>
                    <div
                      style={{ background: 'linear-gradient(135deg,' + d.color + '99,#2a2354)' }}
                    >
                      <Box />
                      <span>
                        <Users />
                        {d.players} · {d.duration} min{' '}
                        {d.visibility === 'public' && (
                          <>
                            <Gem />
                            {d.gemCount}
                          </>
                        )}
                      </span>
                    </div>
                    <b>{gameDisplayName(d.name)}</b>
                    {signature(d)}
                    <p>{d.summary}</p>
                  </button>
                ))}
              </div>
              {!list.length && <p>{translate('Aucun jeu sur cette page.')}</p>}
              <nav className="g-nav">
                {page > 0 && (
                  <Button onClick={() => paginate(page - 1)}>{translate('Précédent')}</Button>
                )}
                {list.length === 12 && (
                  <Button onClick={() => paginate(page + 1)}>{translate('Suivant')}</Button>
                )}
              </nav>
            </>
          )}
        </>
      )}
      {pending && <p>{translate('Chargement…')}</p>}
    </Modal>
  )
}
