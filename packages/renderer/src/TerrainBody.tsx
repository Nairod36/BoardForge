import { useEffect, useMemo } from 'react'
import * as T from 'three'
import {
  mapSize,
  mapChannels,
  type TerrainChannel,
  type TerrainTrack,
} from '@tableverse/game-schema'
import { trackMesh } from '@tableverse/shared'

// Periodic patterns sampled in board units. No remote assets or per-frame noise.
function surfaceMap(kind: TerrainTrack['texture']) {
  if (!kind || kind === 'classic' || kind === 'plain') return null
  const size = 128,
    data = new Uint8Array(size * size * 4)
  let state = 145
  function rand() {
    state = (state * 16807) % 2147483647
    return state / 2147483647
  }
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = (x * Math.PI) / 64,
        v = (y * Math.PI) / 64
      let value = 210 + rand() * 35
      switch (kind) {
        case 'wood':
          value =
            y % 32 < 2
              ? 110
              : 205 + Math.sin(14 * v + Math.sin(u * 2) + Math.cos(3 * u + v)) * 18 + rand() * 20
          break
        case 'paving':
          value =
            y % 32 < 2 || (x + (Math.floor(y / 32) % 2) * 32) % 64 < 2
              ? 105
              : 200 + rand() * 20 + 18 * Math.sin(Math.floor(y / 32) * 7)
          break
        case 'grass':
          value =
            160 + rand() * 65 + 15 * Math.sin(5 * u + Math.sin(7 * v)) + 10 * Math.cos(13 * u + v)
          break
        case 'rock':
          value =
            180 + rand() * 35 + 23 * Math.cos(2 * u + Math.sin(v * 4)) + 16 * Math.sin(v * 3 - u)
          break
        case 'water':
          value =
            193 +
            22 * Math.sin(v * 6 + Math.sin(u * 2)) +
            30 * Math.pow(Math.cos(9 * v + Math.sin(u * 3)), 10)
          break
        case 'sand':
          value = 220 + rand() * 22 + 10 * Math.cos(5 * v + Math.sin(u))
          break
      }
      const i = 4 * (y * size + x)
      data[i] = data[i + 1] = data[i + 2] = Math.min(255, value)
      data[i + 3] = 255
    }
  const texture = new T.DataTexture(data, size, size)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.magFilter = T.LinearFilter
  texture.minFilter = T.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

function useRaster(slot: TerrainChannel, pixels?: string) {
  const texture = useMemo(() => {
    if (!pixels) return null
    const size = mapSize(slot),
      raw = atob(pixels)
    const bytes = new Uint8Array(size * size * 4)
    for (let i = 0; i < size * size; i++) {
      for (let j = 0; j < 3; j++)
        bytes[i * 4 + j] = raw.charCodeAt(mapChannels(slot) === 3 ? i * 3 + j : i)
      bytes[i * 4 + 3] = 255
    }
    const map = new T.DataTexture(bytes, size, size)
    map.flipY = true
    if (slot === 'albedo') map.colorSpace = T.SRGBColorSpace
    map.wrapS = map.wrapT = T.RepeatWrapping
    map.magFilter = T.LinearFilter
    map.minFilter = T.LinearMipmapLinearFilter
    map.generateMipmaps = true
    map.needsUpdate = true
    return map
  }, [slot, pixels])
  useEffect(() => () => texture?.dispose(), [texture])
  return texture
}

export function TerrainBody({
  track: t,
  index,
  selected,
}: {
  track: TerrainTrack
  index: number
  selected: boolean
}) {
  const f = t.finish
  const albedo = useRaster('albedo', f?.albedo),
    normal = useRaster('normal', f?.normal),
    rough = useRaster('rough', f?.rough),
    metal = useRaster('metal', f?.metal)
  const map = useMemo(() => surfaceMap(t.texture), [t.texture])
  useEffect(() => () => map?.dispose(), [map])
  const geometry = useMemo(() => {
    const { vertices, indices } = trackMesh(t)
    const src = new T.BufferGeometry()
    src.setAttribute('position', new T.BufferAttribute(vertices, 3))
    src.setIndex(new T.BufferAttribute(indices, 1))
    const g = src.toNonIndexed()
    src.dispose()
    g.computeVertexNormals()
    const { position: p, normal: n } = g.attributes
    const color: number[] = [],
      uv: number[] = []
    const a = (t.direction * Math.PI) / 180,
      c = Math.cos(a),
      s = Math.sin(a)
    const classic = !t.finish && (!t.texture || t.texture === 'classic')
    const top = new T.Color(t.tint ?? (t.finish ? '#ffffff' : classic ? '#46b4bd' : '#b9b4a0')),
      edge = classic ? new T.Color('#395572') : top.clone().multiplyScalar(0.64),
      stripe = new T.Color('#ffcc70')
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) - t.x,
        z = p.getZ(i) - t.z,
        y = p.getY(i) - t.base
      const nx = Math.abs(n.getX(i) * c + n.getZ(i) * s),
        nz = Math.abs(-n.getX(i) * s + n.getZ(i) * c)
      const flat = Math.abs(n.getY(i)) >= Math.max(nx, nz)
      const u = x * c + z * s,
        v = -x * s + z * c
      uv.push((flat || nz >= nx ? u : v) / (t.repeat ?? 1), (flat ? v : y) / (t.repeat ?? 1))
      const face = t.kind === 'area' ? n.getY(i) > 0 : i % 24 < 6
      const ink = face
        ? classic && t.kind !== 'area' && Math.floor(i / 24) % 8 === 0
          ? stripe
          : top
        : edge
      color.push(ink.r, ink.g, ink.b)
    }
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setAttribute('color', new T.Float32BufferAttribute(color, 3))
    return g
  }, [t])
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <mesh geometry={geometry} userData={{ terrain: true, track: index }} castShadow receiveShadow>
      <meshStandardMaterial
        key={[map, albedo, normal, rough, metal].map(Boolean).join('-')}
        vertexColors
        map={f ? albedo : map}
        normalMap={normal}
        normalScale={[f?.strength ?? 1, f?.strength ?? 1]}
        roughnessMap={rough}
        metalnessMap={metal}
        metalness={f?.metalness ?? 0}
        side={T.DoubleSide}
        roughness={f?.roughness ?? (t.texture === 'water' ? 0.23 : 0.87)}
        emissive={selected ? '#251840' : '#000000'}
      />
    </mesh>
  )
}
