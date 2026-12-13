import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  Music2,
  Play,
  Pause,
  Square,
  Upload,
  Volume2,
  VolumeX,
  Maximize2,
  SkipForward,
  ListMusic,
  Trash2,
  Plus,
  Film,
} from 'lucide-react'
import { onSofa, sofaPlace, televisionGain } from '@tableverse/game-schema'
import { inDiscord } from './DiscordActivity'
import { ConsentPlayer } from './Projection'
import { parseScreenLink, queueLimit, type NowPlaying } from '@tableverse/networking'
import { Button, Modal } from './controls'
import { requestCompanion, mediaUrl, uploadMedia, useRoom } from './Rooms'
import { translate as t } from './i18n'

const formats = ['audio/mpeg', 'audio/ogg', 'audio/mp4', 'video/mp4', 'video/webm']
const elapsed = (m: NowPlaying) => m.time + (m.playing ? (performance.now() - m.updated) / 1000 : 0)
function media(kind: string, params = {}) {
  useRoom.getState().room?.send('media', { kind, ...params })
}

// Render a short loop once per selection. All clients play the same score from the room clock.
function score(ctx: AudioContext, track: string) {
  const day = track === 'cafe'
  const beat = day ? 0.36 : 0.5
  const chords = day
    ? [
        [53, 57, 60, 64],
        [52, 55, 59, 62],
        [50, 53, 57, 60],
        [48, 52, 55, 59],
      ]
    : [
        [45, 52, 57, 60],
        [41, 48, 55, 57],
        [48, 55, 59, 64],
        [43, 50, 57, 62],
      ]
  const rate = 22050
  const buffer = ctx.createBuffer(1, Math.round(rate * beat * 32), rate)
  const out = buffer.getChannelData(0)
  function key(note: number, start: number, gain: number, length: number) {
    const w = (2 * Math.PI * 440 * 2 ** ((note - 69) / 12)) / rate
    const samples = Math.floor(rate * beat * length)
    for (let i = 0; i < samples; i++) {
      const fade = Math.min(1, i / 700, (samples - i) / 850) * Math.exp((-i * 3) / samples)
      out[(Math.round(start * rate * beat) + i) % out.length] +=
        gain * fade * (Math.sin(w * i) + 0.14 * Math.sin(2 * w * i))
    }
  }
  chords.forEach((chord, b) => {
    key(chord[0] - 12, b * 8, 0.24, 8)
    chord.forEach((n, i) => key(n, 8 * b + i * 0.08, 0.08, 7))
    ;(day ? [1, 3, 2, 1, 0, 2, 1, 3] : [2, 1, 3, 1, 0, 3, 1, 2]).forEach((degree, i) =>
      key(chord[degree] + 12, 8 * b + i, 0.12, 3),
    )
  })
  return buffer
}
export function MediaButton({ open }: { open: () => void }) {
  const playing = useRoom((s) => !!s.media?.playing)
  return (
    <Button
      variant="outline"
      className="media-open"
      aria-label={t('Musique et vidéo')}
      title={t('Musique et vidéo')}
      data-live={playing}
      onClick={open}
    >
      <Music2 />
    </Button>
  )
}
export function MediaCenter({
  setVideo,
  owner,
  screen,
  controls,
  toggle,
}: {
  setVideo: (el?: HTMLVideoElement) => void
  owner: boolean
  screen: boolean
  controls: boolean
  toggle: (v: boolean) => void
}) {
  const state = useRoom((s) => s.media)
  const seat = useRoom((s) => s.view?.seat ?? -1)
  const seated = useRoom((s) => onSofa(s.positions?.[seat]))
  const gain = useRoom((s) => televisionGain(s.positions?.[seat]))
  const [url, typeUrl] = useState('')
  const [title, setTitle] = useState('')
  const queue = useRoom((s) => s.mediaQueue) ?? []
  const queued = !!state || !!queue.length
  const accepts = (mime: string) =>
    formats.includes(mime) && ((screen && owner) || !mime.startsWith('video'))
  const consentKey = state?.kind === 'youtube' ? 'youtube' : state?.id
  const report = (id: string, duration: number) => media('duration', { id, duration })

  const [watch, focus] = useState(false)
  const link = state?.kind === 'link' || state?.kind === 'youtube'
  const isVideo = state?.kind === 'video'
  const showing = screen && (isVideo || link)
  const [muted, mute] = useState(true),
    [volume, level] = useState(0.45),
    [error, fail] = useState('')
  const video = useRef<HTMLVideoElement>(null)
  const audio = useRef<
    | {
        ctx: AudioContext
        gain: GainNode
        track?: string
        buffer?: AudioBuffer
        loop?: AudioBufferSourceNode
        offset?: number
      }
    | undefined
  >(undefined)
  useEffect(
    () => () => {
      void audio.current?.ctx.close()
      audio.current = undefined
    },
    [],
  )
  function listen() {
    if (muted) {
      if (!audio.current) {
        const ctx = new AudioContext()
        const gain = ctx.createGain()
        gain.gain.value = volume
        gain.connect(ctx.destination)
        audio.current = { ctx, gain }
      }
      void audio.current.ctx.resume()
      if (video.current && state?.playing) {
        video.current.muted = false
        void video.current.play().catch(() => mute(true))
      }
    }
    mute(!muted)
  }
  useEffect(() => {
    const a = audio.current
    if (a) {
      a.gain.gain.value = volume
      if (muted || state?.kind !== 'music' || !state.playing) {
        a.loop?.stop()
        a.loop = undefined
      } else {
        const changed = a.track !== state.source
        if (changed || !a.buffer) {
          a.buffer = score(a.ctx, state.source)
          a.track = state.source
        }
        const offset = elapsed(state) - a.ctx.currentTime
        if (changed || !a.loop || Math.abs(offset - a.offset!) > 0.35) {
          a.loop?.stop()
          a.loop = a.ctx.createBufferSource()
          a.loop.buffer = a.buffer
          a.loop.loop = true
          a.loop.connect(a.gain)
          a.loop.start(0, elapsed(state) % a.buffer.duration)
          a.offset = offset
        }
      }
    }
    const element = video.current
    if (!state || !element) return
    const current = state
    function sync() {
      if (!element) return
      const target = Number.isFinite(element.duration)
        ? elapsed(current) % element.duration
        : elapsed(current)
      if (
        Number.isFinite(target) &&
        Math.abs(element.currentTime - target) > (current.playing ? 0.65 : 0.04)
      )
        element.currentTime = target
      // Distance changes adjust volume without seeking or restarting playback.
      if (!current.playing) element.pause()
      else if (element.paused)
        void element.play().catch((e) => {
          if (e.name === 'NotAllowedError') mute(true)
        })
    }
    if (element.readyState) sync()
    else element.addEventListener('loadedmetadata', sync)
    return () => element.removeEventListener('loadedmetadata', sync)
  }, [state, muted, volume])
  useEffect(() => {
    if (!seated || !showing) {
      focus(false)
      if (video.current && document.fullscreenElement === video.current)
        void document.exitFullscreen().catch(() => {})
    }
  }, [seated, showing])
  useEffect(() => {
    focus(false)
    setVideo(undefined)
  }, [consentKey, setVideo])
  useEffect(() => {
    const el = video.current
    if (!owner || !el || !state) return
    const send = () => {
      if (Number.isFinite(el.duration) && el.duration > 0) report(state.id, el.duration)
    }
    send()
    el.addEventListener('durationchange', send)
    return () => el.removeEventListener('durationchange', send)
  }, [owner, state?.id])
  useEffect(() => () => setVideo(undefined), [setVideo])
  useEffect(() => {
    if (video.current) video.current.volume = volume * (isVideo ? gain : 1)
  }, [volume, isVideo, gain, state?.source])
  const sit = () => {
    const { room, positions } = useRoom.getState()
    room?.send('walk', sofaPlace(positions ?? {}, seat))
    toggle(false)
  }
  const open = () => {
    toggle(false)
    if (!seated) return sit()
    if (link && inDiscord) requestCompanion('tv')
    else focus(true)
  }
  const label = seated
    ? link && inDiscord
      ? 'Regarder dans le navigateur'
      : 'Regarder la projection'
    : 'Aller au canapé'
  const big = watch && seated && showing
  const expand = () => {
    const v = video.current
    if (v?.requestFullscreen) void v.requestFullscreen().catch(() => toggle(true))
  }
  return (
    <>
      {showing && seated && !controls && !big && (
        <button className="cinema-join" onClick={open}>
          <Play />
          {label}
        </button>
      )}
      {big && link && state && (
        <Modal title="Projection du salon" close={() => focus(false)}>
          <div className="cinema-player">
            <ConsentPlayer state={state} key={consentKey} report={owner ? report : undefined} />
          </div>
        </Modal>
      )}
      {state && (isVideo || state.kind === 'audio') && (
        <div className={big ? 'cinema-enlarged' : 'cinema-away'}>
          {big && (
            <div className="cinema-actions">
              <Button onClick={listen}>{muted ? 'Activer le son' : 'Couper le son'}</Button>
              {document.fullscreenEnabled && <Button onClick={expand}>Plein écran</Button>}
              <Button onClick={() => focus(false)}>Retour au salon</Button>
            </div>
          )}
          <video
            ref={video}
            key={state.id}
            muted={muted || (isVideo && gain === 0)}
            playsInline
            loop
            preload="auto"
            src={mediaUrl(state.source)}
            className="wall-screen"
            hidden={!isVideo || !screen}
            onClick={() => focus(false)}
            onError={() => fail(t('Lecture impossible dans ce navigateur.'))}
            onLoadedMetadata={(e) => {
              fail('')
              if (isVideo) setVideo(e.currentTarget)
            }}
          />
        </div>
      )}
      {controls &&
        createPortal(
          <Modal title={t('Musique et vidéo')} close={() => toggle(false)}>
            <div className="media-panel">
              <section>
                <Music2 />
                <div className="now-media">
                  <b>{state ? t(state.label) : t('Aucune diffusion')}</b>
                  {state && <small>Proposé par {state.by}</small>}
                </div>
                {state && <small>{t(state.playing ? 'En lecture' : 'En pause')}</small>}
              </section>
              {showing && (
                <div className="cinema-info">
                  <span>
                    {seated
                      ? 'Vous êtes sur le canapé.'
                      : link
                        ? 'Installez-vous sur le canapé pour regarder ensemble.'
                        : 'Approchez-vous pour entendre la télévision.'}
                  </span>
                  <Button variant="default" onClick={open}>
                    {label}
                  </Button>
                </div>
              )}
              {!link && (
                <div className="row">
                  <Button variant="outline" onClick={listen}>
                    {muted ? <VolumeX /> : <Volume2 />}
                    {t(muted ? 'Activer le son' : 'Couper le son')}
                  </Button>
                  <input
                    type="range"
                    aria-label={t('Volume personnel')}
                    value={volume}
                    min={0}
                    max={1}
                    step={0.01}
                    onChange={(e) => level(+e.target.value)}
                  />
                  {screen && seated && isVideo && document.fullscreenEnabled && (
                    <Button
                      variant="outline"
                      title={t('Plein écran')}
                      aria-label={t('Plein écran')}
                      onClick={expand}
                    >
                      <Maximize2 />
                    </Button>
                  )}
                </div>
              )}
              {owner && state && (
                <div className="row">
                  <Button variant="default" onClick={() => media(state.playing ? 'pause' : 'play')}>
                    {state.playing ? <Pause /> : <Play />}
                    {t(state.playing ? 'Pause' : 'Reprendre')}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => media('seek', { time: (elapsed(state) + 10) % 86400 })}
                  >
                    <SkipForward />
                    +10 s
                  </Button>
                  <Button variant="outline" onClick={() => media('stop')}>
                    <Square />
                    {t('Arrêter')}
                  </Button>
                </div>
              )}
              <div className="salon-queue">
                <div className="queue-heading">
                  <ListMusic aria-hidden="true" />
                  <strong aria-live="polite">
                    File d’attente · {queue.length}/{queueLimit}
                  </strong>
                  {owner && queue.length > 0 && (
                    <Button
                      variant="outline"
                      onClick={() => media('next', { current: state?.id ?? null })}
                    >
                      <SkipForward />
                      {state ? 'Suivant' : 'Lancer'}
                    </Button>
                  )}
                </div>
                {queue.length > 0 ? (
                  <ol aria-label="Propositions du salon">
                    {queue.map((item, i) => (
                      <li key={item.id}>
                        <span>{i + 1}</span>
                        {item.kind === 'audio' || item.kind === 'music' ? <Music2 /> : <Film />}
                        <div>
                          <b>{t(item.label)}</b>
                          <small>
                            {item.kind === 'youtube' ? 'YouTube · ' : ''}
                            {item.by}
                          </small>
                        </div>
                        {owner && (
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Retirer de la file"
                            aria-label={'Retirer ' + item.label + ' de la file'}
                            onClick={() => media('remove', { id: item.id })}
                          >
                            <Trash2 />
                          </Button>
                        )}
                      </li>
                    ))}
                  </ol>
                ) : (
                  <small>
                    {state
                      ? 'Ajoutez le prochain titre.'
                      : 'Le premier titre démarre dès son ajout.'}
                  </small>
                )}
                {queue.length > 0 && (
                  <small>
                    {!state
                      ? 'La file est en attente du lancement par l’hôte.'
                      : link
                        ? 'Pour enchaîner automatiquement, l’hôte doit ouvrir le lecteur.'
                        : 'Lecture dans l’ordre des ajouts.'}{' '}
                    Seul l’hôte peut retirer un titre.
                  </small>
                )}
              </div>
              {screen && (
                <form
                  className="projection-link"
                  onSubmit={(e) => {
                    e.preventDefault()
                    const input = url.trim()
                    const parsed = parseScreenLink(input)
                    if (!parsed || (!owner && parsed.kind !== 'youtube'))
                      return fail(
                        owner
                          ? 'Utilisez un lien YouTube ou un lien HTTPS direct vers un fichier MP4 ou WebM.'
                          : 'Utilisez un lien YouTube ou YouTube Music.',
                      )
                    media('link', { url: input, title: title.trim() })
                    setTitle('')
                    typeUrl('')
                    fail('')
                  }}
                >
                  <label htmlFor="film-url">Proposer une vidéo ou de la musique</label>
                  <div className="row">
                    <input
                      id="film-url"
                      aria-label="Lien vidéo"
                      placeholder={
                        owner ? 'YouTube ou lien HTTPS MP4 / WebM' : 'YouTube ou YouTube Music'
                      }
                      type="url"
                      required
                      maxLength={1600}
                      value={url}
                      onChange={(e) => typeUrl(e.target.value)}
                    />
                    <button className="btn btn-primary btn-text" type="submit">
                      {queued ? 'Ajouter' : 'Projeter'}
                    </button>
                  </div>
                  {parseScreenLink(url)?.kind === 'youtube' && (
                    <input
                      type="text"
                      aria-label="Titre de la proposition"
                      placeholder="Titre de la vidéo ou du morceau (facultatif)"
                      maxLength={80}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                    />
                  )}
                  <small>
                    Le lien est partagé avec le salon. Choisissez une vidéo publique qui autorise la
                    lecture intégrée.
                    {inDiscord && ' Sur Discord, les liens se regardent dans le navigateur.'}
                  </small>
                </form>
              )}
              <b>{t('Ambiances musicales')}</b>
              <div className="row">
                {['cafe', 'dusk'].map((track, i) => (
                  <Button
                    variant="outline"
                    key={track}
                    aria-pressed={state?.source === track}
                    onClick={() => {
                      if (muted && !queued) listen()
                      media('track', { track })
                      fail('')
                    }}
                  >
                    {queued ? <Plus /> : <Play />}
                    {t(i ? 'Clair de lune' : 'Café velours')}
                  </Button>
                ))}
              </div>
              <label className="upload-media">
                <Upload />
                {owner && screen ? t('Partager un fichier') : 'Proposer un fichier audio'}
                <small>{screen && owner ? 'MP4 · WebM · ' : ''}MP3 · OGG · M4A · 32 Mo max</small>
                <input
                  type="file"
                  accept={formats.filter(accepts).join(',')}
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    e.target.value = ''
                    if (!file) return
                    if (file.size > 33554432 || !file.size || !accepts(file.type))
                      return fail(t('Vérifiez le format et la taille du fichier.'))
                    fail('')
                    uploadMedia(file)
                  }}
                />
              </label>
              <small>
                Le fichier et son nom sont partagés avec le salon. Le fichier est supprimé à la fin
                de sa diffusion ou lors de son retrait.
              </small>
              {queue.length >= queueLimit && (
                <p role="alert">La file est pleine. Attendez qu’une place se libère.</p>
              )}
              {error && <p role="alert">{error}</p>}
            </div>
          </Modal>,
          document.body,
        )}
    </>
  )
}
