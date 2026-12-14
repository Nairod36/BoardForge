import {
  galeFace,
  type Variant,
  galeColors,
  galeInk,
  galeMarks,
  galeSuit,
  ranks,
  suits,
  skyInk,
  skies,
} from '@tableverse/game-schema'

// 256 × 352 print on the upper surface of the atelier card.
export function cardInk(c: CanvasRenderingContext2D, id: string, card: number, v?: Variant) {
  if (id === 'gale') return printGale(c, card, v)
  const joker = card >= 52,
    sky = id === 'aurora',
    suit = (card / 13) | 0
  const ink = joker ? '#7948a4' : sky ? skyInk[suit] : suit % 2 ? '#b92342' : '#18253c'
  const paper = sky ? '#171831' : '#fff8df'
  const rank = joker ? '★' : sky ? String((card % 13) + 1) : ranks[card % 13]
  const mark = joker ? '✦' : sky ? ['☀', '✦', '◆', '☾'][suit] : suits[suit]
  c.save()
  function frame(inset: number, r: number) {
    c.beginPath()
    c.roundRect(inset, inset, 256 - inset * 2, 352 - inset * 2, r)
  }
  c.fillStyle = paper
  frame(1, 19)
  c.fill()
  c.strokeStyle = ink
  c.lineWidth = 4
  frame(8, 15)
  c.stroke()
  c.fillStyle = ink
  for (let i = 0; i < 2; i++) {
    c.font = '900 62px system-ui'
    c.fillText(rank, 42, 50, 59)
    c.font = 'bold 54px Georgia,serif'
    c.fillText(mark, 42, 106, 54)
    c.translate(256, 352)
    c.rotate(Math.PI)
  }
  if (sky || joker) {
    c.lineWidth = 3
    for (let i = 0; i < 3; i++) {
      c.beginPath()
      c.ellipse(128, 176, 90, 49, ((i + 1) * Math.PI) / 3, 0, Math.PI * 2)
      c.stroke()
    }
    c.fillStyle = paper
    c.beginPath()
    c.arc(128, 176, 54, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = ink
    c.font = '900 78px system-ui'
    c.fillText(rank, 128, 176, 98)
    c.font = 'bold 25px system-ui'
    c.fillText(joker ? (sky ? 'COMÈTE' : 'JOKER') : skies[suit].toUpperCase(), 118, 293, 141)
  } else {
    c.font = 'bold 158px Georgia,serif'
    c.fillText(mark, 128, 178, 132)
    if (card % 13 >= 9 && card % 13 < 12) {
      c.fillStyle = paper
      c.font = '900 51px Georgia,serif'
      c.fillText(rank, 128, 174, 49)
    }
  }
  c.restore()
}

// The corners use both colour and a shape, even in a tightly fanned hand.
function printGale(c: CanvasRenderingContext2D, card: number, v?: Variant) {
  const { rank, amount, symbol: caption, custom } = galeFace(card, v),
    suit = galeSuit(card)
  const wild = rank === 10,
    accent = wild ? '#fff2cb' : galeInk[suit],
    night = '#131e33'
  const symbol =
    custom && rank < 5
      ? caption.slice(0, 3)
      : ['1', '2', '3', '4', '5', '+' + amount, '↶', '⊘', '', '', '✧'][rank]
  const glyph = (x: number, y: number, scale: number) => {
    c.save()
    c.translate(x, y)
    c.scale(scale, scale)
    if (rank === 8 || rank === 9) {
      const path =
        rank === 8
          ? 'M0 -45 L41 -30 Q43 23 0 46 Q-43 23 -41 -30Z M0 -29 L-25 -19 Q-23 9 0 27Z'
          : 'M-5 -48 L35 -48 L9 -10 L38 -10 L-26 50 L-7 7 L-36 7Z'
      c.fill(new Path2D(path), 'evenodd')
    } else {
      c.font = '900 112px system-ui'
      c.fillText(symbol, 0, 2, 125)
    }
    c.restore()
  }
  c.save()
  c.beginPath()
  c.roundRect(1, 1, 254, 350, 19)
  c.fillStyle = '#fff2d6'
  c.fill()
  c.beginPath()
  c.roundRect(8, 8, 240, 336, 14)
  c.fillStyle = night
  c.fill()
  c.clip()
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 4; j++) {
      c.beginPath()
      c.moveTo(38 + j * 31, 0)
      c.bezierCurveTo(222 + j * 23, 54, 66 + j * 47, 141, 267, 176 - j * 28)
      c.strokeStyle = wild ? galeInk[j] : accent
      c.lineWidth = j === 3 ? 15 : 4
      c.stroke()
    }
    c.fillStyle = accent
    glyph(47, 50, 0.53)
    c.font = '900 38px system-ui'
    c.fillText(wild ? '✦' : galeMarks[suit], 47, 99, 52)
    c.translate(256, 352)
    c.rotate(Math.PI)
  }
  c.translate(128, 176)
  c.beginPath()
  for (let j = 0; j < 12; j++) {
    const a = (Math.PI * j) / 6,
      r = j % 2 ? 76 : 91
    c.lineTo(Math.cos(a) * r, Math.sin(a) * r)
  }
  c.closePath()
  c.lineWidth = 11
  c.strokeStyle = night
  c.stroke()
  c.fillStyle = accent
  c.fill()
  c.fillStyle = night
  glyph(0, 0, 1)
  c.font = '800 22px system-ui'
  c.fillStyle = night
  c.beginPath()
  c.roundRect(-102, 88, 168, 42, 12)
  c.fill()
  c.fillStyle = '#fff2d6'
  c.fillText((rank < 5 && !custom ? galeColors[suit] : caption).toUpperCase(), -18, 110, 152)
  c.restore()
}
