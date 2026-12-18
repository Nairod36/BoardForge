import { useState, useRef, useEffect, type ReactNode } from 'react'
import { Color } from 'three'
import { useThree } from '@react-three/fiber'
import {
  suspects,
  rooms,
  items,
  portPrice,
  portRent,
  glyph,
  letterCost,
  blankTile,
  draftWord,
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
import { CityBoard, portAt, roomAt } from './CityBoards'
import { Tile, Cloth, Arrive } from './ParlorPieces'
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
  const [exchange, swap] = useState<number[]>()
  const [joker, assign] = useState<number>()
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
    swap(undefined)
    assign(undefined)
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
    const shade = fill ? new Color(fill) : undefined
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
          ink={
            shade
              ? shade.r * 0.2126 + shade.g * 0.7152 + shade.b * 0.0722 > 0.28
                ? dark
                : cream
              : !hot
                ? cream
                : dark
          }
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
  if (id === 'quays' || id === 'alibis') {
    const panel = 2.63
    const harbor = id === 'quays'
    const location = m.tokens[active]
    const focus = selected ?? choices[0]?.port ?? location
    const spots = choices.flatMap((o) =>
      harbor ? (o.port === undefined ? [] : [o.port]) : o.slot === undefined ? [] : [o.slot],
    )
    objects.push(
      <CityBoard
        key="city"
        m={m}
        colors={colors}
        available={spots}
        selected={harbor ? focus : undefined}
        animate={animate}
      />,
    )
    if (harbor) {
      ports.forEach((name, i) => {
        const pt = portAt(i)
        if (view) target(pt.x - 1.15, pt.z, 0.632, 0.462, name, () => set([i]))
      })
      const owner = m.owners[focus],
        rent = portRent(m.owners, m.tiles, focus, p.mortgage)
      tile(
        'port',
        panel,
        -1.57,
        2.09,
        0.61,
        ports[focus],
        undefined,
        portPrice[focus]
          ? owner < 0
            ? 'Prix · ' + portPrice[focus]
            : 'J' +
              (owner + 1) +
              ' · ' +
              (p.mortgage?.includes(focus) ? 'Hypothèque' : 'Loyer ' + rent)
          : 'Case ' + (focus + 1),
        '#214c58',
      )
      tile(
        'money',
        panel,
        -0.99,
        2.09,
        0.34,
        p.phase === 'Enchères du port'
          ? 'Offre · ' + (p.offer ?? 0) + ' ◉'
          : m.market.length
            ? m.market.join(' + ') + '  =  ' + (m.market[0] + m.market[1])
            : 'Tour ' + m.round,
      )
      const actions = choices.filter((o) => o.port === focus)
      actions.forEach((o, i) =>
        tile('action' + i, panel, -0.46 + i * 0.53, 2.09, 0.46, o.label, () => send(o)),
      )
      if (focus !== choices[0]?.port && choices.length)
        tile('back', panel, 1.61, 2.09, 0.44, 'Retour au tour', () => set([]))
      else if (!actions.length)
        tile(
          'info',
          panel,
          0.1,
          2.09,
          0.58,
          portPrice[focus] ? 'Maison · ' + portPrice[focus] / 2 : p.phase,
        )
    } else {
      const ask = p.phase === 'Interroger',
        accuse = selected === 99
      const notes = p.notes?.[seat] ?? []
      const menu = choices.filter((o) => o.slot === undefined && o.caseId === undefined)
      for (const o of choices)
        if (o.slot !== undefined) {
          const j = o.slot,
            pt = roomAt(j)
          target(pt.x - 1.15, pt.z, j < 8 ? 1.27 : 0.29, j < 8 ? 0.755 : 0.29, o.label, () =>
            send(o),
          )
        }
      if ((ask || accuse) && can) {
        const pick = selection.slice(1)
        if (ask) pick[1] = location
        const col = pick[0] === undefined ? 0 : pick[1] === undefined ? 1 : 2
        const names = [suspects, rooms, items][col]
        tile('step', panel, -1.68, 2.05, 0.38, ['Suspect', 'Lieu', 'Objet'][col])
        names.forEach((name, i) => {
          const known = notes.includes([0, 6, 14][col] + i)
          tile(
            'pick' + i,
            panel + ((i % 2) - 0.5) * 1.045,
            -1.19 + Math.floor(i / 2) * 0.45,
            0.99,
            0.4,
            (known ? '× ' : '') + name,
            known && accuse
              ? undefined
              : () => {
                  const next = pick.slice()
                  next[col] = i
                  set([accuse ? 99 : 98, ...next])
                },
            undefined,
            known ? '#644f52' : undefined,
            pick[col] === i,
          )
        })
        const answer = choices.find((o) => o.caseId === pick[0] * 48 + pick[1] * 6 + pick[2])
        tile(
          'summary',
          panel,
          0.69,
          2.07,
          0.45,
          [suspects[pick[0]], rooms[pick[1]], items[pick[2]]].filter(Boolean).join(' · ') ||
            'Choisissez',
          undefined,
          undefined,
          '#263a50',
        )
        tile(
          'submit',
          panel,
          1.19,
          2.07,
          0.42,
          accuse ? 'Confirmer l’accusation' : 'Interroger',
          answer ? () => send(answer) : undefined,
          undefined,
          answer && accuse ? '#953634' : undefined,
        )
        tile('reset', panel, 1.68, 2.07, 0.36, ask ? 'Recommencer' : 'Annuler', () => set([]))
      } else {
        tile('title', panel, -1.63, 2.09, 0.54, 'CLUÉO', undefined, p.phase, '#532c40')
        if (p.steps) tile('steps', panel, -1, 2, 0.4, p.steps + ' pas · cases vertes')
        menu.forEach((o, i) =>
          tile('option' + i, panel, -1.1 + i * 0.44, 2.05, 0.4, o.label, () => send(o)),
        )
        if (choices.some((o) => o.caseId !== undefined))
          tile(
            'accuse',
            panel,
            0.27,
            2.05,
            0.42,
            'Accusation finale',
            () => set([99]),
            undefined,
            '#883d42',
          )
        m.tokens.forEach((loc, i) =>
          tile(
            'who' + i,
            panel + ((i % 2) - 0.5) * 1.04,
            0.79 + Math.floor(i / 2) * 0.415,
            0.99,
            0.37,
            suspects[i],
            undefined,
            p.eliminated?.includes(i) ? 'Éliminé' : (rooms[loc] ?? 'Couloir'),
            colors[i],
          ),
        )
      }
    }
  }
  if (id === 'lexicon') {
    const start = selection[0],
      dir = selection[1] ?? 1
    const draft = start === undefined ? undefined : draftWord(m.tiles, start, dir, prefix)
    const preview = draft && placement(m.tiles, hand, draft.start, dir, draft.word)
    const side = 0.345
    const used = selection.slice(2)
    function clear() {
      set([])
      spell('')
      assign(undefined)
      swap(undefined)
    }
    function add(index: number, char: string) {
      if (start === undefined || !draftWord(m.tiles, start, dir, prefix + char)) return
      set([...selection, index])
      spell(prefix + char)
      assign(undefined)
    }
    m.tiles.forEach((c, i) => {
      const bonus = premium(i),
        j = draft?.placed.indexOf(i) ?? -1
      const letter = j >= 0 ? prefix[j] : undefined
      const white = letter ? letter !== letter.toUpperCase() : c >= blankTile
      tile(
        'grid' + i,
        ((i % 11) - 5) * side - 0.44,
        (Math.floor(i / 11) - 5) * side,
        side - 0.013,
        side - 0.013,
        letter ? letter.toUpperCase() : c >= 0 ? glyph(c) : i === 60 ? '★' : bonus || ' ',
        can && !p.pendingWord && !exchange
          ? () => {
              set([i, dir])
              spell('')
              assign(undefined)
            }
          : undefined,
        white ? '0' : undefined,
        letter
          ? preview
            ? '#347651'
            : '#955720'
          : c >= 0
            ? '#775125'
            : bonus.startsWith('M')
              ? '#90394b'
              : bonus
                ? '#305678'
                : '#225350',
        p.pendingWord?.cells.includes(i) ?? draft?.next === i,
      )
    })
    hand.forEach((c, i) => {
      const chosen = exchange?.includes(i) || joker === i
      tile(
        'rack' + i,
        -3.05,
        center(i, hand.length, 0.53),
        0.67,
        0.49,
        c === blankTile ? '? 0' : glyph(c) + ' ' + letterCost(c),
        can && !p.pendingWord && !used.includes(i)
          ? () => {
              if (exchange)
                swap(exchange.includes(i) ? exchange.filter((k) => k !== i) : [...exchange, i])
              else if (draft?.next !== undefined) {
                if (c === blankTile) assign(i)
                else add(i, glyph(c))
              }
            }
          : undefined,
        undefined,
        undefined,
        chosen,
      )
    })
    if (can) {
      tile('stock', 2.64, -1.71, 1.98, 0.4, 'Sac · ' + m.stock)
      if (p.pendingWord) {
        tile(
          'pending',
          2.64,
          -1,
          2,
          0.54,
          p.pendingWord.words[0],
          undefined,
          p.pendingWord.score + ' pts',
        )
        choices.forEach((o, i) =>
          tile('verify' + i, 2.64, -0.28 + i * 0.68, 2, 0.55, o.label, () => send(o)),
        )
      } else if (exchange) {
        tile(
          'confirm',
          2.64,
          -0.8,
          2,
          0.55,
          'Échanger · ' + exchange.length,
          exchange.length ? () => play?.choose(choices[0], 'swap:' + exchange.join('')) : undefined,
        )
        tile('cancel', 2.64, 0, 2, 0.51, 'Annuler', clear)
      } else if (joker !== undefined) {
        for (let i = 0; i < 26; i++)
          tile(
            'wild' + i,
            1.93 + (i % 5) * 0.39,
            -1.18 + Math.floor(i / 5) * 0.49,
            0.36,
            0.44,
            glyph(i),
            () => add(joker, glyph(i).toLowerCase()),
          )
        tile('cancel', 2.85, 1.27, 1.31, 0.44, 'Annuler', () => assign(undefined))
      } else {
        tile('dir', 2.64, -1.22, 1.98, 0.41, dir === 1 ? 'Horizontal →' : 'Vertical ↓', () => {
          set([start ?? 60, dir === 1 ? 11 : 1])
          spell('')
        })
        tile('entry', 2.64, -0.72, 1.98, 0.42, draft?.word.toUpperCase() || 'Choisir une case')
        tile(
          'undo',
          2.64,
          -0.22,
          1.98,
          0.42,
          'Retirer la dernière',
          prefix
            ? () => {
                set(selection.slice(0, -1))
                spell(prefix.slice(0, -1))
              }
            : undefined,
        )
        tile(
          'submit',
          2.64,
          0.3,
          1.98,
          0.47,
          preview ? 'Poser +' + preview.score : prefix ? 'Placement incomplet' : 'Poser',
          preview && draft
            ? () => play?.choose(choices[0], draft.start + ':' + dir + ':' + draft.word)
            : undefined,
          preview?.cross.join(' · ') || undefined,
        )
        tile(
          'clear',
          2.64,
          0.84,
          1.98,
          0.41,
          'Recommencer',
          start !== undefined ? clear : undefined,
        )
        if (m.stock >= 7)
          tile('swap', 2.64, 1.31, 1.98, 0.4, 'Échanger', () => {
            clear()
            swap([])
          })
        tile('pass', 2.64, 1.76, 1.98, 0.39, 'Passer', () => send(choices[0]))
      }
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
            swap(undefined)
            assign(undefined)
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
