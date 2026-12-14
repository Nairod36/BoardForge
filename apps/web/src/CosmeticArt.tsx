import { useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight, Scan, Smile, Shirt, Footprints } from 'lucide-react'
import { AvatarPreview } from '@tableverse/renderer'
import { defaultLook, type Profile } from '@tableverse/game-schema'
import { Icon } from './controls'
import { translate as t } from './i18n'
import { Portrait } from './Portrait'
import { focusFor } from './cosmetics'
import './cosmeticArt.css'

type Focus = ReturnType<typeof focusFor>
const views = [
  ['full', 'Vue complète', Scan],
  ['head', 'Zoom visage', Smile],
  ['body', 'Buste', Shirt],
  ['feet', 'Zoom chaussures', Footprints],
] as const
export function Mirror({
  profile,
  focus,
  onFocus,
  children,
}: {
  profile: Profile
  focus: Focus
  onFocus: (v: Focus) => void
  children?: ReactNode
}) {
  const [angle, turn] = useState(0.16)
  return (
    <div className="fitting-stage" data-focus={focus}>
      <div className="fitting-views">
        {views.map(([mode, label, Glyph]) => (
          <Icon
            key={mode}
            title={t(label)}
            aria-pressed={focus === mode}
            onClick={() => onFocus(mode)}
          >
            <Glyph />
          </Icon>
        ))}
      </div>
      <div className="fitting-canvas">
        <AvatarPreview profile={profile} angle={angle} focus={focus} />
      </div>
      <div className="fitting-controls">
        <Icon title={t('Tourner à gauche')} onClick={() => turn((v) => v - 0.55)}>
          <ChevronLeft />
        </Icon>
        {children}
        <Icon title={t('Tourner à droite')} onClick={() => turn((v) => v + 0.55)}>
          <ChevronRight />
        </Icon>
      </div>
    </div>
  )
}

// Small vector samples use the player's colours without creating a WebGL context per card.
export function CosmeticArt({ person, slot }: { person: Profile; slot: string }) {
  const l = person.look ?? defaultLook
  const { top, accent, neck, outfit, sole, shoes } = l
  const ink = '#252035',
    ivory = '#fff4d9'
  if (slot === 'shoes')
    return (
      <svg className="mini-face" viewBox="0 0 74 64" aria-hidden="true">
        <ellipse cx="37" cy="55" rx="31" ry="4" fill="#090819" opacity=".36" />
        <path
          fill={sole}
          stroke={ink}
          strokeWidth="1.7"
          d={
            shoes === 'boots'
              ? 'M13 8H38V29Q41 34 54 35Q68 36 66 52H11Z'
              : shoes === 'hightops'
                ? 'M11 16H35Q42 32 56 34Q68 35 66 52H10Z'
                : 'M11 26Q20 34 30 24Q41 33 54 34Q68 35 66 52H10Z'
          }
        />
        {shoes !== 'plain' && (
          <path fill={shoes === 'boots' ? ink : accent} d="M9 46H67V51Q67 55 61 55H13Q9 54 9 51Z" />
        )}
        {shoes === 'boots' && <path d="M12 12H39M12 18H39" stroke={ink} strokeWidth="3" />}
        {shoes === 'hightops' && <path d="M11 19H35" stroke={accent} strokeWidth="5" />}
        {(shoes === 'sneakers' || shoes === 'hightops') && (
          <path
            stroke={accent}
            strokeWidth="3.5"
            strokeLinecap="round"
            d="M34 28L29 35M41 31L36 38M48 34L43 41"
          />
        )}
        {shoes === 'wings' && (
          <path
            d="M31 42Q7 39 3 14L32 26L13 11Q32 14 37 29Z"
            fill={ivory}
            stroke={accent}
            strokeWidth="2"
          />
        )}
      </svg>
    )
  if (slot !== 'neck' && slot !== 'outfit' && slot !== 'style') {
    const clean =
      slot === 'animal'
        ? { ...defaultLook, top, accent }
        : slot === 'eyes' || slot === 'marking'
          ? { ...l, eyewear: 'none' as const, hat: 'none' as const }
          : l
    return <Portrait person={{ animal: person.animal, look: clean }} />
  }
  const full = slot === 'style'
  return (
    <svg className="mini-face" viewBox={full ? '0 0 72 99' : '0 0 72 64'} aria-hidden="true">
      <g transform={full ? 'translate(8 43) scale(.78)' : undefined}>
        {outfit === 'royal' && <path d="M14 7Q3 19 1 62H71Q70 17 58 7Z" fill={accent} />}
        <path
          fill={outfit === 'varsity' ? accent : top}
          d="M21 6L8 11L1 41L13 45L18 30H54L59 45L71 41L64 11L51 6Z"
        />
        <path
          fill={top}
          stroke={ink}
          strokeWidth="1.5"
          d="M24 5Q36 14 48 5L58 10L55 58Q36 63 17 58L14 10Z"
        />
        <path d="M17 54Q36 58 55 54" stroke={accent} strokeWidth="5" fill="none" />
        {outfit === 'sweater' && (
          <path
            fill={accent}
            fillRule="evenodd"
            d="M36 20L48 32L36 44L24 32ZM36 27L41 32L36 37L31 32Z"
          />
        )}
        {outfit === 'sailor' && (
          <path stroke={accent} strokeWidth="6" d="M15 21H57M16 32H56M17 43H55" />
        )}
        {outfit === 'varsity' && (
          <>
            <path d="M36 10V55M45 25H51" stroke={accent} strokeWidth="4" />
            <path d="M36 16V53" stroke={ivory} strokeDasharray="3 6" strokeWidth="3" />
          </>
        )}
        {outfit === 'hoodie' && (
          <>
            <path fill={accent} d="M26 33H46L51 46H21Z" />
            <path stroke={ivory} strokeWidth="2" d="M31 11L29 26M41 11L43 26" />
          </>
        )}
        {outfit === 'royal' && <path d="M10 15L25 4H47L62 15L36 26Z" fill="#efb753" />}
        {outfit === 'orbit' && (
          <g transform="rotate(-22 36 32)">
            <circle cx="36" cy="32" r="10" fill={accent} />
            <ellipse cx="36" cy="32" rx="17" ry="4" fill="none" stroke={ivory} strokeWidth="2" />
          </g>
        )}
        {outfit === 'tuxedo' && (
          <path d="M23 6L36 35L49 6" stroke={accent} strokeWidth="4" fill={ivory} />
        )}
        <path d="M23 5Q36 17 49 5" stroke={ink} strokeWidth="5" fill="none" />
        {slot !== 'outfit' && (
          <>
            {neck === 'scarf' && (
              <path
                d="M14 6Q36 15 58 6M45 10L51 45"
                fill="none"
                stroke={accent}
                strokeWidth="11"
                strokeLinecap="round"
              />
            )}
            {neck === 'bow' && (
              <>
                <path fill={accent} d="M16 6L36 14L56 6V24L36 16L16 24Z" />
                <circle cx="36" cy="15" r="5" fill={ivory} />
              </>
            )}
            {neck === 'tie' && <path d="M28 10H44L39 18L43 40L36 48L29 40L33 18Z" fill={accent} />}
            {(neck === 'medal' || neck === 'crystal') && (
              <>
                <path
                  d="M19 7L36 29L53 7"
                  stroke={neck === 'medal' ? accent : '#ffce60'}
                  strokeWidth="4"
                  fill="none"
                />
                {neck === 'medal' ? (
                  <circle cx="36" cy="32" r="10" fill="#ffce60" stroke="#ffeb99" strokeWidth="3" />
                ) : (
                  <>
                    <path d="M36 22L45 33L36 46L27 33Z" fill={accent} />
                    <path d="M36 22V46L27 33Z" fill="white" opacity=".4" />
                  </>
                )}
              </>
            )}
          </>
        )}
      </g>
      {full && (
        <svg x="5" y="-2" width="62" height="62" viewBox="0 0 64 64">
          <Portrait person={person} />
        </svg>
      )}
    </svg>
  )
}
