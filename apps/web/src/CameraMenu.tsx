import { translate } from './i18n'
import { useEffect, useRef, useState } from 'react'
import {
  Armchair,
  Box,
  Camera,
  ChevronDown,
  Focus,
  Grid3X3,
  Layers3,
  Minus,
  Plus,
  RotateCcw,
  RotateCw,
  Scan,
  ScanSearch,
  UsersRound,
  ZoomIn,
  ZoomOut,
  X,
} from 'lucide-react'
import { preset, clampLens, zoomAt, type Play, type Shot } from '@tableverse/renderer'
import { Icon } from './controls'
import './cameraMenu.css'
const shots = [
  ['table', 'Joueurs', UsersRound],
  ['close', 'Plateau', ScanSearch],
  ['top', 'Dessus', Grid3X3],
  ['iso', 'Isométrique', Layers3],
  ['mini', 'Figurines', Box],
] as const
export function CameraMenu({ play }: { play: Play }) {
  const { lens, steer } = play
  const [open, toggle] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const pick = (mode: Shot) => {
    steer(() => preset(mode))
    toggle(false)
  }
  const full = () => {
    steer((l) => ({ ...l, overview: !l.overview, aim: false }))
    toggle(false)
  }
  const rotate = (by: number) => steer((l) => ({ ...l, yaw: l.yaw + by, overview: false }))
  const zoom = (by: number) => steer((l) => zoomAt({ ...l, overview: false }, by))
  const reset = () => steer((l) => preset(l.mode))
  const aim = () => {
    steer((l) => ({ ...l, aim: !l.aim, overview: false }))
    toggle(false)
  }
  useEffect(() => {
    const close = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) toggle(false)
    }
    const key = (e: KeyboardEvent) => {
      if (
        e.defaultPrevented ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        document.querySelector('[role="dialog"]') ||
        (e.target instanceof HTMLElement &&
          e.target.closest('input,textarea,select,[contenteditable]'))
      )
        return
      const n = Number(e.key)
      if (e.key === 'Escape') {
        toggle(false)
        steer((l) => (l.aim || l.overview ? { ...l, aim: false, overview: false } : l))
      } else if (n >= 1 && n <= 5) pick(shots[n - 1][0])
      else if (e.key === '6') {
        if (!e.repeat) full()
      } else if (e.key === '0') reset()
      else if (e.key === '+' || e.key === '=') zoom(1.22)
      else if (e.key === '-') zoom(1 / 1.22)
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight')
        rotate(e.key === 'ArrowLeft' ? -15 : 15)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', key)
    window.addEventListener('pointerdown', close)
    return () => {
      window.removeEventListener('keydown', key)
      window.removeEventListener('pointerdown', close)
    }
  }, [steer])
  const close = lens.mode === 'close' && !lens.overview
  const changed =
    !lens.overview &&
    (lens.x !== 0 ||
      lens.z !== 0 ||
      lens.zoom !== 1 ||
      lens.yaw !== preset(lens.mode).yaw ||
      lens.pitch !== preset(lens.mode).pitch)
  return (
    <div className="felt-view" ref={root}>
      <button
        className="lens-trigger"
        aria-label={translate('Vues de la caméra')}
        aria-expanded={open}
        onClick={() => toggle(!open)}
      >
        <Camera />
        <strong>
          {lens.overview
            ? translate('Salon')
            : translate(shots.find(([id]) => id === lens.mode)![1])}
        </strong>
        <ChevronDown />
      </button>
      <Icon
        title={close ? translate('Voir les joueurs') : translate('Voir de près')}
        active={close}
        onClick={() => pick(close ? 'table' : 'close')}
      >
        {close ? <ZoomOut /> : <ZoomIn />}
      </Icon>
      <Icon
        title={lens.overview ? translate('Revenir à la table') : translate('Voir tout le salon')}
        active={lens.overview}
        onClick={full}
      >
        {lens.overview ? <Armchair /> : <Scan />}
      </Icon>
      {open && (
        <section className="lens-panel" aria-label={translate('Réglages de la caméra')}>
          <header>
            <b>{translate('Ma caméra')}</b>
            <Icon title={translate('Fermer les vues')} onClick={() => toggle(false)}>
              <X />
            </Icon>
          </header>
          <div className="lens-presets">
            {shots.map(([mode, name, Image], i) => (
              <button
                key={mode}
                aria-label={translate(name)}
                aria-pressed={play.camera === mode}
                onClick={() => pick(mode)}
              >
                <Image />
                {translate(name)}
                <kbd>{i + 1}</kbd>
              </button>
            ))}
            <button aria-pressed={lens.overview} onClick={full} aria-label={translate('Salon')}>
              <Scan />
              {translate('Salon')}
              <kbd>6</kbd>
            </button>
          </div>
          {!lens.overview && (
            <>
              <div className="lens-row">
                <Icon title={translate('Tourner à gauche')} onClick={() => rotate(-45)}>
                  <RotateCcw />
                </Icon>
                <Icon title={translate('Tourner à droite')} onClick={() => rotate(45)}>
                  <RotateCw />
                </Icon>
                <i />
                <Icon
                  title={translate('Zoom arrière')}
                  disabled={lens.zoom <= 0.65}
                  onClick={() => zoom(1 / 1.25)}
                >
                  <Minus />
                </Icon>
                <output>{Math.round(lens.zoom * 100)} %</output>
                <Icon
                  title={translate('Zoom avant')}
                  disabled={lens.zoom >= 4}
                  onClick={() => zoom(1.25)}
                >
                  <Plus />
                </Icon>
              </div>
              <label>
                {translate('Inclinaison')}{' '}
                <input
                  type="range"
                  min="24"
                  max="90"
                  value={Math.round(lens.pitch)}
                  onChange={(e) => {
                    const pitch = +e.currentTarget.value
                    steer((l) => clampLens({ ...l, pitch }))
                  }}
                />
                <output>{Math.round(lens.pitch)}°</output>
              </label>
              <div className="lens-row">
                <button onClick={aim}>
                  <Focus />
                  {translate('Cibler une pièce')}
                </button>
                <button onClick={reset}>
                  <Scan />
                  {translate('Recentrer')}
                </button>
              </div>
              <small className="lens-mouse">
                {translate(
                  'Clic droit glissé pour tourner, molette pour zoomer. Maj + clic droit pour déplacer la vue.',
                )}
              </small>
              <small className="lens-pinch">
                {translate(
                  'À deux doigts, pincez pour zoomer, tournez ou faites glisser le plateau.',
                )}
              </small>
            </>
          )}
        </section>
      )}
      {!open && lens.aim && (
        <button className="lens-quick" onClick={aim}>
          {translate('Touchez une pièce')} <X />
        </button>
      )}
      {!open && changed && !lens.aim && (
        <button className="lens-quick" onClick={reset}>
          <Scan />
          {translate('Recentrer')}
        </button>
      )}
    </div>
  )
}
