import * as T from 'three'

const V = T.Vector3
const up = new V(0, 1, 0)
const tau = Math.PI * 2
type Plane = { normal: T.Vector3; distance: number; value?: number }
type Face = Plane & {
  corners: T.Vector3[]
  center: T.Vector3
  right: T.Vector3
  top: T.Vector3
  radius: number
}

function planes(sides: number): Plane[] {
  // A coin and a three-sided roller have unnumbered edges/end caps.
  if (sides === 2 || sides === 3 || sides === 7) {
    const n = sides === 2 ? 32 : sides === 3 ? 3 : sides - 2
    const h = sides === 2 ? 0.095 : sides === 3 ? 0.52 : 0.39
    const caps = [1, -1].map((sign, i) => ({
      normal: new V(0, sign, 0),
      distance: h,
      value: sides === 3 ? undefined : i ? sides : 1,
    }))
    const belt = Array.from({ length: n }, (_, i) => ({
      normal: new V(Math.sin((tau * i) / n), 0, Math.cos((tau * i) / n)),
      distance: 0.48 * Math.cos(Math.PI / n),
      value: sides === 2 ? undefined : i + (sides === 3 ? 1 : 2),
    }))
    return [...caps, ...belt]
  }
  if (sides === 5) {
    const faces: Plane[] = [{ normal: new V(0, -1, 0), distance: 0.32, value: 5 }]
    for (let i = 0; i < 4; i++)
      faces.push({
        normal: new V(Math.sin((i * tau) / 4), 0.52, Math.cos((i * tau) / 4)).normalize(),
        distance: 0.22,
        value: i + 1,
      })
    return faces
  }
  const normals: T.Vector3[] = []
  const add = (x: number, y: number, z: number) => normals.push(new V(x, y, z).normalize())
  const signs = [-1, 1]
  const phi = (1 + Math.sqrt(5)) / 2
  if (sides === 6) {
    add(0, 1, 0)
    add(0, 0, 1)
    add(1, 0, 0)
  } else if (sides === 4 || sides === 8) {
    for (const x of signs) for (const z of signs) add(x, sides === 4 ? x * z : 1, z)
  } else if (sides === 10) {
    // The dual of a pentagonal antiprism has ten kite-shaped faces.
    for (let i = 0; i < 5; i++) add(Math.sin((tau * i) / 5), 0.56, Math.cos((tau * i) / 5))
  } else if (sides === 12 || sides === 20) {
    const ratio = sides === 12 ? phi : 1 / (phi * phi)
    for (const s of signs) {
      add(0, 1, s * ratio)
      add(1, s * ratio, 0)
      add(s * ratio, 0, 1)
    }
    if (sides === 20) for (const x of signs) for (const z of signs) add(x, 1, z)
  } else {
    // Golden-angle sampling provides one tangent plane per outcome. Even dice
    // mirror the northern hemisphere to keep opposite outcomes complementary.
    for (let i = 0; i < (sides % 2 ? sides : sides / 2); i++) {
      const y = 1 - (2 * i + 1) / sides
      const r = Math.sqrt(1 - y * y),
        a = (tau * i) / (phi * phi)
      add(Math.sin(a) * r, y, Math.cos(a) * r)
    }
  }
  if (sides !== 4 && sides % 2 === 0)
    normals.push(
      ...normals
        .slice()
        .reverse()
        .map((n) => n.clone().negate()),
    )
  const distance =
    sides === 4 ? 0.22 : sides === 6 ? 0.4 : sides === 8 ? 0.35 : sides <= 12 ? 0.405 : 0.47
  return normals.map((normal, i) => ({ normal, distance, value: i + 1 }))
}

// Cut each face in its own plane against the remaining half-spaces. Every
// tangent point lies strictly inside its own polygon, even for a D99 or D100.
function polygon(plane: Plane, all: Plane[]): Face {
  const { normal, distance } = plane
  const origin = normal.clone().multiplyScalar(distance)
  const u = new V().crossVectors(Math.abs(normal.y) > 0.9 ? new V(0, 0, 1) : up, normal).normalize()
  const v = new V().crossVectors(normal, u)
  let corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([x, y]) =>
    origin
      .clone()
      .addScaledVector(u, x * 2)
      .addScaledVector(v, y * 2),
  )
  for (const other of all) {
    if (plane === other) continue
    const clipped: T.Vector3[] = []
    for (let i = 0; i < corners.length; i++) {
      const a = corners[i],
        b = corners[(i + 1) % corners.length]
      const da = other.normal.dot(a) - other.distance,
        db = other.normal.dot(b) - other.distance
      if (da <= 1e-8) clipped.push(a)
      if ((da > 1e-8 && db < -1e-8) || (db > 1e-8 && da < -1e-8))
        clipped.push(a.clone().lerp(b, da / (da - db)))
    }
    corners = clipped
  }
  const center = corners.reduce((sum, p) => sum.add(p), new V()).divideScalar(corners.length)
  const right = new V()
  let radius = Infinity
  for (let i = 0; i < corners.length; i++) {
    const edge = corners[(i + 1) % corners.length].clone().sub(corners[i])
    if (edge.lengthSq() > right.lengthSq() + 1e-8) right.copy(edge)
    radius = Math.min(radius, edge.normalize().cross(center.clone().sub(corners[i])).length())
  }
  right.normalize()
  return { ...plane, corners, center, right, top: new V().crossVectors(normal, right), radius }
}

const shapes = new Map<number, Face[]>()
export function dieFaces(sides: number) {
  if (!Number.isInteger(sides) || sides < 2 || sides > 100) throw RangeError('D' + sides)
  let faces = shapes.get(sides)
  if (!faces) {
    const all = planes(sides)
    faces = all.map((p) => polygon(p, all))
    shapes.set(sides, faces)
  }
  return faces
}

export function diePose(sides: number, value: number) {
  const faces = dieFaces(sides)
  const chosen = faces.find((f) => f.value === value)
  if (!chosen) throw RangeError('D' + sides + ' / ' + value)
  // A D4 rests on the opposite face and reads at the upper vertex.
  const axis = chosen.normal.clone().multiplyScalar(sides === 4 ? -1 : 1)
  const z = new V().crossVectors(chosen.right, axis)
  const rotation = new T.Quaternion()
    .setFromRotationMatrix(new T.Matrix4().makeBasis(chosen.right, axis, z))
    .invert()
  return { rotation }
}

// Small chamfered numerals made of triangles keep the mesh self-contained
// in thumbnails, portable games and GLB exports. Coordinates run from 0 to 10.
const outlines = [
  ['20 50 72 78 5a 2a 08 02', '23 24 27 38 48 57 53 42 32'],
  ['04 01 30 50 58 78 7a 0a 08 38 33'],
  ['02 20 50 72 74 27 28 78 7a 0a 06 54 53 42 32 23'],
  ['02 20 50 72 74 65 76 78 5a 2a 08 07 27 38 48 57 56 36 34 54 53 42 32 23'],
  ['40 60 66 76 78 68 6a 4a 48 08 06', '46 43 26'],
  ['00 70 72 22 24 54 76 78 5a 2a 08 07 27 38 48 57 46 06'],
  ['02 20 60 62 32 23 24 54 76 78 5a 2a 08', '26 27 38 48 57 46'],
  ['00 70 72 3a 1a 52 02'],
  ['02 20 50 72 74 65 76 78 5a 2a 08 06 15 04', '23 34 44 53 42 32', '26 27 38 48 57 46'],
  ['02 20 50 72 78 5a 1a 18 48 57 56 26 04', '23 34 44 53 42 32'],
]
const digits = outlines.map((paths) => {
  const rings = paths.map((path) =>
    path
      .split(' ')
      .map((pair) => new T.Vector2(parseInt(pair[0], 16) - 3.5, 5 - parseInt(pair[1], 16))),
  )
  const points = rings.flat()
  return T.ShapeUtils.triangulateShape(rings[0], rings.slice(1)).map((triangle) =>
    triangle.map((i) => points[i]),
  )
})

export function dieGeometry(sides: number, value: number, color: string) {
  const faces = dieFaces(sides),
    { rotation } = diePose(sides, value)
  const base = new T.Color(color)
  const ink =
    base.r * 0.2126 + base.g * 0.7152 + base.b * 0.0722 > 0.35
      ? new T.Color('#211c32')
      : new T.Color('#fff3ce')
  const rim = base.clone().multiplyScalar(0.56).lerp(new T.Color('#d7984b'), 0.18)
  const positions: number[] = [],
    colors: number[] = []
  function tri(a: T.Vector3, b: T.Vector3, c: T.Vector3, tint: T.Color) {
    for (const p of [a, b, c]) {
      positions.push(p.x, p.y, p.z)
      colors.push(tint.r, tint.g, tint.b)
    }
  }
  for (const f of faces) {
    const { normal, center, corners, radius, right, top } = f
    const bevel = Math.min(0.016, radius * 0.065)
    const inset = corners.map((p) => p.clone().lerp(center, 0.1).addScaledVector(normal, bevel))
    for (let i = 0; i < corners.length; i++) {
      const j = (i + 1) % corners.length
      tri(corners[i], corners[j], inset[j], rim)
      tri(corners[i], inset[j], inset[i], rim)
      if (i > 0 && j !== 0) tri(inset[0], inset[i], inset[j], base)
    }
    if (!f.value) continue
    const origin = center.clone().addScaledVector(normal, bevel + 0.001)
    const point = (x: number, y: number) =>
      origin.clone().addScaledVector(right, x).addScaledVector(top, y)
    function number(n: number, at: T.Vector3, size: number, xAxis = right, yAxis = top) {
      const text = String(n)
      const scale = size / (text.length === 1 ? 7.3 : text.length === 2 ? 10.3 : 14.8)
      const p = (x: number, y: number) =>
        at
          .clone()
          .addScaledVector(xAxis, x * scale)
          .addScaledVector(yAxis, y * scale)
      for (let i = 0; i < text.length; i++) {
        const offset = (i - (text.length - 1) / 2) * 8.6
        for (const t of digits[Number(text[i])]) {
          const [a, b, c] = t.map((v) => p(v.x + offset, v.y))
          tri(a, b, c, ink)
        }
      }
      if (n === 6 || n === 9) {
        tri(p(-3, -7), p(3, -7), p(3, -6), ink)
        tri(p(-3, -7), p(3, -6), p(-3, -6), ink)
      }
    }
    if (sides === 6) {
      const dots = [
        [0, 0],
        [-1, 1],
        [1, -1],
        [1, 1],
        [-1, -1],
        [-1, 0],
        [1, 0],
      ]
      for (let i = f.value % 2 ? 0 : 1; i <= f.value - (f.value % 2); i++) {
        const [x, y] = dots[i].map((v) => v * 0.208)
        const edge = (j: number) =>
          point(x + 0.068 * Math.cos((j * tau) / 16), y + 0.068 * Math.sin((j * tau) / 16))
        for (let j = 0; j < 16; j++) tri(point(x, y), edge(j), edge(j + 1), ink)
      }
    } else if (sides === 4) {
      for (const corner of corners) {
        const opposite = faces.find((face) => face.normal.dot(corner) < 0)!
        const y = corner.clone().sub(center).normalize()
        number(
          opposite.value!,
          origin.clone().addScaledVector(y, 0.31),
          0.155,
          new V().crossVectors(y, normal),
          y,
        )
      }
    } else {
      number(f.value, origin, radius)
      if (sides === 2) {
        const ring = (i: number, r: number) =>
          point(r * Math.cos((i * tau) / 32), r * Math.sin((i * tau) / 32))
        for (let i = 0; i < 32; i++) {
          tri(ring(i, 0.4), ring(i + 1, 0.4), ring(i, 0.38), rim)
          tri(ring(i, 0.38), ring(i + 1, 0.4), ring(i + 1, 0.38), rim)
        }
      }
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.applyQuaternion(rotation)
  geometry.computeBoundingBox()
  geometry.translate(0, -geometry.boundingBox!.min.y, 0)
  geometry.computeVertexNormals()
  return geometry
}
