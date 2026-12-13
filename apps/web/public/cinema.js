// This document is loaded only after a viewer chooses to watch YouTube.
// Keep the official player API off all account and game screens.
const id = location.hash.slice(1)
let player,
  last,
  ready = false
function unavailable() {
  document.body.replaceChildren()
  const p = document.createElement('p')
  p.textContent =
    'Lecture indisponible. Vérifiez votre connexion ou choisissez une vidéo qui autorise la lecture intégrée.'
  document.body.append(p)
}
function sync() {
  if (!ready || !last) return
  const duration = player.getDuration()
  if (Number.isFinite(duration) && duration > 0)
    parent.postMessage({ id, duration }, location.origin)
  const target = last.time + (last.playing ? (performance.now() - last.received) / 1000 : 0)
  if (duration > 0 && target >= duration) {
    player.pauseVideo()
    return
  }
  const playing = player.getPlayerState()
  if (Math.abs(player.getCurrentTime() - target) > (last.playing ? 2 : 0.4))
    player.seekTo(target, true)
  if (!last.playing) player.pauseVideo()
  else if (playing !== 1 && playing !== 3) player.playVideo()
}
if (/^[a-zA-Z0-9_-]{11}$/.test(id) && window !== parent) {
  addEventListener('message', (e) => {
    if (
      e.source !== parent ||
      e.origin !== location.origin ||
      e.data?.id !== id ||
      !Number.isFinite(e.data.time)
    )
      return
    last = { ...e.data, received: performance.now() }
    sync()
  })
  window.onYouTubeIframeAPIReady = () => {
    player = new YT.Player('player', {
      width: '100%',
      height: '100%',
      videoId: id,
      host: 'https://www.youtube-nocookie.com',
      playerVars: { playsinline: 1, controls: 1, origin: location.origin },
      events: {
        onReady: () => {
          ready = true
          player.mute()
          sync()
        },
        onError: () => {
          ready = false
          unavailable()
        },
      },
    })
  }
  parent.postMessage({ connected: id }, location.origin)
  const api = document.createElement('script')
  api.src = 'https://www.youtube.com/iframe_api'
  api.onerror = unavailable
  document.head.append(api)
} else unavailable()
