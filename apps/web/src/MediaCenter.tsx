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
  Tv,
  TvMinimal,
  SkipForward,
  ListMusic,
  Trash2,
  Plus,
  Film,
} from 'lucide-react'
import { onSofa, sofaPlace, televisionGain } from '@tableverse/game-schema'
import { inDiscord } from './DiscordActivity'
import { ScreenTools, type ScreenBox } from './ScreenTools'
import { Projection } from './Projection'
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
  atTable,
  setPanel,
  owner,
  screen,
  controls,
  toggle,
}: {
  atTable: boolean
  setPanel: (el: HTMLDivElement | null) => void
  owner: boolean
  screen: boolean
  controls: boolean
  toggle: (v: boolean) => void
}) {
  const state = useRoom((s) => s.media)
  const seat = useRoom((s) => s.view?.hall?.slots[s.view.seat] ?? s.view?.seat ?? -1)
  const offset = useRoom((s) => (s.view?.hall?.decor ?? s.view?.salon?.decor)?.display?.x ?? 0)
  const seated = useRoom((s) => !atTable && onSofa(s.positions?.[seat], offset))
  const gain = useRoom((s) => televisionGain(s.positions?.[seat], offset))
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
  const [box, changeBox] = useState<ScreenBox>()
  const [picture, display] = useState(true)
  const [nearby, attenuate] = useState(false)
  const [consent, accept] = useState<string>()
  const allowed = !!consent && consent === consentKey && !inDiscord && showing
  const direct = allowed && state?.kind === 'link'
  const youtube = allowed && state?.kind === 'youtube'
  const native = isVideo || direct
  const factor = native && nearby && !atTable ? gain : 1
  useEffect(() => {
    if (atTable) focus(false)
  }, [atTable])
  const [muted, mute] = useState(true),
    [volume, level] = useState(0.45),
    [error, fail] = useState('')
  const video = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    fail('')
  }, [state?.id])
  useEffect(() => {
    if (!showing || consent !== consentKey) accept(undefined)
  }, [consent, consentKey, showing])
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
        video.current.muted = factor === 0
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
      const target =
        !direct && Number.isFinite(element.duration)
          ? elapsed(current) % element.duration
          : elapsed(current)
      if (
        // A recorded WebM can initially have no index or known duration.
        // Seeking past its buffered data would leave it on its first frame.
        Number.isFinite(element.duration) &&
        Number.isFinite(target) &&
        Math.abs(element.currentTime - target) > (current.playing ? 0.65 : 0.04)
      )
        element.currentTime = target
      // Distance changes adjust volume without seeking or restarting playback.
      if (!current.playing || (direct && element.ended && target >= element.duration))
        element.pause()
      else if (element.paused)
        void element.play().catch((e) => {
          if (e.name === 'NotAllowedError') mute(true)
        })
    }
    if (element.readyState) sync()
    else element.addEventListener('loadedmetadata', sync)
    return () => element.removeEventListener('loadedmetadata', sync)
  }, [state, muted, volume, direct])
  useEffect(() => {
    if (!seated || !showing) {
      focus(false)
      if (video.current && document.fullscreenElement === video.current)
        void document.exitFullscreen().catch(() => {})
    }
  }, [seated, showing])
  useEffect(() => {
    focus(false)
  }, [consentKey])
  useEffect(() => {
    const el = video.current
    if (!owner || !el || !state) return
    const send = () => {
      if (Number.isFinite(el.duration) && el.duration > 0) report(state.id, el.duration)
    }
    send()
    el.addEventListener('durationchange', send)
    return () => el.removeEventListener('durationchange', send)
  }, [owner, state?.id, direct])
  useEffect(() => {
    if (video.current) video.current.volume = volume * factor
  }, [volume, factor, direct, state?.id])
  const sit = () => {
    const { room, positions } = useRoom.getState()
    room?.send('walk', sofaPlace(positions ?? {}, seat, offset))
    toggle(false)
  }
  const external = link && inDiscord
  const startLink = () => {
    if (inDiscord) requestCompanion('tv')
    else {
      accept(consentKey)
      display(true)
    }
    toggle(false)
  }
  const open = () => {
    if (!seated) return sit()
    if (link && !allowed) return toggle(true)
    toggle(false)
    display(true)
    focus(true)
  }
  const big = watch && seated && showing && (isVideo || allowed)
  const label = seated ? t('Agrandir la vidéo') : t('Aller au canapé')
  const adjustable = !atTable && !big && showing && (youtube || (native && picture))
  const floating = adjustable && box
  const expand = () => {
    const v = video.current
    if (v?.requestFullscreen) void v.requestFullscreen().catch(() => toggle(true))
  }
  return (
    <>
      {!atTable && showing && native && !picture && !controls && !big && (
        <button className="cinema-join" onClick={() => display(true)}>
          <TvMinimal /> {t('Afficher l’image')}
        </button>
      )}
      {showing && seated && !controls && !big && (!native || picture) && (
        <button className="cinema-join" onClick={open}>
          <Maximize2 />
          {link && !allowed ? t('Options de la télé') : label}
        </button>
      )}
      {!atTable && showing && link && !allowed && !controls && !seated && (
        <div className="cinema-mounted tv-link" ref={setPanel}>
          <button className="tv-invite" onClick={() => toggle(true)}>
            <Play /> {state.kind === 'youtube' ? 'YouTube' : t('Vidéo')}
            {external && ' ↗'}
          </button>
        </div>
      )}
      {state && (native || youtube || state.kind === 'audio') && (
        <div
          ref={native ? setPanel : undefined}
          data-floating={!!floating}
          style={
            floating
              ? ({
                  '--screen-x': floating.left + 'px',
                  '--screen-y': floating.top + 'px',
                  '--screen-size': floating.width + 'px',
                } as React.CSSProperties)
              : undefined
          }
          className={
            big
              ? 'cinema-enlarged'
              : youtube
                ? 'cinema-youtube'
                : native && picture
                  ? 'cinema-mounted'
                  : 'cinema-away'
          }
        >
          {big && (
            <div className="cinema-actions">
              {native && (
                <Button onClick={listen}>{muted ? t('Activer le son') : t('Couper le son')}</Button>
              )}
              {native && document.fullscreenEnabled && (
                <Button onClick={expand}>{t('Plein écran')}</Button>
              )}
              <Button onClick={() => focus(false)}>{t('Retour au salon')}</Button>
            </div>
          )}
          {youtube ? (
            <Projection key={state.id} state={state} report={owner ? report : undefined} />
          ) : (
            <video
              ref={video}
              key={state.id}
              muted={muted || factor === 0}
              playsInline
              loop={!direct}
              preload="auto"
              src={direct ? state.source : mediaUrl(state.source)}
              className="wall-screen"
              data-picture={native && picture}
              hidden={!native || !screen}
              onClick={() => (big ? focus(false) : toggle(true))}
              onError={() => fail(t('Lecture impossible dans ce navigateur.'))}
              onLoadedMetadata={() => fail('')}
            />
          )}
          {adjustable && (
            <ScreenTools change={changeBox} hide={native ? () => display(false) : undefined} />
          )}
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
                  {state && (
                    <small>
                      {t('Proposé par')} {state.by}
                    </small>
                  )}
                </div>
                {state && <small>{t(state.playing ? 'En lecture' : 'En pause')}</small>}
              </section>
              {showing && (
                <div className="cinema-info">
                  <div className="tv-heading">
                    <Tv /> {t('Ma télé')} <small>{t('Réglages personnels')}</small>
                  </div>
                  {link && !allowed ? (
                    <>
                      <span>
                        {external
                          ? t(
                              'Discord ouvre les liens dans un onglet synchronisé. Vous pouvez vous déplacer librement.',
                            )
                          : t('Le lecteur se connectera à') +
                            ' ' +
                            (state.kind === 'youtube' ? 'YouTube' : state.label) +
                            ' pour afficher la vidéo dans le salon.'}
                      </span>
                      <Button variant="default" onClick={startLink}>
                        <Play />
                        {external ? t('Regarder dans le navigateur') : t('Afficher sur la télé')}
                      </Button>
                    </>
                  ) : youtube ? (
                    <>
                      <span>
                        {t(
                          'Activez le son dans le lecteur YouTube. Gardez le lecteur visible pour écouter.',
                        )}
                      </span>
                      <Button variant="outline" onClick={() => accept(undefined)}>
                        {t('Fermer YouTube pour moi')}
                      </Button>
                    </>
                  ) : (
                    <>
                      <div className="row">
                        <Button
                          variant="outline"
                          aria-pressed={picture}
                          onClick={() => display(!picture)}
                        >
                          <TvMinimal />
                          {picture ? t('Masquer l’image') : t('Afficher l’image')}
                        </Button>
                        <Button variant="outline" aria-pressed={!muted} onClick={listen}>
                          {muted ? <VolumeX /> : <Volume2 />}
                          {t(muted ? 'Activer le son' : 'Couper le son')}
                        </Button>
                      </div>
                      <label className="tv-level">
                        {t('Volume')}
                        <input
                          type="range"
                          aria-label={t('Volume personnel')}
                          value={volume}
                          min={0}
                          max={1}
                          step={0.01}
                          onChange={(e) => level(+e.target.value)}
                        />
                        <output>{Math.round(volume * factor * 100)} %</output>
                      </label>
                      {!atTable && (
                        <>
                          <label className="tv-near">
                            <input
                              type="checkbox"
                              checked={nearby}
                              onChange={(e) => attenuate(e.target.checked)}
                            />
                            {t('Baisser le son avec la distance')}
                          </label>
                          <small>
                            {nearby
                              ? gain === 0
                                ? t('Hors de portée de la télé.')
                                : t('Le son suit votre position.')
                              : t('Volume constant dans tout le salon.')}
                          </small>
                        </>
                      )}
                      {direct && (
                        <Button variant="outline" onClick={() => accept(undefined)}>
                          {t('Fermer ce lien pour moi')}
                        </Button>
                      )}
                    </>
                  )}
                  {!atTable && !external && (!seated || !link || allowed) && (
                    <div className="row">
                      <Button variant="outline" onClick={open}>
                        <Maximize2 />
                        {label}
                      </Button>
                      {!seated && <small>{t('Pour agrandir la vidéo')}</small>}
                    </div>
                  )}
                </div>
              )}
              {!showing && !link && (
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
                    {t('File d’attente ·')} {queue.length}/{queueLimit}
                  </strong>
                  {owner && queue.length > 0 && (
                    <Button
                      variant="outline"
                      onClick={() => media('next', { current: state?.id ?? null })}
                    >
                      <SkipForward />
                      {state ? t('Suivant') : t('Lancer')}
                    </Button>
                  )}
                </div>
                {queue.length > 0 ? (
                  <ol aria-label={t('Propositions du salon')}>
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
                            title={t('Retirer de la file')}
                            aria-label={t('Retirer') + ' ' + item.label + ' de la file'}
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
                      ? t('Ajoutez le prochain titre.')
                      : t('Le premier titre démarre dès son ajout.')}
                  </small>
                )}
                {queue.length > 0 && (
                  <small>
                    {!state
                      ? t('La file est en attente du lancement par l’hôte.')
                      : link
                        ? t('Pour enchaîner automatiquement, l’hôte doit ouvrir le lecteur.')
                        : t('Lecture dans l’ordre des ajouts.')}{' '}
                    {t('Seul l’hôte peut retirer un titre.')}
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
                  <label htmlFor="film-url">{t('Proposer une vidéo ou de la musique')}</label>
                  <div className="row">
                    <input
                      id="film-url"
                      aria-label={t('Lien vidéo')}
                      placeholder={
                        owner
                          ? t('YouTube ou lien HTTPS MP4 / WebM')
                          : t('YouTube ou YouTube Music')
                      }
                      type="url"
                      required
                      maxLength={1600}
                      value={url}
                      onChange={(e) => typeUrl(e.target.value)}
                    />
                    <button className="btn btn-primary btn-text" type="submit">
                      {queued ? t('Ajouter') : t('Projeter')}
                    </button>
                  </div>
                  {parseScreenLink(url)?.kind === 'youtube' && (
                    <input
                      type="text"
                      aria-label={t('Titre de la proposition')}
                      placeholder={t('Titre de la vidéo ou du morceau (facultatif)')}
                      maxLength={80}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                    />
                  )}
                  <small>
                    {t(
                      'Le lien est partagé avec le salon. Choisissez une vidéo publique qui autorise la lecture intégrée.',
                    )}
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
                {owner && screen ? t('Partager un fichier') : t('Proposer un fichier audio')}
                <small>
                  {screen && owner ? 'MP4 · WebM · ' : ''}
                  {t('MP3 · OGG · M4A · 32 Mo max')}
                </small>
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
                {t(
                  'Le fichier et son nom sont partagés avec le salon. Le fichier est supprimé à la fin de sa diffusion ou lors de son retrait.',
                )}
              </small>
              {queue.length >= queueLimit && (
                <p role="alert">{t('La file est pleine. Attendez qu’une place se libère.')}</p>
              )}
              {error && <p role="alert">{error}</p>}
            </div>
          </Modal>,
          document.body,
        )}
    </>
  )
}
