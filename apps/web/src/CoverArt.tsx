import {
  titles,
  type Title,
  collection,
  isClassic,
  type Classic,
  skyInk,
  galeInk,
} from '@tableverse/game-schema'
import './collection.css'
const fans: Partial<Record<Classic, string[]>> = {
  eight: ['8♣', '8♥', '8♠'],
  president: ['R♠', 'A♦', '2♣'],
  battle: ['D♣', 'D♦', '★'],
  blackjack: ['A♥', 'V♠'],
  poker: ['10♥', 'V♥', 'D♥', 'R♥', 'A♥'],
  rummy: ['4♣', '5♣', '6♣', '7♣'],
  gale: ['↻', '+2', '◆'],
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
  return (
    <i
      className="classic-art"
      style={{ background: 'radial-gradient(ellipse at 54% 125%,' + ink + ',#302543 76%,#19192f)' }}
    >
      <svg viewBox="0 0 300 200" width="100%" height="100%" aria-hidden="true">
        <circle cx="150" cy="109" r="86" fill="none" stroke={ink} strokeDasharray="2 5" />
        {cards ? (
          cards.map((card, i) => {
            const k = i - (cards.length - 1) / 2
            const color =
              id === 'gale'
                ? '#131833'
                : id === 'aurora'
                  ? skyInk[i]
                  : /[♥♦]/.test(card)
                    ? '#ae253a'
                    : '#282344'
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
                  fill={id === 'gale' ? galeInk[i] : id === 'aurora' ? '#24213d' : '#fff3d6'}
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
                  {id === 'aurora' || id === 'gale' ? card : card.slice(-1)}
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
export function CoverArt({ id, bare = false }: { id: Title; bare?: boolean }) {
  const i = titles.indexOf(id)
  return (
    <span aria-hidden className={'illustration' + (bare ? ' bare' : '')}>
      {isClassic(id) ? (
        <ClassicArt id={id} />
      ) : (
        <i style={{ backgroundPosition: (i % 3) * 50 + '% ' + Math.floor(i / 3) * 50 + '%' }} />
      )}
      {!bare && <b>{collection[id].category}</b>}
    </span>
  )
}
