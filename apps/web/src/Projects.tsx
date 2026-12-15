import { LegalLinks } from './LegalLinks'
import { translate } from './i18n'
import { useState } from 'react'
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { useEditor, draftOwner } from '@tableverse/editor'
import { uid, place } from '@tableverse/shared'
import { gameDisplayName, parseProject, Entity } from '@tableverse/game-schema'
import { Button, Modal } from './controls'
import { CloudUpload, FolderOpen } from 'lucide-react'

type Project = { id: string; name: string; createdAt: string }
export async function request<T>(route: string, payload?: unknown): Promise<T> {
  const id = draftOwner()
  const headers: Record<string, string> = id ? { 'X-Workshop-Account': id } : {}
  const response = await fetch(
    '/api/' + route,
    payload === undefined
      ? { headers }
      : {
          method: 'POST',
          headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
  )
  if (response.ok && route.startsWith('auth/sign-')) {
    try {
      localStorage.setItem('boardforge.session-change', crypto.randomUUID())
    } catch {}
  }
  if (id && (response.status === 401 || (response.ok && route.startsWith('auth/sign-'))))
    window.dispatchEvent(new Event('workshop-session'))
  if (id && id !== draftOwner()) throw Error(translate('La session a changé.'))
  if (!response.ok || !response.headers.get('content-type')?.includes('application/json'))
    throw Error(
      response.status === 401
        ? translate('Identifiants incorrects.')
        : translate('Service indisponible ou requête refusée (') + response.status + ').',
    )
  return response.json()
}
function Account({ close }: { close: () => void }) {
  const { doc, load, notify, edit, select, selected } = useEditor()
  const [email, setEmail] = useState(''),
    [password, setPassword] = useState(''),
    [busy, setBusy] = useState(false),
    [error, fail] = useState('')
  const session = useQuery({
    queryKey: ['user'],
    queryFn: () => request<{ user: { email: string; id: string } } | null>('auth/get-session'),
    retry: false,
  })
  const user = session.data?.user
  const projects = useQuery({
    queryKey: ['projects', user?.id],
    queryFn: () => request<Project[]>('projects'),
    enabled: !!user,
    retry: false,
  })
  const models = useQuery({
    queryKey: ['models', user?.id],
    queryFn: () =>
      request<{ configured: boolean; items: { id: string; name: string }[] }>('models'),
    enabled: !!user,
    retry: false,
  })
  const current = selected.length === 1 ? doc.entities.find((e) => e.id === selected[0]) : undefined
  async function run(task: () => Promise<void>) {
    setBusy(true)
    fail('')
    try {
      await task()
    } catch (e) {
      fail((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  function login(create: boolean) {
    void run(async () => {
      await request(create ? 'auth/sign-up/email' : 'auth/sign-in/email', {
        email,
        password,
        ...(create ? { name: email.split('@')[0] } : {}),
      })
      setPassword('')
      await session.refetch()
    })
  }
  return (
    <Modal title={translate('Mes projets en ligne')} close={close}>
      {session.isPending ? (
        translate('Chargement…')
      ) : session.isError ? (
        <p>
          {translate(
            'Le serveur de projets est indisponible. Vos fichiers locaux restent accessibles.',
          )}
        </p>
      ) : !user ? (
        <>
          <label>
            {translate('Adresse e-mail')}
            <input
              type="email"
              value={email}
              autoComplete="email"
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label>
            {translate('Mot de passe')}
            <input
              type="password"
              value={password}
              autoComplete="current-password"
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <p>{translate('Utilisez au moins 10 caractères pour créer un compte.')}</p>
          <LegalLinks compact />
          <Button variant="default" disabled={busy} onClick={() => login(false)}>
            {translate('Se connecter')}
          </Button>
          <Button variant="outline" disabled={busy} onClick={() => login(true)}>
            {translate('Créer un compte')}
          </Button>
        </>
      ) : (
        <>
          <div className="row">
            <span className="truncate">{user.email}</span>
            <Button
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await request('auth/sign-out', {})
                  await session.refetch()
                })
              }
            >
              {translate('Déconnexion')}
            </Button>
          </div>
          <Button
            variant="default"
            disabled={busy}
            onClick={() =>
              run(async () => {
                await request('projects', doc)
                await projects.refetch()
                notify(translate('Copie enregistrée en base'))
              })
            }
          >
            <CloudUpload /> {translate('Enregistrer une copie')}
          </Button>
          {models.isError && <p>{translate('Impossible de charger les modèles privés.')}</p>}
          {models.data?.configured && (
            <details>
              <summary>
                {translate('Mes modèles privés ·')} {models.data.items.length}
              </summary>
              <div className="stack">
                <p>
                  {current
                    ? translate('La pièce sélectionnée sera enregistrée avec ses composants.')
                    : translate('Sélectionnez une pièce dans l’atelier pour la conserver ici.')}
                </p>
                {current && (
                  <Button
                    variant="outline"
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        await request('models', current)
                        await models.refetch()
                        notify(translate('Modèle enregistré'))
                      })
                    }
                  >
                    {translate('Enregistrer le modèle ·')} {current.name}
                  </Button>
                )}
                {models.data.items.map((m) => (
                  <div key={m.id} className="stack">
                    <Button
                      variant="outline"
                      disabled={busy}
                      onClick={() =>
                        run(async () => {
                          const e = Entity.parse(await request('models/' + m.id))
                          e.id = uid()
                          if ((e.components.Ownership ?? 0) >= doc.players.length)
                            throw Error(translate('Ce modèle nécessite davantage de joueurs.'))
                          e.components.Transform.position = place(doc.board, 0, 0, true)
                          edit(translate('Insérer un modèle'), (d) => d.entities.push(e))
                          if (useEditor.getState().doc.entities.some((x) => x.id === e.id)) {
                            select(e.id)
                            close()
                          }
                        })
                      }
                    >
                      {translate('Insérer ·')} {m.name}
                    </Button>
                    <details>
                      <summary>{translate('Retirer le modèle')}</summary>
                      <Button
                        disabled={busy}
                        variant="danger"
                        onClick={() =>
                          run(async () => {
                            await request('models/' + m.id + '/delete', {})
                            await models.refetch()
                          })
                        }
                      >
                        {translate('Confirmer la suppression')}
                      </Button>
                    </details>
                  </div>
                ))}
              </div>
            </details>
          )}
          <p>
            {translate(
              'Ouvrir une copie remplace le brouillon local. Vous pouvez annuler cette opération.',
            )}
          </p>
          {projects.error && <p>{projects.error.message}</p>}
          {projects.data?.map((p) => (
            <Button
              key={p.id}
              variant="outline"
              className="load-project"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  load(parseProject(await request('projects/' + p.id)))
                  close()
                })
              }
            >
              <FolderOpen />
              <span>{gameDisplayName(p.name)}</span>
              <small>{new Date(p.createdAt).toLocaleString(translate('fr-FR'))}</small>
            </Button>
          ))}
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </Modal>
  )
}
export function Projects({ close }: { close: () => void }) {
  const [client] = useState(() => new QueryClient())
  return (
    <QueryClientProvider client={client}>
      <Account close={close} />
    </QueryClientProvider>
  )
}
