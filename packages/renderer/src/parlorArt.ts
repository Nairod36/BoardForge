import { parlorFace, type Title } from '@tableverse/game-schema'
type Ink = CanvasRenderingContext2D
const gold = '#e6b565',
  paper = '#fff2d4',
  navy = '#172c3c'
const skies = [
  ['#22284e', '#9481b3', '#fbce83'],
  ['#392e51', '#ea7656', '#fff1af'],
  ['#246b81', '#84c4b9', '#ffd1ac'],
  ['#162747', '#397381', '#f69569'],
  ['#602e43', '#ce563c', '#ffc365'],
  ['#173959', '#49ada3', '#f2de96'],
  ['#281d4a', '#5b5196', '#e4bfdb'],
  ['#704060', '#e38f98', '#ffe3ad'],
  ['#2e4c81', '#9dc5d9', '#fcf4db'],
  ['#14283c', '#647694', '#efae64'],
  ['#883934', '#d88e52', '#fff2ba'],
]
// Small cuts of the same woodblock form the focal subjects of the dream cards.
const subjects = [
  'M17 88L9 19 39 38 63 38 92 16 82 85 51 107Z M25 61L40 67 41 74Z M77 61L61 67 60 74Z M42 90L59 90 51 99Z',
  'M44 53A25 25 0 1 1 56 53V75H77V86H66V95H56V106H44Z M37 28A13 13 0 1 0 63 28A13 13 0 1 0 37 28',
  'M1 77H99L82 95H22Z M47 5V71H8Z M54 19Q91 49 88 71H54Z',
  'M14 13H86V22H78Q78 42 58 57Q78 70 78 93H86V102H14V93H22Q22 74 42 57Q22 42 22 22H14Z M30 22Q31 42 50 52Q69 42 70 22Z M31 93L50 71 69 93Z',
  'M-8 57Q11 27 52 53Q77 66 85 42L73 22Q89 23 91 34Q94 22 108 21L95 45Q84 93 35 84L12 96 18 80Q-6 77 -8 57 M5 59A3 3 0 1 0 11 59A3 3 0 1 0 5 59',
  'M7 98V49H1L18 16 34 49H27V62H40V26H32L50 0 68 26H60V62H73V49H67L83 16 99 49H93V98H59V81Q50 66 41 81V98Z',
  'M35 55V16L87 4V75C88 97 50 99 58 79Q60 70 78 69V25L44 34V87C44 104 7 116 10 94Q12 82 35 81Z',
  'M44 80C38 62 10 51 17 26C26 -4 75 -4 83 26C90 51 62 62 56 80Z M40 87H60L56 99H44Z M48 8Q24 28 49 69Q34 30 48 8',
  'M8 9L32 24Q50 20 68 24L92 9L84 76Q51 124 16 76Z M19 46A13 13 0 1 0 45 46A13 13 0 1 0 19 46 M55 46A13 13 0 1 0 81 46A13 13 0 1 0 55 46 M42 65H58L50 78Z',
  'M10 100V46A40 40 0 0 1 90 46V100H80V46A30 30 0 0 0 20 46V100Z M27 100V46A23 23 0 0 1 73 46V100Z M58 69A4 4 0 1 0 66 69A4 4 0 1 0 58 69',
]
const sigils = [
  'M44 78V18L50 3 56 18V78H76V85H55V101H45V85H24V78Z',
  'M50 7L89 23V51Q83 83 50 101Q17 83 11 51V23Z M50 20V86Q75 68 77 48V30Z',
  'M50 0L58 39 91 12 62 49 102 53 62 58 91 93 58 67 50 107 42 67 9 93 38 58 -2 53 38 49 9 12 42 39Z',
  'M50 3Q84 47 84 68A34 34 0 0 1 16 68Q16 47 50 3 M28 63Q24 90 51 91Q34 80 28 63',
  'M62 0L13 62H46L32 107 89 40H54Z',
]
function stamp(c: Ink, path: string, x: number, y: number, size: number, color: string) {
  c.save()
  c.translate(x - size / 2, y - size * 0.53)
  c.scale(size / 100, size / 100)
  c.fillStyle = color
  c.fill(new Path2D(path), 'evenodd')
  c.restore()
}
function dot(c: Ink, x: number, y: number, r: number, fill: string) {
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.fillStyle = fill
  c.fill()
}
function ring(c: Ink, x: number, y: number, r: number, color: string) {
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.strokeStyle = color
  c.stroke()
}
function text(c: Ink, s: string, x: number, y: number, size: number, color: string, max = 260) {
  c.fillStyle = color
  c.font = 'bold ' + size + 'px Georgia,serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillText(s, x, y, max)
}
function sky(c: Ink, k: number) {
  const [top, mid, light] = skies[k]
  const grad = c.createLinearGradient(0, 0, 0, 416)
  grad.addColorStop(0, top)
  grad.addColorStop(0.67, mid)
  grad.addColorStop(1, light)
  c.fillStyle = grad
  c.fillRect(0, 0, 300, 440)
  for (let i = 0; i < 60; i++)
    dot(c, (i * 73 + k * 19) % 300, (i * i * 17 + 3 * i) % 266, i % 5 === 0 ? 2 : 1, paper)
  dot(c, 150, 177, 89, light)
  if (!k) dot(c, 183, 151, 74, top)
  if (k === 2)
    for (let j = 0; j < 5; j++)
      ring(c, 150, 205, 104 + j * 6, ['#ef7970', gold, paper, '#93dbcd', navy][j])
  if (k === 3 || k === 6 || k === 9)
    for (let j = 0; j < 4; j++) stamp(c, 'M2 86L97 2 12 90Z', 75 + j * 62, 57 + j * 7, 57, paper)
  for (let j = 0; j < 4; j++) {
    c.fillStyle = [top + '88', top, navy, '#0d1b2a'][j]
    c.beginPath()
    c.moveTo(0, 440)
    for (let x = 0; x <= 300; x += 5) {
      const h = k === 5 ? 10 : 42 - j * 7
      c.lineTo(
        x,
        285 + j * 34 + h * Math.sin(x * 0.027 + j * 5 + k) + Math.cos(x * 0.057 + k) * h * 0.32,
      )
    }
    c.lineTo(300, 440)
    c.fill()
  }
  for (let j = 0; j < 25; j++) {
    c.fillStyle = light + '88'
    c.fillRect((j * 59) % 267, 341 + ((j * 17) % 66), 5 + ((j * 11) % 23), 1.6)
  }
}
export function faceArt(c: Ink, id: Title, n: number) {
  c.save()
  c.scale(c.canvas.width / 300, c.canvas.height / 440)
  const red = '#ad382b'
  c.fillStyle = paper
  c.fillRect(0, 0, 300, 440)
  if (n < 0) {
    c.fillStyle = id === 'scopa' ? '#8f352b' : id === 'visions' ? '#473362' : navy
    c.fillRect(0, 0, 300, 440)
    c.strokeStyle = gold + '77'
    c.lineWidth = 2
    for (let j = -460; j < 460; j += 22) {
      c.beginPath()
      c.moveTo(0, j)
      c.lineTo(300, j + 300)
      c.moveTo(300, j)
      c.lineTo(0, j + 300)
      c.stroke()
    }
    dot(c, 150, 220, 86, navy)
    ring(c, 150, 220, 81, gold)
    stamp(c, sigils[2], 150, 220, 125, gold)
  } else if (id === 'visions') {
    sky(c, Math.floor(n / 10))
    stamp(c, subjects[n % 10], 150, 192, 122, '#151b30')
  } else if (id === 'battlecards') {
    const i = n % 5,
      color = ['#b34031', '#336a90', '#b97921', '#20785e', '#765399'][i]
    const g = c.createRadialGradient(150, 170, 15, 150, 170, 185)
    g.addColorStop(0, color)
    g.addColorStop(1, '#101725')
    c.fillStyle = g
    c.fillRect(0, 0, 300, 440)
    for (let j = 0; j < 28; j++) {
      c.save()
      c.translate(150, 175)
      c.rotate((j * Math.PI) / 14)
      c.fillStyle = gold + '88'
      c.fillRect(-1, 96, 2, j % 2 ? 16 : 35)
      c.restore()
    }
    ring(c, 150, 175, 93, gold)
    stamp(c, sigils[i], 150, 175, 135, paper)
    text(c, ['LAME', 'GARDE', 'RAYON', 'SOURCE', 'CHARGE'][i], 150, 340, 39, paper)
    text(
      c,
      ['5 dégâts', '−6  /  riposte 2', '3 directs', '+4 PV', '+4 attaque'][i],
      150,
      392,
      31,
      gold,
    )
  } else if (id === 'tarot' && n >= 56) {
    sky(c, (n - 56) % 11)
    const v = n === 77 ? 'EXCUSE' : String(n - 55)
    text(c, v, 150, 185, v.length > 2 ? 51 : 128, navy)
    text(c, n === 77 ? '★' : 'ATOUT', 150, 380, 34, paper)
  } else {
    const f = parlorFace(id, n),
      suit = f.slice(-1),
      rank = f.slice(0, -1),
      color = '♥♦'.includes(suit) ? red : navy
    for (let j = 0; j < 2; j++) {
      text(c, rank, 48, 55, 54, color, 63)
      text(c, suit, 48, 108, 44, color)
      c.translate(300, 440)
      c.rotate(Math.PI)
    }
    ring(c, 150, 220, 89, gold)
    ring(c, 150, 220, 94, gold)
    if (id === 'scopa' && suit === '♦') {
      dot(c, 150, 220, 80, '#dda338')
      ring(c, 150, 220, 71, red)
      text(c, rank, 150, 226, 104, navy)
    } else if ('VCDR'.includes(rank)) {
      stamp(c, 'M10 31L33 50 50 13 67 50 90 31 78 79H22Z M22 85H78V94H22Z', 150, 187, 128, color)
      text(c, suit, 150, 265, 60, color)
    } else text(c, suit, 150, 233, 151, color)
  }
  c.lineWidth = 4
  c.strokeStyle = gold
  c.strokeRect(11, 11, 278, 418)
  c.restore()
}
export function coverArt(canvas: HTMLCanvasElement | null, id: Title) {
  if (!canvas) return
  const c = canvas.getContext('2d')!
  const hand: Record<string, number[]> = {
    visions: [23, 67, 15],
    battlecards: [1, 0, 4],
    scopa: [1, 36, 28],
    tarot: [67, 25, 76],
  }
  c.fillStyle = navy
  c.fillRect(0, 0, 600, 400)
  for (let j = 0; j < 3; j++) {
    const face = document.createElement('canvas')
    face.width = 300
    face.height = 440
    const ink = face.getContext('2d')!
    if (hand[id]) faceArt(ink, id, hand[id][j])
    else {
      sky(ink, id === 'quays' ? 5 : id === 'lexicon' ? 1 : 9)
      if (id === 'lexicon') text(ink, 'MOT'[j], 150, 190, 158, navy)
      else stamp(ink, subjects[(id === 'quays' ? [5, 2, 1] : [1, 9, 3])[j]], 150, 186, 123, navy)
    }
    c.save()
    c.translate(300 + (j - 1) * 140, 206 + Math.abs(j - 1) * 25)
    c.rotate((j - 1) * 0.24)
    c.shadowColor = '#050914bb'
    c.shadowBlur = 25
    c.drawImage(face, -100, -146, 200, 292)
    c.restore()
  }
}

// Case files use profile cut-outs, buildings and clock faces instead of suit icons.
export function evidence(c: Ink, index: number, ink: string, base: string) {
  c.save()
  c.translate(c.canvas.height * 0.52, c.canvas.height * 0.5)
  const scale = c.canvas.height / 132
  c.scale(scale, scale)
  if (index < 4) {
    dot(c, 0, 0, 48, ink)
    c.fillStyle = base
    c.fill(
      new Path2D(
        'M-33 30Q-30 19 -10 15L-10 3Q-23 -31 4 -31Q22 -30 19 -14L25 -4L19 -3L17 7L7 8L7 15Q24 17 30 32Q-3 55 -33 30',
      ),
    )
    c.fillStyle = ink
    c.fill(
      new Path2D(
        [
          'M-24 -2Q-34 -50 24 -29L4 -13L-4 -3L-6 19L-33 18Z',
          'M-24 -7L-18 -37L9 -37L26 -19L1 -15L-3 -1L-13 6Z',
          'M-26 -12Q0 -47 21 -20L5 -13L-9 11L-26 23Z',
          'M-24 -22L29 -13L27 -8L-29 -12Z',
        ][index],
      ),
    )
    if (index === 2) dot(c, -23, -13, 13, ink)
  } else if (index < 8) {
    stamp(
      c,
      [
        'M5 94V43L50 7L95 43V94Z M15 44V84H43V23Z M57 23V84H85V44Z M23 46V83H30V46Z',
        subjects[2],
        'M0 98V42L32 24V42L61 24V42L72 36V6H85V29L99 22V98Z M12 61H26V78H12Z M40 61H54V78H40Z M68 61H82V78H68Z',
        subjects[5],
      ][index - 4],
      0,
      0,
      78,
      ink,
    )
  } else {
    c.strokeStyle = ink
    c.lineWidth = 4
    ring(c, 0, 0, 40, ink)
    ring(c, 0, 0, 46, ink)
    c.fillStyle = ink
    c.fillRect(-2, -34, 4, 37)
    c.rotate(((index - 11) * Math.PI) / 6)
    c.fillRect(-3, -26, 6, 30)
  }
  c.restore()
}
