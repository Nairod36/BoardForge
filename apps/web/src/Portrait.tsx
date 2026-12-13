import { defaultLook, naturalFur, type Profile } from '@tableverse/game-schema'

// Vector portraits keep faces readable at chat size without allocating another 3D canvas.
export function Portrait({ person }: { person: Pick<Profile, 'animal' | 'look'> }) {
  const { animal, look = defaultLook } = person
  const fur = look.fur ?? naturalFur[animal],
    ink = '#2a213c'
  const long = animal === 'rabbit',
    point = animal === 'fox' || animal === 'cat'
  return (
    <svg className="mini-face" viewBox="0 0 64 64" aria-hidden="true">
      <path d="M6 64Q10 48 32 48T58 64" fill={look.top} />
      <path d="M20 51Q32 64 44 51" fill="none" stroke={look.accent} strokeWidth="4" />
      {[-1, 1].map((s) => (
        <g key={s} transform={'translate(32 0) scale(' + s + ' 1)'}>
          {animal === 'deer' && (
            <path
              d="M11 16L14 2M13 9L20 4"
              stroke="#845444"
              strokeWidth="4"
              strokeLinecap="round"
            />
          )}
          {point ? (
            <>
              <path d="M5 17Q23 -2 24 7L23 32Z" fill={fur} />
              <path d="M10 19L21 10L20 24Z" fill="#ffadb0" />
            </>
          ) : (
            <>
              <ellipse
                cx={long ? 10 : animal === 'deer' ? 22 : 18}
                cy={long ? 15 : 21}
                rx={long ? 6 : 11}
                ry={long ? 15 : 11}
                fill={animal === 'panda' ? ink : fur}
              />
              <ellipse
                cx={long ? 10 : animal === 'deer' ? 22 : 18}
                cy={long ? 15 : 21}
                rx={long ? 3 : 6}
                ry={long ? 11 : 6}
                fill="#ffb6ac"
              />
            </>
          )}
        </g>
      ))}
      <path d="M7 36C7 21 18 13 32 13S57 22 57 36Q57 56 32 56T7 36" fill={fur} />
      <path
        d="M9 38Q13 54 31 54T55 38Q54 44 46 45L32 39L18 45Q13 44 9 38"
        fill="#fff2d7"
        opacity=".66"
      />
      {[-1, 1].map((s) => (
        <g key={s} transform={'translate(32 0) scale(' + s + ' 1)'}>
          {animal === 'raccoon' && <path d="M1 33Q6 26 23 28L19 39Q10 45 1 37Z" fill="#373148" />}
          {animal === 'deer' && (
            <path
              d="M6 21L11 23M3 25L6 26"
              stroke="#ffedc4"
              strokeWidth="2.3"
              strokeLinecap="round"
            />
          )}
          {animal === 'cat' && <path d="M13 41L29 40M14 43L27 47" stroke={ink} strokeWidth="1.3" />}
          {animal === 'panda' && <ellipse cx="10" cy="34" rx="7" ry="8" fill={ink} />}
          {look.eyes === 'star' ? (
            <path d="M10 27L12 32L16 34L12 36L10 41L8 36L4 34L8 32Z" fill="#ffda77" stroke={ink} />
          ) : look.eyes === 'happy' ? (
            <path
              d="M6 35Q10 29 14 35"
              fill="none"
              stroke={look.iris}
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          ) : (
            <>
              <ellipse
                cx="10"
                cy="34"
                rx="4.25"
                ry={look.eyes === 'sleepy' ? 1.5 : 5.1}
                fill={look.iris}
              />
              <circle cx="9" cy="32" r="1.6" fill="white" />
              <circle cx="12" cy="36" r=".8" fill="white" />
            </>
          )}
          {look.marking === 'blush' && (
            <ellipse cx="16" cy="40" rx="4" ry="2.2" fill="#ff838d" opacity=".85" />
          )}
          {look.marking === 'freckles' &&
            [12, 15, 18].map((x) => (
              <circle key={x} cx={x} cy={x === 15 ? 39 : 41} r="1" fill={ink} />
            ))}
          {look.marking === 'stripes' && (
            <path d="M22 31L17 33M22 35L17 37" stroke={ink} strokeWidth="2" />
          )}
          <path
            d="M0 40Q3 45 6 41"
            stroke={ink}
            strokeWidth="1.5"
            fill="none"
            strokeLinecap="round"
          />
          {look.eyewear !== 'none' && (
            <circle
              cx="10.5"
              cy="34"
              r="8"
              stroke={ink}
              strokeWidth="2.5"
              fill={look.eyewear === 'round' ? 'none' : ink}
            />
          )}
        </g>
      ))}
      <ellipse cx="32" cy="38" rx="3.2" ry={animal === 'koala' ? 5 : 2.4} fill={ink} />
      {look.hat === 'crown' && (
        <path
          d="M18 18L14 4L25 11L32 1L39 11L50 4L46 18Z"
          fill="#ffca54"
          stroke="#ffea88"
          strokeWidth="2"
        />
      )}
      {look.hat === 'wizard' && <path d="M5 22L16 16L37 0L45 16L59 22Z" fill={look.hatColor} />}
      {look.hat === 'flower' && (
        <>
          <circle cx="16" cy="18" r="8" fill={look.hatColor} />
          <circle cx="16" cy="18" r="3" fill="#ffe39c" />
        </>
      )}
      {['beanie', 'cap'].includes(look.hat) && (
        <>
          <path d="M10 20C10 -3 54 -3 54 20Z" fill={look.hatColor} />
          <path
            d={look.hat === 'cap' ? 'M23 20L59 20' : 'M11 20L53 20'}
            stroke={look.accent}
            strokeWidth="6"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  )
}
