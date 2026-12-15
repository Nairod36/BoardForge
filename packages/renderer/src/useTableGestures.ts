import { bindBoardZoom } from './boardZoom'
import { useLayoutEffect, useRef } from 'react'
import { useThree } from '@react-three/fiber'
import type { Desk, Point } from '@tableverse/game-schema'
import {
  clampLens,
  preset,
  feltBasis,
  radians,
  shortAngle,
  unproject,
  zoomAt,
  type Steer,
} from './tableCamera'

type Pixel = { x: number; y: number }
const xy = (e: PointerEvent) => ({ x: e.clientX, y: e.clientY })
function pair([a, b]: Pixel[]) {
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
    d: Math.hypot(a.x - b.x, a.y - b.y),
    angle: Math.atan2(b.y - a.y, b.x - a.x),
  }
}
// Listen above both the WebGL canvas and the transparent accessible hit areas.
// Capturing navigation on their common parent keeps it separate from a game drop.
export function useTableGestures(
  desk: Desk | undefined,
  steer: Steer | undefined,
  aim: boolean,
  grid: number,
  shiftX = 0,
  shiftZ = 0,
) {
  const { camera, gl } = useThree()
  const connected = useThree((s) => s.events.connected)
  // The auto-framing offset changes during orbit. Keep the same pointer
  // listeners (and their captured touches) until the gesture ends.
  const framing = useRef({ shiftX, shiftZ })
  useLayoutEffect(() => {
    framing.current = { shiftX, shiftZ }
  }, [shiftX, shiftZ])
  useLayoutEffect(() => {
    if (!desk || !steer) return
    const host = connected instanceof HTMLElement ? connected : gl.domElement.parentElement!
    const touches = new Map<number, Pixel>()
    const owned = new Set<number>()
    let drag: { id: number; pan: boolean; last: Pixel } | undefined
    const delta = (x: number, y: number): Point =>
      unproject(x, y, camera.zoom * desk.scale, feltBasis(camera.rotation.y, -camera.rotation.x))
    const offset = (p: Pixel) => {
      const r = gl.domElement.getBoundingClientRect()
      return delta(p.x - r.left - r.width / 2, p.y - r.top - r.height / 2)
    }
    function claim(id: number) {
      if (host.isConnected) {
        host.setPointerCapture(id)
        owned.add(id)
      }
    }
    function swallow(e: Event) {
      e.preventDefault()
      e.stopPropagation()
    }
    const releaseZoom = bindBoardZoom(
      gl.domElement,
      (factor, at) => {
        if (owned.size || host.querySelector('.felt-input:active')) return
        const point = at && offset(at)
        steer((l) => zoomAt({ ...l, overview: false }, factor, point))
      },
      () => steer((l) => preset(l.mode)),
    )
    const wheel = (e: WheelEvent) => {
      if (owned.size || host.querySelector('.felt-input:active')) return
      swallow(e)
      const amount = Math.max(-160, Math.min(160, e.deltaY * (e.deltaMode ? 16 : 1)))
      const at = offset({ x: e.clientX, y: e.clientY })
      steer((l) => zoomAt(l, Math.exp(-amount * 0.0018), at))
    }
    const down = (e: PointerEvent) => {
      const p = xy(e)
      if (e.pointerType === 'touch') {
        touches.set(e.pointerId, p)
        if (touches.size > 1) {
          swallow(e)
          for (const id of touches.keys()) claim(id)
          return
        }
      }
      if (e.button === 2 || e.button === 1 || e.altKey) {
        swallow(e)
        claim(e.pointerId)
        drag = { id: e.pointerId, last: p, pan: e.button === 1 || e.shiftKey }
      } else if (aim && e.button === 0) {
        swallow(e)
        claim(e.pointerId)
        const d = offset(p)
        const { shiftX, shiftZ } = framing.current
        const snap = (x: number) =>
          grid ? ((Math.floor((x / 3.76 + 0.5) * grid) + 0.5) / grid - 0.5) * 3.76 : x
        steer((l) =>
          clampLens({
            ...l,
            mode: 'mini',
            aim: false,
            pitch: 32,
            zoom: 2.4,
            x: snap(l.x + d.x + shiftX / desk.scale),
            z: snap(l.z + d.z + shiftZ / desk.scale),
          }),
        )
      }
    }
    const move = (e: PointerEvent) => {
      if (drag?.id === e.pointerId) {
        swallow(e)
        const dx = e.clientX - drag.last.x,
          dy = e.clientY - drag.last.y
        drag.last = xy(e)
        const p = delta(dx, dy)
        if (drag.pan) steer((l) => clampLens({ ...l, x: l.x - p.x, z: l.z - p.z }))
        else steer((l) => clampLens({ ...l, yaw: l.yaw + dx * 0.38, pitch: l.pitch - dy * 0.26 }))
        return
      }
      if (!touches.has(e.pointerId)) return
      const before = Array.from(touches.values())
      touches.set(e.pointerId, xy(e))
      if (!owned.has(e.pointerId)) return
      swallow(e)
      if (touches.size !== 2) return
      const a = pair(before),
        b = pair(Array.from(touches.values()))
      if (a.d < 8 || b.d < 8) return
      const p = delta(b.x - a.x, b.y - a.y)
      const at = offset(a)
      steer((l) => {
        const next = zoomAt(l, b.d / a.d, at)
        return clampLens({
          ...next,
          yaw: l.yaw + shortAngle(b.angle - a.angle) / radians,
          x: next.x - p.x,
          z: next.z - p.z,
        })
      })
    }
    const end = (e: PointerEvent) => {
      touches.delete(e.pointerId)
      if (drag?.id === e.pointerId) drag = undefined
      if (owned.delete(e.pointerId)) swallow(e)
    }
    const clear = () => {
      drag = undefined
      owned.clear()
      touches.clear()
    }
    host.addEventListener('wheel', wheel, { passive: false, capture: true })
    host.addEventListener('contextmenu', swallow, true)
    host.addEventListener('pointerdown', down, true)
    host.addEventListener('pointermove', move, true)
    window.addEventListener('pointerup', end, true)
    window.addEventListener('pointercancel', end, true)
    window.addEventListener('blur', clear)
    return () => {
      clear()
      releaseZoom()
      host.removeEventListener('wheel', wheel, true)
      host.removeEventListener('contextmenu', swallow, true)
      host.removeEventListener('pointerdown', down, true)
      host.removeEventListener('pointermove', move, true)
      window.removeEventListener('pointerup', end, true)
      window.removeEventListener('pointercancel', end, true)
      window.removeEventListener('blur', clear)
    }
  }, [camera, gl, desk, steer, aim, grid, connected])
}
