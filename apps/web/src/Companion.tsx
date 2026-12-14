import { translate } from './i18n'
import { useEffect, useRef, useState } from 'react'
import { Client, type Room } from 'colyseus.js'
import type { NowPlaying } from '@tableverse/networking'
import { Mic, MicOff, MonitorPlay, Radio } from 'lucide-react'
import { VoiceChannel, useVoice } from './voice'
import { Button } from './controls'
import { endpoint } from './Rooms'
import { ConsentPlayer } from './Projection'

export function Companion({ ticket }: { ticket: string }) {
  const [kind, select] = useState<'mic' | 'tv' | 'closed' | 'failed'>()
  const [state, update] = useState<NowPlaying>()
  const voice = useRef<VoiceChannel>(undefined)
  const socket = useRef<Room>(undefined)
  const { mode, error, pending } = useVoice()
  useEffect(() => {
    let stopped = false
    const close = () => {
      stopped = true
      voice.current?.close()
      if (socket.current?.connection.isOpen) void socket.current.leave()
    }
    window.addEventListener('pagehide', close)
    void new Client(endpoint)
      .create('companion', { key: ticket })
      .then((room) => {
        if (stopped) {
          void room.leave()
          return
        }
        socket.current = room
        room.onMessage('ready', (mode: 'mic' | 'tv') => {
          if (mode === 'mic') voice.current = new VoiceChannel(room, 0)
          select(mode)
        })
        room.onMessage('media', (m: NowPlaying | null) =>
          update(m ? { ...m, updated: performance.now() } : undefined),
        )
        room.onLeave(() => {
          voice.current?.close()
          if (!stopped) select('closed')
        })
      })
      .catch(() => {
        if (!stopped) select('failed')
      })
    return () => {
      window.removeEventListener('pagehide', close)
      close()
    }
  }, [ticket])
  const live = mode === 'speak'
  return (
    <main className="link-window">
      <section>
        <header>
          <Radio />
          BoardForge · Discord
        </header>
        {kind === 'mic' ? (
          <>
            <h1>{live ? translate('Micro actif') : translate('Micro de proximité')}</h1>
            <p>
              {translate(
                'Coupez votre micro dans Discord pour éviter l’écho. Gardez cet onglet ouvert et retournez dans le salon. Les autres voix sont diffusées dans l’activité.',
              )}
            </p>
            <Button
              variant="default"
              disabled={pending}
              onClick={async () => {
                const channel = voice.current
                if (!channel) return
                if (live) {
                  channel.silence()
                  return
                }
                await channel.listen()
                await channel.speak()
              }}
            >
              {live ? <MicOff /> : <Mic />}
              {pending
                ? translate('Autorisation en cours…')
                : live
                  ? translate('Couper le micro')
                  : translate('Activer mon micro')}
            </Button>
            {error && <p role="alert">{error}</p>}
          </>
        ) : kind === 'tv' ? (
          <>
            <h1>
              <MonitorPlay /> {translate('La séance du salon')}
            </h1>
            {state && (
              <ConsentPlayer
                key={state.kind === 'youtube' ? 'youtube' : state.id}
                state={state}
                report={(id, duration) =>
                  socket.current?.send('duration', { kind: 'duration', id, duration })
                }
              />
            )}
            <Button variant="outline" onClick={() => void socket.current?.leave()}>
              {translate('Terminer pour moi')}
            </Button>
          </>
        ) : kind ? (
          <>
            <h1>
              {kind === 'closed' ? translate('Connexion terminée') : translate('Lien indisponible')}
            </h1>
            <p>
              {translate(
                'Revenez dans l’activité Discord pour ouvrir un nouveau lien. Vous pouvez fermer cet onglet.',
              )}
            </p>
          </>
        ) : (
          <p>{translate('Connexion à votre salon…')}</p>
        )}
      </section>
    </main>
  )
}
