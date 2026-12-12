import * as T from 'three'
export function meshFromTriangles(points: number[], color: string) {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  const colors = new Float32Array(points.length),
    tint = new T.Color(color)
  for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i)
  g.setAttribute('color', new T.BufferAttribute(colors, 3))
  g.computeVertexNormals()
  return g
}
export function mappedUV(g: T.BufferGeometry) {
  g.computeBoundingBox()
  const { min, max } = g.boundingBox!,
    size = max.clone().sub(min)
  const { position: p, normal: n } = g.attributes,
    uv = new Float32Array(p.count * 2)
  for (let i = 0; i < p.count; i++) {
    const x = Math.abs(n.getX(i)),
      y = Math.abs(n.getY(i)),
      z = Math.abs(n.getZ(i))
    uv[2 * i] =
      x > y && x > z ? (p.getZ(i) - min.z) / (size.z || 1) : (p.getX(i) - min.x) / (size.x || 1)
    uv[2 * i + 1] =
      y > x && y > z ? (max.z - p.getZ(i)) / (size.z || 1) : (p.getY(i) - min.y) / (size.y || 1)
  }
  g.setAttribute('uv', new T.BufferAttribute(uv, 2))
  return g
}
export function pixelTexture(pixels: string) {
  const map = new T.DataTexture(
    Uint8Array.from(atob(pixels), (c) => c.charCodeAt(0)),
    128,
    128,
  )
  map.flipY = true
  map.colorSpace = T.SRGBColorSpace
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}
