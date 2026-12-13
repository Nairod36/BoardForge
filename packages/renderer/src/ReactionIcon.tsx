import type { Emote } from '@tableverse/game-schema'

// Matching vector stickers for the picker, the table overlay and the nameplate.
// These also work in embedded browsers without a colour emoji font.
const gold = '#ffce50',
  ink = '#442439'
function hand() {
  return (
    <path d="M12 34C7 26 12 23 16 27L22 34L16 16Q15 10 21 12L28 27L24 9Q25 3 30 7L35 25L34 10Q36 5 40 10L42 26L44 17Q48 12 50 17L51 35Q51 52 38 55Q23 59 12 34Z" />
  )
}
function sticker(kind: Emote) {
  switch (kind) {
    case 'wave':
      return (
        <>
          <g transform="rotate(-14 32 32)">{hand()}</g>
          <path d="M7 20Q5 13 12 9M4 11L7 6M54 50Q60 46 59 37" stroke="#7cdfff" fill="none" />
        </>
      )
    case 'clap':
      return (
        <>
          <g transform="translate(21 3) scale(.76 .93) rotate(24 32 32)" fill="#ff9040">
            {hand()}
          </g>
          <g transform="translate(-4 6) scale(.92) rotate(22 32 32)">{hand()}</g>
          <path d="M9 18L4 15M17 12L14 6M25 10V4" stroke="#fff1a8" />
        </>
      )
    case 'laugh':
      return (
        <g transform="rotate(10 32 32)">
          <circle cx="32" cy="32" r="26" />
          <path d="M13 25Q19 16 25 25M39 25Q45 16 51 25" fill="none" strokeWidth="4" />
          <path d="M16 31Q32 35 48 31Q46 51 32 51Q18 51 16 31" fill={ink} />
          <path d="M23 46Q32 39 41 46Q32 54 23 46" fill="#ff7484" stroke="none" />
          <path
            d="M12 29Q-4 41 7 44Q14 46 12 29M52 29Q68 41 57 44Q50 46 52 29"
            fill="#59ccff"
            stroke="#cfedff"
            strokeWidth="2"
          />
        </g>
      )
    case 'cheer':
      return (
        <>
          <path d="M5 58L17 22L42 47Z" fill="#f580a3" />
          <path d="M10 46L14 32L32 50L19 54Z" />
          <ellipse cx="30" cy="34" rx="17" ry="6" transform="rotate(45 30 34)" fill="#993e90" />
          <path
            d="M26 29Q32 17 24 7M35 29Q50 16 57 23M39 38Q53 34 57 42"
            stroke="#7ce8e0"
            fill="none"
            strokeWidth="4"
          />
          <path d="M42 2L45 9L52 10L46 14L47 20L42 17L36 20L37 13L32 9L39 8Z" stroke="none" />
          <circle cx="54" cy="54" r="4" fill="#f681aa" />
          <circle cx="10" cy="12" r="4" />
        </>
      )
    case 'heart':
      return (
        <>
          <path d="M32 56Q4 38 4 24C4 7 23 4 32 17C41 4 60 7 60 24Q60 38 32 56" fill="#ff4b79" />
          <path d="M13 24Q14 17 20 17" stroke="#ffceda" strokeWidth="5" />
        </>
      )
    case 'think':
      return (
        <>
          <circle cx="32" cy="30" r="25" />
          <path d="M13 19L24 15M37 18L49 22M29 39L42 36" fill="none" />
          <path d="M20 25V28M41 27V30" strokeWidth="5" />
          <path
            d="M12 50Q9 41 13 38Q16 36 19 44L36 41Q43 42 39 47L32 50Q37 61 21 60Q15 59 12 50"
            fill="#ff9d38"
          />
        </>
      )
    case 'no':
      return (
        <>
          <circle cx="32" cy="32" r="26" fill="#fc6370" />
          <path d="M21 21L43 43M21 43L43 21" strokeWidth="8" stroke="#fff" />
        </>
      )
    case 'yes':
      return (
        <>
          <path d="M18 29Q30 19 31 7Q33 1 39 7Q43 13 39 24L53 24Q61 25 57 34L51 52Q48 58 35 56L18 53Z" />
          <rect x="6" y="26" width="13" height="31" rx="4" fill="#55debf" />
          <path d="M56 33H48M53 41H46" strokeWidth="2" />
        </>
      )
    case 'fuck':
      return (
        <>
          <path d="M12 43L12 29Q16 22 23 27V10Q24 1 32 6Q35 7 35 14V25Q41 19 46 26Q55 24 55 33L53 43L46 51V58H21L19 50Z" />
          <path d="M23 27V34M35 25V34M46 26V35M12 37Q5 39 13 48L21 54" fill={gold} />
          <path d="M28 11V17" stroke="#fff1ad" />
        </>
      )
  }
}
export function ReactionIcon({ kind, icon }: { kind: Emote; icon: string }) {
  return (
    <svg
      className="reaction-sticker"
      viewBox="0 0 64 64"
      width="40"
      height="40"
      stroke={ink}
      strokeWidth="3"
      strokeLinejoin="round"
      strokeLinecap="round"
      fill={gold}
      aria-hidden="true"
    >
      <title>{icon}</title>
      {sticker(kind)}
    </svg>
  )
}
