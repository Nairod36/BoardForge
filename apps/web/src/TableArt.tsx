import { useId } from 'react'
import { assets } from '@tableverse/asset-library'
import { thumbnail } from '@tableverse/renderer'
import type { Kind } from '@tableverse/game-schema'
import { Flame, MoonStar, Sparkles } from 'lucide-react'

// Shared miniature materials, different compositions for each world.
const scenes: Record<string, [string, string, string, string]> = {
  astraBanners: ['#1e2955', '#ff9564', '#564063', '#241f40'],
  astraBeacon: ['#69395d', '#ffce78', '#b05946', '#642c38'],
  astraLight: ['#165163', '#ffe198', '#317274', '#183f46'],
  path: ['#262062', '#9adfff', '#6454b3', '#312e71'],
  ether: ['#0a1539', '#5a50be', '#352b75', '#161530'],
  kingdom: ['#317c9b', '#ffe7a0', '#70994a', '#264d3f'],
  arcane: ['#27133c', '#b54790', '#612655', '#2a153b'],
}
export function TableArt({ id }: { id: string }) {
  const key = useId().replace(/:/g, '')
  const [sky, glow, hill, land] = scenes[id]
  const night = id === 'ether' || id === 'arcane' || id === 'path'
  const mini = (k: Kind, x: number, y: number, size: number, color = assets[k][1]) => (
    <image
      href={thumbnail(k, color)}
      x={x - size / 2}
      y={y - size}
      width={size}
      height={size}
      style={{ filter: 'drop-shadow(0px 5px 3px #10082369)' }}
    />
  )
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 360 160"
      preserveAspectRatio="xMidYMid slice"
      style={{ height: 139, width: '100%', background: sky, flexShrink: 0 }}
    >
      <defs>
        <linearGradient id={key + 'sky'} x2="0%" y2="100%">
          <stop stopColor={sky} />
          <stop offset="68%" stopColor={glow} />
        </linearGradient>
        <radialGradient id={key + 'sun'}>
          <stop stopColor="#fffcc4" stopOpacity=".7" />
          <stop offset="1" stopColor={glow} stopOpacity="0" />
        </radialGradient>
      </defs>
      <path fill={'url(#' + key + 'sky)'} d="M0 0H360V160H0Z" />
      {!night && (
        <g>
          <circle cx="187" cy="73" r="100" fill={'url(#' + key + 'sun)'} />
          <circle cx="187" cy="73" r="38" fill="#fff4be" />
        </g>
      )}
      {night &&
        Array.from({ length: 36 }, (_, i) => (
          <circle
            key={i}
            fill="#fff1b4"
            cx={(71 * i) % 360}
            cy={(i * i * 3) % 104}
            r={i % 5 === 0 ? 1.4 : 0.75}
          />
        ))}
      <path
        fill={hill}
        opacity=".64"
        d="M0 50L28 36 61 71 92 51 156 97 190 84 230 93 280 43 318 62 350 28 360 35V160H0Z"
      />
      <path fill={hill} d="M0 83L38 65 83 91 130 79 212 111 310 75 360 91V160H0Z" />
      <path fill={land} d="M0 90Q78 101 164 113T360 86V160H0Z" />
      {id === 'astraBanners' && (
        <>
          {[0, 1].map((i) => (
            <g key={i} transform={i ? 'translate(360 0) scale(-1 1)' : ''}>
              <path d="M0 93H54V68H68V77H82V68H96V129H0Z" fill="#282745" />
              <path d="M52 112V22" stroke="#f4c07c" strokeWidth="3" />
              <path d="M53 24L96 36 82 46 90 64 53 54Z" fill={i ? '#ff5963' : '#509af3'} />
              <path d="M70 34l7 9-7 8-7-9Z" fill="#fff1bf" />
            </g>
          ))}
          {mini('bridge', 180, 153, 119)}
          {mini('knight', 99, 151, 126, '#438dfe')}
          {mini('knight', 258, 151, 126, '#f24d62')}
        </>
      )}
      {id === 'astraBeacon' && (
        <>
          <path
            d="M48 117L180 67 304 117 48 117"
            fill="none"
            stroke="#f9dd88"
            strokeWidth="2.5"
            strokeDasharray="4 5"
          />
          {[54, 180, 306].map((x, i) => (
            <g key={i}>
              <ellipse
                cx={x}
                cy={i === 1 ? 104 : 121}
                rx="37"
                ry="10"
                fill="#fbcc66"
                stroke="#ffefa7"
                strokeWidth="2"
              />
              {mini(
                'crystal',
                x,
                i === 1 ? 110 : 123,
                i === 1 ? 98 : 60,
                i === 1 ? '#ffd348' : '#54f4ee',
              )}
            </g>
          ))}
          {mini('wizard', 113, 160, 93)}
          {mini('seer', 248, 161, 97)}
        </>
      )}
      {id === 'astraLight' && (
        <>
          <path d="M192 82L8 160H270Z" fill="#ffecaa" opacity=".22" />
          {[4, 48, 100, 263, 310, 358].map((x, i) => (
            <g key={x}>{mini('tree', x, i % 2 ? 132 : 163, 110 + ((i * 7) % 3) * 32, '#21735a')}</g>
          ))}
          {mini('wizard', 166, 155, 137, '#397ca6')}
          {mini('flag', 237, 149, 83)}
        </>
      )}
      {id === 'path' && (
        <>
          <path
            d="M0 139Q55 93 177 118T289 80Q274 66 219 66"
            stroke="#9584df"
            strokeWidth="28"
            fill="none"
          />
          <path
            d="M0 139Q55 93 177 118T289 80Q274 66 219 66"
            stroke="#fff3c2"
            strokeWidth="19"
            strokeDasharray="20 5"
            fill="none"
          />
          {mini('flag', 236, 73, 68)}
          {mini('crystal', 53, 154, 98)}
          {mini('pawn', 125, 132, 110, '#fa6478')}
          {mini('die', 201, 149, 80)}
          {mini('crystal', 323, 161, 121)}
        </>
      )}
      {id === 'kingdom' && (
        <>
          <path fill="#9fc36b" d="M0 144Q144 83 360 132V160H0Z" />
          <path d="M138 160L174 122H192L227 160" fill="#ffcf8a" />
          {mini('oak', 61, 145, 105)}
          {mini('oak', 283, 127, 76)}
          {mini('castle', 176, 144, 153)}
          {mini('coins', 275, 157, 91)}
        </>
      )}
      {id === 'ether' && (
        <>
          {[1, 2, 3].map((n) => (
            <circle
              key={n}
              cx="180"
              cy="78"
              r={n * 24 + 23}
              fill="none"
              stroke="#71eeff"
              strokeDasharray={n === 2 ? '4 6' : '100 15'}
              opacity={0.75 - n * 0.15}
              strokeWidth="2"
            />
          ))}
          {mini('gate', 180, 151, 153)}
          {mini('ember', 79, 155, 117)}
          {mini('warden', 283, 155, 117)}
        </>
      )}
      {id === 'arcane' && (
        <>
          <circle
            cx="180"
            cy="98"
            r="81"
            fill="none"
            stroke="#f6c36a"
            strokeWidth="2"
            strokeDasharray="2 6"
          />
          {[Flame, MoonStar, Sparkles].map((Icon, i) => (
            <g key={i} transform={'rotate(' + [-23, 23, 0][i] + ' 180 218)'}>
              <rect
                x="143"
                y="26"
                width="74"
                height="111"
                rx="7"
                fill={['#952d55', '#214776', '#473580'][i]}
                stroke="#ffd68a"
                strokeWidth="2"
              />
              <rect x="149" y="32" width="62" height="99" rx="5" fill="none" stroke="#ffd68a" />
              <Icon x="160" y="62" size={40} stroke="#ffe19c" strokeWidth={1.4} />
              <path d="M176 45l4-6 4 6-4 6ZM176 118l4-6 4 6-4 6Z" fill="#ffedc8" />
            </g>
          ))}
          {mini('potion', 54, 154, 87)}
          {mini('crystal', 310, 150, 86)}
        </>
      )}
    </svg>
  )
}
export const hasTableArt = (id: string) => Object.hasOwn(scenes, id)
