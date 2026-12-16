import {
  type Kind,
  type Lift,
  type Match,
  type Move,
  seatAngles,
  sheet,
  isAdventure,
  collection,
} from '@tableverse/game-schema'
import { Arrival, type Beat } from './TableMotion'
import { Mini, Rest, Disc, Contact } from './FeltObjects'
import { cellOf, boardSize } from './ClassicBoard'
import { Billboard } from '@react-three/drei'

const floors = {
  citadels: ['#8d6552', '#745043'],
  rift: ['#27507a', '#203962'],
  briar: ['#356452', '#2c5044'],
  masque: ['#713966', '#4d2c50'],
}
const decor: Kind[] = ['rune', 'ruin', 'clubPines', 'campfire', 'well', 'gate']
const ink = ['', '#ac9ea6', '#56b36c', '#ff7049', '#55ddf2', '#b282ff']
const size = boardSize / 9
const gold = '#ffd677'
export function Health({ hp, max, color }: { hp: number; max: number; color: string }) {
  return (
    <Billboard position={[0, 0.36, 0]}>
      <mesh>
        <planeGeometry args={[0.26, 0.038]} />
        <meshBasicMaterial color="#21142a" toneMapped={false} />
      </mesh>
      {Array.from({ length: max }, (_, i) => (
        <mesh key={i} position={[((i - (max - 1) / 2) * 0.245) / max, 0, 0.002]}>
          <planeGeometry args={[0.21 / max, 0.024]} />
          <meshBasicMaterial
            color={i >= hp ? '#817e8e' : hp * 3 <= max ? '#ff6656' : color}
            toneMapped={false}
          />
        </mesh>
      ))}
    </Billboard>
  )
}
export function MissionBoard({
  beat,
  m,
  colors,
  legal,
  motion,
  animate,
  detail,
}: {
  m: Match
  colors: string[]
  beat?: Beat
  legal: Move[]
  motion?: Lift
  animate: boolean
  detail: boolean
}) {
  const c = m.mission!,
    b = c.book,
    mode = b.mode,
    party = isAdventure(mode),
    facing = seatAngles(colors.length, m)
  const accent = collection[mode].accent
  const stage: Kind =
    mode === 'briar'
      ? 'willow'
      : mode === 'rift'
        ? 'satellite'
        : mode === 'masque'
          ? 'lantern'
          : 'obelisk'
  return (
    <>
      <Mini kind="clubBoard" tint="#211c34" wide={4.075} height={0.41} />
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 2.58, 0.015, side * 0.98]}>
          <Disc c={accent} y={0.008} r={0.39} ring={0.012} />
          <Disc c={accent} y={0.009} r={0.34} ring={0.006} />
          <Mini kind={stage} wide={0.56} height={0.58} tint={accent} />
        </group>
      ))}
      {m.tiles.map((tile, i) => {
        const { x, z } = cellOf(i, 9),
          opt = legal.find((o) => o.cell === i)
        const f = m.figures.find((u) => u.cell === i && u.hp > 0)
        const site = b.sites.indexOf(i),
          base = b.bases.indexOf(i),
          home = colors[base]
        const crown = mode === 'citadels' && site >= 0 && site === c.weather
        const storm = mode === 'rift' && Math.floor(i / 9) === c.weather
        const core = mode === 'rift' && m.market.includes(i)
        const altar = party && b.throne === i
        const shrine = site >= 0 && mode !== 'rift' && !c.cleared.includes(site)
        const mark = core || altar || shrine
        const tone = opt?.kind === 'push' ? '#ff635e' : opt?.kind === 'heal' ? '#abff77' : '#84ffed'
        const color =
          opt?.kind === 'push'
            ? '#973442'
            : storm
              ? '#873e52'
              : opt && !f
                ? '#237a78'
                : tile === 1
                  ? '#302b3e'
                  : floors[mode][i % 2]
        const token: Kind = core
          ? 'clubJewel'
          : crown
            ? 'crown'
            : altar
              ? 'torii'
              : shrine
                ? party
                  ? mode === 'briar'
                    ? (['well', 'stag', 'mill'] as const)[site]
                    : 'scroll'
                  : 'clubShrine'
                : decor[tile]
        return (
          <group key={i} position={[x, 0.068, z]}>
            <Mini kind="clubTile" wide={size * 0.985} height={0.31} tint={color} />
            <group position-y={0.069}>
              {home && <Disc c={home} r={0.197} ring={0.024} y={0.002} />}
              {(mark || tile > 1) && (
                <Disc
                  r={0.184}
                  y={0.004}
                  c={mark ? (crown ? '#fff8cb' : gold) : ink[tile]}
                  ring={crown ? 0.037 : 0.016}
                />
              )}
              {c.flags?.includes(i) && (
                <group position={[0.133, 0.024, -0.134]}>
                  <Mini kind="flag" tint={colors[c.flags.indexOf(i)]} wide={0.15} height={0.32} />
                </group>
              )}
              {shrine && m.owners[i] >= 0 && (
                <Disc r={0.155} y={0.005} ring={0.022} c={colors[m.owners[i]]} />
              )}
              {!f && (mark || tile > 0) && (
                <Mini
                  kind={token}
                  y={0.008}
                  tint={mark ? gold : ink[tile]}
                  wide={size * (tile === 1 ? 0.88 : mark ? 0.59 : 0.55)}
                  height={size * (tile === 1 ? 0.65 : mark ? 0.56 : 0.39)}
                />
              )}
              {opt && (
                <group position-z={mark || tile ? 0.145 : 0}>
                  <Disc c={tone} r={f ? 0.2 : 0.058} y={0.031} ring={f ? 0.023 : 0} />
                </group>
              )}
            </group>
          </group>
        )
      })}
      {m.figures.map((f, i) => {
        const t = c.traits[i],
          color = colors[f.owner] ?? '#ff727a'
        const held = motion?.kind === 'unit' && motion.source === f.cell
        const here = cellOf(f.cell, 9)
        if (!f.hp)
          return party && f.owner >= 0 ? (
            <group key={i} position={[here.x, 0.157, here.z]}>
              <Mini kind="potion" tint={color} wide={0.13} />
            </group>
          ) : null
        const active = c.phase !== 'end' && i === c.selected
        return (
          <Rest key={i} at={held ? motion : here} y={held ? 0.53 : 0.155} animate={animate}>
            {!held && <Contact size={size} />}
            <Disc c={color} r={0.155} y={0.006} ring={0.035} opacity={f.spent ? 0.55 : 1} />
            {beat?.hurt?.includes(i) && (
              <Arrival key={beat.revision}>
                <Disc r={0.245} ring={0.023} c="#ff7758" y={0.023} />
              </Arrival>
            )}
            {(active || t.guard || t.boost) && (
              <Disc
                c={active ? '#fff8bf' : t.guard ? '#80bdff' : '#baff65'}
                r={0.189}
                y={0.013}
                ring={0.017}
              />
            )}
            <Mini
              kind={sheet(b, f).model}
              tint={color}
              wide={size * (f.role === 5 ? 0.87 : 0.72)}
              height={size * (f.role === 5 ? 0.97 : 0.76)}
              yaw={((facing[f.owner] ?? 180) * Math.PI) / 180}
            />
            {(f.hp < f.max || active || detail) && <Health hp={f.hp} max={f.max} color={color} />}
            {c.shielded?.includes(i) && (
              <mesh position-y={0.17}>
                <sphereGeometry args={[0.231, 20, 16]} />
                <meshStandardMaterial
                  color="#51efff"
                  transparent
                  opacity={0.33}
                  depthWrite={false}
                />
              </mesh>
            )}
            {f.cargo >= 0 && (
              <group position={[0.12, 0.25, 0.03]}>
                <Mini kind="clubJewel" tint={gold} wide={0.13} />
              </group>
            )}
          </Rest>
        )
      })}
    </>
  )
}
