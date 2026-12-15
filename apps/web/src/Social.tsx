import { LanguagePicker } from './LanguagePicker'
import { RoomAccount } from './RoomAccount'
import { inDiscord } from './DiscordActivity'
import { Portrait } from './Portrait'
import { proximity, communityEditions, collection } from '@tableverse/game-schema'
import { games as catalog } from './GameShelf'
import { PortraitEditor as ProfileEditor } from './Wardrobe'
import { useEffect, useRef, useState } from 'react'
import {
  Hand,
  Eye,
  LockKeyhole,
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
import { spectatorLimit, type ChatChannel, type RoomView } from '@tableverse/networking'
import { Button, Icon, Modal } from './controls'
import { translate as t } from './i18n'
import { useRoom, requestCompanion, spectatorColor, spectatorName, spectatorSlots } from './Rooms'
import { useVoice } from './voice'
import { emotes, EmoteWheel } from './Emotes'

function voteTitle(choice: string) {
  const community = communityEditions.find((id) => id === choice)
  return community ? collection[community].name : (catalog.find((g) => g.id === choice)?.name ?? '')
}

export function PlayerList() {
  const { view, voice, retrying, room, reactions, positions } = useRoom()
  const { mode, muted, talking } = useVoice()
  const [editing, edit] = useState(false)
  if (!view) return null
  const me = view.presence[view.seat]
  const watchers = spectatorSlots(view)
  const players = view.salon?.waiting ? view.online : view.game.players.map((_, i) => i)
  const groups = view.seat < 0 ? [watchers, players] : [players, watchers]
  return (
    <div className="seats">
      <div className="seat-preferences">
        <RoomAccount />
        <LanguagePicker />
      </div>
      {groups.map((group) => (
        <div className="seat-group" key={group === players ? 'players' : 'watchers'}>
          <div className="seat-heading">
            {group === players ? (
              t('Joueurs')
            ) : (
              <>
                <Eye /> {t('Spectateurs')} · {watchers.length}/{spectatorLimit}
              </>
            )}
          </div>
          {group.map((i) => {
            const p = view.game.players[i] ?? { color: spectatorColor, name: spectatorName(i) }
            const person = view.presence[i],
              self = i === view.seat,
              speaking = talking.includes(i)
            const desk =
              view.tables?.findIndex((t) => t.players.includes(i) || t.watchers.includes(i)) ?? -1
            const mute = muted.includes(i)
            const reaction = reactions?.[i]
            const status = !person
              ? t('Absent')
              : i < 0
                ? t('En observation')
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
                data-spectator={i < 0}
                data-online={!!person}
                data-speaking={speaking && !mute}
                data-ready={!!person?.vote?.ready}
              >
                <div className="portrait" style={{ borderColor: p.color }} aria-hidden>
                  {person ? <Portrait person={person} /> : i + 1}
                </div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <b>
                    {person?.name || p.name} {self && t('(vous)')}
                  </b>
                  <small>
                    {desk >= 0 && t('Table') + ' ' + (desk + 1) + ' · '}
                    {view.salon?.host === i && t('Hôte') + ' · '}
                    {person?.name && p.name + ' · '}
                    {status}
                    {view.salon?.waiting && !self && view.seat >= 0 && i >= 0 && (
                      <span className="distance" title={t('Volume de proximité')}>
                        {' '}
                        · {Math.round(proximity(positions, view.seat, i) * 100)}%
                      </span>
                    )}
                  </small>
                  {person?.vote && (person.vote.ready || person.vote.choice) && (
                    <small className="vote">
                      {person.vote.ready && '✓ ' + t('Prêt') + ' '}
                      {person.vote.choice &&
                        t(
                          person.vote.choice === 'again'
                            ? 'Rejouer'
                            : voteTitle(person.vote.choice),
                        )}
                    </small>
                  )}
                </div>
                {self && (
                  <Icon
                    title={t('Saluer la table')}
                    disabled={retrying || !!reaction}
                    onClick={() => room?.send('spectatorChat', '👋')}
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
        </div>
      ))}
      {editing && me && <ProfileEditor current={me} close={() => edit(false)} />}
    </div>
  )
}

export function Chat({
  view,
  pinned = false,
  floating = false,
}: {
  view: RoomView
  pinned?: boolean
  floating?: boolean
}) {
  const room = useRoom((s) => s.room),
    retrying = useRoom((s) => s.retrying)
  const [expanded, setOpen] = useState(false)
  const open = pinned || expanded
  const bubbles = useRoom((s) => (floating ? s.bubbles : undefined))
  useEffect(() => {
    if (!floating) return
    function keyboard(e: KeyboardEvent) {
      if (
        e.defaultPrevented ||
        e.repeat ||
        e.isComposing ||
        document.querySelector('[role=dialog]')
      )
        return
      if (e.key === 'Escape') setOpen(false)
      if (e.key !== 'Enter' || e.altKey || e.metaKey || e.ctrlKey) return
      if (
        e.target instanceof Element &&
        e.target.closest('input,textarea,select,button,[contenteditable]')
      )
        return
      e.preventDefault()
      setOpen(true)
    }
    window.addEventListener('keydown', keyboard)
    return () => window.removeEventListener('keydown', keyboard)
  }, [floating])
  const player = view.seat >= 0
  const team = view.game.match?.teams?.[view.seat]
  const [selected, setChannel] = useState<ChatChannel>(
    team ? 'teamChat' : player && !view.salon ? 'chat' : 'spectatorChat',
  )
  const channel = selected === 'teamChat' && !team ? 'spectatorChat' : selected
  const [drafts, setDrafts] = useState({ chat: '', spectatorChat: '', teamChat: '' })
  const message = drafts[channel]
  const log = useRef<HTMLDivElement>(null)
  const lines = view[channel] ?? []
  const last = lines.at(-1)?.serial ?? 0
  const [seen, setSeen] = useState(() => ({
    teamChat: view.teamChat?.at(-1)?.serial ?? 0,
    chat: view.chat.at(-1)?.serial ?? 0,
    spectatorChat: view.spectatorChat.at(-1)?.serial ?? 0,
  }))
  const unread = (key: ChatChannel) =>
    open && key === channel ? 0 : (view[key] ?? []).filter((line) => line.serial > seen[key]).length
  const total = unread('chat') + unread('spectatorChat') + unread('teamChat')
  useEffect(() => {
    if (!open) return
    setSeen((previous) => ({ ...previous, [channel]: last }))
    const el = log.current!
    el.scrollTop = el.scrollHeight
  }, [open, channel, last])
  return (
    <div
      className={'room-chat' + (floating ? ' floating-chat' : '')}
      data-open={open}
      onKeyDown={(e) => {
        if (e.key === 'Escape') setOpen(false)
      }}
    >
      {floating && !open && (
        <div className="nearby-lines" aria-live="polite">
          {lines
            .filter((l) => bubbles?.[l.seat]?.id === channel + l.serial)
            .slice(-3)
            .map((l) => (
              <p key={l.serial}>
                {channel === 'chat' && <LockKeyhole />}
                <b style={{ color: view.game.players[l.seat]?.color ?? spectatorColor }}>
                  {l.name || view.game.players[l.seat]?.name || spectatorName(l.seat)}
                </b>{' '}
                <span dir="auto">{l.text}</span>
              </p>
            ))}
        </div>
      )}
      {!pinned && (!floating || !open) && (
        <Button
          title={t('Discussion')}
          aria-label={t('Discussion')}
          aria-expanded={open}
          variant={open ? 'active' : 'outline'}
          onClick={() => setOpen(!open)}
        >
          <MessageCircle />
          <span>
            {floating
              ? channel === 'teamChat'
                ? t('Équipe ·') + ' ' + team
                : t(channel === 'chat' ? 'Écrire aux joueurs…' : 'Écrire au salon…')
              : t('Discussion')}
          </span>
          {floating && <kbd>↵</kbd>}
          {!open && total > 0 && <b className="unread">{total}</b>}
        </Button>
      )}
      {open && (
        <div className="chat-panel">
          <h2>
            <MessageCircle />
            {t('Messages de la salle')}
            {!pinned && (
              <Icon title={t('Fermer')} onClick={() => setOpen(false)}>
                <X />
              </Icon>
            )}
          </h2>
          <div className="chat-channels" role="group" aria-label={t('Canal de discussion')}>
            {team && (
              <button aria-pressed={channel === 'teamChat'} onClick={() => setChannel('teamChat')}>
                <LockKeyhole /> {t('Équipe')}
                {unread('teamChat') > 0 && <b className="unread">{unread('teamChat')}</b>}
              </button>
            )}
            {player && (
              <button aria-pressed={channel === 'chat'} onClick={() => setChannel('chat')}>
                <LockKeyhole /> {t('Joueurs')}
                {unread('chat') > 0 && <b className="unread">{unread('chat')}</b>}
              </button>
            )}
            <button
              aria-pressed={channel === 'spectatorChat'}
              onClick={() => setChannel('spectatorChat')}
            >
              <Eye /> {view.salon ? t('Salon') : t('Spectateurs')}
              {unread('spectatorChat') > 0 && <b className="unread">{unread('spectatorChat')}</b>}
            </button>
          </div>
          <p className="chat-audience">
            {channel === 'teamChat'
              ? 'Privé · équipe ' + team
              : channel === 'chat'
                ? t('Seuls les joueurs peuvent lire et écrire ici.')
                : t('Visible par les joueurs et les spectateurs.')}
          </p>
          <div className="chat" role="log" ref={log} key={channel}>
            {!lines.length && <p>{t('Aucun message pour le moment.')}</p>}
            {lines.map((line) => {
              const author = view.game.players[line.seat]
              const role = author?.name ?? spectatorName(line.seat)
              return (
                <p key={line.serial}>
                  <b style={{ color: author?.color ?? spectatorColor }}>
                    {view.salon && line.name
                      ? line.name
                      : line.name
                        ? line.name + ' · ' + role
                        : role}
                  </b>
                  <span dir="auto">{line.text}</span>
                </p>
              )
            })}
          </div>
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault()
              if (message.trim() && room?.connection.isOpen) {
                room.send(channel, message.trim())
                if (floating) e.currentTarget.querySelector('input')?.focus()
                setDrafts({ ...drafts, [channel]: '' })
              }
            }}
          >
            <input
              autoFocus={!pinned}
              aria-label={t('Message…')}
              placeholder={
                channel === 'teamChat' ? t('Équipe') + ' ' + team + ' uniquement…' : t('Message…')
              }
              maxLength={400}
              value={message}
              onChange={(e) => setDrafts({ ...drafts, [channel]: e.target.value })}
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

export function Social({ inline = false }: { inline?: boolean }) {
  const voice = useRoom((s) => s.voice),
    view = useRoom((s) => s.view)
  const { mode, pending, error } = useVoice()
  const [pair, showPair] = useState(false)
  const closePair = () => {
    showPair(false)
    useVoice.setState({ error: undefined })
  }
  function talk() {
    if (!voice) return
    if (mode === 'speak') {
      voice.silence()
      return
    }
    const policy = document as Document & {
      featurePolicy?: { allowsFeature: (key: string) => boolean }
      permissionsPolicy?: { allowsFeature: (key: string) => boolean }
    }
    if (
      inDiscord &&
      (policy.permissionsPolicy ?? policy.featurePolicy)?.allowsFeature('microphone') === false
    ) {
      showPair(true)
      return
    }
    void voice.speak()
  }
  if (!view) return null
  const live = mode === 'speak'
  const count = Object.values(view.presence).filter((p) => p.voice !== 'off').length
  const join = t('Rejoindre le vocal en écoute')
  return (
    <div className="social row">
      <EmoteWheel />
      {!inline && <Chat key={view.seat} view={view} />}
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
            <span>{inline ? t('Vocal de proximité') : t('Vocal')}</span>
            {count || ''}
          </Button>
        ) : (
          <div className="voice row" data-live={live}>
            <Button
              disabled={pending}
              title={live ? t('Couper le micro') : t('Activer le micro')}
              aria-label={live ? t('Couper le micro') : t('Activer le micro')}
              onClick={talk}
            >
              {live ? <Mic /> : <MicOff />}
              <span>{pending ? '…' : live ? t('Micro actif') : t('Activer le micro')}</span>
            </Button>
            <Icon title={t('Quitter le vocal')} onClick={() => voice.close()}>
              <PhoneOff />
            </Icon>
          </div>
        ))}
      {inDiscord && mode === 'listen' && (pair || error) ? (
        <Modal title={t('Micro de proximité')} close={closePair}>
          <p>
            {t(
              'Discord ne donne pas accès au micro dans cette activité. Ouvrez le micro BoardForge dans votre navigateur et autorisez-le. Gardez cet onglet ouvert pendant la partie.',
            )}
          </p>
          <p>
            {t(
              'Coupez votre micro Discord pour éviter l’écho. Vous pouvez ensuite couper le micro BoardForge ici ou dans le navigateur. Le son des autres joueurs reste dans le salon.',
            )}
          </p>
          <Button
            variant="default"
            onClick={() => {
              requestCompanion('mic')
              closePair()
            }}
          >
            <Mic />
            {t('Ouvrir le micro BoardForge')}
          </Button>
          <Button onClick={closePair}>{t('Rester en écoute')}</Button>
        </Modal>
      ) : (
        error && (
          <div className="voice-error row" role="alert">
            {error}
            <Icon title={t('Fermer')} onClick={() => useVoice.setState({ error: undefined })}>
              <X />
            </Icon>
          </div>
        )
      )}
    </div>
  )
}
