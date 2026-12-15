import { landings, value as tune } from '@tableverse/game-schema'
import {
  address,
  allied,
  totals,
  flora,
  homeCell,
  routes,
  units,
  type Match,
  type GameState,
  type Figure,
} from '@tableverse/game-schema'
import { finish, range, shuffle, type Option } from './editionHelpers'

export function buildBoard(s: GameState, m: Match) {
  const id = m.id
  const w = (m.width = id === 'garden' ? 6 : 7)
  const n = s.players.length
  m.tiles = Array(w * w).fill(-1)
  m.owners = m.tiles.slice()
  if (id === 'garden') {
    m.deck = shuffle(
      s,
      range(40).map((i) => i % 4),
    )
    m.market = m.deck.splice(0, 3)
    m.limit = 36 / n
    return
  }
  if (id === 'prism') {
    m.limit = 0
    return
  }
  m.limit = tune(m, 'rounds', id === 'basalt' ? 10 : id === 'armada' ? 12 : 18)
  const terrain = (type: number, indices: number[]) => indices.forEach((i) => (m.tiles[i] = type))
  if (id === 'courier') {
    terrain(1, [10, 22, 26, 38])
    terrain(2, [8, 12, 36, 40, 24])
    m.market = shuffle(s, [16, 18, 30, 32])
  } else if (id === 'basalt') {
    terrain(1, [9, 11, 37, 39])
    terrain(2, [16, 18, 30, 32])
    terrain(3, [22, 24, 26])
  } else {
    terrain(1, [16, 18, 30, 32])
    m.market = [10, 22, 26, 38]
  }
  s.players.forEach((_, owner) => {
    const corner = homeCell(owner, w)
    const sign = corner % w ? -1 : 1
    const base = [corner, corner + sign, corner + (corner >= w ? -w : w)]
    const vitality = id === 'basalt' ? [5, 3, 3] : id === 'armada' ? [4, 3] : [1]
    vitality.forEach((hp, role) =>
      m.figures.push({ owner, role, cell: base[role], hp, max: hp, spent: false, cargo: -1 }),
    )
  })
}
function adj(i: number, w: number) {
  return [i - w, i + w, i % w ? i - 1 : -1, i % w < w - 1 ? i + 1 : -1].filter(
    (j) => j >= 0 && j < w * w,
  )
}
const distance = (a: number, b: number, w: number) =>
  Math.abs((a % w) - (b % w)) + Math.abs(Math.floor(a / w) - Math.floor(b / w))
function bonusGarden(s: GameState, m: Match) {
  const visited = new Set<number>()
  const groups: number[][] = []
  for (const origin of m.tiles.keys()) {
    if (visited.has(origin)) continue
    const group = [origin]
    visited.add(origin)
    for (const i of group)
      for (const j of adj(i, m.width)) {
        if (m.tiles[j] !== m.tiles[origin] || visited.has(j)) continue
        group.push(j)
        visited.add(j)
      }
    groups.push(group)
  }
  for (const group of groups) {
    if (
      group.length < 2 ||
      groups.some((g) => m.tiles[g[0]] === m.tiles[group[0]] && g.length > group.length)
    )
      continue
    s.players.forEach((p, index) => {
      if (m.teams && m.teams.indexOf(m.teams[index]) !== index) return
      if (group.filter((i) => allied(m, m.owners[i], index)).length > group.length / 2)
        p.points += tune(m, 'majority', 2)
    })
  }
}
export function isTerrace(i: number) {
  return [7, 10, 14, 21, 25, 28].includes(i)
}
function garden(s: GameState, m: Match) {
  const a = s.active,
    w = m.width
  return m.market.flatMap((type, slot) =>
    m.tiles.flatMap((v, cell): Option[] => {
      if (v !== -1) return []
      const near = adj(cell, w).filter((i) => m.tiles[i] === type).length
      const rows = [
        range(w).map((x) => cell - (cell % w) + x),
        range(w).map((y) => (cell % w) + y * w),
      ]
      const complete = rows.filter((r) => r.every((i) => i === cell || m.tiles[i] >= 0)).length
      const value =
        (1 + near * tune(m, 'neighbor', 2)) * (isTerrace(cell) ? tune(m, 'terrace', 2) : 1) +
        tune(m, 'row', 3) * complete
      return [
        {
          label: flora[type],
          detail: '+' + value,
          cell,
          slot,
          apply() {
            m.tiles[cell] = type
            m.owners[cell] = a
            s.players[a].points += value
            m.market[slot] = m.deck.pop()!
            if (!m.tiles.includes(-1)) {
              bonusGarden(s, m)
              finish(s)
            } else advance(s, m)
            return flora[type] + ' · ' + address(cell, w) + ' · +' + value
          },
        },
      ]
    }),
  )
}
function align(s: GameState, m: Match) {
  const w = m.width
  const length = tune(m, 'line', 4)
  const lines: number[][] = []
  for (const i of m.tiles.keys()) {
    if (m.tiles[i] < 0) continue
    for (const [dx, dy] of [
      [1, 0],
      [0, 1],
      [1, 1],
      [-1, 1],
    ]) {
      if ((i % w) + (length - 1) * dx < 0 || (i % w) + (length - 1) * dx >= w) continue
      const line = range(length).map((k) => i + k * (dx + w * dy))
      if (line.every((j) => allied(m, m.tiles[j], m.tiles[i]))) lines.push(line)
    }
  }
  if (lines.length) {
    m.winning = [...new Set(lines.flat())]
    const who = [...new Set(lines.map((l) => m.tiles[l[0]]))]
    finish(s, who.some((i) => allied(m, i, s.active)) ? [s.active] : who)
  } else if (!m.tiles.includes(-1)) finish(s, range(s.players.length))
  else advance(s, m)
}
function prism(s: GameState, m: Match) {
  const w = m.width,
    a = s.active
  const options: Option[] = []
  for (let col = 0; col < w; col++) {
    const lane = range(w).map((row) => col + w * (w - 1 - row))
    const cell = lane.find((i) => m.tiles[i] < 0)
    if (cell !== undefined)
      options.push({
        label: 'Déposer',
        cell,
        kind: 'drop',
        apply() {
          m.tiles[cell] = a
          align(s, m)
          return 'Cristal · ' + address(cell, w)
        },
      })
    if (m.tokens[a] && m.tiles[lane[0]] === a)
      options.push({
        label: 'Retirer',
        cell: lane[0],
        kind: 'remove',
        apply() {
          lane.forEach((i, k) => (m.tiles[i] = m.tiles[lane[k + 1]] ?? -1))
          m.tokens[a]--
          align(s, m)
          return 'Extraction · ' + address(lane[0], w)
        },
      })
  }
  return options
}
function vacant(s: GameState, m: Match) {
  return shuffle(
    s,
    range(m.width * m.width).filter(
      (i) =>
        m.tiles[i] === -1 &&
        ![0, 6, 42, 48].includes(i) &&
        !m.market.includes(i) &&
        !m.figures.some((f) => f.cell === i),
    ),
  )[0]
}
function advance(s: GameState, m: Match) {
  const n = s.players.length
  s.active = (s.active + 1) % n
  if (s.active === 0) {
    if (m.id === 'basalt')
      for (const f of m.figures)
        if (m.tiles[f.cell] === 3) s.players[f.owner].points += tune(m, 'shrine', 2)
    const target =
      m.id === 'courier' ? 15 : m.id === 'basalt' ? 12 : m.id === 'armada' ? 10 : Infinity
    if (m.round === m.limit || totals(m, s.players).some((v) => v >= tune(m, 'target', target)))
      return finish(s)
    m.round++
    m.wind = (m.wind + 1) % 4
  }
  for (const f of m.figures.filter((g) => g.owner === s.active)) {
    f.spent = false
    if (f.hp <= 0) {
      f.hp = f.max
      const origin = homeCell(s.active, m.width)
      f.cell = range(m.tiles.length)
        .filter((i) => m.tiles[i] !== 1 && !m.figures.some((g) => g.cell === i))
        .sort((a, b) => distance(a, origin, m.width) - distance(b, origin, m.width))[0]
    }
  }
  m.guard = false
  m.step = 0
}

function land(s: GameState, m: Match, f: Figure) {
  const i = f.cell,
    a = f.owner
  const index = m.market.indexOf(i)
  const route = m.id === 'courier'
  if (route && m.tiles[i] === 2) {
    m.tiles[i] = -1
    m.tokens[a]++
  }
  if (f.cargo < 0 && index >= 0) {
    f.cargo = index
    m.market[index] = -1
    return route ? ' · colis ' + routes[index] : ' · cristal chargé'
  }
  if (f.cargo >= 0 && i === homeCell(route ? f.cargo : a, m.width)) {
    m.market[f.cargo] = vacant(s, m)
    f.cargo = -1
    s.players[a].points += tune(m, 'delivery', 5)
    return ' · livraison +' + tune(m, 'delivery', 5)
  }
  return ''
}
function reach(m: Match, f: Figure, free: (i: number) => boolean) {
  const w = m.width
  const pattern = m.variant?.movement?.find((x) => x.role === f.role)?.pattern
  if (pattern)
    return new Map<number, boolean>(
      landings(pattern, f.cell, w)
        .filter(free)
        .map((i) => [i, false]),
    )
  const result = new Map<number, boolean>()
  if (m.id === 'basalt') {
    let front = [f.cell]
    for (let d = 0; d < (f.role === 1 ? tune(m, 'speed', 3) : 2); d++) {
      const next: number[] = []
      for (const i of front)
        for (const j of adj(i, w)) {
          if (!free(j) || result.has(j)) continue
          result.set(j, false)
          next.push(j)
        }
      front = next
    }
  } else {
    const courier = m.id === 'courier'
    const step = [1, w, -1, -w]
    for (const [direction, delta] of step.entries()) {
      const limit = courier
        ? direction === m.wind
          ? 4
          : 2
        : 2 + f.role + (direction === m.wind ? 1 : 0) - (f.cargo < 0 ? 0 : 1)
      let cloud = false
      for (let k = 1; k <= limit + (courier && m.tokens[f.owner] > 0 ? 1 : 0); k++) {
        const j = f.cell + k * delta
        if (j < 0 || j >= w * w || distance(f.cell, j, w) !== k) break
        if (m.tiles[j] === 1) cloud = true
        const boost = courier && (cloud || k > limit)
        if (free(j) && (!boost || m.tokens[f.owner] > 0)) result.set(j, boost)
      }
    }
  }
  return result
}
export function mapDamage(m: Match, cell: number) {
  return m.id === 'basalt' && m.tiles[cell] === 2 ? 1 : tune(m, 'power', m.id === 'basalt' ? 2 : 1)
}
export function mapSkillHit(s: GameState, m: Match, i: number, n: number, actor: number) {
  const hit = m.figures[i]
  if (!hit?.hp) return
  hit.hp = Math.max(0, hit.hp - n)
  if (hit.cargo >= 0) {
    m.market[hit.cargo] = m.market.includes(hit.cell) ? vacant(s, m) : hit.cell
    hit.cargo = -1
  }
  if (!hit.hp) {
    hit.cell = -1
    if (m.id === 'basalt') s.players[actor].points++
  }
}
export function spendMapSkill(s: GameState, m: Match, i: number) {
  m.figures[i].spent = true
  if (++m.step >= 2 || !m.figures.some((f) => f.owner === s.active && f.hp && !f.spent))
    advance(s, m)
}
function manoeuvres(s: GameState, m: Match) {
  const w = m.width,
    a = s.active,
    id = m.id as 'basalt' | 'armada' | 'courier'
  const own = m.figures.filter((f) => f.owner === a && f.hp > 0 && !f.spent)
  const free = (i: number) => m.tiles[i] !== 1 && !m.figures.some((g) => g.cell === i)
  const options: Option[] = []
  // Append optional orders so existing board move indices (including End turn) stay stable.
  const orders: Option[] = []
  function activate(f: Figure) {
    f.spent = true
    m.step++
    if (m.step >= 2 || own.length === 1) advance(s, m)
  }
  if (id === 'armada' && m.step === 0 && m.tokens[a] > 0 && !m.guard) {
    for (const delta of [1, 3])
      orders.push({
        label: delta === 1 ? 'Vent ↻' : 'Vent ↺',
        detail: ['→', '↓', '←', '↑'][(m.wind + delta) % 4],
        apply() {
          m.tokens[a]--
          m.guard = true
          m.wind = (m.wind + delta) % 4
          return 'Vent · ' + ['→', '↓', '←', '↑'][m.wind]
        },
      })
  }
  for (const f of own) {
    const name = units[id][f.role],
      from = f.cell
    for (const [cell, boost] of reach(m, f, free)) {
      const pick = m.market.indexOf(cell)
      const dest = f.cargo >= 0 && homeCell(id === 'courier' ? f.cargo : a, w) === cell
      const detail = dest
        ? 'Livrer +5'
        : pick >= 0 && f.cargo < 0
          ? 'Charger'
          : m.tiles[cell] === 3
            ? 'Sanctuaire'
            : address(cell, w)
      options.push({
        label: boost ? 'Souffle −1' : 'Avancer',
        from,
        cell,
        detail,
        apply() {
          if (boost) m.tokens[a]--
          f.cell = cell
          const extra = land(s, m, f)
          activate(f)
          return name + ' → ' + address(cell, w) + extra
        },
      })
    }
    if (id === 'courier') continue
    if (id === 'basalt' && m.tiles[from] === 3 && m.tokens[a] > 0)
      orders.push({
        label: 'Canaliser · ' + address(from, w),
        detail: '+1 pt · +1 ♥',
        apply() {
          m.tokens[a]--
          s.players[a].points++
          f.hp = Math.min(f.max, f.hp + 1)
          activate(f)
          return 'Sanctuaire · +1'
        },
      })
    for (const target of m.figures) {
      if (target.hp <= 0) continue
      const cell = target.cell,
        d = distance(from, cell, w)
      if (allied(m, target.owner, a)) {
        if (id === 'armada' && f.cargo >= 0 && target.cargo < 0 && d <= 2)
          orders.push({
            label: 'Relais · ' + address(from, w) + ' → ' + address(cell, w),
            apply() {
              target.cargo = f.cargo
              f.cargo = -1
              const delivered = cell === homeCell(target.owner, w) ? land(s, m, target) : ''
              activate(f)
              return 'Relais · ' + address(cell, w) + delivered
            },
          })
        if (
          target.hp < target.max &&
          (id === 'basalt' ? f.role === 2 && target !== f && d === 1 : f.role === 0 && f === target)
        )
          options.push({
            label: id === 'basalt' ? 'Soigner' : 'Réparer',
            kind: 'heal',
            from,
            cell,
            detail: '+' + tune(m, 'heal', 2),
            apply() {
              target.hp = Math.min(target.max, target.hp + tune(m, 'heal', 2))
              activate(f)
              return name + ' · soin à ' + address(cell, w)
            },
          })
        continue
      }
      if (d > (id === 'basalt' ? 1 : tune(m, 'reach', 2))) continue
      const loss = mapDamage(m, cell)
      options.push({
        label: id === 'basalt' ? 'Impulsion' : 'Onde',
        detail: '−' + loss + ' ♥',
        kind: 'push',
        from,
        cell,
        apply() {
          target.hp = Math.max(0, target.hp - loss)
          if (id === 'armada') {
            if (target.cargo >= 0) {
              m.market[target.cargo] = m.market.includes(cell) ? vacant(s, m) : cell
              target.cargo = -1
            }
            const dest = adj(cell, w).find((j) => free(j) && distance(j, from, w) > d)
            if (dest !== undefined) target.cell = dest
          }
          if (!target.hp) {
            target.cell = -1
            if (id === 'basalt') s.players[a].points++
          }
          activate(f)
          return (
            name +
            ' · ' +
            address(cell, w) +
            ' −' +
            loss +
            ' ♥' +
            (target.hp ? '' : ' · retour au port')
          )
        },
      })
    }
  }
  if (id !== 'courier' || !options.length)
    options.push({
      label: 'Fin du tour',
      apply() {
        advance(s, m)
        return 'Fin du tour'
      },
    })
  return options.concat(orders)
}
export function boardMoves(s: GameState, m: Match) {
  if (m.id === 'garden') return garden(s, m)
  if (m.id === 'prism') return prism(s, m)
  return manoeuvres(s, m)
}
