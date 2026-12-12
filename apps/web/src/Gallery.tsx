import { useState, useEffect, type FormEvent } from 'react'
import { useEditor } from '@tableverse/editor'
import { parseProject } from '@tableverse/game-schema'
import {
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
  close: () => void
  account: () => void
  launch: (id: string, publicGame: boolean) => void
}
const scopes = { public: 'Publique', private: 'Privée', unlisted: 'Non répertoriée' }
function signature(d: Entry) {
  return (
    <small>
      {d.owner.alias || 'Créateur anonyme'} · {d.players} joueurs · {d.duration} min ·{' '}
      {scopes[d.visibility]} · {new Date(d.createdAt).toLocaleDateString('fr-FR')}
    </small>
  )
}
export function Gallery({ close, account, launch }: Props) {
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
        notify('Version publiée')
      } else if (data.action === 'profile') {
        await request('profile', { alias: data.alias, bio: data.bio })
        notify('Profil enregistré')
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
        notify(data.action === 'review' ? 'Avis enregistré' : 'Signalement envoyé')
        update(tick + 1)
      }
    })
  }
  const buttons = [
    ['public', 'Découvrir'],
    ...(me?.authenticated
      ? [
          ['favorites', 'Favoris'],
          ['mine', 'Mes versions'],
          ['profile', 'Profil'],
        ]
      : []),
    ...(me?.moderator ? [['reports', 'Signalements']] : []),
  ]
  return (
    <Modal title="Galerie de jeux" close={close}>
      <nav className="g-nav">
        {buttons.map(([t, label]) => (
          <Button key={t} variant={tab === t && !id ? 'active' : 'ghost'} onClick={() => go(t)}>
            {label}
          </Button>
        ))}
        {me?.authenticated ? (
          <Button variant="default" onClick={() => go('publish')}>
            <UploadCloud />
            Publier
          </Button>
        ) : (
          <Button variant="outline" onClick={account}>
            Mon compte
          </Button>
        )}
      </nav>
      {id && (
        <Button onClick={() => select('')}>
          <ArrowLeft />
          Retour à la liste
        </Button>
      )}
      {error && (
        <p role="alert">
          {error}{' '}
          {id
            ? 'Cette version peut être privée ou retirée.'
            : 'Vérifiez la connexion au service de projets.'}
        </p>
      )}
      {id ? (
        game && (
          <article className="g-detail stack">
            <div
              className="g-hero"
              style={{ background: 'linear-gradient(115deg,' + game.color + '88,#302551)' }}
            >
              <h3>{game.name}</h3>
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
                    Jouer en ligne
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() =>
                      run(async () => {
                        await navigator.clipboard.writeText(
                          location.origin + location.pathname + '?game=' + game.id,
                        )
                        notify('Lien copié')
                      })
                    }
                  >
                    <Share2 />
                    Copier le lien
                  </Button>
                </>
              )}
              {game.mine && (
                <Button
                  variant="outline"
                  onClick={() =>
                    run(async () => {
                      load(parseProject(await request('releases/' + game.id + '/source')))
                      close()
                    })
                  }
                >
                  Restaurer dans l’atelier
                </Button>
              )}
            </nav>
            {game.manual && (
              <details>
                <summary>
                  <BookOpen /> Manuel de jeu
                </summary>
                <p>{game.manual}</p>
              </details>
            )}
            {game.credits && <p>Crédits · {game.credits}</p>}
            <h4>
              <Star />
              {game.votes
                ? game.rating?.toFixed(1) + ' / 5 · ' + game.votes + ' avis'
                : 'Aucune note'}
            </h4>
            {me?.authenticated && (
              <form onSubmit={form} className="stack">
                <input type="hidden" name="action" value="review" />
                <label>
                  <Heart /> Dans mes favoris
                  <input name="favorite" type="checkbox" defaultChecked={game.own?.favorite} />
                </label>
                {!game.mine && (
                  <label>
                    Ma note
                    <select name="rating" defaultValue={game.own?.rating || ''}>
                      <option value="">Sans note</option>
                      {[1, 2, 3, 4, 5].map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                  </label>
                )}
                <textarea
                  aria-label="Commentaire"
                  name="comment"
                  placeholder="Commentaire public…"
                  maxLength={600}
                  defaultValue={game.own?.comment}
                />
                <Button disabled={busy} type="submit" variant="outline">
                  Enregistrer mon avis et mes favoris
                </Button>
              </form>
            )}
            {game.reviews.map((r, i) => (
              <p key={i}>
                <b>{r.user.alias || 'Anonyme'}</b> · {r.comment}
              </p>
            ))}
            {me?.authenticated && !game.mine && (
              <details>
                <summary>Signaler ce jeu</summary>
                <form className="stack" onSubmit={form}>
                  <input type="hidden" name="action" value="report" />
                  <input
                    aria-label="Motif"
                    name="reason"
                    required
                    minLength={3}
                    maxLength={500}
                    placeholder="Motif du signalement"
                  />
                  <Button type="submit" disabled={busy}>
                    <Flag />
                    Envoyer le signalement
                  </Button>
                </form>
              </details>
            )}
            {game.reports.map((r, i) => (
              <p key={i}>Signalement · {r.reason}</p>
            ))}
            {(game.mine || me?.moderator) && (
              <details>
                <summary>Retirer cette version</summary>
                <p>
                  Les parties existantes conservent leur copie. Cette version quittera la galerie et
                  son lien ne fonctionnera plus.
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
                  Confirmer le retrait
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
            Une version fige le projet actuel. Seules les versions publiques apparaissent dans la
            galerie. Toute personne ayant le lien peut jouer à une version non répertoriée. Une
            version privée sert de sauvegarde.
          </p>
          <label>
            Visibilité
            <select name="visibility" defaultValue="private">
              {Object.entries(scopes).map(([key, text]) => (
                <option key={key} value={key}>
                  {text}
                </option>
              ))}
            </select>
          </label>
          <label>
            Durée en minutes
            <input type="number" name="duration" min="1" max="1440" required defaultValue={30} />
          </label>
          <textarea
            aria-label="Description"
            name="summary"
            maxLength={600}
            required
            placeholder="Description du jeu"
            defaultValue={doc.metadata.description.slice(0, 600)}
          />
          <input
            name="tags"
            aria-label="Tags"
            placeholder="Jusqu’à huit tags, séparés par une virgule"
          />
          <textarea
            aria-label="Manuel"
            name="manual"
            maxLength={4000}
            placeholder="Manuel de jeu"
          />
          <input
            aria-label="Crédits"
            name="credits"
            maxLength={500}
            placeholder="Crédits et licences"
          />
          <Button type="submit" disabled={busy} variant="default">
            Publier cette version
          </Button>
        </form>
      ) : tab === 'profile' ? (
        <form className="stack" onSubmit={form}>
          <input type="hidden" name="action" value="profile" />
          <p>
            Votre pseudonyme et votre présentation apparaissent sur vos créations. Votre adresse
            e-mail reste privée.
          </p>
          <label>
            Pseudonyme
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
            aria-label="Présentation"
            placeholder="Présentation publique…"
            maxLength={240}
            defaultValue={me?.bio || ''}
          />
          <Button variant="default" disabled={busy} type="submit">
            Enregistrer le profil
          </Button>
        </form>
      ) : (
        <>
          <input
            aria-label="Rechercher un jeu"
            placeholder="Nom, créateur, tag ou description…"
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
                        {d.players} · {d.duration} min
                      </span>
                    </div>
                    <b>{d.name}</b>
                    {signature(d)}
                    <p>{d.summary}</p>
                  </button>
                ))}
              </div>
              {!list.length && <p>Aucun jeu sur cette page.</p>}
              <nav className="g-nav">
                {page > 0 && <Button onClick={() => paginate(page - 1)}>Précédent</Button>}
                {list.length === 12 && <Button onClick={() => paginate(page + 1)}>Suivant</Button>}
              </nav>
            </>
          )}
        </>
      )}
      {pending && <p>Chargement…</p>}
    </Modal>
  )
}
