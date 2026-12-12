import { useState } from 'react'
import { create } from 'zustand'
import { Client, type Room } from 'colyseus.js'
import { useEditor } from '@tableverse/editor'
import type { RoomView } from '@tableverse/networking'
import { Button, Modal } from './controls'
import { Users, Copy } from 'lucide-react'

type Online = { room?: Room; view?: RoomView }
export const useRoom = create<Online>(() => ({}))
const local = useEditor.getState().send
export const hosted = ['http:', 'https:'].includes(location.protocol)
const endpoint =
  import.meta.env.VITE_ROOM_URL ||
  (location.protocol === 'https:' ? 'wss' : 'ws') + '://' + location.hostname + ':2567'
export function leave() {
  const { room } = useRoom.getState()
  if (room) {
    useRoom.setState({ room: undefined, view: undefined })
    useEditor.setState({ game: undefined, selected: [], send: local })
    void room.leave()
  }
}
async function connect(code: string) {
  const client = new Client(endpoint)
  const room = code
    ? await client.joinById(code)
    : await client.create('table', { definition: useEditor.getState().doc })
  useRoom.setState({ room })
  room.onMessage('rejected', (s: string) => useEditor.getState().notify(s))
  room.onMessage('view', (view: RoomView) => {
    if (useRoom.getState().room !== room) return
    useRoom.setState({ view })
    useEditor.setState({
      game: view.game,
      send: (action) => room.send('intent', { revision: view.game.revision, action }),
    })
  })
  room.onLeave(() => {
    if (useRoom.getState().room !== room) return
    useRoom.setState({ room: undefined, view: undefined })
    useEditor.setState({ game: undefined, send: local, selected: [] })
    useEditor.getState().notify('La salle a été fermée après une déconnexion.')
  })
  useEditor.setState({ selected: [] })
}
export function RoomDialog({ close }: { close: () => void }) {
  const [code, set] = useState(''),
    [busy, setBusy] = useState(false),
    [error, fail] = useState('')
  async function join(id: string) {
    setBusy(true)
    try {
      await connect(id.trim())
      close()
    } catch {
      fail('Connexion impossible. Vérifiez le code et le serveur de jeu.')
      setBusy(false)
    }
  }
  return (
    <Modal
      title="Partie multijoueur"
      close={() => {
        if (!busy) close()
      }}
    >
      <p>
        Créez une salle privée avec ce plateau. La partie commence quand toutes les places sont
        occupées. Un départ ferme la salle.
      </p>
      <Button variant="default" disabled={busy} onClick={() => join('')}>
        <Users /> Créer une salle
      </Button>
      <hr />
      <input
        aria-label="Code de salle"
        value={code}
        onChange={(e) => set(e.target.value)}
        placeholder="Code de salle"
      />
      <Button variant="outline" disabled={busy || !code.trim()} onClick={() => join(code)}>
        Rejoindre
      </Button>
      {error && <p role="alert">{error}</p>}
    </Modal>
  )
}
export function Invitation() {
  const { room, view } = useRoom()
  if (!room || !view) return null
  return (
    <div className="invitation">
      <p>
        Salle privée · {view.connected}/{view.game.players.length}
      </p>
      <Button
        variant="outline"
        title="Copier le code"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(room.roomId)
            useEditor.getState().notify('Code copié')
          } catch {
            useEditor.getState().notify(room.roomId)
          }
        }}
      >
        <code>{room.roomId}</code>
        <Copy />
      </Button>
    </div>
  )
}
