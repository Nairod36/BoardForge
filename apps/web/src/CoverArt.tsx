import { isParlor, parlorIds, emblems } from '@tableverse/game-schema'
import { translate } from './i18n'
import {
  titles,
  millLines,
  millRings,
  type Title,
  collection,
  isClassic,
  isSocialGame,
  type Classic,
  skyInk,
} from '@tableverse/game-schema'
import './collection.css'
import { isCampaign, type CampaignId } from '@tableverse/game-schema'
import { cardInk, thumbnail } from '@tableverse/renderer'

const casts = {
  citadels: ['azurePaladin', 'ashRegent', 'azureTitan'],
  rift: ['azureDrone', 'ashCrawler', 'clubGalleon'],
  briar: ['stag', 'druid', 'wizard'],
  masque: ['ghost', 'jester', 'alchemist'],
} as const
function CampaignArt({ id }: { id: CampaignId }) {
  const ink = collection[id].accent
  return (
    <i
      className="quest-art"
      style={{ background: 'radial-gradient(ellipse at 50% 63%,' + ink + ',#302443 70%,#131327)' }}
    >
      <svg viewBox="0 0 300 200" width="100%" height="100%">
        <circle cx={150} cy={96} r={75} fill={ink} opacity={0.55} />
        <circle cx={150} cy={96} r={80} stroke={ink} fill="none" />
        <circle
          cx={150}
          cy={96}
          r={87}
          stroke={ink}
          fill="none"
          strokeDasharray="2 8"
          strokeWidth="4"
        />
        {[0, 1].map((n) => (
          <g key={n} transform={n ? 'translate(300) scale(-1 1)' : undefined} fill="#231e36">
            {id === 'briar' ? (
              <path d="M0 180V38l34 53h-9l21 30 19-53 22 62 30-19 59 70Z" />
            ) : id === 'citadels' ? (
              <path d="M0 160V56h10v12h15V56H38v75h15V98l10-26 12 26v33l90 30Z" />
            ) : id === 'masque' ? (
              <path d="M0 0H105Q40 92 17 97Q47 148 53 192H0Z" />
            ) : (
              <path d="M0 110L103 153 24 100 180 161H0Z" />
            )}
            <path d="M0 152 Q90 177 160 152V200H0Z" />
          </g>
        ))}
      </svg>
      {casts[id].map((kind, k) => (
        <img
          key={kind}
          alt=""
          src={thumbnail(kind, k === 0 ? '#8cb9cd' : k === 1 ? '#d79581' : ink)}
          style={{
            left: [-6, 50, 12][k] + '%',
            width: (k === 2 ? 76 : 56) + '%',
            bottom: (k === 2 ? 1 : 12) + '%',
          }}
        />
      ))}
    </i>
  )
}
// Use the same 256 × 352 faces as the table. Keep the +2 in front of both powers.
function drawGaleCover(canvas: HTMLCanvasElement | null) {
  const ctx = canvas?.getContext('2d')
  if (!canvas || !ctx) return
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.save()
  ctx.scale(canvas.width / 300, canvas.height / 200)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const draw = (card: number, x: number, y: number, angle: number, width: number) => {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate((angle * Math.PI) / 180)
    ctx.scale(width / 256, width / 256)
    ctx.translate(-128, -176)
    cardInk(ctx, 'gale', card)
    ctx.restore()
  }
  draw(12, 65, 111, -13, 84) // Corail · Demi-tour
  draw(47, 235, 111, 13, 84) // Menthe · Éclair
  draw(26, 150, 94, 0, 96) // Azur · +2
  ctx.restore()
}

const fans: Partial<Record<Classic, string[]>> = {
  hearts: ['A♥', 'D♠', '2♣'],
  oldmaid: ['V♦', 'V♠', 'V♥'],
  gofish: ['7♣', '7♦', '7♠', '7♥'],
  eight: ['8♣', '8♥', '8♠'],
  president: ['R♠', 'A♦', '2♣'],
  battle: ['D♣', 'D♦', '★'],
  blackjack: ['A♥', 'V♠'],
  poker: ['10♥', 'V♥', 'D♥', 'R♥', 'A♥'],
  rummy: ['4♣', '5♣', '6♣', '7♣'],
  aurora: ['3', '9', '5', '11'],
}
function ClassicArt({ id }: { id: Classic }) {
  const cards = fans[id],
    ink = collection[id].accent
  const n = id === 'noughts' ? 3 : id === 'four' ? 7 : 8
  const spots: Partial<Record<Classic, number[]>> = {
    go: [18, 19, 26, 27, 28, 34, 35, 36, 37, 42, 43, 45, 51, 52, 54],
    four: [15, 18, 22, 23, 25, 29, 30, 31, 32, 35, 36, 37, 38, 39, 40],
    reversi: [18, 27, 28, 35, 36, 37, 44, 43],
    draughts: [10, 12, 17, 21, 30, 35, 39, 42, 46, 49, 53],
    noughts: [0, 2, 4, 5, 8],
  }
  const background = 'radial-gradient(ellipse at 54% 125%,' + ink + ',#302543 76%,#19192f)'
  if (id === 'gale')
    return (
      <i className="classic-art" style={{ background }}>
        <canvas
          ref={drawGaleCover}
          width={900}
          height={600}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            filter: 'drop-shadow(0 4px 6px #100c29aa)',
          }}
        />
      </i>
    )
  return (
    <i className="classic-art" style={{ background }}>
      <svg viewBox="0 0 300 200" width="100%" height="100%" aria-hidden="true">
        <circle cx="150" cy="109" r="86" fill="none" stroke={ink} strokeDasharray="2 5" />
        {id === 'mills' ? (
          <g transform="translate(78 30) rotate(-8 72 72)">
            <rect
              x="-10"
              y="-10"
              width="164"
              height="164"
              rx="10"
              fill="#175053"
              stroke={ink}
              strokeWidth="5"
            />
            {millLines.map(([a, b, c]) => (
              <line
                key={a + '-' + c}
                x1={(a % 7) * 24}
                y1={Math.floor(a / 7) * 24}
                x2={(c % 7) * 24}
                y2={Math.floor(c / 7) * 24}
                stroke={ink}
                strokeWidth="2"
              />
            ))}
            {millRings.flat().map((i) => (
              <circle
                key={i}
                cx={(i % 7) * 24}
                cy={Math.floor(i / 7) * 24}
                r={i % 3 === 0 ? 9 : 3}
                stroke={ink}
                fill={i % 2 ? '#f89c74' : '#162637'}
              />
            ))}
          </g>
        ) : id === 'boxes' ? (
          <g transform="translate(78 27) rotate(9 72 72)">
            <rect
              x="-10"
              y="-10"
              width="164"
              height="164"
              rx="10"
              fill="#122341"
              stroke="#5db2cf"
              strokeWidth="4"
            />
            <path d="M0 0h72v36H36v36H0ZM108 72h36v72H72v-36h36Z" fill="#21829e" />
            <path
              d="M0 0h72v36H36v36H0ZM108 72h36v72H72v-36h36Z M108 36V0h36"
              fill="none"
              stroke="#79e7ff"
              strokeWidth="6"
            />
            <path
              d="M36 0v36H0M108 36H72v72H36V72M0 108v36h72M108 144v-36h36"
              stroke="#ff9477"
              strokeWidth="6"
              fill="none"
            />
            {Array.from({ length: 25 }, (_, i) => (
              <circle key={i} cx={(i % 5) * 36} cy={Math.floor(i / 5) * 36} r="4" fill="#fff1cc" />
            ))}
          </g>
        ) : id === 'kalah' ? (
          <g transform="rotate(-12 150 100)">
            <rect x="22" y="45" width="256" height="113" rx="29" fill="#66352c" />
            <rect
              x="22"
              y="40"
              width="256"
              height="110"
              rx="29"
              fill="#ba6745"
              stroke={ink}
              strokeWidth="4"
            />
            {Array.from({ length: 14 }, (_, i) => (
              <g
                key={i}
                transform={
                  'translate(' +
                  (i < 12 ? 75 + (i % 6) * 30 : i === 12 ? 44 : 256) +
                  ' ' +
                  (i < 6 ? 72 : i < 12 ? 118 : 95) +
                  ')'
                }
              >
                <ellipse rx="13" ry={i < 12 ? 16 : 38} fill="#3c2330" stroke={ink} />
                {Array.from({ length: i < 12 ? 1 + (i % 4) : 8 }, (_, j) => (
                  <circle
                    key={j}
                    cx={j % 2 ? 5 : -4}
                    cy={i < 12 ? (j - 1.5) * 5 : j * 8 - 28}
                    r="4.8"
                    fill={['#8ef3e0', '#f7c867', '#fc8665'][j % 3]}
                  />
                ))}
              </g>
            ))}
          </g>
        ) : cards ? (
          cards.map((card, i) => {
            const k = i - (cards.length - 1) / 2
            const color = id === 'aurora' ? skyInk[i] : /[♥♦]/.test(card) ? '#ae253a' : '#282344'
            return (
              <g
                key={card}
                transform={'translate(150 186) rotate(' + k * (cards.length > 3 ? 14 : 24) + ')'}
              >
                <rect
                  x="-45"
                  y="-149"
                  width="90"
                  height="130"
                  rx="10"
                  fill={id === 'aurora' ? '#24213d' : '#fff3d6'}
                  stroke="#392133"
                  strokeWidth="3"
                />
                <rect x="-40" y="-144" width="80" height="120" rx="7" stroke={color} fill="none" />
                <text x="-35" y="-121" fontSize="19" fontWeight="bold" fill={color}>
                  {card}
                </text>
                <text
                  x="0"
                  y="-60"
                  textAnchor="middle"
                  fontSize="54"
                  fontWeight="bold"
                  fill={color}
                >
                  {id === 'aurora' ? card : card.slice(-1)}
                </text>
              </g>
            )
          })
        ) : (
          <g
            transform={
              'translate(150 106) rotate(-12) scale(' +
              156 / n +
              ') translate(' +
              -n / 2 +
              ' ' +
              -n / 2 +
              ')'
            }
          >
            <rect
              x="-.24"
              y="-.24"
              width={n + 0.48}
              height={n + 0.48}
              rx=".22"
              fill="#643d36"
              stroke="#ffc077"
              strokeWidth=".11"
            />
            <rect width={n} height={n} fill={id === 'go' ? '#e9b26b' : '#352744'} />
            {Array.from({ length: n * n }, (_, i) => {
              const x = i % n,
                y = (i / n) | 0,
                j = spots[id]?.indexOf(i) ?? -1
              const light = j % 2 === 1
              const color =
                id === 'four' ? (light ? '#ffe458' : '#ff5845') : light ? '#faf1dc' : '#191d34'
              return (
                <g key={i} transform={'translate(' + x + ' ' + y + ')'}>
                  {id === 'go' ? (
                    <path d="M0 .5H1M.5 0V1" stroke="#67442c" strokeWidth=".04" />
                  ) : (
                    <rect
                      width=".96"
                      height=".96"
                      fill={
                        id === 'four'
                          ? '#437baf'
                          : id === 'reversi'
                            ? '#259374'
                            : id === 'noughts'
                              ? '#68569b'
                              : (x + y) % 2
                                ? '#9b6352'
                                : '#ffe4b7'
                      }
                    />
                  )}
                  {id === 'noughts' && j >= 0 ? (
                    light ? (
                      <circle
                        cx=".48"
                        cy=".48"
                        r=".31"
                        fill="none"
                        stroke="white"
                        strokeWidth=".1"
                      />
                    ) : (
                      <path stroke={ink} strokeWidth=".1" d="M.19 .19L.77 .77M.19 .77L.77 .19" />
                    )
                  ) : (
                    (j >= 0 || id === 'four') && (
                      <circle
                        cx=".5"
                        cy=".5"
                        r=".427"
                        fill={j < 0 ? '#26233f' : color}
                        stroke="#2e263d"
                        strokeWidth=".034"
                      />
                    )
                  )}
                </g>
              )
            })}
            {id === 'chess' && (
              <text
                x="4"
                y="6.4"
                fontFamily="serif"
                fontSize="6.9"
                textAnchor="middle"
                fill="#221934"
                stroke="#fff0ba"
                strokeWidth=".1"
              >
                ♞
              </text>
            )}
          </g>
        )}
      </svg>
    </i>
  )
}
function SocialArt({ id }: { id: Title }) {
  const ink = collection[id].accent
  const pyramid = id === 'pyramid',
    palm = id === 'palm'
  return (
    <i
      className="classic-art"
      style={{ background: 'radial-gradient(ellipse at 50% 115%,' + ink + ',#302544 75%,#14152a)' }}
    >
      <svg viewBox="0 0 300 200" width="100%" height="100%">
        <circle cx="150" cy="101" r="88" fill="none" stroke={ink} strokeDasharray="2 6" />
        {id === 'atolls' ? (
          <g transform="translate(150 46) scale(1 .61) rotate(45)">
            {Array.from({ length: 16 }, (_, i) => (
              <g
                key={i}
                transform={'translate(' + (i % 4) * 31 + ' ' + Math.floor(i / 4) * 31 + ')'}
              >
                <rect
                  width="30"
                  height="30"
                  rx="6"
                  fill={
                    ['#5de1c2', '#286491', '#ffaf65', '#286491'][
                      [0, 0, 1, 2, 1, 0, 1, 2, 2, 1, 1, 2, 2, 1, 0, 0][i]
                    ]
                  }
                  stroke="#252645"
                  strokeWidth="2"
                />
                {[2, 5, 10, 13].includes(i) && (
                  <circle cx="15" cy="15" r="9" fill="#fff7af" stroke="#d6932e" strokeWidth="3" />
                )}
              </g>
            ))}
          </g>
        ) : (
          <>
            {palm && (
              <path
                d="M130 176L140 122V78H160V122L170 176Z"
                fill="#0b4b55"
                stroke={ink}
                strokeWidth="3"
              />
            )}
            {Array.from({ length: pyramid ? 10 : palm ? 9 : 3 }, (_, i) => {
              const row = Math.floor((Math.sqrt(8 * i + 1) - 1) / 2)
              const x = 150 + (i - (row * (row + 1)) / 2 - row / 2) * 49
              return (
                <g
                  key={i}
                  transform={
                    pyramid
                      ? 'translate(' + x + ' ' + (46 + row * 36) + ') scale(.58)'
                      : palm
                        ? 'translate(150 85) rotate(' + i * 40 + ') translate(0 -39) scale(.62)'
                        : 'translate(' +
                          (78 + 72 * i) +
                          ' ' +
                          (i === 1 ? 92 : 108) +
                          ') rotate(' +
                          (i - 1) * 14 +
                          ')'
                  }
                >
                  <rect
                    x="-36"
                    y="-50"
                    width="72"
                    height="100"
                    rx="9"
                    fill="#fff1dc"
                    stroke="#36203b"
                    strokeWidth="3"
                  />
                  <rect
                    x="-31"
                    y="-45"
                    width="62"
                    height="90"
                    rx="7"
                    fill="none"
                    stroke="#dc9976"
                  />
                  <text
                    textAnchor="middle"
                    fontSize="31"
                    fontWeight="bold"
                    y="10"
                    fill={i % 2 ? '#b4304d' : '#272042'}
                  >
                    {id === 'thirteen' ? ['6', '13', '7'][i] : ['♣', '♥', '♠', '♦'][i % 4]}
                  </text>
                </g>
              )
            })}
          </>
        )}
      </svg>
    </i>
  )
}
export function CoverArt({ id, bare = false }: { id: Title; bare?: boolean }) {
  const i = titles.indexOf(id)
  return (
    <span aria-hidden className={'illustration' + (bare ? ' bare' : '')}>
      {isParlor(id) ? (
        <i
          style={{
            background:
              'radial-gradient(ellipse at 50% 120%,' + collection[id].accent + ', #182236 85%)',
          }}
        >
          <svg viewBox="0 0 300 200" width="100%" height="100%">
            {[68, 82, 96].map((r) => (
              <circle
                key={r}
                cx="150"
                cy="107"
                r={r}
                stroke={collection[id].accent}
                opacity=".45"
                fill="none"
              />
            ))}
            {emblems[parlorIds.indexOf(id)].split(' ').map((mark, j) => (
              <g
                key={j}
                transform={'translate(' + (j ? 185 : 115) + ' 109) rotate(' + (j ? 14 : -14) + ')'}
              >
                <rect
                  x="-40"
                  y="-56"
                  width="80"
                  height="112"
                  rx="9"
                  fill={j ? '#1b2032' : '#fff5df'}
                  stroke={collection[id].accent}
                  strokeWidth="3"
                />
                <text
                  textAnchor="middle"
                  y="16"
                  fontSize="46"
                  fill={j ? collection[id].accent : '#23283d'}
                >
                  {mark}
                </text>
              </g>
            ))}
          </svg>
        </i>
      ) : isCampaign(id) ? (
        <CampaignArt id={id} />
      ) : isSocialGame(id) ? (
        <SocialArt id={id} />
      ) : isClassic(id) ? (
        <ClassicArt id={id} />
      ) : (
        <i style={{ backgroundPosition: (i % 3) * 50 + '% ' + Math.floor(i / 3) * 50 + '%' }} />
      )}
      {!bare && <b>{translate(collection[id].category)}</b>}
    </span>
  )
}
