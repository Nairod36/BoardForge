import { useState, useRef, useEffect, type ReactNode } from 'react'
import { useThree } from '@react-three/fiber'
import {
  dossier,
  portPrice,
  portRent,
  glyph,
  letterCost,
  premium,
  placement,
  parlorFace,
  ports,
  rail,
  type TableSurface,
  type Lift,
  type Move,
} from '@tableverse/game-schema'
import type { Play, Touch as TableTouch, Target } from './Tabletop'
import { Tile, Cloth, Arrive, Boat, portPoint } from './ParlorPieces'
type Props = {
  surface: TableSurface
  play?: Play
  motion?: Lift
  scale: number
  animate: boolean
  Touch: typeof TableTouch
}
const center = (i: number, n: number, gap: number) => (i - (n - 1) / 2) * gap
const cream = '#fff1c6',
  dark = '#182935',
  honey = '#f5bf5d'
export function ParlorTable({ surface, play, motion, scale, animate, Touch }: Props) {
  const { match: m, revision, active, colors } = surface,
    id = m.id,
    p = m.parlor!
  const seat = play?.seat ?? -1
  const view = play && play.camera !== 'room'
  const sign = view && seat >= 0 && seat % 2 ? -1 : 1
  const can = !!view && !!play.can && active === seat
  const choices = can ? m.choices : []
  const hand = view ? (m.hands[seat] ?? []) : []
  const width = useThree((s) => s.size.width)
  const [selection, set] = useState<number[]>([])
  const [page, turn] = useState(0)
  const [held, hold] = useState<number>()
  const [prefix, spell] = useState('')
  const prior = useRef(surface)
  const [before, remember] = useState<TableSurface>()
  const per = width < 640 ? 7 : 10
  const first = hand.findIndex((c) => choices.some((o) => o.card === c))
  useEffect(() => {
    if (prior.current.revision !== revision) {
      remember(prior.current.revision + 1 === revision ? prior.current : undefined)
      prior.current = surface
    }
    set([])
    spell('')
    hold(undefined)
    turn(Math.floor(Math.max(first, 0) / per))
  }, [revision, seat, per])
  const targets: Target[] = [],
    objects: ReactNode[] = []
  const face = (c: number) => parlorFace(id, c)
  function target(
    x: number,
    z: number,
    w: number,
    d: number,
    label: string,
    tap: () => void,
    card?: number,
  ) {
    targets.push({
      x: x * sign,
      z: z * sign,
      w,
      d,
      label,
      tap,
      drag: card === undefined ? undefined : { kind: 'card', hand: card },
    })
  }
  function tile(
    key: string,
    x: number,
    z: number,
    w: number,
    d: number,
    title: string,
    click?: () => void,
    sub?: string,
    fill?: string,
    selected = false,
    file?: number,
  ) {
    const hot = !!click || selected
    objects.push(
      <group
        key={key}
        rotation-y={file === undefined ? 0 : Math.sin(file * 23) * 0.041}
        position={[x, 0.016, z]}
      >
        <Tile
          w={w}
          d={d}
          file={file}
          title={title}
          sub={sub}
          ink={fill || !hot ? cream : dark}
          fill={fill ?? (selected ? honey : hot ? '#f4e1b7' : dark)}
          lit={selected}
        />
      </group>,
    )
    if (click) target(x, z, w, d, [title, sub].filter(Boolean).join(' · '), click)
  }
  const send = (move: Move) => play?.choose(move)
  const selected = selection[0]
  const cardGame = ['tarot', 'scopa', 'battlecards', 'visions'].includes(id)
  if (cardGame) {
    // Never derive the concealed faces from a previous turn or an unprojected hand.
    m.handSizes.forEach((size, i) => {
      if (!size || (view && i === seat)) return
      const lane = rail(i, colors.length),
        count = Math.min(size, 5)
      const z = view && seat >= 0 ? -1.65 : lane.sign * 1.65
      const x =
        view && seat >= 0
          ? center(i > seat ? i - 1 : i, colors.length - 1, Math.min(2, 6.6 / (colors.length - 1)))
          : lane.x
      objects.push(
        <group key={'backs' + i} position={[x, 0, z]}>
          {Array.from({ length: count }, (_, j) => (
            <group
              key={j}
              position={[center(j, count, 0.139), 0.01 + j * 0.034, 0]}
              rotation-y={center(j, count, 0.085)}
            >
              <Tile w={0.38} d={0.55} card={-1} game={id} />
            </group>
          ))}
          <mesh position={[-0.61, 0.065, 0]}>
            <cylinderGeometry args={[0.102, 0.112, 0.1, 24]} />
            <meshStandardMaterial color={colors[i]} />
          </mesh>
        </group>,
      )
    })
    const pages = Math.max(1, Math.ceil(hand.length / per)),
      current = Math.min(page, pages - 1)
    const cards = hand.slice(current * per, (current + 1) * per)
    const gap = Math.min(
      id === 'tarot' ? 0.78 : 1.12,
      (pages > 1 ? 6.15 : 7.1) / Math.max(1, cards.length),
    )
    const w = Math.min(gap - 0.028, id === 'tarot' ? 0.69 : 0.81),
      d = Math.min(1.08, w * 1.46)
    function useCard(c: number) {
      const actions = choices.filter((o) => o.card === c)
      if (actions.length === 1) send(actions[0])
      else if (actions.length) set([c])
    }
    cards.forEach((c, i) => {
      const x = center(i, cards.length, gap),
        legal = choices.some((o) => o.card === c)
      const z = 1.945 - d / 2 - (selected === c ? 0.12 : 0)
      const lifted = motion && held === c && can
      objects.push(
        <group
          key={'hand' + c}
          position={
            lifted ? [motion.x * sign, 0.39, motion.z * sign] : [x, legal ? 0.075 : 0.014, z]
          }
        >
          <Arrive mode="deal" animate={animate} dx={-x * 0.54} dz={-1.7} delay={i * 0.032}>
            <Tile w={w} d={d} game={id} card={c} lit={legal} />
          </Arrive>
        </group>,
      )
      if (legal) target(x, z, w, d, choices.find((o) => o.card === c)!.label, () => useCard(c), c)
    })
    if (pages > 1)
      for (const dir of [-1, 1])
        tile(
          'page' + dir,
          dir * 3.39,
          1.46,
          0.55,
          0.73,
          dir < 0 ? '‹' : '›',
          () => turn((current + dir + pages) % pages),
          current + 1 + ' / ' + pages,
        )
    if (motion && (!can || held === undefined))
      objects.push(
        <group key="lift" position={[motion.x * sign, 0.35, motion.z * sign]}>
          <Tile w={0.68} d={0.97} game={id} card={-1} />
        </group>,
      )
    const options = choices.filter(
      (o) => o.card === undefined || (id === 'scopa' && o.card === selected),
    )
    const menu = options.length > 0
    const vote = id === 'visions' && m.market.length > 0
    const duel = id === 'battlecards'
    const market = duel && m.sealed.some((v) => v !== -1) ? [-1] : m.market
    const rows = market.length > 9 ? 2 : 1,
      cols = Math.ceil(market.length / rows)
    const cardWidth = Math.min(
      duel ? 1.02 : vote ? 0.89 : rows === 2 ? 0.54 : 0.84,
      6.95 / Math.max(cols, 1) - 0.06,
    )
    market.forEach((c, i) => {
      const x = center(i % cols, cols, duel ? 1.49 : cardWidth + 0.065)
      const z = rows === 2 ? -0.76 + Math.floor(i / cols) * 0.93 : -0.21
      const action = vote ? choices.find((o) => o.card === c) : undefined
      const h = cardWidth * 1.44
      objects.push(
        <group
          key={'market' + (duel ? revision + ':' + i : c)}
          position={[x, menu ? 0.012 : 0.04, z]}
        >
          <Arrive
            animate={animate}
            mode={duel ? 'slam' : vote ? 'flip' : 'deal'}
            dx={duel ? x * 1.9 : -x}
            dz={duel ? 0 : before?.active === seat ? 1.5 : -1.3}
            delay={vote ? i * 0.052 : 0}
          >
            <Tile w={cardWidth} d={h} game={id} card={c} lit={!!action} />
          </Arrive>
        </group>,
      )
      if (action) target(x, z, cardWidth, h, action.label, () => send(action))
    })
    if (duel) {
      m.handSizes.forEach((size, j) => {
        const x = center(j, 2, 4.85)
        objects.push(
          <group key={'pile' + j} position={[x, 0.03, -0.28]}>
            <Tile w={0.85} d={1.15} card={-1} game={id} thick={0.02 + size * 0.004} />
          </group>,
        )
        tile('stack' + j, x, 0.68, 1.44, 0.42, 'J' + (j + 1) + ' · ' + size)
      })
    }
    if (id === 'scopa' && m.stock && market.length < 7) {
      objects.push(
        <group key="stock" position={[-3.24, 0.016, -0.2]} rotation-y={-0.11}>
          <Tile w={0.71} d={1.02} game={id} card={-1} thick={0.012 * m.stock} />
        </group>,
      )
    }
    if (id === 'tarot' && p.phase === 'Enchères') {
      for (let i = 0; i < 6; i++)
        objects.push(
          <group key={'dog' + i} position={[center(i, 6, 0.33), 0.02 + i * 0.04, -0.81]}>
            <Tile w={0.55} d={0.79} card={-1} game={id} />
          </group>,
        )
    }
    if (id === 'visions' && !vote && p.clue) {
      m.sealed.forEach((v, i) => {
        if (v !== -1)
          objects.push(
            <group key={'secret' + i} position={[center(i, colors.length, 0.86), 0.05, -0.19]}>
              <Arrive animate={animate} mode="deal" dz={i === seat ? 1.45 : -1.45}>
                <Tile game={id} card={-1} w={0.72} d={1.04} />
              </Arrive>
            </group>,
          )
      })
    }
    if (id === 'visions' && !p.clue && p.answer !== undefined)
      objects.push(
        <group key={'answer' + p.answer} position={[-3.12, 0.04, -0.2]}>
          <Arrive animate={animate} mode="flip">
            <Tile w={0.93} d={1.36} card={p.answer} game={id} lit />
          </Arrive>
        </group>,
      )
    if (menu) {
      const offset = id === 'visions' && p.answer !== undefined ? 0.55 : 0
      const count = duel ? 2 : id === 'visions' ? 4 : id === 'scopa' ? 3 : 5
      const span = (7.1 - offset * 2) / count
      const pageSize = count * 2,
        subpage = selection[1] ?? 0
      const more = options.length > pageSize
      options.slice(subpage * pageSize, subpage * pageSize + pageSize).forEach((o, i) => {
        const row = Math.floor(i / count)
        const x =
          offset +
          center(
            i % count,
            Math.min(count, options.length - subpage * pageSize - row * count),
            span,
          )
        const z = duel ? 1.31 : id === 'tarot' ? 0.38 : row * 0.67 - 0.56
        const label = id === 'scopa' ? o.label.split(' prend ').at(-1)! : o.label
        tile('option' + i, x, z, span - 0.065, 0.57, label, () => send(o))
      })
      if (more)
        tile('next', 0, -1.13, 1.5, 0.39, 'Suivant', () =>
          set([selected, (subpage + 1) % Math.ceil(options.length / pageSize)]),
        )
    }
    const old = before?.match
    const sweep =
      old && id === 'tarot' && m.history.length && m.history.join() !== old.history.join()
        ? m.history
        : old && id === 'scopa'
          ? old.market.filter((c) => !m.market.includes(c))
          : []
    if (sweep.length && animate) {
      const winner = id === 'tarot' ? m.lead : p.lastCapture!
      sweep.forEach((c, i) => {
        const x = center(i, sweep.length, 0.76)
        objects.push(
          <group key={'take' + revision + '-' + i} position={[x, 0.19, -0.18]}>
            <Arrive
              mode="sweep"
              dx={rail(winner, colors.length).x * sign - x}
              dz={rail(winner, colors.length).sign * sign * 1.61}
              delay={0.3 + i * 0.045}
            >
              <Tile w={0.7} d={1.01} card={c} game={id} />
            </Arrive>
          </group>,
        )
      })
    }
  }
  if (id === 'quays') {
    ports.forEach((name, i) => {
      const pt = portPoint(i),
        x = pt.x,
        z = pt.z
      const enabled = choices.some((o) => o.port === i)
      tile(
        'island' + i,
        x,
        z,
        1.04,
        0.65,
        name,
        enabled ? () => set([i]) : undefined,
        !portPrice[i]
          ? ['+20', '−100', '?', 'Fort'][i / 3]
          : m.owners[i] < 0
            ? String(portPrice[i])
            : 'J' + (m.owners[i] + 1) + ' · ' + portRent(m.owners, m.tiles, i),
        undefined,
        enabled && selected === i,
      )
      if (i === 0 || m.tiles[i])
        objects.push(
          <group key={'house' + i} position={[x, 0.095, z - 0.25]}>
            {Array.from({ length: m.tiles[i] || 1 }, (_, j) => (
              <group key={j} position-x={center(j, m.tiles[i] || 1, 0.21)}>
                <Arrive animate={animate} mode="rise">
                  <mesh position-y={i ? 0.11 : 0.22}>
                    <cylinderGeometry
                      args={[0.094, 0.122, i ? 0.21 : 0.44, i ? 4 : 12]}
                      rotation-y={Math.PI / 4}
                    />
                    <meshStandardMaterial color={i ? colors[m.owners[i]] : '#fff3cd'} />
                  </mesh>
                  <mesh position-y={i ? 0.27 : 0.52}>
                    <coneGeometry args={[0.155, 0.155, i ? 4 : 12]} rotation-y={Math.PI / 4} />
                    <meshStandardMaterial color={i ? '#673223' : '#dc5130'} />
                  </mesh>
                </Arrive>
              </group>
            ))}
          </group>,
        )
    })
    m.tokens.forEach((n, i) =>
      objects.push(<Boat key={'ship' + i} seat={i} port={n} animate={animate} color={colors[i]} />),
    )
    const dock = selected ?? choices[0]?.port
    const actions = choices.filter((o) => o.port === dock)
    if (!actions.length)
      tile(
        'compass',
        0,
        0,
        2.94,
        0.68,
        'MONOPOLE',
        undefined,
        m.market.join(' + ') || 'Tour ' + m.round,
      )
    actions.forEach((o, i) =>
      tile('dock' + i, 0, center(i, actions.length, 0.56), 2.68, 0.49, o.label, () => send(o)),
    )
  }
  if (id === 'alibis') {
    const valid = choices.flatMap((o) => (o.caseId === undefined ? [] : [o.caseId]))
    const clues = Array.from({ length: 3 }, (_, i) =>
      Array.from({ length: 4 }, (_, v) => dossier(v * 4 ** (2 - i))[i]),
    )
    const partial = clues.map((col, i) => col[selection[i]])
    clues.forEach((column, i) => {
      const x = (i - 1) * 1.67 - 1.03
      tile('head' + i, x, -1.56, 1.52, 0.41, ['SUSPECT', 'LIEU', 'OBJET'][i])
      column.forEach((s, j) => {
        const permitted =
          can &&
          valid.some(
            (k) =>
              dossier(k)[i] === s && partial.every((v, l) => !v || l === i || dossier(k)[l] === v),
          )
        tile(
          'clue' + s,
          x,
          -0.91 + j * 0.645,
          1.5,
          0.56,
          s,
          permitted
            ? () => {
                const a = selection.slice()
                a[i] = a[i] === j ? -1 : j
                set(a)
              }
            : undefined,
          undefined,
          undefined,
          selection[i] === j,
          i * 4 + j,
        )
      })
    })
    const pins = selection.flatMap((v, i) =>
      v < 0 ? [] : [{ x: (i - 1) * 1.67 - 1.03, z: -1.13 + v * 0.645 }],
    )
    pins.forEach(({ x, z }, i) => {
      const prev = pins[i - 1]
      if (prev)
        objects.push(
          <mesh
            key={'thread' + i}
            position={[(x + prev.x) / 2, 0.16, (z + prev.z) / 2]}
            rotation-y={-Math.atan2(z - prev.z, x - prev.x)}
          >
            <boxGeometry args={[Math.hypot(x - prev.x, z - prev.z), 0.014, 0.023]} />
            <meshStandardMaterial color="#c52c22" />
          </mesh>,
        )
      objects.push(
        <group key={'pin' + i} position={[x, 0.19, z]}>
          <Arrive animate={animate} mode="stamp">
            <mesh>
              <sphereGeometry args={[0.075, 12, 8]} />
              <meshStandardMaterial color="#b01e17" roughness={0.25} />
            </mesh>
          </Arrive>
        </group>,
      )
    })
    const answer = choices.find(
      (o) => o.caseId !== undefined && dossier(o.caseId).every((s, i) => s === partial[i]),
    )
    if (valid.length) {
      tile(
        'submit',
        -1.03,
        1.59,
        3.39,
        0.51,
        p.phase === 'Interroger' ? 'Interroger' : 'Accusation finale',
        answer ? () => send(answer) : undefined,
      )
      tile('reset', 1.03, 1.59, 0.58, 0.5, '×', can ? () => set([]) : undefined)
    }
    tile('journal', 2.58, -1.55, 1.91, 0.42, p.asker === undefined ? 'LIEUX' : 'RÉFUTATION')
    choices
      .filter((o) => o.caseId === undefined)
      .forEach((o, i) =>
        tile('room' + i, 2.56, -0.91 + i * 0.645, 1.95, 0.56, o.label, () => send(o)),
      )
    const known = p.notes?.[seat] ?? []
    known.forEach((v, i) =>
      tile(
        'known' + v,
        2.08 + (i % 3) * 0.54,
        1.32 + Math.floor(i / 3) * 0.29,
        0.51,
        0.26,
        clues[Math.floor(v / 4)][v % 4],
      ),
    )
  }
  if (id === 'lexicon') {
    const start = selection[0],
      dir = selection[1] ?? 1
    const preview = start === undefined ? undefined : placement(m.tiles, hand, start, dir, prefix)
    const side = 0.345
    m.tiles.forEach((c, i) => {
      const bonus = premium(i),
        newTile = preview?.placed.includes(i)
      const value = newTile ? preview!.tiles[i] : c
      tile(
        'grid' + i,
        ((i % 11) - 5) * side - 0.44,
        (Math.floor(i / 11) - 5) * side,
        side - 0.013,
        side - 0.013,
        value >= 0 ? glyph(value) : i === 60 ? '★' : bonus || ' ',
        can ? () => set([i, dir]) : undefined,
        undefined,
        start === i
          ? '#b85d28'
          : newTile
            ? '#347651'
            : c >= 0
              ? '#775125'
              : bonus.startsWith('M')
                ? '#90394b'
                : bonus
                  ? '#305678'
                  : '#225350',
        start === i,
      )
    })
    hand.forEach((c, i) => {
      const used =
        prefix.split('').filter((ch) => ch === glyph(c)).length >
        hand.slice(0, i).filter((x) => x === c).length
      tile(
        'rack' + i,
        -3.05,
        center(i, hand.length, 0.53),
        0.67,
        0.49,
        glyph(c) + ' ' + letterCost(c),
        can && !used ? () => spell(prefix + glyph(c)) : undefined,
      )
    })
    if (can) {
      const existing = [...new Set(m.tiles.filter((c) => c >= 0))]
      const chars = existing.filter((c) => !hand.includes(c) || prefix.includes(glyph(c)))
      chars.forEach((c, i) =>
        tile(
          'shared' + c,
          1.91 + (i % 5) * 0.38,
          0.04 + Math.floor(i / 5) * 0.32,
          0.35,
          0.29,
          glyph(c),
          () => spell(prefix + glyph(c)),
        ),
      )
      tile('dir', 2.62, -1.69, 1.96, 0.4, dir === 1 ? 'Horizontal →' : 'Vertical ↓', () =>
        set([start ?? 60, dir === 1 ? 11 : 1]),
      )
      tile(
        'entry',
        2.62,
        -1.22,
        1.96,
        0.42,
        prefix || 'Mot entier',
        prefix ? () => spell(prefix.slice(0, -1)) : undefined,
      )
      tile(
        'submit',
        2.62,
        -0.73,
        1.96,
        0.41,
        preview ? 'Poser +' + preview.score : 'Choisir la case',
        preview ? () => play?.choose(choices[0], start + ':' + dir + ':' + prefix) : undefined,
      )
      choices
        .filter((o) => !o.word)
        .forEach((o, i) =>
          tile('turn' + i, 2.62 - i * 5.67, i ? -1.99 : 1.96, 1.41, 0.34, o.label, () => send(o)),
        )
    }
  }
  return (
    <>
      <group rotation-y={sign === 1 ? 0 : Math.PI}>
        <Cloth id={id} />
        {objects}
      </group>
      {view && targets.length > 0 && (
        <Touch
          scale={scale}
          play={play}
          revision={revision}
          targets={targets}
          select={(drag) => hold(drag.hand)}
          reset={() => {
            hold(undefined)
            set([])
            spell('')
          }}
          drop={(drag, pt) => {
            if (drag.hand !== undefined && Math.abs(pt.z) < 1.1)
              targets.find((t) => t.drag?.hand === drag.hand)?.tap?.()
            hold(undefined)
          }}
        />
      )}
    </>
  )
}
