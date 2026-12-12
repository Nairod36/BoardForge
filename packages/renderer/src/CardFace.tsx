import { useEffect, useMemo } from 'react'
import { CanvasTexture, SRGBColorSpace } from 'three'
import type { Card, DuelRole } from '@tableverse/game-schema'

const hues: Record<string, string> = {
  Rubis: '#b32e4c',
  Ambre: '#c46010',
  Soleil: '#ad801b',
  Jade: '#087662',
  Azur: '#3058a0',
  '♦': '#ba2947',
  '♥': '#ba2947',
}

function paintDuel(ctx: CanvasRenderingContext2D, card: Card, role: DuelRole) {
  const horizontal = role === 'shield'
  const w = horizontal ? 384 : 256,
    h = horizontal ? 256 : 384
  // Keep the counter upright on the quarter-turned shield.
  if (horizontal) {
    ctx.translate(256, 0)
    ctx.rotate(Math.PI / 2)
  }
  const accent =
    role === 'attack' ? '#915419' : horizontal ? (card.power ? '#145a77' : '#6b6870') : '#ab2346'
  const label = { attack: 'ATTAQUE', shield: card.power ? 'BOUCLIER' : 'BRISÉ', life: 'VIE' }[role]
  ctx.fillStyle = '#fff6db'
  ctx.fillRect(0, 0, w, h)
  ctx.strokeStyle = accent
  ctx.lineWidth = 4
  ctx.strokeRect(9, 9, w - 18, h - 18)
  ctx.fillStyle = accent
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = 'bold 30px sans-serif'
  ctx.fillText(label, w / 2, horizontal ? 46 : 85)
  ctx.font = 'bold ' + (horizontal ? 132 : 154) + 'px Georgia,serif'
  ctx.fillText(String(card.power), w / 2, horizontal ? 149 : 200)
  ctx.fillStyle = hues[card.family ?? ''] ?? '#252036'
  ctx.font = 'bold 36px Georgia,serif'
  ctx.fillText(card.name, horizontal ? 55 : 62, 43, 78)
  ctx.fillText(card.name, w - 62, h - 39, 78)
  if (!horizontal) {
    ctx.fillStyle = accent
    ctx.font = 'bold 48px serif'
    ctx.fillText(role === 'life' ? '♥' : '✦', w / 2, 301)
  }
}

export function CardFace({ card, role }: { card: Card; role?: DuelRole }) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 256
    canvas.height = 384
    const ctx = canvas.getContext('2d')!
    if (role) paintDuel(ctx, card, role)
    else {
      ctx.fillStyle = '#fff8ea'
      ctx.fillRect(0, 0, 256, 384)
      ctx.strokeStyle = ctx.fillStyle = hues[card.family ?? ''] ?? '#26213c'
      ctx.lineWidth = 4
      ctx.strokeRect(9, 9, 238, 366)
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = 'bold 34px sans-serif'
      ctx.fillText(card.name, 128, 48, 204)
      ctx.font = 'bold 132px sans-serif'
      ctx.fillText(card.rank ?? card.name, 128, 187, 204)
      ctx.font = 'bold 54px sans-serif'
      ctx.fillText(card.family ?? '◆', 128, 308, 198)
    }
    const map = new CanvasTexture(canvas)
    map.colorSpace = SRGBColorSpace
    map.anisotropy = 4
    return map
  }, [card.name, card.rank, card.family, card.power, role])
  useEffect(() => () => texture.dispose(), [texture])
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.072, 0]}>
      <planeGeometry args={[0.694, 1.033]} />
      <meshBasicMaterial map={texture} />
    </mesh>
  )
}
