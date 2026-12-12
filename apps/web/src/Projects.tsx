import { useState } from 'react'
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { useEditor } from '@tableverse/editor'
import { parseProject } from '@tableverse/game-schema'
import { Button, Modal } from './controls'
import { CloudUpload, FolderOpen } from 'lucide-react'

type Project = { id: string; name: string; createdAt: string }
export async function request<T>(route: string, payload?: unknown): Promise<T> {
  const response = await fetch(
    '/api/' + route,
    payload === undefined
      ? {}
      : {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
  )
  if (!response.ok || !response.headers.get('content-type')?.includes('application/json'))
    throw Error(
      response.status === 401
        ? 'Identifiants incorrects.'
        : 'Service indisponible ou requête refusée (' + response.status + ').',
    )
  return response.json()
}
function Account({ close }: { close: () => void }) {
  const { doc, load, notify } = useEditor()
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
    <Modal title="Mes projets en ligne" close={close}>
      {session.isPending ? (
        'Chargement…'
      ) : session.isError ? (
        <p>Le serveur de projets est indisponible. Vos fichiers locaux restent accessibles.</p>
      ) : !user ? (
        <>
          <label>
            Adresse e-mail
            <input
              type="email"
              value={email}
              autoComplete="email"
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label>
            Mot de passe
            <input
              type="password"
              value={password}
              autoComplete="current-password"
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <p>Utilisez au moins 10 caractères pour créer un compte.</p>
          <Button variant="default" disabled={busy} onClick={() => login(false)}>
            Se connecter
          </Button>
          <Button variant="outline" disabled={busy} onClick={() => login(true)}>
            Créer un compte
          </Button>
        </>
      ) : (
        <>
          <label>
            {user.email}
            <Button
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await request('auth/sign-out', {})
                  await session.refetch()
                })
              }
            >
              Déconnexion
            </Button>
          </label>
          <Button
            variant="default"
            disabled={busy}
            onClick={() =>
              run(async () => {
                await request('projects', doc)
                await projects.refetch()
                notify('Copie enregistrée en base')
              })
            }
          >
            <CloudUpload /> Enregistrer une copie
          </Button>
          <p>Ouvrir une copie remplace le brouillon local. Vous pouvez annuler cette opération.</p>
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
              <span>{p.name}</span>
              <small>{new Date(p.createdAt).toLocaleString('fr-FR')}</small>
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
