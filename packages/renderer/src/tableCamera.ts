import type { Point } from '@tableverse/game-schema'

export const presets = {
  table: { pitch: 64, yaw: 0 },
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

// The figures stay the same size in the room, even at smaller tables. Fit their
// projected heads and the felt together, leaving room for scores and the local hand.
export function playerFrame(
  desk: import('@tableverse/game-schema').Desk,
  fit: import('@tableverse/game-schema').TableFit,
  seats: Point[],
  pitch: number,
  yaw: number,
  viewport: { width: number; height: number },
  padding = { top: 0, bottom: 0 },
) {
  const { a, b, c, d } = feltBasis(yaw, pitch)
  const w = fit.width * desk.scale,
    h = fit.depth * desk.scale
  let radius = (Math.abs(a) * w + Math.abs(c) * h) / 2 + 0.25
  let bottom = (Math.abs(b) * w + Math.abs(d) * h) / 2 + 0.25
  let top = -bottom
  const headY = (2.08 + fit.top * desk.scale - 3.2) * Math.cos(pitch)
  for (const p of seats) {
    const x = p.x - desk.x,
      z = p.z - desk.z
    const y = x * b + z * d + headY
    radius = Math.max(radius, Math.abs(x * a + z * c) + 1.15)
    top = Math.min(top, y - 1.22)
    bottom = Math.max(bottom, y + 1.1)
  }
  const available = Math.max(
    viewport.height * 0.38,
    viewport.height - padding.top - padding.bottom - (viewport.height <= 480 ? 12 : 56),
  )
  const zoom = Math.min(Math.max(1, viewport.width - 12) / (2 * radius), available / (bottom - top))
  // Offset the aim point in the plane of the felt. Panning and gesture zoom
  // therefore retain their original units and remain relative to the same seat.
  const depth = ((top + bottom) / 2 + (padding.bottom - padding.top) / (2 * zoom)) / Math.sin(pitch)
  return { zoom, x: Math.sin(yaw) * depth, z: Math.cos(yaw) * depth }
}
