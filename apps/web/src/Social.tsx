import { useEffect, useRef, useState } from 'react'
import {
  Hand,
  Headphones,
  MessageCircle,
  Mic,
  MicOff,
  Pencil,
  PhoneOff,
  Send,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { animals, Profile, type RoomView } from '@tableverse/networking'
import { Button, Icon, Modal } from './controls'
import { translate as t } from './i18n'
import { updateProfile, useRoom } from './Rooms'
import { useVoice } from './voice'
import { emotes, EmoteWheel } from './Emotes'

const portraits = {
  fox: ['🦊', 'Renard'],
  panda: ['🐼', 'Panda'],
  rabbit: ['🐰', 'Lapin'],
  cat: ['🐱', 'Chat'],
  bear: ['🐻', 'Ours'],
  koala: ['🐨', 'Koala'],
}
function ProfileEditor({ current, close }: { current: Profile; close: () => void }) {
  const [name, setName] = useState(current.name)
  const [animal, setAnimal] = useState(current.animal)
  const result = Profile.safeParse({ name, animal })
  return (
    <Modal title={t('Mon avatar')} close={close}>
      <div className="animals">
        {animals.map((a) => (
          <button key={a} aria-pressed={a === animal} onClick={() => setAnimal(a)}>
            <span aria-hidden>{portraits[a][0]}</span>
            {t(portraits[a][1])}
          </button>
        ))}
      </div>
      <label>
        {t('Pseudo de jeu')}
        <input
          maxLength={20}
          value={name}
          placeholder={t('Nom du siège')}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <p>
        {t(
          'Votre avatar et votre pseudo sont visibles dans la salle et mémorisés sur cet appareil.',
        )}
      </p>
      <Button
        variant="default"
        disabled={!result.success}
        onClick={() => {
          if (result.success) updateProfile(result.data)
          close()
        }}
      >
        {t('Appliquer')}
      </Button>
    </Modal>
  )
}

export function PlayerList() {
  const { view, voice, retrying, room, reactions } = useRoom()
  const { mode, muted, talking } = useVoice()
  const [editing, edit] = useState(false)
  if (!view) return null
  const me = view.presence[view.seat]
  return (
    <div className="seats">
      {view.game.players.map((p, i) => {
        const person = view.presence[i],
          self = i === view.seat,
          speaking = talking.includes(i)
        const mute = muted.includes(i)
        const reaction = reactions?.[i]
        const status = !person
          ? t('Absent')
          : person.voice === 'off'
            ? t('En ligne')
            : mute
              ? t('Son coupé')
              : speaking
                ? t('Parle')
                : person.voice === 'listen'
                  ? t('En écoute')
                  : t('Micro actif')
        return (
          <div
            className="seat row"
            key={i}
            data-online={!!person}
            data-speaking={speaking && !mute}
          >
            <div className="portrait" style={{ borderColor: p.color }} aria-hidden>
              {person ? portraits[person.animal][0] : i + 1}
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <b>
                {person?.name || p.name} {self && t('(vous)')}
              </b>
              <small>
                {person?.name && p.name + ' · '}
                {status}
              </small>
            </div>
            {self && (
              <Icon
                title={t('Saluer la table')}
                disabled={retrying || !!reaction}
                onClick={() => room?.send('chat', '👋')}
              >
                {reaction ? emotes[reaction.kind].icon : <Hand />}
              </Icon>
            )}
            {!self && person && reaction && (
              <span role="img" aria-label={t(emotes[reaction.kind].label)}>
                {emotes[reaction.kind].icon}
              </span>
            )}
            {self && (
              <Icon title={t('Mon avatar')} disabled={retrying} onClick={() => edit(true)}>
                <Pencil />
              </Icon>
            )}
            {!self && person && mode !== 'off' && person.voice !== 'off' && (
              <Icon
                title={
                  (mute ? t('Rétablir le son de') : t('Couper le son de')) +
                  ' ' +
                  (person.name || p.name)
                }
                onClick={() => voice?.toggleMute(i)}
              >
                {mute ? <VolumeX /> : <Volume2 />}
              </Icon>
            )}
          </div>
        )
      })}
      {editing && me && <ProfileEditor current={me} close={() => edit(false)} />}
    </div>
  )
}

function Chat({ view }: { view: RoomView }) {
  const { room, retrying } = useRoom()
  const [open, setOpen] = useState(false)
  const [message, setMessage] = useState('')
  const log = useRef<HTMLDivElement>(null)
  const last = view.chat.at(-1)?.serial ?? 0
  const [seen, setSeen] = useState(last)
  const unread = view.chat.filter((l) => l.serial > seen).length
  useEffect(() => {
    if (!open) return
    setSeen(last)
    const el = log.current!
    el.scrollTop = el.scrollHeight
  }, [open, last])
  return (
    <div
      className="room-chat"
      onKeyDown={(e) => {
        if (e.key === 'Escape') setOpen(false)
      }}
    >
      <Button
        title={t('Discussion')}
        aria-expanded={open}
        variant={open ? 'active' : 'outline'}
        onClick={() => setOpen(!open)}
      >
        <MessageCircle />
        <span>{t('Discussion')}</span>
        {!open && unread > 0 && <b className="unread">{unread}</b>}
      </Button>
      {open && (
        <div className="chat-panel">
          <h2>
            <MessageCircle />
            {t('Messages de la salle')}
            <Icon title={t('Fermer')} onClick={() => setOpen(false)}>
              <X />
            </Icon>
          </h2>
          <div className="chat" role="log" ref={log}>
            {!view.chat.length && (
              <p>{t('Les joueurs et spectateurs voient les messages de cette salle.')}</p>
            )}
            {view.chat.map((l) => {
              const player = view.game.players[l.seat]
              return (
                <p key={l.serial}>
                  <b style={{ color: player?.color }}>
                    {l.name || player?.name || t('Spectateur')}
                    {l.name && ' · ' + player.name}
                  </b>
                  <span dir="auto">{l.text}</span>
                </p>
              )
            })}
          </div>
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault()
              if (message.trim() && room?.connection.isOpen) {
                room.send('chat', message.trim())
                setMessage('')
              }
            }}
          >
            <input
              autoFocus
              aria-label={t('Message…')}
              placeholder={t('Message…')}
              maxLength={400}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
            <Button
              title={t('Envoyer')}
              aria-label={t('Envoyer')}
              variant="default"
              size="icon"
              disabled={retrying || !message.trim()}
            >
              <Send />
            </Button>
          </form>
        </div>
      )}
    </div>
  )
}

export function Social() {
  const { voice, view } = useRoom()
  const { mode, pending, error } = useVoice()
  if (!view) return null
  const live = mode === 'speak'
  const count = Object.values(view.presence).filter((p) => p.voice !== 'off').length
  const join = t('Rejoindre le vocal en écoute')
  return (
    <div className="social row">
      {view.seat >= 0 && <EmoteWheel />}
      <Chat view={view} />
      {voice &&
        (mode === 'off' ? (
          <Button
            variant="outline"
            disabled={pending}
            title={join}
            aria-label={join}
            onClick={() => voice.listen()}
          >
            <Headphones />
            <span>{t('Vocal')}</span>
            {count || ''}
          </Button>
        ) : (
          <div className="voice row" data-live={live}>
            <Button
              disabled={pending}
              title={live ? t('Couper le micro') : t('Activer le micro')}
              aria-label={live ? t('Couper le micro') : t('Activer le micro')}
              onClick={() => (live ? voice.silence() : voice.speak())}
            >
              {live ? <Mic /> : <MicOff />}
              <span>{pending ? '…' : live ? t('Micro actif') : t('Activer le micro')}</span>
            </Button>
            <Icon title={t('Quitter le vocal')} onClick={() => voice.close()}>
              <PhoneOff />
            </Icon>
          </div>
        ))}
      {error && (
        <div className="voice-error row" role="alert">
          {error}
          <Icon title={t('Fermer')} onClick={() => useVoice.setState({ error: undefined })}>
            <X />
          </Icon>
        </div>
      )}
    </div>
  )
}
