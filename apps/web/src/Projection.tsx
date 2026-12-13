import { useEffect, useRef, useState } from 'react'
import type { NowPlaying } from '@tableverse/networking'
import { Button } from './controls'

const elapsed = (m: NowPlaying) => m.time + (m.playing ? (performance.now() - m.updated) / 1000 : 0)
export function Projection({ state }: { state: NowPlaying }) {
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
      if (Math.abs(video.currentTime - time) > (state.playing ? 1.5 : 0.35))
        video.currentTime = time
      if (!state.playing) video.pause()
      else if (video.paused && !video.ended) void video.play().catch(() => {})
    }
    const ready = (e: MessageEvent) => {
      if (
        e.origin === location.origin &&
        e.source === frame.current?.contentWindow &&
        e.data?.connected === state.source
      )
        tick()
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
        title="Projection YouTube"
        ref={frame}
        src={'/cinema.html#' + state.source}
        allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
        allowFullScreen
      />
    )
  if (state.kind !== 'link') return null
  return error ? (
    <p role="alert">Cette vidéo ne peut pas être lue. Vérifiez son lien ou partagez le fichier.</p>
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

export function ConsentPlayer({ state }: { state: NowPlaying }) {
  const [watch, start] = useState(false)
  return watch ? (
    <Projection state={state} />
  ) : (
    <>
      <p>
        Le lecteur se connectera à <strong>{state.label}</strong>. Utilisez les commandes de la
        vidéo pour activer le son.
      </p>
      <Button variant="default" onClick={() => start(true)}>
        Regarder la projection
      </Button>
    </>
  )
}
