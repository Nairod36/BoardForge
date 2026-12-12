import { kitGeometry } from './kits'
import library from './atelier.json'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Kind } from '@tableverse/game-schema'

const gold = '#f4b841',
  bronze = '#955322',
  dark = '#2a2736',
  ivory = '#fff1d6',
  white = '#fff9ec',
  leather = '#73412a'
const tint = (s: string, x: number) => new T.Color(s).multiplyScalar(x).getStyle()
export function model(kind: Kind, c: string, face = 5, sides = 6, front = false) {
  const parts: T.BufferGeometry[] = []
  function put(
    g: T.BufferGeometry,
    col: string,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    const geo = g.index ? g.toNonIndexed() : g
    if (geo !== g) g.dispose()
    geo.deleteAttribute('uv')
    geo.rotateX(rx)
    geo.rotateY(ry)
    geo.rotateZ(rz)
    geo.translate(x, y, z)
    const data = new Float32Array(geo.attributes.position.count * 3)
    const color = new T.Color(col)
    for (let i = 0; i < data.length; i += 3) color.toArray(data, i)
    geo.setAttribute('color', new T.BufferAttribute(data, 3))
    parts.push(geo)
  }
  const box = (
    col: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    ry = 0,
    rz = 0,
    r = 0.015,
  ) => put(new RoundedBoxGeometry(w, h, d, 1, r), col, x, y, z, 0, ry, rz)
  const cyl = (
    col: string,
    x: number,
    y: number,
    z: number,
    top: number,
    base: number,
    h: number,
    n = 24,
    rz = 0,
  ) => put(new T.CylinderGeometry(top, base, h, n), col, x, y, z, 0, 0, rz)
  const orb = (col: string, x: number, y: number, z: number, r: number, sy = 1, sz = 1) =>
    put(new T.SphereGeometry(r, 18, 14).scale(1, sy, sz), col, x, y, z)
  const gem = (col: string, x: number, y: number, z: number, r: number, h: number, rot = 0) =>
    put(new T.OctahedronGeometry(r).scale(0.85, h, 0.85), col, x, y, z, 0, 0.35, rot)
  function base() {
    cyl(dark, 0, 0.045, 0, 0.395, 0.38, 0.09)
    cyl(gold, 0, 0.106, 0, 0.39, 0.4, 0.055)
    cyl(tint(c, 0.67), 0, 0.16, 0, 0.34, 0.384, 0.06)
    cyl(c, 0, 0.2, 0, 0.34, 0.34, 0.025)
  }
  function banner(x: number, y: number, z: number) {
    cyl(leather, x, y + 0.365, z, 0.023, 0.023, 0.73, 10)
    orb(gold, x, y + 0.75, z, 0.048)
    box(c, x + 0.16, y + 0.56, z, 0.31, 0.21, 0.034)
    box(tint(c, 0.7), x + 0.35, y + 0.51, z - 0.02, 0.14, 0.18, 0.035, 0.24)
    gem(gold, x + 0.15, y + 0.56, z + 0.022, 0.06, 1.3)
  }
  if (Object.hasOwn(library.pieces, kind)) {
    const recipe = library.pieces[kind as keyof typeof library.pieces]
    for (const [key, paint, ...rows] of recipe) {
      const [points, indices] = library.shapes[key as keyof typeof library.shapes]
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(points.flat(), 3))
      g.setIndex(indices as number[])
      const matrix = new T.Matrix4().set(
        ...(rows as [
          number,
          number,
          number,
          number,
          number,
          number,
          number,
          number,
          number,
          number,
          number,
          number,
        ]),
        0,
        0,
        0,
        1,
      )
      const flat = g.applyMatrix4(matrix).toNonIndexed()
      g.dispose()
      flat.computeVertexNormals()
      put(flat, paint === '*' ? c : String(paint), 0, 0, 0)
    }
  }
  switch (kind) {
    case 'wizard':
      base()
      cyl(c, 0, 0.52, 0, 0.16, 0.34, 0.65, 12)
      cyl(gold, 0, 0.27, 0, 0.32, 0.34, 0.044, 12)
      box(gold, 0, 0.48, 0.27, 0.055, 0.42, 0.04)
      cyl(leather, 0, 0.57, 0, 0.235, 0.25, 0.082)
      orb(gold, 0, 0.57, 0.248, 0.05)
      for (const i of [-1, 1]) {
        cyl(tint(c, 0.77), i * 0.24, 0.696, 0.04, 0.128, 0.137, 0.32, 12, i * 0.64)
        orb('#efae6c', i * 0.349, 0.652, 0.14, 0.088)
      }
      orb('#edac71', 0, 0.968, 0, 0.252)
      orb(white, 0, 0.87, 0.16, 0.206, 1.03, 0.7)
      cyl(ivory, 0, 0.716, 0.267, 0.138, 0.01, 0.226, 8)
      for (const i of [-1, 1]) {
        orb(dark, i * 0.091, 1.008, 0.225, 0.026, 1.45)
        orb(white, i * 0.118, 1.064, 0.192, 0.078, 0.37, 0.57)
        orb(ivory, i * 0.075, 0.908, 0.285, 0.09, 0.66, 0.48)
      }
      orb('#f1925b', 0, 0.951, 0.265, 0.056)
      cyl(tint(c, 0.65), 0, 1.122, 0, 0.42, 0.39, 0.064, 22, -0.08)
      cyl(c, 0, 1.313, 0, 0.127, 0.321, 0.37, 18, -0.095)
      cyl(gold, -0.004, 1.196, 0, 0.279, 0.31, 0.074, 18, -0.095)
      gem('#46e5ff', 0, 1.2, 0.297, 0.068, 1.3)
      cyl(c, 0.087, 1.566, 0, 0.017, 0.136, 0.225, 14, -0.66)
      orb(gold, 0.163, 1.644, 0, 0.042)
      cyl(leather, 0.387, 0.69, 0.144, 0.035, 0.035, 1.15)
      cyl(gold, 0.387, 1.224, 0.144, 0.093, 0.041, 0.112)
      gem('#58e5fa', 0.387, 1.385, 0.144, 0.124, 1.44)
      break
    case 'knight':
      base()
      for (const i of [-1, 1]) {
        box('#464354', i * 0.123, 0.338, 0, 0.193, 0.269, 0.276)
        orb('#cad2df', i * 0.245, 0.749, 0.008, 0.147)
      }
      cyl('#a5afbf', 0, 0.617, 0, 0.259, 0.2, 0.39, 12)
      cyl(c, 0, 0.726, -0.136, 0.23, 0.33, 0.8, 12)
      cyl(gold, 0, 0.825, 0, 0.25, 0.238, 0.071)
      orb('#bbccda', 0, 1.038, 0, 0.29, 1.07)
      box(dark, 0, 1.065, 0.23, 0.366, 0.113, 0.082)
      box('#f0e1c4', 0, 1.05, 0.278, 0.044, 0.255, 0.034)
      orb(c, 0, 1.384, -0.088, 0.127, 1.14, 1.56)
      box(gold, 0, 1.286, 0.165, 0.081, 0.151, 0.079)
      cyl(gold, -0.247, 0.659, 0.225, 0.246, 0.246, 0.081, 8, Math.PI / 2)
      orb(gold, -0.227, 0.652, 0.253, 0.235, 1.17, 0.32)
      orb(c, -0.227, 0.652, 0.27, 0.208, 1.15, 0.35)
      gem(ivory, -0.227, 0.654, 0.34, 0.113, 1.41)
      cyl(leather, 0.359, 0.653, 0.08, 0.032, 0.032, 0.67)
      banner(0.359, 0.782, 0.08)
      break
    case 'pawn':
      base()
      cyl(c, 0, 0.45, 0, 0.132, 0.301, 0.508)
      cyl(c, 0, 0.685, 0, 0.2, 0.132, 0.12)
      cyl(gold, 0, 0.724, 0, 0.23, 0.24, 0.046)
      orb(c, 0, 0.949, 0, 0.254)
      break
    case 'tree':
      cyl(leather, 0, 0.29, 0, 0.09, 0.135, 0.58, 9)
      for (let i = 0; i < 3; i++)
        cyl(tint(c, [0.68, 1, 1.44][i]), 0, 0.64 + i * 0.326, 0, 0, 0.488 - i * 0.082, 0.763, 8)
      break
    case 'rock':
    case 'mountain':
      for (const [x, z, r, h] of [
        [0.23, 0.12, 0.378, 0.78],
        [-0.065, -0.06, 0.557, 1.32],
        [-0.37, 0.22, 0.278, 0.583],
      ]) {
        if (kind === 'rock') put(new T.DodecahedronGeometry(r * 0.7), c, x * 0.58, 0.079, z)
        else {
          cyl(c, x, h * 0.328, z, r * 0.348, r, h * 0.66, 7)
          cyl('#edf2fc', x, h * 0.819, z, 0, r * 0.36, h * 0.36, 7)
        }
      }
      break
    case 'crystal':
      cyl('#4d465f', 0, 0.09, 0, 0.325, 0.413, 0.18, 7)
      for (const [x, y, z, r, a] of [
        [-0.212, 0.412, 0.013, 0.16, 0.383],
        [0.106, 0.585, -0.08, 0.246, -0.172],
        [0.23, 0.286, 0.145, 0.143, -0.63],
        [0, 0.297, 0.23, 0.116, 0.1],
      ]) {
        gem(tint(c, 1 + z * 2), x, y, z, r, 2.5, a)
      }
      break
    case 'castle':
    case 'house': {
      const keep = (x: number, y: number, z: number, r: number) => {
        cyl('#ece1c6', x, y / 2, z, r, r * 1.08, y, 12)
        cyl('#9c8e82', x, 0.09, z, r * 1.08, r * 1.16, 0.18, 12)
        cyl('#cabba2', x, y - 0.121, z, r * 1.15, r, 0.106, 12)
        cyl(c, x, y + r * 0.808, z, 0.015, r * 1.35, r * 1.82, 12)
        box('#514254', x, y * 0.641, z + r, 0.065, 0.177, 0.022)
      }
      box('#ebdcbf', 0, 0.345, 0, 0.81, 0.687, 0.734)
      box(leather, 0, 0.208, 0.373, 0.218, 0.392, 0.04)
      orb(leather, 0, 0.389, 0.367, 0.108, 1, 0.38)
      if (kind === 'castle') {
        keep(0, 1.16, -0.077, 0.275)
        for (const i of [-1, 1])
          for (const j of [-1, 1]) keep(i * 0.363, j === -1 ? 0.86 : 0.667, j * 0.31, 0.163)
        banner(0, 1.438, -0.077)
      } else {
        cyl(c, 0, 0.897, 0, 0, 0.716, 0.535, 4)
        box(leather, 0.27, 0.982, 0, 0.12, 0.362, 0.122)
      }
      break
    }
    case 'bridge':
      for (let i = -5; i <= 5; i++)
        box(
          i % 2 ? c : tint(c, 1.18),
          0.236 * i,
          0.158 + 0.004 * (25 - i * i),
          0,
          0.228,
          0.128,
          0.8,
          0,
          -i * 0.032,
        )
      for (const i of [-1, 1]) {
        for (const j of [-1, 0, 1]) cyl(leather, j * 1.05, 0.306, i * 0.356, 0.053, 0.062, 0.567, 9)
        box(c, 0, 0.523, i * 0.359, 2.247, 0.062, 0.063)
      }
      break
    case 'chest':
      box(c, 0, 0.324, 0, 0.88, 0.604, 0.575, 0, 0, 0.081)
      box('#4a3429', 0, 0.367, 0, 0.891, 0.045, 0.587)
      for (const i of [-1, 1]) box(gold, i * 0.286, 0.324, 0, 0.082, 0.624, 0.597, 0, 0, 0.04)
      box(gold, 0, 0.342, 0.299, 0.139, 0.175, 0.063)
      orb(dark, 0, 0.343, 0.333, 0.025)
      break
    case 'die': {
      box(c, 0, 0.4, 0, 0.8, 0.8, 0.8, 0, 0, 0.095)
      const dot = new T.Color(c).getHSL({ h: 0, s: 0, l: 0 }).l > 0.52 ? dark : white
      function pips(n: number, f: number) {
        const points = [
          [0, 0],
          [-1, 1],
          [1, -1],
          [1, 1],
          [-1, -1],
          [-1, 0],
          [1, 0],
        ]
        for (let i = n % 2 ? 0 : 1; i <= (n % 2 ? n - 1 : n); i++) {
          const [x, y] = points[i]
          orb(
            dot,
            f === 2 ? 0.39 : x * 0.215,
            f === 0 ? 0.79 : 0.4 + y * 0.215,
            f === 0 ? y * 0.215 : f === 1 ? 0.39 : x * 0.215,
            0.063,
          )
        }
      }
      if (sides === 6) {
        pips(face, 0)
        pips([2, 3, 1, 1, 3, 2][face - 1], 1)
        pips([3, 1, 2, 2, 1, 3][face - 1], 2)
      } else gem(dot, 0, 0.804, 0, 0.186, 0.072)
      break
    }
    case 'deck':
    case 'card': {
      const h = kind === 'deck' ? 0.27 : 0.028
      box(ivory, 0, h / 2, 0, 0.772, h, 1.107)
      if (kind === 'deck')
        for (let i = 1; i < 7; i++) box('#b1a393', 0, i * 0.04, 0, 0.776, 0.01, 1.107)
      box(c, 0, h + 0.01, 0, 0.78, 0.025, 1.111)
      box(gold, 0, h + 0.026, 0, 0.68, 0.01, 1.013)
      box(front ? ivory : c, 0, h + 0.035, 0, 0.641, 0.01, 0.973)
      if (!front) {
        box(gold, 0, h + 0.05, 0, 0.278, 0.021, 0.278, 0.785)
        gem(ivory, 0, h + 0.058, 0, 0.135, 0.19)
      }
      break
    }
    case 'flag':
      cyl(dark, 0, 0.07, 0, 0.21, 0.288, 0.14)
      banner(0, 0.128, 0)
      break
    case 'token':
      cyl(c, 0, 0.077, 0, 0.39, 0.398, 0.154)
      cyl(gold, 0, 0.14, 0, 0.369, 0.381, 0.04)
      cyl(c, 0, 0.167, 0, 0.329, 0.329, 0.022)
      gem(gold, 0, 0.19, 0, 0.184, 0.139)
      break
    case 'cube':
      box(c, 0, 0.4, 0, 0.8, 0.8, 0.8, 0, 0, 0.047)
      break
    case 'sphere':
      orb(c, 0, 0.429, 0, 0.429)
      break
    case 'cylinder':
      cyl(c, 0, 0.41, 0, 0.367, 0.367, 0.82)
  }
  const merged = mergeGeometries(parts)
  parts.forEach((p) => p.dispose())
  return merged
}

let renderer: T.WebGLRenderer | undefined
const icons = new Map<string, string>()
export function thumbnail(kind: Kind, color: string, pack?: string) {
  const key = (pack ?? kind) + color
  if (icons.has(key)) return icons.get(key)!
  if (!renderer) {
    renderer = new T.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setSize(160, 144)
  }
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1.1, 1.1, 1, -1, 0.01, 50)
  const g = pack ? kitGeometry(pack, color) : model(kind, color),
    m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.58 })
  const object = new T.Mesh(g, m)
  scene.add(object)
  const box = new T.Box3().setFromObject(object)
  const center = box.getCenter(new T.Vector3())
  object.position.copy(center.negate())
  camera.position.set(2.8, kind === 'deck' || kind === 'card' ? 6 : 2.8, 5)
  camera.lookAt(0, 0, 0)
  const size = box.getSize(new T.Vector3())
  camera.zoom = 1.71 / Math.max(size.x * 0.93 + size.z * 0.41, size.y * 0.88 + size.z * 0.46)
  camera.updateProjectionMatrix()
  const light = new T.DirectionalLight('#fff2de', 2.6)
  light.position.set(-3, 6, 4)
  scene.add(light, new T.HemisphereLight('#fffcff', '#deb9ef', 1.76))
  renderer.render(scene, camera)
  const url = renderer.domElement.toDataURL()
  if (icons.size >= 256) icons.delete(icons.keys().next().value!)
  icons.set(key, url)
  g.dispose()
  m.dispose()
  return url
}
