import { useRef, useEffect } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import type { Group } from 'three'
import { RoundedBox } from '@react-three/drei'
import { naturalFur, type Look, type Vec } from '@tableverse/game-schema'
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
    <mesh position={at} scale={size} rotation-z={tilt}>
      <sphereGeometry args={[1, 22, 16]} />
      <meshStandardMaterial color={color} roughness={0.65} />
    </mesh>
  )
}
const ink = '#282535',
  cream = '#fff4d9'
export function Face({
  animal,
  look,
  speaking,
  animate,
}: {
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
  const coat = look.fur ?? naturalFur[animal as keyof typeof naturalFur]
  return (
    <>
      {[-1, 1].map((s) => (
        <group
          key={s}
          position={[s * (koala ? 0.74 : long ? 0.38 : 0.61), long ? 0.85 : 0.55, 0]}
          rotation-z={-s * (long ? 0.16 : 0.44)}
        >
          {pointed ? (
            <>
              <mesh>
                <coneGeometry args={[0.394, 0.9, 12]} />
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
                size={long ? [0.23, 0.65, 0.19] : koala ? [0.42, 0.42, 0.26] : [0.316, 0.32, 0.219]}
                color={panda ? ink : coat}
              />
              <Ball
                at={[0, 0, 0.105]}
                size={long ? [0.135, 0.53, 0.115] : [0.22, 0.22, 0.14]}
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
      <Cap look={look} />
      <Spectacles look={look} />
      <Ball at={[0, 0, 0]} size={[0.91, 0.791, 0.78]} color={coat} />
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
            <group name="eye" position={[0.336 * s, 0.084, 0.739]}>
              {look.eyes === 'star' ? (
                <>
                  {[0, 1, 2, 3].map((i) => (
                    <Ball
                      key={i}
                      at={[0, 0, 0]}
                      size={[0.038, 0.146, 0.047]}
                      tilt={(i * Math.PI) / 4}
                      color={look.iris}
                    />
                  ))}
                </>
              ) : look.eyes === 'happy' ? (
                <mesh>
                  <torusGeometry args={[0.094, 0.024, 8, 24, Math.PI]} />
                  <meshStandardMaterial color={look.iris} />
                </mesh>
              ) : (
                <>
                  <Ball
                    at={[0, 0, 0]}
                    size={[0.105, look.eyes === 'sleepy' ? 0.041 : 0.14, 0.066]}
                    color={look.iris}
                  />
                  {look.eyes === 'round' && (
                    <Ball at={[-0.02, 0.05, 0.054]} size={[0.041, 0.041, 0.025]} color="#fff" />
                  )}
                </>
              )}
            </group>
            {look.marking === 'blush' && (
              <Ball at={[0.532 * s, -0.104, 0.621]} size={[0.123, 0.062, 0.035]} color="#fb9994" />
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
            <Ball at={[0.134 * s, -0.172, 0.695]} size={[0.234, 0.18, 0.159]} color={cream} />
          </group>
        ))}
      </group>
      <group ref={mouth} position={[0, -0.22, 0.859]}>
        {speaking ? (
          <>
            <Ball at={[0, 0, 0]} size={[0.09, 0.061, 0.021]} color={ink} />
            <Ball at={[0, -0.021, 0.016]} size={[0.062, 0.028, 0.008]} color="#ff8d8d" />
          </>
        ) : (
          <mesh rotation-z={Math.PI * 1.16}>
            <torusGeometry args={[0.102, 0.018, 7, 20, Math.PI * 0.68]} />
            <meshStandardMaterial color={ink} />
          </mesh>
        )}
      </group>
      <Ball
        at={[0, -0.063, 0.837]}
        size={koala ? [0.15, 0.188, 0.084] : [0.106, 0.073, 0.061]}
        color={ink}
      />
    </>
  )
}

function Cap({ look: l }: { look: Look }) {
  const c = l.hatColor
  if (l.hat === 'none') return null
  return (
    <group position={[0, 0.61, 0.04]}>
      {l.hat === 'flower' ? (
        <group position={[-0.54, -0.04, 0.51]} rotation-z={-0.23}>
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
      {l.eyewear === 'visor' ? (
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
      {neck === 'scarf' ? (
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
                <cylinderGeometry args={[0.27, 0.22, 1.55, 12]} />
                <meshStandardMaterial color={l.pants} />
              </mesh>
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
