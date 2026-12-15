// Trackpads send a modified wheel in Chromium and a cumulative gesture scale
// in Safari. Own these browser shortcuts only while a board camera is mounted.
export function bindBoardZoom(
  canvas: HTMLCanvasElement,
  zoom: (factor: number, at?: { x: number; y: number }) => void,
  reset: () => void,
) {
  const win = canvas.ownerDocument.defaultView!
  const controller = new AbortController()
  const options = { capture: true, passive: false, signal: controller.signal }
  let scale = 0
  let fingers = 0
  const blocked = () =>
    !!canvas.ownerDocument.querySelector('dialog[open], [role="dialog"], .shade')
  function wheel(e: WheelEvent) {
    if (!e.ctrlKey && !e.metaKey) return
    e.preventDefault()
    // Do not also let OrbitControls apply its own pinch multiplier.
    e.stopPropagation()
    if (scale || blocked() || !e.deltaY) return
    const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 100 : 1)
    zoom(Math.exp(-Math.max(-0.38, Math.min(0.38, delta * 0.009))), { x: e.clientX, y: e.clientY })
  }
  function key(e: KeyboardEvent) {
    if (e.altKey || e.defaultPrevented) return
    const modified = e.ctrlKey || e.metaKey
    const plus =
      e.key === '+' || e.key === '=' || e.code === 'NumpadAdd' || (modified && e.code === 'Equal')
    const minus = e.key === '-' || e.code === 'NumpadSubtract' || (modified && e.code === 'Minus')
    const zero = e.key === '0' || (modified && (e.code === 'Digit0' || e.code === 'Numpad0'))
    if (!plus && !minus && !zero) return
    // Keep the browser's own reset available to anyone arriving already zoomed in.
    if (modified && !zero) e.preventDefault()
    if (
      blocked() ||
      (e.target instanceof Element && e.target.closest('input,select,textarea,[contenteditable]'))
    )
      return
    if (!modified) e.preventDefault()
    if (zero) reset()
    else zoom(plus ? 1.22 : 1 / 1.22)
  }
  function touch(e: TouchEvent) {
    fingers = e.touches.length
    // Pointer handlers on the board own two-finger gestures. Leave normal
    // single-finger panel scrolling and native selection alone.
    if (fingers >= 2 && e.cancelable) e.preventDefault()
  }
  function gesture(e: Event) {
    e.preventDefault()
    const next = (e as Event & { scale: number }).scale
    if (e.type === 'gestureend') {
      scale = 0
      return
    }
    if (!Number.isFinite(next) || next <= 0) return
    if (e.type === 'gesturechange' && scale && !fingers && !blocked()) zoom(next / scale)
    scale = next
  }
  win.addEventListener('wheel', wheel, options)
  win.addEventListener('keydown', key, options)
  for (const type of ['gesturestart', 'gesturechange', 'gestureend'])
    win.addEventListener(type, gesture, options)
  for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel'] as const)
    win.addEventListener(type, touch, options)
  win.addEventListener(
    'blur',
    () => {
      scale = 0
      fingers = 0
    },
    options,
  )
  canvas.dataset.boardZoom = 'true'
  return () => {
    controller.abort()
    delete canvas.dataset.boardZoom
  }
}
