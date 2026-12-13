import type { Point } from '@tableverse/game-schema'

export const presets = {
  table: { pitch: 58, yaw: 0 },
  close: { pitch: 54, yaw: 0 },
  top: { pitch: 90, yaw: 0 },
  iso: { pitch: 38, yaw: 42 },
  mini: { pitch: 27, yaw: -24 },
}
export type Shot = keyof typeof presets
export type Lens = Point & {
  mode: Shot
  zoom: number
  pitch: number
  yaw: number
  aim: boolean
  overview: boolean
}
export type Steer = (change: (old: Lens) => Lens) => void
export const preset = (mode: Shot): Lens => ({
  mode,
  ...presets[mode],
  zoom: 1,
  x: 0,
  z: 0,
  aim: false,
  overview: false,
})
export const radians = Math.PI / 180
export function clampLens(lens: Lens) {
  const limit = (x: number, l: number, h: number) => Math.min(h, Math.max(l, x))
  return {
    ...lens,
    zoom: limit(lens.zoom, 0.65, 4),
    pitch: limit(lens.pitch, 24, 90),
    x: limit(lens.x, -3.78, 3.78),
    z: limit(lens.z, -2, 2),
  }
}
// Matrix of the table's x and z axes on screen in an orthographic camera.
// CSS uses positive y down. The inverse is shared by drop, pan and framing.
export function feltBasis(yaw: number, pitch: number) {
  const x = Math.cos(yaw),
    z = Math.sin(yaw),
    s = Math.sin(pitch)
  return { a: x, b: z * s, c: -z, d: x * s }
}
export function unproject(
  dx: number,
  dy: number,
  unit: number,
  basis: ReturnType<typeof feltBasis>,
) {
  const { a, b, c, d } = basis
  const scale = unit * (a * d - b * c)
  return { x: (d * dx - c * dy) / scale, z: (a * dy - b * dx) / scale }
}
export function zoomAt(lens: Lens, ratio: number, offset: Point = { x: 0, z: 0 }) {
  const next = clampLens({ ...lens, zoom: lens.zoom * ratio })
  const k = 1 - lens.zoom / next.zoom
  return clampLens({ ...next, x: lens.x + offset.x * k, z: lens.z + offset.z * k })
}
export function frameSize(
  mode: Shot,
  width: number,
  pitch: number,
  yaw: number,
  footprint?: { width: number; depth: number },
) {
  const table = mode === 'table',
    w = table ? (footprint?.width ?? 7.73) + 3.92 : width,
    h = (footprint?.depth ?? 4.15) + (table ? 2.1 : 0.19)
  const x = Math.abs(Math.cos(yaw)),
    z = Math.abs(Math.sin(yaw))
  const height = (z * w + x * h) * Math.sin(pitch) + (table ? 1.72 : 0.72) * Math.cos(pitch)
  return { w: x * w + z * h, h: height }
}
export function shortAngle(delta: number) {
  return Math.atan2(Math.sin(delta), Math.cos(delta))
}
