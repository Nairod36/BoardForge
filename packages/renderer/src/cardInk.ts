import { ranks, suits, skyInk, skies } from '@tableverse/game-schema'

// 256 × 352 print on the upper surface of the atelier card.
export function cardInk(c: CanvasRenderingContext2D, id: string, card: number) {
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
