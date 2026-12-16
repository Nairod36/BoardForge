import { useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { EyeOff, Minimize2, Move, RotateCcw, Scaling } from 'lucide-react'
import { translate as t } from './i18n'

export type ScreenBox = { left: number; top: number; width: number }
type Mode = 'move' | 'size'

export function ScreenTools({
  change,
  hide,
}: {
  change: (box?: ScreenBox) => void
  hide?: () => void
}) {
  const drag = useRef<{ id: number; x: number; y: number; box: ScreenBox } | null>(null)
  // Read the projected wall position only when detaching. The renderer keeps
  // updating its own coordinates so reset always follows the current camera.
  function position(button: HTMLElement) {
    const screen = button.closest('.cinema-mounted, .cinema-youtube')!
    const rect = screen.getBoundingClientRect()
    const parent = screen.parentElement!.getBoundingClientRect()
    return { left: rect.left - parent.left, top: rect.top - parent.top, width: rect.width }
  }
  function adjust(mode: Mode, base: ScreenBox, dx: number, dy: number) {
    if (mode === 'move') change({ ...base, left: base.left + dx, top: base.top + dy })
    else
      change({ ...base, width: base.width + (Math.abs(dx) >= Math.abs(dy) ? dx : (dy * 16) / 9) })
  }
  function handle(mode: Mode) {
    return {
      onPointerDown(e: PointerEvent<HTMLButtonElement>) {
        if (e.button !== 0 || drag.current) return
        e.currentTarget.setPointerCapture(e.pointerId)
        drag.current = {
          id: e.pointerId,
          x: e.clientX,
          y: e.clientY,
          box: position(e.currentTarget),
        }
      },
      onPointerMove(e: PointerEvent<HTMLButtonElement>) {
        const start = drag.current
        if (start?.id === e.pointerId)
          adjust(mode, start.box, e.clientX - start.x, e.clientY - start.y)
      },
      onLostPointerCapture() {
        drag.current = null
      },
      onKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
        const dx = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft')
        const dy = Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp')
        if (!dx && !dy) return
        e.preventDefault()
        adjust(mode, position(e.currentTarget), dx * 16, dy * 16)
      },
    }
  }
  const move = t('Déplacer l’écran')
  const size = t('Redimensionner l’écran')
  const reset = t('Réinitialiser l’écran')
  const reduce = hide ? t('Masquer l’image') : t('Réduire le lecteur')
  return (
    <div className="screen-tools">
      <button type="button" title={move} aria-label={move} {...handle('move')}>
        <Move />
      </button>
      <button type="button" title={reset} aria-label={reset} onClick={() => change()}>
        <RotateCcw />
      </button>
      <button
        type="button"
        title={reduce}
        aria-label={reduce}
        onClick={hide ?? (() => change({ left: 6, top: 6, width: 240 }))}
      >
        {hide ? <EyeOff /> : <Minimize2 />}
      </button>
      <button type="button" title={size} aria-label={size} {...handle('size')}>
        <Scaling />
      </button>
    </div>
  )
}
