import type { Vec } from './index'

// Triangulate a simple contour in XZ. Clockwise winding here faces +Y in 3D.
// Validate intersections before clipping so malformed imports cannot create
// intersecting caps or leave a partially triangulated physics collider.
export function terrainCap(points: Vec[]): number[] | undefined {
  const n = points.length
  if (n < 3 || n > 64) return
  const cross = (a: Vec, b: Vec, c: Vec) =>
    (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2])
  const next = (i: number) => points[(i + 1) % n]
  let area = 0
  for (let i = 0; i < n; i++) {
    const a = points[i],
      b = next(i)
    area += a[0] * b[2] - b[0] * a[2]
    if (Math.hypot(a[0] - b[0], a[2] - b[2]) < 0.001) return
    for (let j = i + 2; j < n; j++) {
      if (!i && j === n - 1) continue
      const c = points[j],
        d = next(j)
      if (
        [0, 2].some(
          (k) =>
            Math.max(a[k], b[k]) < Math.min(c[k], d[k]) ||
            Math.min(a[k], b[k]) > Math.max(c[k], d[k]),
        )
      )
        continue
      if (cross(a, b, c) * cross(a, b, d) <= 0 && cross(c, d, a) * cross(c, d, b) <= 0) return
    }
  }
  if (Math.abs(area) < 1e-6) return
  const ids = points.map((_, i) => i)
  if (area > 0) ids.reverse()
  const result: number[] = []
  while (ids.length > 2) {
    const ear = ids.findIndex((b, i) => {
      const a = ids.at(i - 1)!,
        c = ids[(i + 1) % ids.length]
      const A = points[a],
        B = points[b],
        C = points[c]
      if (cross(A, B, C) >= -1e-9) return false
      return !ids.some(
        (k) =>
          k !== a &&
          k !== b &&
          k !== c &&
          cross(A, B, points[k]) <= 0 &&
          cross(B, C, points[k]) <= 0 &&
          cross(C, A, points[k]) <= 0,
      )
    })
    if (ear < 0) return
    result.push(ids.at(ear - 1)!, ids[ear], ids[(ear + 1) % ids.length])
    ids.splice(ear, 1)
  }
  return result
}
