import type { Interior } from '@tableverse/game-schema'
import { useMemo, useEffect } from 'react'
import { CanvasTexture, SRGBColorSpace } from 'three'

type Brush = CanvasRenderingContext2D
function star(c: Brush, x: number, y: number, r: number, color: string) {
  c.fillStyle = color
  c.beginPath()
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4,
      t = i % 2 ? r * 0.26 : r
    c.lineTo(x + t * Math.cos(a), y + t * Math.sin(a))
  }
  c.fill()
}
function haze(c: Brush, x: number, y: number, r: number, color: string) {
  const light = c.createRadialGradient(x, y, 0, x, y, r)
  light.addColorStop(0, color)
  light.addColorStop(1, color.slice(0, 7) + '00')
  c.fillStyle = light
  c.fillRect(x - r, y - r, 2 * r, 2 * r)
}
function seed() {
  let v = 1783
  return () => (v = (Math.imul(v, 1664525) + 1013904223) >>> 0) / 4294967296
}

// A single baked surface keeps the grain, light pools, loom border and inlaid stars cheap on phones.
function parquet(c: Brush, interior?: Interior) {
  const rnd = seed()
  c.fillStyle = '#311e32'
  c.fillRect(0, 0, 1300, 950)
  for (let row = 0; row < 25; row++) {
    const y = row * 38
    for (let x = -Math.round(150 * rnd()); x < 1300; ) {
      const w = Math.round(130 + 100 * rnd())
      c.fillStyle = ['#875151', '#894c47', '#935149', '#93574b', '#834850', '#754148'][
        Math.floor(6 * rnd())
      ]
      c.fillRect(x, y, w - 2, 36)
      c.fillStyle = '#ffcb8644'
      c.fillRect(x, y, w - 2, 1.35)
      for (let i = 0; i < 14; i++) {
        c.fillStyle = i % 2 ? '#391e321c' : '#ffdda512'
        c.fillRect(x + rnd() * w * 0.45, y + 3 + rnd() * 29, rnd() * w * 0.52, rnd() * 2)
      }
      x += w
    }
  }
  if (interior?.floor && interior.floor !== 'wood') {
    const marble = interior.floor === 'marble'
    c.fillStyle = marble ? '#352d45' : '#3a202e'
    c.fillRect(0, 0, 1300, 950)
    for (let i = 0; i < 16; i++)
      for (let j = 0; j < 12; j++) {
        const x = i * 82,
          y = j * 82
        c.fillStyle = marble
          ? rnd() > 0.6
            ? '#666087'
            : '#615b7d'
          : (i + j) % 2
            ? '#ae7067'
            : '#984e53'
        c.fillRect(x + 1, y + 1, 80, 80)
        if (!marble) star(c, x + 41, y + 41, 13, '#f9b48680')
        else {
          c.strokeStyle = '#bbb4ea47'
          c.beginPath()
          c.moveTo(x, y + 40 * rnd())
          c.bezierCurveTo(x + 35, y + 60, x + 26, y + 14, x + 80, y + 80 * rnd())
          c.stroke()
        }
      }
  }
  const border = c.createRadialGradient(650, 450, 260, 650, 450, 705)
  border.addColorStop(0, '#50224811')
  border.addColorStop(1, '#1d123aa8')
  c.fillStyle = border
  c.fillRect(0, 0, 1300, 950)
  for (const x of [58, 470, 830, 1242]) haze(c, x, 32, 242, '#ffb455bb')
  for (const x of [30, 1270]) haze(c, x, 801, 193, '#f1924c66')
  for (const n of [23, 30]) {
    c.lineWidth = n === 23 ? 3 : 1
    c.strokeStyle = '#ffbe7577'
    c.strokeRect(n, n, 1300 - 2 * n, 950 - 2 * n)
  }
  if (interior?.pattern === 'none') return
  c.translate(650, 475)
  c.shadowColor = '#170c28aa'
  c.shadowBlur = 20
  c.shadowOffsetY = 10
  c.beginPath()
  c.roundRect(-382, -267, 764, 534, 67)
  c.fillStyle = interior?.rug ?? '#40315e'
  c.fill()
  c.shadowBlur = 0
  c.shadowColor = 'transparent'
  for (const n of [8, 16, 43, 49]) {
    c.strokeStyle = n > 35 ? '#c597da' : '#f7be76'
    c.lineWidth = n % 2 ? 2 : 3
    c.beginPath()
    c.roundRect(-382 + n, -267 + n, 764 - n * 2, 534 - n * 2, 67 - n)
    c.stroke()
  }
  if (interior?.pattern === 'plain') return
  if (interior?.pattern === 'sun') {
    c.strokeStyle = interior.trim ?? '#fcd895'
    for (let i = 0; i < 32; i++) {
      c.beginPath()
      c.moveTo(-16, 141)
      c.lineTo(0, i % 2 ? 183 : 211)
      c.lineTo(16, 141)
      c.stroke()
      c.rotate(Math.PI / 16)
    }
    return
  }
  for (const s of [-1, 1]) {
    for (let i = -10; i <= 10; i++)
      star(c, i * 30, 238 * s, i % 2 ? 4 : 10, i % 2 ? '#a27ab9' : '#ffc881')
    for (let i = -6; i <= 6; i++)
      star(c, 353 * s, i * 30, i % 2 ? 4 : 10, i % 2 ? '#a27ab9' : '#ffc881')
    for (const side of [-1, 1]) {
      star(c, 327 * s, 215 * side, 18, '#ffda98')
      star(c, 295 * s, 175 * side, 19, '#c48ceb')
    }
  }
  c.strokeStyle = '#936ab0'
  c.lineWidth = 2
  for (const r of [161, 186, 194]) {
    c.beginPath()
    c.ellipse(0, 0, r * 1.41, r, 0, 0, Math.PI * 2)
    c.stroke()
  }
  for (let i = 0; i < 24; i++)
    star(
      c,
      247 * Math.cos((i * Math.PI) / 12),
      174 * Math.sin((i * Math.PI) / 12),
      i % 3 ? 4 : 12,
      '#daaaea',
    )
  c.scale(1, 0.63)
  haze(c, 0, 42, 314, '#130e26ee')
}
function velvet(c: Brush, interior?: Interior) {
  c.fillStyle = interior?.cloth ?? '#10434c'
  c.fillRect(0, 0, 770, 416)
  haze(c, 356, 170, 410, interior?.cloth ? '#ffffff25' : '#319581')
  for (const n of [15, 24]) {
    c.strokeStyle = '#f5d496'
    c.lineWidth = n === 15 ? 4 : 2
    c.beginPath()
    c.roundRect(n, n, 770 - n * 2, 416 - n * 2, 35)
    c.stroke()
  }
  for (const x of [56, 714]) for (const y of [56, 360]) star(c, x, y, 21, '#ffdb93')
  c.strokeStyle = '#f7d79877'
  for (const r of [107, 141, 146]) {
    c.beginPath()
    c.arc(385, 208, r, 0, Math.PI * 2)
    c.stroke()
  }
  for (let i = 0; i < 16; i++)
    star(
      c,
      385 + 124 * Math.cos((i * Math.PI) / 8),
      208 + 124 * Math.sin((i * Math.PI) / 8),
      i % 2 ? 4 : 12,
      '#efce8b',
    )
  for (const x of [153, 617]) haze(c, x, 229, 128, '#051931bb')
}
function sky(c: Brush, interior?: Interior) {
  const day = interior?.lights === 'day',
    moon = interior?.lights === 'moon'
  const rnd = seed(),
    gradient = c.createLinearGradient(0, 0, 0, 240)
  gradient.addColorStop(0, day ? '#4284d8' : moon ? '#131943' : '#262563')
  gradient.addColorStop(0.65, day ? '#a6ebff' : moon ? '#4b59a7' : '#9867ba')
  gradient.addColorStop(1, day ? '#ffebb3' : moon ? '#9290ee' : '#f89c76')
  c.fillStyle = gradient
  c.fillRect(0, 0, 460, 240)
  if (day) {
    c.fillStyle = '#fffee7bf'
    for (const [x, y] of [
      [71, 86],
      [356, 57],
      [406, 114],
    ]) {
      for (let i = -1; i <= 1; i++) {
        c.beginPath()
        c.ellipse(x + 26 * i, y + Math.abs(i) * 9, 30, i ? 12 : 21, 0, 0, Math.PI * 2)
        c.fill()
      }
    }
  } else for (let i = 0; i < 80; i++) star(c, rnd() * 460, rnd() * 185, rnd() * 6, '#ffeac2')
  haze(c, 224, 80, 87, '#ffcb898c')
  c.fillStyle = moon ? '#dcf0ff' : '#fff0bc'
  c.beginPath()
  c.arc(224, 80, 45, 0, Math.PI * 2)
  c.fill()
  for (let i = 0; i < 2; i++) {
    c.fillStyle = day ? (i ? '#217370' : '#6bc2ad') : i ? '#231e45' : '#594585'
    c.beginPath()
    c.moveTo(0, 240)
    for (let x = 0; x <= 506; x += 46) c.lineTo(x, 111 + rnd() * 71 + i * 50)
    c.lineTo(460, 240)
    c.fill()
  }
  for (const x of [103, 350]) {
    c.fillStyle = '#402840'
    c.fillRect(x, 0, 10, 240)
  }
}
export function Inlay({
  art,
  interior,
  theme = 'twilight',
}: {
  interior?: Interior
  theme?: 'twilight' | 'garden' | 'neon'
  art: 'floor' | 'table' | 'sky' | 'lamp'
}) {
  const [w, h] =
    art === 'floor'
      ? [1300, 950]
      : art === 'table'
        ? [770, 416]
        : art === 'sky'
          ? [460, 240]
          : [160, 160]
  // Changing the table fabric should not redraw the large floor texture.
  const key =
    art === 'floor'
      ? JSON.stringify([interior?.floor, interior?.rug, interior?.pattern, interior?.trim])
      : art === 'sky'
        ? interior?.lights
        : art === 'table'
          ? interior?.cloth
          : undefined
  const map = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const c = canvas.getContext('2d')!
    if (art === 'lamp') haze(c, 80, 80, 80, theme === 'neon' ? '#ff5cd68f' : '#ffbb578f')
    else ({ floor: parquet, table: velvet, sky })[art](c, interior)
    if (
      theme !== 'twilight' &&
      art !== 'lamp' &&
      !(art === 'sky' && interior?.lights === 'day') &&
      !(art === 'table' && interior?.cloth) &&
      !(art === 'floor' && interior?.rug)
    ) {
      c.resetTransform()
      c.globalCompositeOperation = 'color'
      c.globalAlpha = art === 'sky' ? 0.55 : 0.7
      c.fillStyle =
        theme === 'garden'
          ? art === 'floor'
            ? '#4f936d'
            : '#90de96'
          : art === 'table'
            ? '#673fb5'
            : '#6d3fee'
      c.fillRect(0, 0, w, h)
      if (theme === 'neon' && art === 'floor') {
        c.globalCompositeOperation = 'screen'
        c.strokeStyle = '#7eddff55'
        c.lineWidth = 2
        for (let x = 0; x < w; x += 65) c.strokeRect(x, 0, 65, h)
        for (let y = 0; y < h; y += 63) c.strokeRect(0, y, w, 63)
      }
    }
    const tex = new CanvasTexture(canvas)
    tex.colorSpace = SRGBColorSpace
    return tex
  }, [art, w, h, theme, key])
  useEffect(() => () => map.dispose(), [map])
  return (
    <meshBasicMaterial
      map={map}
      toneMapped={false}
      transparent={art === 'lamp'}
      depthWrite={art !== 'lamp'}
    />
  )
}
