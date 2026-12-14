import { translate } from './i18n'
import { useEffect, useRef, useState } from 'react'
import type { NowPlaying } from '@tableverse/networking'
import { Button } from './controls'

const elapsed = (m: NowPlaying) => m.time + (m.playing ? (performance.now() - m.updated) / 1000 : 0)
type ProjectionProps = { state: NowPlaying; report?: (id: string, duration: number) => void }
export function Projection({ state, report }: ProjectionProps) {
  const reported = useRef(0)
  function duration(seconds: number) {
    if (!report || !Number.isFinite(seconds) || seconds <= 0 || seconds === reported.current) return
    reported.current = seconds
    report(state.id, seconds)
  }
  const frame = useRef<HTMLIFrameElement>(null)
  const direct = useRef<HTMLVideoElement>(null)
  const [error, fail] = useState(false)
  useEffect(() => {
    const tick = () => {
      const time = elapsed(state)
      if (frame.current)
        frame.current.contentWindow?.postMessage(
          { id: state.source, time, playing: state.playing },
          location.origin,
        )
      const video = direct.current
      if (!video || !video.readyState) return
      duration(video.duration)
      if (Math.abs(video.currentTime - time) > (state.playing ? 1.5 : 0.35))
        video.currentTime = time
      if (!state.playing) video.pause()
      else if (video.paused && !video.ended) void video.play().catch(() => {})
    }
    const ready = (e: MessageEvent) => {
      if (
        e.origin !== location.origin ||
        !frame.current ||
        e.source !== frame.current.contentWindow
      )
        return
      if (e.data?.connected === state.source) tick()
      if (e.data?.id === state.source) duration(e.data.duration)
    }
    window.addEventListener('message', ready)
    const timer = setInterval(tick, 2500)
    tick()
    return () => {
      window.removeEventListener('message', ready)
      clearInterval(timer)
    }
  }, [state])
  if (state.kind === 'youtube')
    return (
      <iframe
        className="projection-image"
        title={translate('Projection YouTube')}
        ref={frame}
        src={'/cinema.html#' + state.source}
        allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
        allowFullScreen
      />
    )
  if (state.kind !== 'link') return null
  return error ? (
    <p role="alert">
      {translate('Cette vidéo ne peut pas être lue. Vérifiez son lien ou partagez le fichier.')}
    </p>
  ) : (
    <video
      className="projection-image"
      ref={direct}
      src={state.source}
      playsInline
      autoPlay
      muted
      controls
      onError={() => fail(true)}
    />
  )
}

export function ConsentPlayer({ state, report }: ProjectionProps) {
  const [watch, start] = useState(false)
  return watch ? (
    <Projection key={state.id} state={state} report={report} />
  ) : (
    <>
      <p>
        {translate('Le lecteur se connectera à')}{' '}
        <strong>{state.kind === 'youtube' ? 'YouTube' : state.label}</strong>
        {translate('. Utilisez les commandes de la vidéo pour activer le son.')}
      </p>
      <Button variant="default" onClick={() => start(true)}>
        {translate('Regarder la projection')}
      </Button>
    </>
  )
}
