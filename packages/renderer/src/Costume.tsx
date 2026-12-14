import { useRef, useEffect } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { SphereGeometry, type Group } from 'three'
import { RoundedBox } from '@react-three/drei'
import { humanColors, isHuman, naturalFur, type Look, type Vec } from '@tableverse/game-schema'

const plush = new SphereGeometry(1, 24, 16)
export function Ball({
  at,
  size,
  color,
  tilt = 0,
}: {
  at: Vec
  size: Vec
  color: string
  tilt?: number
}) {
  return (
    <mesh position={at} scale={size} rotation-z={tilt} geometry={plush}>
      <meshStandardMaterial color={color} roughness={0.65} />
    </mesh>
  )
}
const ink = '#282535',
  cream = '#fff4d9'
/** The cheeks, ear linings and eye patches follow the shape of each species. */
function Details({ animal, coat }: { animal: string; coat: string }) {
  const cat = animal === 'cat',
    fox = animal === 'fox',
    deer = animal === 'deer',
    mask = animal === 'raccoon'
  return (
    <>
      {[-1, 1].map((s) => (
        <group key={s}>
          {animal === 'tiger' && (
            <>
              <Ball
                at={[s * 0.16, 0.54, 0.54]}
                size={[0.065, 0.2, 0.052]}
                tilt={-s * 0.22}
                color={ink}
              />
              {[0, 1].map((i) => (
                <Ball
                  key={i}
                  at={[s * 0.735, 0.19 - i * 0.2, 0.445]}
                  size={[0.18, 0.055, 0.095]}
                  tilt={s * 0.35}
                  color={ink}
                />
              ))}
            </>
          )}
          {animal === 'penguin' && (
            <Ball
              at={[s * 0.289, 0.004, 0.565]}
              size={[0.392, 0.507, 0.203]}
              tilt={-s * 0.18}
              color={cream}
            />
          )}
          {(fox || mask) && (
            <Ball
              at={[s * 0.426, -0.26, 0.49]}
              size={[0.487, 0.232, 0.176]}
              tilt={0.3 * s}
              color={cream}
            />
          )}
          {fox && (
            <Ball
              at={[s * 0.64, -0.164, 0.31]}
              size={[0.358, 0.192, 0.147]}
              color={coat}
              tilt={-0.28 * s}
            />
          )}
          {mask && (
            <Ball
              at={[s * 0.4, 0.048, 0.62]}
              size={[0.378, 0.217, 0.13]}
              color="#393345"
              tilt={s * 0.2}
            />
          )}
          {(mask || fox || deer) && (
            <Ball
              at={[s * 0.36, 0.348, 0.616]}
              size={[0.114, 0.051, 0.048]}
              color={cream}
              tilt={s * -0.22}
            />
          )}
          {cat && (
            <>
              {[0, 1].map((i) => (
                <Ball
                  key={i}
                  at={[s * 0.646, -0.159 - i * 0.095, 0.643]}
                  size={[0.218, 0.014, 0.015]}
                  tilt={s * (i ? -0.21 : 0.1)}
                  color="#69414a"
                />
              ))}
              <Ball
                at={[0.18 * s, 0.563, 0.505]}
                size={[0.053, 0.148, 0.051]}
                color="#ae5b42"
                tilt={-s * 0.2}
              />
            </>
          )}
          {deer && (
            <>
              <group position={[0.484 * s, 0.736, -0.08]} rotation-z={-s * 0.28}>
                <Ball at={[0, 0.167, 0]} size={[0.062, 0.367, 0.07]} color="#714235" />
                <Ball
                  at={[0.092 * s, 0.24, 0]}
                  size={[0.052, 0.185, 0.066]}
                  color="#714235"
                  tilt={-0.79 * s}
                />
              </group>
              {[0, 1, 2].map((i) => (
                <Ball
                  key={i}
                  at={[s * (0.105 + i * 0.069), 0.474 - i * 0.03, 0.602]}
                  size={[0.035, 0.048, 0.035]}
                  color={cream}
                />
              ))}
            </>
          )}
        </group>
      ))}
    </>
  )
}

export function Tail({
  animal,
  look,
  stride,
}: {
  animal: string
  look: Look
  stride?: { current: number }
}) {
  const root = useRef<Group>(null)
  useFrame(() => {
    if (root.current) root.current.rotation.y = 0.35 + (stride?.current ?? 0) * 0.24
  })
  const coat = look.fur ?? naturalFur[animal as keyof typeof naturalFur]
  const fox = animal === 'fox',
    mask = animal === 'raccoon'
  return (
    <group ref={root} position={[0, -0.53, -0.475]}>
      {fox || mask ? (
        <group rotation-z={1.06} rotation-x={-0.62}>
          <Ball at={[0, 0.702, -0.045]} size={[0.337, 0.82, 0.339]} color={coat} />
          {mask ? (
            [0.4, 0.77, 1.105, 1.38].map((y, i) => (
              <Ball
                key={i}
                at={[0, y, -0.044]}
                size={[i === 3 ? 0.226 : 0.348, 0.163, i === 3 ? 0.226 : 0.349]}
                color={ink}
              />
            ))
          ) : (
            <Ball at={[0, 1.343, -0.037]} size={[0.24, 0.366, 0.24]} color={cream} />
          )}
        </group>
      ) : animal === 'cat' || animal === 'tiger' ? (
        <group rotation-y={0.12}>
          {Array.from({ length: 9 }, (_, i) => (
            <Ball
              key={i}
              at={[-i * 0.11, -0.189 * Math.sin(i * 0.56) + i * i * 0.013, -0.078 * i]}
              size={[0.142, 0.19, 0.15]}
              color={animal === 'tiger' && i % 3 === 2 ? ink : i > 6 ? cream : coat}
            />
          ))}
        </group>
      ) : (
        <Ball
          at={[0, 0, -0.23]}
          size={[0.281, 0.295, 0.274]}
          color={animal === 'panda' ? ink : cream}
        />
      )}
    </group>
  )
}

// Shared head proportions keep hats, glasses and animated eyes aligned.
function HumanHair({
  girl,
  hair,
  skin,
  look,
}: {
  girl: boolean
  hair: string
  skin: string
  look: Look
}) {
  const covered = ['wizard', 'beanie', 'cap', 'beret'].includes(look.hat)
  return (
    <>
      <Ball at={[0, 0.075, -0.167]} size={[0.932, 0.825, 0.76]} color={hair} />
      {[-1, 1].map((s) => (
        <group key={s}>
          {girl && (
            <group position={[s * 0.771, -0.25, -0.39]} rotation-z={s * 0.28}>
              <Ball at={[0, -0.266, 0]} size={[0.249, 0.49, 0.317]} color={hair} />
              <Ball at={[0, 0.034, 0]} size={[0.223, 0.117, 0.272]} color={look.accent} />
            </group>
          )}
          <Ball at={[s * 0.842, -0.084, 0.026]} size={[0.153, 0.18, 0.129]} color={skin} />
          <Ball at={[s * 0.895, -0.09, 0.13]} size={[0.071, 0.097, 0.026]} color="#c57361" />
          <Ball
            at={[s * 0.763, 0.235, 0.337]}
            size={[0.143, girl ? 0.453 : 0.31, 0.21]}
            tilt={s * -0.17}
            color={hair}
          />
          <Ball
            at={[s * 0.33, 0.311, 0.697]}
            size={[0.139, 0.038, 0.039]}
            tilt={-s * 0.095}
            color={hair}
          />
        </group>
      ))}
      <group scale-y={covered ? 0.83 : 1}>
        <Ball at={[0, 0.576, 0.144]} size={[0.846, 0.375, 0.652]} color={hair} />
        {girl ? (
          <>
            <Ball at={[-0.262, 0.6, 0.553]} size={[0.548, 0.22, 0.247]} tilt={0.33} color={hair} />
            <Ball
              at={[0.504, 0.56, 0.488]}
              size={[0.358, 0.198, 0.204]}
              tilt={-0.65}
              color={hair}
            />
            <Ball
              at={[-0.616, 0.413, 0.468]}
              size={[0.113, 0.328, 0.201]}
              tilt={-0.59}
              color={hair}
            />
          </>
        ) : (
          <>
            <Ball
              at={[0.173, 0.657, 0.555]}
              size={[0.544, 0.247, 0.223]}
              tilt={-0.29}
              color={hair}
            />
            <Ball
              at={[-0.401, 0.546, 0.516]}
              size={[0.362, 0.184, 0.222]}
              tilt={0.52}
              color={hair}
            />
            {!covered && (
              <>
                <Ball
                  at={[-0.165, 0.809, 0.349]}
                  size={[0.456, 0.213, 0.274]}
                  tilt={-0.29}
                  color={hair}
                />
                <Ball
                  at={[0.143, 0.82, 0.168]}
                  size={[0.281, 0.168, 0.163]}
                  tilt={0.56}
                  color={hair}
                />
              </>
            )}
          </>
        )}
      </group>
    </>
  )
}

export function Face({
  emotion,
  animal,
  look,
  speaking,
  animate,
}: {
  emotion?: import('@tableverse/game-schema').Emote
  animal: string
  look: Look
  speaking: boolean
  animate: boolean
}) {
  const eyes = useRef<Group>(null),
    mouth = useRef<Group>(null)
  const invalidate = useThree((s) => s.invalidate)
  useEffect(() => {
    if (!animate || !eyes.current) return
    const face = eyes.current
    let timer = 0
    function blink() {
      for (const group of face.children) group.getObjectByName('eye')!.scale.y = 0.12
      invalidate()
      timer = window.setTimeout(() => {
        for (const group of face.children) group.getObjectByName('eye')!.scale.y = 1
        invalidate()
        timer = window.setTimeout(blink, 3400 + Math.random() * 2700)
      }, 115)
    }
    timer = window.setTimeout(blink, 1900 + Math.random() * 2900)
    return () => {
      window.clearTimeout(timer)
      for (const group of face.children) group.getObjectByName('eye')!.scale.y = 1
    }
  }, [animate, invalidate])
  useFrame(() => {
    if (mouth.current)
      mouth.current.scale.y =
        animate && speaking ? 1.4 + Math.sin(performance.now() * 0.026) * 0.65 : 1
  })
  const panda = animal === 'panda',
    long = animal === 'rabbit',
    koala = animal === 'koala'
  const pointed = animal === 'cat' || animal === 'fox'
  const deer = animal === 'deer',
    happy = emotion === 'laugh' || emotion === 'cheer' || emotion === 'clap'
  const eyesStyle = happy ? 'happy' : emotion === 'heart' ? 'star' : look.eyes
  const human = isHuman(animal) ? humanColors(animal, look) : undefined
  const coat = human?.skin ?? look.fur ?? naturalFur[animal as keyof typeof naturalFur]
  return (
    <>
      {human ? (
        <HumanHair {...human} girl={animal === 'girl'} look={look} />
      ) : (
        <>
          {animal !== 'penguin' &&
            [-1, 1].map((s) => (
              <group
                key={s}
                position={[
                  s * (koala ? 0.74 : deer ? 0.789 : long ? 0.38 : 0.61),
                  long ? 0.85 : deer ? 0.49 : 0.55,
                  0,
                ]}
                rotation-z={-s * (long ? 0.16 : deer ? 0.94 : 0.44)}
              >
                {pointed ? (
                  <>
                    <mesh>
                      <coneGeometry args={[0.432, animal === 'fox' ? 1.08 : 0.876, 20]} />
                      <meshStandardMaterial color={coat} />
                    </mesh>
                    <mesh position={[0, 0.005, 0.14]}>
                      <coneGeometry args={[0.23, 0.56, 10]} />
                      <meshStandardMaterial color="#ffb39c" />
                    </mesh>
                  </>
                ) : (
                  <>
                    <Ball
                      at={[0, 0, 0]}
                      size={
                        long
                          ? [0.23, 0.65, 0.19]
                          : deer
                            ? [0.187, 0.44, 0.16]
                            : koala
                              ? [0.42, 0.42, 0.26]
                              : [0.316, 0.32, 0.219]
                      }
                      color={panda ? ink : coat}
                    />
                    <Ball
                      at={[0, 0, 0.105]}
                      size={
                        long
                          ? [0.135, 0.53, 0.115]
                          : deer
                            ? [0.115, 0.32, 0.094]
                            : [0.22, 0.22, 0.14]
                      }
                      color={panda ? '#524453' : koala ? cream : '#ffa9ad'}
                    />
                  </>
                )}
              </group>
            ))}
          {look.hat === 'none' && (
            <group position={[0, 0.72, 0.2]} rotation-z={-0.26}>
              <Ball at={[-0.09, 0, 0]} size={[0.145, 0.22, 0.14]} color={coat} tilt={-0.36} />
              <Ball at={[0.09, 0.01, 0]} size={[0.12, 0.15, 0.11]} color={coat} tilt={-0.57} />
            </group>
          )}
          <Details animal={animal} coat={coat} />
        </>
      )}
      <Cap look={look} />
      <Spectacles look={look} />
      <Ball at={[0, 0, 0]} size={[0.91, 0.791, 0.78]} color={coat} />
      {!human && <Ball at={[0, -0.292, 0.417]} size={[0.757, 0.427, 0.342]} color={cream} />}
      <group ref={eyes}>
        {[-1, 1].map((s) => (
          <group key={s}>
            {panda && (
              <Ball
                at={[0.374 * s, 0.062, 0.64]}
                size={[0.238, 0.28, 0.115]}
                tilt={s * 0.48}
                color={ink}
              />
            )}
            <group name="eye" position={[0.336 * s, 0.072, 0.757]}>
              {eyesStyle === 'star' ? (
                <>
                  <Ball at={[0, 0, 0]} size={[0.148, 0.17, 0.07]} color={look.iris} />
                  {[0, 1].map((i) => (
                    <Ball
                      key={i}
                      at={[0, 0, 0.071]}
                      size={[0.041, i ? 0.106 : 0.128, 0.024]}
                      tilt={(i * Math.PI) / 2}
                      color="#ffcf59"
                    />
                  ))}
                  <Ball at={[-0.064, 0.09, 0.066]} size={[0.022, 0.022, 0.014]} color={cream} />
                </>
              ) : eyesStyle === 'happy' || (eyesStyle === 'wink' && s === 1) ? (
                <mesh>
                  <torusGeometry args={[0.094, 0.024, 8, 24, Math.PI]} />
                  <meshStandardMaterial color={look.iris} />
                </mesh>
              ) : (
                <>
                  <Ball
                    at={[0, 0, 0]}
                    size={[0.144, eyesStyle === 'sleepy' ? 0.039 : 0.176, 0.072]}
                    color={look.iris}
                  />
                  {(eyesStyle === 'round' || eyesStyle === 'wink') && (
                    <>
                      <Ball at={[0, 0.014, 0.035]} size={[0.115, 0.14, 0.059]} color="#201830" />
                      <Ball
                        at={[-0.042, 0.074, 0.086]}
                        size={[0.048, 0.048, 0.022]}
                        color="#ffffff"
                      />
                      <Ball
                        at={[0.048, -0.046, 0.086]}
                        size={[0.022, 0.022, 0.015]}
                        color="#ffdfcf"
                      />
                    </>
                  )}
                </>
              )}
            </group>
            {(emotion === 'think' || emotion === 'fuck' || emotion === 'no') && (
              <Ball
                at={[s * 0.335, 0.293, 0.742]}
                size={[0.135, 0.033, 0.04]}
                tilt={emotion === 'think' ? -0.34 : s * 0.4}
                color={ink}
              />
            )}
            {look.marking === 'diamonds' && (
              <mesh position={[s * 0.55, -0.15, 0.72]} scale={[0.083, 0.125, 0.042]}>
                <octahedronGeometry />
                <meshStandardMaterial color={look.accent} />
              </mesh>
            )}
            {look.marking === 'blush' && (
              <Ball at={[0.546 * s, -0.124, 0.691]} size={[0.14, 0.064, 0.036]} color="#fb9994" />
            )}
            {look.marking === 'freckles' &&
              [-1, 0, 1].map((i) => (
                <Ball
                  key={i}
                  at={[(0.51 + i * 0.07) * s, -0.133 + 0.041 * (i === 0 ? 1 : 0), 0.66 - i * 0.039]}
                  size={[0.026, 0.026, 0.023]}
                  color={ink}
                />
              ))}
            {look.marking === 'stripes' &&
              [-1, 1].map((i) => (
                <Ball
                  key={i}
                  at={[0.671 * s, 0.048 + i * 0.08, 0.506]}
                  tilt={s * 0.36}
                  size={[0.145, 0.037, 0.055]}
                  color={ink}
                />
              ))}
            {!human && animal !== 'penguin' && (
              <Ball at={[0.134 * s, -0.172, 0.695]} size={[0.234, 0.18, 0.159]} color={cream} />
            )}
          </group>
        ))}
      </group>
      <group ref={mouth} position={human ? [0, -0.205, 0.76] : [0, -0.22, 0.859]}>
        {speaking || happy ? (
          <>
            <Ball
              at={[0, 0, 0]}
              size={[happy ? 0.157 : 0.09, happy ? 0.116 : 0.061, 0.024]}
              color={ink}
            />
            <Ball
              at={[0, happy ? -0.059 : -0.021, 0.021]}
              size={[0.062, 0.028, 0.008]}
              color="#ff8d8d"
            />
          </>
        ) : (
          <mesh rotation-z={Math.PI * (emotion === 'fuck' || emotion === 'no' ? 0.16 : 1.16)}>
            <torusGeometry args={[0.102, 0.018, 7, 20, Math.PI * 0.68]} />
            <meshStandardMaterial color={ink} />
          </mesh>
        )}
      </group>
      {animal === 'penguin' ? (
        <Ball at={[0, -0.084, 0.815]} size={[0.176, 0.087, 0.152]} color="#ffab35" />
      ) : human ? (
        <Ball at={[0, -0.06, 0.77]} size={[0.067, 0.054, 0.041]} color={human.skin} />
      ) : (
        <>
          <Ball
            at={[-0.028, -0.041, koala ? 0.918 : 0.903]}
            size={[0.032, 0.014, 0.01]}
            color="#c6a8a1"
          />
          <Ball
            at={[0, -0.063, 0.837]}
            size={koala ? [0.15, 0.188, 0.084] : [0.106, 0.073, 0.061]}
            color={ink}
          />
        </>
      )}
    </>
  )
}

function Cap({ look: l }: { look: Look }) {
  const c = l.hatColor
  if (l.hat === 'none') return null
  return (
    <group position={[0, 0.61, 0.04]}>
      {l.hat === 'halo' ? (
        <group position-y={0.84} rotation-x={1.32}>
          <mesh>
            <torusGeometry args={[0.66, 0.048, 10, 52]} />
            <meshStandardMaterial color="#ffe08d" emissive="#ed9825" emissiveIntensity={0.7} />
          </mesh>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.66, 0, 0]} scale={[0.107, 0.112, 0.175]}>
              <octahedronGeometry />
              <meshStandardMaterial color={l.accent} />
            </mesh>
          ))}
        </group>
      ) : l.hat === 'headphones' ? (
        <group position-y={-0.57}>
          <mesh>
            <torusGeometry args={[1.035, 0.076, 10, 36, Math.PI]} />
            <meshStandardMaterial color={c} />
          </mesh>
          {[-1, 1].map((s) => (
            <group key={s} position={[s * 0.98, 0, 0.025]}>
              <Ball at={[0, 0, 0]} size={[0.182, 0.365, 0.302]} color={ink} />
              <Ball at={[s * 0.103, 0, 0.055]} size={[0.177, 0.307, 0.287]} color={c} />
              <mesh position={[s * 0.23, 0, 0.055]} rotation-y={1.57}>
                <torusGeometry args={[0.146, 0.038, 8, 22]} />
                <meshStandardMaterial color={l.accent} />
              </mesh>
            </group>
          ))}
        </group>
      ) : l.hat === 'beret' ? (
        <group rotation-z={-0.17} position={[0, 0.065, 0.125]}>
          <Ball at={[0, 0, 0]} size={[0.79, 0.185, 0.75]} color={ink} />
          <Ball at={[-0.083, 0.156, 0]} size={[0.927, 0.276, 0.8]} color={c} />
          <Ball at={[-0.09, 0.432, 0]} size={[0.054, 0.096, 0.055]} color={c} />
          <mesh position={[0.394, 0.11, 0.69]} rotation-z={0.785}>
            <boxGeometry args={[0.154, 0.154, 0.046]} />
            <meshStandardMaterial color={l.accent} />
          </mesh>
        </group>
      ) : l.hat === 'flower' ? (
        <group position={[-0.54, -0.04, 0.66]} rotation-z={-0.23}>
          {Array.from({ length: 6 }, (_, i) => (
            <group key={i} rotation-z={(i * Math.PI) / 3}>
              <Ball at={[0, 0.145, 0]} size={[0.086, 0.13, 0.064]} color={c} />
            </group>
          ))}
          <Ball at={[0, 0, 0.05]} size={[0.11, 0.11, 0.065]} color="#ffdc68" />
        </group>
      ) : l.hat === 'crown' ? (
        <>
          <mesh position-y={0.15}>
            <cylinderGeometry args={[0.55, 0.48, 0.27, 16]} />
            <meshStandardMaterial color={c} metalness={0.32} />
          </mesh>
          {Array.from({ length: 8 }, (_, i) => (
            <group key={i} rotation-y={(i * Math.PI) / 4}>
              <mesh position={[0, 0.36, 0.487]}>
                <coneGeometry args={[0.211, 0.39, 4]} />
                <meshStandardMaterial color={c} />
              </mesh>
              <Ball at={[0, 0.56, 0.487]} size={[0.055, 0.055, 0.055]} color="#ffdf70" />
              <Ball at={[0, 0.153, 0.525]} size={[0.085, 0.1, 0.04]} color={l.accent} />
            </group>
          ))}
        </>
      ) : l.hat === 'wizard' ? (
        <>
          <Ball at={[0, 0, 0]} size={[1.03, 0.085, 0.92]} color={c} />
          <mesh position={[0.05, 0.49, 0]} rotation-z={-0.12}>
            <coneGeometry args={[0.64, 1.18, 24]} />
            <meshStandardMaterial color={c} />
          </mesh>
          <mesh position-y={0.15}>
            <cylinderGeometry args={[0.543, 0.616, 0.14, 24]} />
            <meshStandardMaterial color={l.accent} />
          </mesh>
          <Ball at={[0.13, 1.09, 0]} size={[0.092, 0.092, 0.092]} color="#ffdc68" />
        </>
      ) : (
        <>
          <Ball at={[0, 0.04, 0]} size={[0.769, 0.426, 0.697]} color={c} />
          {l.hat === 'beanie' ? (
            <>
              <Ball at={[0, -0.026, 0]} size={[0.84, 0.187, 0.76]} color={l.accent} />
              <Ball at={[0, 0.49, 0]} size={[0.189, 0.18, 0.18]} color={l.accent} />
            </>
          ) : (
            <>
              <Ball at={[0, -0.048, 0.597]} size={[0.66, 0.083, 0.54]} color={c} />
              <Ball at={[0, 0.445, 0]} size={[0.1, 0.061, 0.1]} color={l.accent} />
              <Ball at={[0, 0.211, 0.62]} size={[0.127, 0.114, 0.031]} color={l.accent} />
            </>
          )}
        </>
      )}
    </group>
  )
}

function Spectacles({ look: l }: { look: Look }) {
  if (l.eyewear === 'none') return null
  return (
    <group position={[0, 0.093, 0.81]}>
      {l.eyewear === 'monocle' ? (
        <group position={[0.346, 0, 0.032]}>
          <mesh>
            <torusGeometry args={[0.225, 0.029, 8, 32]} />
            <meshStandardMaterial color="#ffca5f" metalness={0.28} />
          </mesh>
          {[0, 1, 2, 3, 4].map((i) => (
            <Ball
              key={i}
              at={[0.182 + i * 0.018, -0.147 - i * 0.073, -i * 0.05]}
              size={[0.028, 0.042, 0.028]}
              color="#ffca5f"
            />
          ))}
        </group>
      ) : l.eyewear === 'goggles' ? (
        <>
          <Ball at={[0, 0, 0]} size={[0.827, 0.092, 0.05]} color={ink} />
          {[-1, 1].map((s) => (
            <group key={s} position={[s * 0.335, 0, 0.055]}>
              <mesh>
                <torusGeometry args={[0.251, 0.059, 10, 24]} />
                <meshStandardMaterial color={l.accent} />
              </mesh>
              <Ball at={[0, 0, 0]} size={[0.219, 0.219, 0.103]} color="#234376" />
              <Ball
                at={[-0.06, 0.071, 0.093]}
                size={[0.1, 0.036, 0.015]}
                color="#98efff"
                tilt={0.62}
              />
            </group>
          ))}
        </>
      ) : l.eyewear === 'visor' ? (
        <>
          <RoundedBox args={[1.42, 0.381, 0.115]} radius={0.1}>
            <meshStandardMaterial color={ink} />
          </RoundedBox>
          <RoundedBox position-z={0.061} args={[1.32, 0.22, 0.02]} radius={0.01}>
            <meshStandardMaterial color={l.accent} />
          </RoundedBox>
        </>
      ) : (
        <>
          <Ball at={[0, 0, 0]} size={[0.15, 0.03, 0.027]} color={ink} />
          {[-1, 1].map((s) => (
            <group key={s} position-x={0.35 * s} rotation-y={s * 0.16}>
              <mesh>
                <torusGeometry args={[0.237, 0.031, 8, 32]} />
                <meshStandardMaterial color={ink} />
              </mesh>
              {l.eyewear === 'shades' && (
                <>
                  <Ball at={[0, 0, 0]} size={[0.245, 0.245, 0.04]} color="#23203d" />
                  <Ball
                    at={[-0.05, 0.075, 0.04]}
                    size={[0.092, 0.017, 0.01]}
                    color="#bfc9ed"
                    tilt={0.68}
                  />
                </>
              )}
            </group>
          ))}
        </>
      )}
    </group>
  )
}

export function Clothes({ look: l }: { look: Look }) {
  const { top, accent, outfit, neck } = l
  return (
    <>
      <Ball at={[0, 0.052, 0]} size={[0.78, 0.974, 0.617]} color={top} />
      <Ball
        at={[0, 0.597, 0]}
        size={[0.84, 0.24, 0.721]}
        color={outfit === 'royal' || outfit === 'sailor' ? accent : top}
      />
      <Ball at={[0, -0.573, 0]} size={[0.676, 0.195, 0.533]} color={top} />
      <Ball at={[0, -0.647, 0]} size={[0.647, 0.115, 0.516]} color={accent} />
      {outfit === 'tuxedo' && (
        <>
          <Ball at={[0, 0.203, 0.533]} size={[0.26, 0.49, 0.109]} color={cream} />
          {[-1, 1].map((s) => (
            <Ball
              key={s}
              at={[s * 0.195, 0.204, 0.614]}
              size={[0.079, 0.46, 0.053]}
              tilt={-s * 0.412}
              color={accent}
            />
          ))}
          {[-0.18, -0.352].map((y) => (
            <Ball
              key={y}
              at={[0, y, 0.605 + y * 0.12]}
              size={[0.043, 0.043, 0.038]}
              color="#ffcf67"
            />
          ))}
        </>
      )}
      {outfit === 'orbit' && (
        <group
          position={[0, neck === 'crystal' ? -0.344 : -0.06, 0.624]}
          scale={neck === 'crystal' ? 0.72 : 1}
        >
          <Ball at={[0, 0, 0]} size={[0.216, 0.216, 0.079]} color={accent} />
          <mesh rotation={[1.2, 0.38, 0]}>
            <torusGeometry args={[0.353, 0.029, 8, 32]} />
            <meshStandardMaterial color={cream} />
          </mesh>
          <Ball at={[-0.319, 0.242, 0]} size={[0.052, 0.052, 0.047]} color={cream} />
        </group>
      )}
      {outfit === 'sweater' && (
        <group position={[0, 0.04, 0.619]}>
          <mesh rotation-z={Math.PI / 4}>
            <boxGeometry args={[0.29, 0.29, 0.045]} />
            <meshStandardMaterial color={accent} />
          </mesh>
          <mesh position-z={0.035} rotation-z={Math.PI / 4}>
            <boxGeometry args={[0.13, 0.13, 0.04]} />
            <meshStandardMaterial color={cream} />
          </mesh>
        </group>
      )}
      {outfit === 'hoodie' && (
        <>
          <Ball at={[0, 0.61, -0.38]} size={[0.92, 0.52, 0.61]} color={top} />
          <Ball at={[0, -0.267, 0.512]} size={[0.429, 0.216, 0.09]} color={accent} />
          {[-1, 1].map((i) => (
            <Ball
              key={i}
              at={[i * 0.171, 0.283, 0.63]}
              size={[0.027, 0.226, 0.031]}
              tilt={i * 0.22}
              color="#fffae9"
            />
          ))}
        </>
      )}
      {outfit === 'varsity' && (
        <>
          <Ball at={[0, 0, 0.5]} size={[0.055, 0.59, 0.137]} color={accent} />
          {[0.351, 0.132, -0.09, -0.305].map((y) => (
            <Ball
              key={y}
              at={[0, y, 0.633 - Math.abs(y) * 0.086]}
              size={[0.05, 0.05, 0.031]}
              color={cream}
            />
          ))}
          <mesh position={[0.31, 0.21, 0.565]} rotation-z={Math.PI / 4}>
            <boxGeometry args={[0.196, 0.196, 0.034]} />
            <meshStandardMaterial color={accent} />
          </mesh>
        </>
      )}
      {outfit === 'sailor' &&
        [-0.27, -0.025, 0.22].map((y) => (
          <Ball
            key={y}
            at={[0, y, 0]}
            size={[0.796 - 0.3 * y * y, 0.116, 0.645 - 0.34 * y * y]}
            color={accent}
          />
        ))}
      {outfit === 'royal' && (
        <>
          <Ball at={[0, 0.04, -0.4]} size={[1.01, 1.09, 0.494]} color={accent} />
          {[-1, 1].map((i) => (
            <Ball key={i} at={[i * 0.604, 0.447, 0]} size={[0.349, 0.206, 0.51]} color="#efb753" />
          ))}
        </>
      )}
      {neck === 'tie' ? (
        <group position={[0, 0.45, 0.734]}>
          <Ball at={[0, 0, 0]} size={[0.117, 0.111, 0.065]} color={accent} />
          <mesh position-y={-0.401} scale={[0.134, 0.357, 0.059]}>
            <octahedronGeometry />
            <meshStandardMaterial color={accent} />
          </mesh>
        </group>
      ) : neck === 'crystal' ? (
        <>
          {[-1, 1].map((s) => (
            <Ball
              key={s}
              at={[s * 0.239, 0.319, 0.661]}
              size={[0.032, 0.339, 0.041]}
              tilt={-s * 0.776}
              color="#ffd174"
            />
          ))}
          <mesh position={[0, -0.046, 0.759]} scale={[0.169, 0.251, 0.109]}>
            <octahedronGeometry />
            <meshStandardMaterial color={accent} flatShading />
          </mesh>
        </>
      ) : neck === 'scarf' ? (
        <>
          <Ball at={[0, 0.593, 0]} size={[0.915, 0.24, 0.779]} color={accent} />
          <Ball
            at={[0.285, 0.184, 0.621]}
            size={[0.135, 0.554, 0.087]}
            color={accent}
            tilt={0.211}
          />
        </>
      ) : neck === 'bow' ? (
        <>
          {[-1, 1].map((i) => (
            <Ball
              key={i}
              at={[0.167 * i, 0.476, 0.716]}
              size={[0.19, 0.15, 0.095]}
              color={accent}
              tilt={i * 0.37}
            />
          ))}
          <Ball at={[0, 0.476, 0.792]} size={[0.096, 0.106, 0.061]} color="#ffe8b2" />
        </>
      ) : neck === 'medal' ? (
        <>
          {[-1, 1].map((i) => (
            <Ball
              key={i}
              at={[0.161 * i, 0.36, 0.648]}
              size={[0.05, 0.32, 0.05]}
              color={accent}
              tilt={-i * 0.55}
            />
          ))}
          <Ball at={[0, 0.118, 0.676]} size={[0.154, 0.154, 0.052]} color="#ffce51" />
        </>
      ) : (
        <Ball at={[0, 0.55, 0.707]} size={[0.118, 0.116, 0.043]} color="#ffd282" />
      )}
    </>
  )
}

export function Legs({
  look: l,
  seated = false,
  stride,
}: {
  look: Look
  seated?: boolean
  stride?: { current: number }
}) {
  const legs = useRef<Group>(null)
  useFrame(() => {
    if (!stride || !legs.current) return
    legs.current.children[0].rotation.x = -stride.current * 0.36
    legs.current.children[1].rotation.x = stride.current * 0.36
  })
  return (
    <group ref={legs} position-y={-0.65}>
      {[-1, 1].map((side) => (
        <group key={side} position-x={side * 0.32}>
          <group position-y={0.65}>
            {seated && (
              <Ball at={[0, -0.648, 0.548]} size={[0.288, 0.289, 0.682]} color={l.pants} />
            )}
            <group position-z={seated ? 0.957 : 0}>
              <mesh position-y={-1.43}>
                <cylinderGeometry args={[0.31, 0.246, 1.55, 18]} />
                <meshStandardMaterial color={l.pants} />
              </mesh>
              <Ball at={[0, -1.149, 0]} size={[0.313, 0.522, 0.305]} color={l.pants} />
              {l.shoes !== 'boots' && (
                <>
                  <Ball at={[0, -1.849, 0]} size={[0.269, 0.119, 0.267]} color={l.pants} />
                  <mesh position-y={-1.964}>
                    <cylinderGeometry args={[0.248, 0.248, 0.089, 18]} />
                    <meshStandardMaterial color={l.accent} />
                  </mesh>
                </>
              )}
              {l.shoes === 'boots' && (
                <mesh position-y={-1.892}>
                  <cylinderGeometry args={[0.29, 0.27, 0.56, 12]} />
                  <meshStandardMaterial color={l.sole} />
                </mesh>
              )}
              <Ball at={[0, -2.2, 0.12]} size={[0.305, 0.232, 0.45]} color={l.sole} />
              {l.shoes !== 'plain' && (
                <Ball
                  at={[0, -2.346, 0.13]}
                  size={[0.311, 0.095, 0.465]}
                  color={l.shoes === 'boots' ? ink : l.accent}
                />
              )}
              {l.shoes === 'wings' &&
                [0, 1, 2].map((i) => (
                  <Ball
                    key={i}
                    at={[side * (0.332 + i * 0.038), -2.18 + i * 0.095, 0.163 - i * 0.056]}
                    size={[0.15 + i * 0.029, 0.057, 0.166]}
                    tilt={side * (0.29 + i * 0.19)}
                    color={i === 1 ? l.accent : cream}
                  />
                ))}
              {l.shoes === 'hightops' && (
                <>
                  <Ball at={[0, -1.948, 0]} size={[0.307, 0.317, 0.313]} color={l.sole} />
                  <Ball at={[0, -1.776, 0]} size={[0.305, 0.084, 0.326]} color={l.accent} />
                  {[-1, 1].map((i) => (
                    <Ball
                      key={i}
                      at={[0, -1.967, 0.306]}
                      size={[0.151, 0.027, 0.028]}
                      tilt={i * 0.57}
                      color={l.accent}
                    />
                  ))}
                </>
              )}
              {l.shoes === 'sneakers' &&
                [0.25, 0.349].map((z) => (
                  <Ball key={z} at={[0, -2, z]} size={[0.155, 0.03, 0.039]} color={l.accent} />
                ))}
            </group>
          </group>
        </group>
      ))}
    </group>
  )
}
