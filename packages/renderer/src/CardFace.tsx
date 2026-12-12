import { useEffect, useMemo } from 'react'
import { CanvasTexture, SRGBColorSpace } from 'three'
import type { Card } from '@tableverse/game-schema'

const hues: Record<string, string> = {
  Rubis: '#b32e4c',
  Ambre: '#c46010',
  Soleil: '#ad801b',
  Jade: '#087662',
  Azur: '#3058a0',
  '♦': '#ba2947',
  '♥': '#ba2947',
}

export function CardFace({ card }: { card: Card }) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 256
    canvas.height = 384
    const ctx = canvas.getContext('2d')!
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
    const map = new CanvasTexture(canvas)
    map.colorSpace = SRGBColorSpace
    map.anisotropy = 4
    return map
  }, [card.name, card.rank, card.family])
  useEffect(() => () => texture.dispose(), [texture])
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.072, 0]}>
      <planeGeometry args={[0.694, 1.033]} />
      <meshBasicMaterial map={texture} />
    </mesh>
  )
}
