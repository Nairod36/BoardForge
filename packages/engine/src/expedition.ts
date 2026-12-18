import { landings } from '@tableverse/game-schema'
import { value as tune } from '@tableverse/game-schema'
import {
  address,
  gifts,
  plausible,
  allied,
  totals,
  abilities,
  cellDistance,
  isAdventure,
  neighbours,
  prizes,
  skillNames,
  squads,
  clues,
  suspect,
  sheet,
  tactics,
  type Campaign,
  type Figure,
  type GameState,
  type Match,
  type Mission,
} from '@tableverse/game-schema'
import { finish, range, type Option } from './editionHelpers'

const square = (cell: number) => address(cell, 9)
function die(s: GameState, n: number) {
  s.seed = (Math.imul(1664525, s.seed) + 1013904223) >>> 0
  return 1 + Math.floor((s.seed / 4294967296) * n)
}
const living = (m: Match, i: number) => m.figures.findIndex((f) => f.cell === i && f.hp > 0)
function log(c: Mission, message: string) {
  c.log = [message, ...c.log].slice(0, 24)
}
function free(m: Match, base: number, avoid: number[] = []) {
  const search = new Set([base])
  for (const i of search) {
    if (living(m, i) < 0 && !avoid.includes(i)) return i
    for (const j of neighbours(i)) if (m.tiles[j] !== 1) search.add(j)
  }
  throw Error('Déploiement impossible')
}
function add(m: Match, owner: number, role: number, cell: number) {
  const c = m.mission!
  const f = { owner, role, cell, hp: 0, max: 0, spent: false, cargo: -1 }
  f.hp = f.max = sheet(c.book, f).hp
  m.figures.push(f)
  c.traits.push({
    guard: false,
    slow: false,
    boost: false,
    level: 1,
    xp: 0,
    items: owner >= 0 && isAdventure(c.book.mode) ? [0] : [],
    gear: -1,
    energy: c.book.energy,
    rank: [0, 0, 0],
  })
}
export function prepare(s: GameState, m: Match, book: Campaign) {
  const order = range(s.players.length)
  m.width = 9
  m.tiles = book.terrain.slice()
  m.limit = book.rounds
  m.owners = Array(81).fill(-1)
  m.tokens.fill(book.energy)
  m.mission = {
    book,
    ...(book.advanced && book.mode === 'citadels' ? { flags: order.map(() => -1) } : {}),
    ...(book.advanced && book.mode === 'masque' ? { alibis: [], checked: [] } : {}),
    ...(book.advanced && book.mode === 'rift' ? { shielded: [] } : {}),
    phase: 'draft',
    left: 0,
    selected: -1,
    moved: false,
    traits: [],
    order,
    initiative: [],
    turn: 0,
    threat: 0,
    cleared: [],
    tries: [0, 0, 0],
    clues: [],
    weather: -1,
    contracts: order.map(() => -1),
    paths: [-1, -1, -1],
    rolled: '',
    log: [book.intro],
  }
  order.forEach((i) => add(m, i, 0, book.bases[i]))
  if (book.mode === 'rift') m.market = book.sites.slice()
  if (isAdventure(book.mode)) {
    book.foes.forEach((i) => add(m, -1, 6, i))
    if (book.mode === 'briar') {
      add(m, -1, 5, book.throne)
      const boss = m.figures.at(-1)!
      boss.hp = boss.max += 4 * (s.players.length - 2)
    } else m.mission.culprit = die(s, book.suspects.length) - 1
  }
}

// Allies may be crossed but never share a destination. This also lets the
// back rank leave a corner at deployment. Vortex edges cost one step.
export function reach(m: Match, cell: number, speed: number) {
  const actor = m.figures[living(m, cell)]
  const party = isAdventure(m.mission!.book.mode)
  const pattern =
    actor && actor.owner >= 0
      ? m.variant?.movement?.find((x) => x.role === actor.role)?.pattern
      : undefined
  if (pattern)
    return new Map<number, number>(
      landings(pattern, cell, 9)
        .filter((i) => m.tiles[i] !== 1 && living(m, i) < 0)
        .map((i) => [i, 1]),
    )
  const cost = new Map([[cell, 0]])
  const queue = [cell]
  for (let k = 0; k < queue.length; k++) {
    const i = queue[k],
      near = neighbours(i)
    if (m.tiles[i] === 5) {
      const other = m.tiles.findIndex((t, j) => i !== j && t === 5)
      if (other >= 0) near.push(other)
    }
    for (const j of near) {
      if (m.tiles[j] === 1) continue
      const blocker = m.figures[living(m, j)]
      if (
        blocker &&
        (!actor ||
          actor.owner < 0 ||
          blocker.owner < 0 ||
          (!party && !allied(m, actor.owner, blocker.owner)))
      )
        continue
      const value = cost.get(i)! + (m.tiles[j] === 2 ? 2 : 1)
      if (value <= speed && value < (cost.get(j) ?? Infinity)) {
        cost.set(j, value)
        queue.push(j)
      }
    }
  }
  cost.delete(cell)
  for (const f of m.figures) if (f.hp > 0) cost.delete(f.cell)
  return cost
}
export function clearLine(m: Match, a: number, b: number) {
  const x = a % 9,
    y = Math.floor(a / 9),
    dx = (b % 9) - x,
    dy = Math.floor(b / 9) - y
  const steps = Math.max(Math.abs(dx), Math.abs(dy))
  for (let k = 1; k < steps; k++) {
    const cell = Math.round(x + (dx * k) / steps) + 9 * Math.round(y + (dy * k) / steps)
    if (m.tiles[cell] === 1) return false
  }
  return true
}
function control(m: Match, i: number) {
  const c = m.mission!,
    power = Array<number>(m.tokens.length).fill(0)
  m.figures.forEach((f, n) => {
    if (f.hp > 0 && cellDistance(f.cell, i) <= 1)
      power[f.owner] += sheet(c.book, f).control + Number(c.traits[n].guard)
  })
  c.flags?.forEach((cell, owner) => {
    if (cell === i && power[owner] > 0) power[owner] += 2
  })
  const sides = totals(
    m,
    power.map((points) => ({ points })),
  )
  const max = Math.max(...sides)
  const leader = sides.findIndex((v, i) => v === max && power[i] > 0)
  return leader >= 0 && sides.every((v, i) => v !== max || allied(m, i, leader)) ? leader : -1
}
function restoreCrystal(m: Match, source: number) {
  if (!m.market.includes(source)) m.market.push(source)
}
export function damage(s: GameState, m: Match, i: number, amount: number, by = -1) {
  const f = m.figures[i],
    c = m.mission!,
    b = c.book
  if (!amount || !f.hp) return
  if (c.shielded?.includes(i)) {
    c.shielded = c.shielded.filter((j) => j !== i)
    log(c, 'Impact absorbé · ' + sheet(b, f).name)
    return
  }
  if (f.cargo >= 0) {
    restoreCrystal(m, free(m, f.cell, m.market))
    f.cargo = -1
  }
  f.hp = Math.max(0, f.hp - amount)
  if (f.hp) return
  f.spent = true
  const t = c.traits[i]
  t.guard = t.slow = t.boost = false
  log(c, sheet(b, f).name + ' tombe en ' + square(f.cell) + '.')
  if (by >= 0 && !isAdventure(b.mode)) s.players[by].points++
  if (f.owner < 0 && by >= 0) {
    c.traits[by].xp++
    s.players[by].points++
  }
}
function strike(s: GameState, m: Match, i: number, j: number) {
  const c = m.mission!,
    b = c.book,
    f = m.figures[i],
    target = m.figures[j],
    t = c.traits[i],
    u = c.traits[j]
  const a = sheet(b, f),
    d = sheet(b, target)
  const cover = Number(m.tiles[target.cell] === 2) * tune(m, 'cover', 1)
  const forest = b.advanced && b.mode === 'briar'
  const shield =
    Number(u.guard) + Number(u.gear === 2) + Number(forest && target.owner >= 0 && c.paths[1] === 1)
  const low = Number(f.hp * 2 < f.max)
  const count = Math.max(
    1,
    a.dice +
      Number(forest && f.owner >= 0 && c.paths[2] === 0) +
      Number(t.boost) +
      Number(t.gear === 1) +
      t.rank[0] -
      low,
  )
  const accuracy = a.ability === 'focus' && !c.moved ? 3 : 4
  const rolls = range(count).map(() => die(s, 6))
  const saves = rolls.filter((r) => r >= accuracy).map(() => die(s, 6))
  const hand = (c.dice ??= [])
  const threshold = Math.max(2, d.armor - cover - shield)
  hand.push({
    seat: f.owner,
    sides: 6,
    values: rolls,
    name: a.name,
    kind: 'attack',
    threshold: accuracy,
  })
  if (saves.length)
    hand.push({
      seat: target.owner,
      sides: 6,
      values: saves,
      name: d.name,
      kind: 'save',
      threshold,
    })
  const hits = saves.filter((v) => v < threshold).length
  const wounds = hits + (rolls.filter((r) => r === 6).length >= 2 ? 1 : 0)
  t.boost = false
  c.rolled =
    'D6 [' +
    rolls.join(' ') +
    '] ≥ ' +
    accuracy +
    ' · sauvegardes [' +
    (saves.join(' ') || '–') +
    '] ≥ ' +
    threshold
  const result = a.name + ' → ' + d.name + ' · ' + (wounds ? '−' + wounds + ' PV' : 'parade')
  log(c, result + ' · ' + c.rolled)
  damage(s, m, j, wounds, f.owner)
  if (wounds && target.hp && a.ability === 'fear') u.slow = true
  return result
}
export function complete(s: GameState, m: Match, won: boolean, reason: string) {
  const c = m.mission!
  c.phase = 'end'
  c.reason = reason
  c.outcome = won ? 'won' : 'lost'
  log(c, reason)
  finish(s, won ? range(s.players.length) : [-1])
}
export function checkParty(s: GameState, m: Match) {
  const c = m.mission!,
    b = c.book
  if (b.mode === 'briar' && m.figures.find((f) => f.role === 5)?.hp === 0)
    complete(s, m, true, b.ending)
  else if (c.threat >= b.goal)
    complete(
      s,
      m,
      false,
      b.mode === 'masque'
        ? 'Le coup de minuit couvre la fuite du coupable.'
        : 'La forêt se referme sur le village.',
    )
  else if (!m.figures.some((f) => f.owner >= 0 && f.hp > 0))
    complete(s, m, false, 'Le dernier membre du groupe est tombé.')
  return s.winner !== null
}
function enemies(s: GameState, m: Match) {
  const c = m.mission!,
    b = c.book
  c.threat++
  for (const [i, f] of m.figures.entries()) {
    if (!f.hp || f.owner >= 0 || (f.role === 5 && c.cleared.length < 3)) continue
    const a = sheet(b, f)
    const targets = m.figures
      .filter((g) => g.hp && g.owner >= 0)
      .sort((a, b) => cellDistance(f.cell, a.cell) - cellDistance(f.cell, b.cell) || a.hp - b.hp)
    if (!targets.length) break
    const victim = targets[0]
    const from = f.cell
    const first = c.dice?.length ?? 0
    const before = targets.map((t) => t.hp)
    let action: import('@tableverse/game-schema').EnemyStep['action'] = 'wait'
    const inRange = (at: number) =>
      cellDistance(at, victim.cell) <= a.range && clearLine(m, at, victim.cell)
    if (!inRange(f.cell)) {
      const cells = [...reach(m, f.cell, Math.max(1, a.speed - Number(c.traits[i].slow))).keys()]
      const rank = (at: number) => cellDistance(at, victim.cell) - (inRange(at) ? 10 : 0)
      cells.sort((x, y) => rank(x) - rank(y))
      if (cells.length) f.cell = cells[0]
    }
    c.traits[i].slow = false
    if (from !== f.cell) action = 'move'
    if (inRange(f.cell)) {
      action = 'attack'
      if (b.mode === 'masque' && !c.traits[victim.owner].guard) c.threat++
      if (a.ability === 'arc' && m.round % 2 === 0) {
        action = 'arc'
        for (const g of targets)
          if (cellDistance(g.cell, f.cell) <= 3 && clearLine(m, f.cell, g.cell))
            damage(s, m, g.owner, b.advanced && f.role === 5 && c.paths[2] === 1 ? 1 : 2)
        log(c, a.name + ' invoque un éclair autour de sa case.')
      } else strike(s, m, i, victim.owner)
    }
    ;(c.enemies ??= []).push({
      actor: a.name,
      from: square(from),
      to: square(f.cell),
      action,
      target: sheet(b, victim).name,
      targetCell: square(victim.cell),
      losses: targets.flatMap((t, n) =>
        before[n] > t.hp ? [{ name: sheet(b, t).name, hp: before[n] - t.hp }] : [],
      ),
      first,
      count: (c.dice?.length ?? 0) - first,
    })
    if (checkParty(s, m)) return
  }
}
function begin(s: GameState, m: Match) {
  const c = m.mission!,
    b = c.book,
    adventure = isAdventure(b.mode)
  c.turn = 0
  c.selected = -1
  c.moved = false
  c.contracts.fill(-1)
  c.initiative = s.players.map((_, i) => {
    const value = die(s, 20)
    const bonus = adventure ? sheet(b, m.figures[i]).speed : 0
    ;(c.dice ??= []).push({ seat: i, sides: 20, values: [value], kind: 'initiative', bonus })
    return value + bonus
  })
  c.order = range(s.players.length).sort((a, b) => c.initiative[b] - c.initiative[a] || a - b)
  if (b.mode === 'citadels') c.weather = (m.wind + m.round - 1) % 3
  if (b.mode === 'rift') c.weather = (m.wind + 2 * m.round) % 9
  for (const [i, f] of m.figures.entries()) {
    const t = c.traits[i]
    if (!adventure && !f.hp) {
      f.cell = free(m, b.bases[f.owner])
      f.hp = f.max
    }
    if (m.tiles[f.cell] === 4 && f.hp) f.hp = Math.min(f.max, f.hp + 2)
    t.guard = false
    f.spent = !f.hp
    if (m.round > 1) t.energy = Math.min(b.energy, t.energy + 1)
  }
  if (!adventure && m.round > 1) m.tokens = m.tokens.map((p) => Math.min(b.energy, p + 1))
  s.active = c.order.find((i) => m.figures.some((f) => f.owner === i && f.hp > 0))!
  c.turn = c.order.indexOf(s.active)
  c.phase = adventure ? 'act' : 'orders'
  c.left = adventure ? b.actions : 1
  if (adventure) {
    c.selected = s.active
    if (b.director) {
      c.phase = 'director'
      s.active = 0
    }
  }
  log(
    c,
    'Manche ' +
      m.round +
      ' · Initiative ' +
      c.order.map((i) => 'J' + (i + 1) + ' (' + c.initiative[i] + ')').join(' / '),
  )
}
function resolveContracts(s: GameState, m: Match) {
  const c = m.mission!
  c.contracts.forEach((k, owner) => {
    if (k < 0) return
    const army = m.figures.filter((f) => f.hp && f.owner === owner)
    const guarding = (f: Figure) => c.traits[m.figures.indexOf(f)].guard
    const done = army.some((f) =>
      k === 0
        ? c.book.bases.some(
            (base, i) =>
              !allied(m, i, owner) && i < s.players.length && cellDistance(f.cell, base) <= 2,
          )
        : army.some(
            (g) =>
              g !== f &&
              (k === 1
                ? guarding(f) && guarding(g) && cellDistance(f.cell, g.cell) === 1
                : cellDistance(f.cell, g.cell) >= 8),
          ),
    )
    if (done) s.players[owner].points += tune(m, 'bonus', 2)
    log(
      c,
      'J' + (owner + 1) + ' · ' + tactics[k].name + (done ? ' · +2 points' : ' · contrat manqué'),
    )
  })
}
function endRound(s: GameState, m: Match) {
  const c = m.mission!,
    b = c.book
  if (isAdventure(b.mode)) {
    enemies(s, m)
    if (s.winner !== null || checkParty(s, m)) return
    if (m.round === m.limit)
      return complete(s, m, false, 'Le temps est écoulé. La mission reste inachevée.')
  } else {
    if (b.mode === 'citadels') {
      b.sites.forEach((cell, k) => {
        const owner = control(m, cell)
        m.owners[cell] = owner
        if (owner < 0) return
        const points = tune(m, 'site', 2) + Number(k === c.weather)
        s.players[owner].points += points
        log(c, square(cell) + ' · J' + (owner + 1) + ' marque ' + points + ' points.')
      })
    } else {
      for (const [i, f] of m.figures.entries())
        if (
          f.hp &&
          Math.floor(f.cell / 9) === c.weather &&
          !c.traits[i].guard &&
          m.tiles[f.cell] !== 2
        )
          damage(s, m, i, 1)
    }
    resolveContracts(s, m)
    if (m.round === m.limit || totals(m, s.players).some((v) => v >= b.goal)) {
      finish(s)
      c.phase = 'end'
      c.reason = b.ending
      return
    }
  }
  m.round++
  begin(s, m)
}
function next(s: GameState, m: Match) {
  const c = m.mission!,
    adventure = isAdventure(c.book.mode)
  c.moved = false
  if (c.selected >= 0) {
    m.figures[c.selected].spent = true
    c.traits[c.selected].slow = false
  }
  c.selected = -1
  for (let n = 0; n < c.order.length; n++) {
    c.turn = (c.turn + 1) % c.order.length
    const owner = c.order[c.turn]
    if (m.figures.some((f) => f.owner === owner && f.hp && !f.spent)) {
      s.active = owner
      c.phase = adventure ? 'act' : 'orders'
      c.left = adventure ? c.book.actions : 1
      if (adventure) c.selected = owner
      return
    }
  }
  endRound(s, m)
}
export function spend(s: GameState, m: Match, i: number, move = false) {
  const c = m.mission!,
    f = m.figures[i]
  if (isAdventure(c.book.mode)) {
    if (checkParty(s, m)) return
    if (move) c.moved = true
    c.left--
    if (f.hp && c.traits[i].xp >= 3 && c.traits[i].level < 4) {
      c.phase = 'level'
      return
    }
    if (c.left <= 0 || !f.hp) next(s, m)
  } else if (move && f.hp) {
    c.moved = true
  } else next(s, m)
}
function draft(s: GameState, m: Match): Option[] {
  const c = m.mission!,
    b = c.book,
    a = s.active,
    rpg = isAdventure(b.mode)
  const sets = rpg ? b.roster.map((_, i) => [i]) : squads(b.roster, b.budget)
  return sets.map((indices) => {
    const units = indices.map((n) => b.roster[n])
    const label = units.map((u) => u.name).join(' · ')
    return {
      label,
      detail: rpg
        ? abilities[units[0].ability] + ' · ' + units[0].hp + ' PV'
        : units.reduce((v, u) => v + u.cost, 0) + ' / ' + b.budget,
      apply() {
        const f = m.figures[a]
        f.role = indices[0]
        f.hp = f.max = units[0].hp
        for (const n of indices.slice(1)) add(m, a, n, free(m, b.bases[a], b.sites))
        if (a + 1 < s.players.length) s.active++
        else begin(s, m)
        return 'Choix · ' + label
      },
    }
  })
}

function encounter(s: GameState, m: Match, i: number, k: number): Option[] {
  const c = m.mission!,
    b = c.book,
    t = c.traits[i],
    scene = b.scenes[k],
    a = sheet(b, m.figures[i])
  const options: Option[] = []
  for (const alt of [false, true]) {
    const stat = alt ? scene.other : scene.skill
    const dc = Math.max(3, scene.dc + (alt ? 1 : 0) - 2 * c.tries[k])
    const bonus = a.skills[stat] + t.rank[stat] + Number(t.gear === 1)
    const safe = alt && t.energy > 0
    const reward = alt ? scene.alternatePrize : scene.prize
    const label = alt ? scene.alternative : scene.action
    const gift = b.advanced && b.mode === 'briar' ? gifts[k][Number(alt)] : ''
    options.push({
      label,
      detail:
        skillNames[stat] +
        ' +' +
        bonus +
        ' · DD ' +
        dc +
        (safe ? ' · avantage, 1 énergie' : alt ? ' · échec +2' : '') +
        ' · ' +
        prizes[reward] +
        (gift ? ' · ' + gift : ''),
      apply() {
        if (safe) t.energy--
        const rolls = [die(s, 20)]
        const edge = Number(t.boost || safe) - Number(t.slow)
        if (edge !== 0) rolls.push(die(s, 20))
        const best = edge > 0 ? Math.max(...rolls) : Math.min(...rolls)
        ;(c.dice ??= []).push({
          seat: s.active,
          sides: 20,
          values: rolls,
          kind: 'check',
          threshold: dc,
          bonus,
          kept: rolls.indexOf(best),
        })
        t.boost = false
        c.rolled = 'd20 [' + rolls.join(' / ') + '] + ' + bonus + ' contre ' + dc
        const ok = best === 20 || (best !== 1 && best + bonus >= dc)
        let result = label + ' · ' + c.rolled
        if (ok) {
          c.cleared.push(k)
          t.xp++
          s.players.forEach((_, j) => c.traits[j].xp++)
          t.items.push(reward)
          c.paths[k] = Number(alt)
          if (gift) {
            if (k === 0) {
              for (const [j, g] of m.figures.entries())
                if (g.hp && g.owner >= 0) {
                  if (alt) c.traits[j].energy = b.energy
                  else g.hp = Math.min(g.max, g.hp + 4)
                }
            }
            if (alt && k !== 1) c.threat = Math.max(0, c.threat - (k === 0 ? 2 : 3))
            log(c, gift)
            result += ' · ' + gift
          }
          s.players[i].points += 2
          const clue =
            b.mode === 'masque'
              ? clues[k] + ' · ' + suspect(c.culprit!, b.suspects.length)[k]
              : 'Sceau ' + c.cleared.length + ' / 3'
          c.clues.push(clue)
          log(c, (alt ? scene.resolution : scene.success) + ' ' + clue + ' · ' + prizes[reward])
          result += ' · ' + clue
          if (c.cleared.length === 3 && b.mode === 'briar')
            log(c, b.boss.name + ' se réveille et devient vulnérable.')
        } else {
          c.tries[k]++
          c.threat += alt && !safe ? 2 : 1
          result += ' · échec, prochain seuil −2'
        }
        log(c, result)
        spend(s, m, i)
        return result
      },
    })
  }
  return options
}
function collect(s: GameState, m: Match, f: Figure) {
  const b = m.mission!.book
  if (b.mode !== 'rift') return ''
  const k = m.market.indexOf(f.cell)
  if (f.cargo < 0 && k >= 0) {
    f.cargo = m.market.splice(k, 1)[0]
    log(m.mission!, 'Noyau chargé · rejoignez votre porte.')
  }
  if (f.cargo < 0 || cellDistance(f.cell, b.bases[f.owner]) > 1)
    return f.cargo >= 0 ? ' · noyau chargé' : ''
  s.players[f.owner].points += 4
  const spawn = b.sites.find((x) => !m.market.includes(x) && living(m, x) < 0)
  restoreCrystal(m, spawn ?? free(m, b.sites[1], m.market))
  f.cargo = -1
  const c = m.mission!
  if (c.shielded) c.shielded = c.shielded.filter((j) => j !== m.figures.indexOf(f))
  log(m.mission!, 'J' + (f.owner + 1) + ' livre un noyau · +4 points')
  return ' · livraison +4'
}
export function missionMoves(s: GameState, m: Match): Option[] {
  const c = m.mission!,
    b = c.book,
    a = s.active,
    party = isAdventure(b.mode)
  if (c.phase === 'draft') return draft(s, m)
  if (c.phase === 'director')
    return ['Bénédiction', 'Repos du groupe', 'Pacte risqué'].map((label, k) => ({
      label,
      detail: [
        'Avantage au premier héros',
        '+1 PV aux héros debout',
        '+1 menace et +1 énergie pour tous',
      ][k],
      apply() {
        const first = c.order[c.turn]
        if (!k) c.traits[first].boost = true
        if (k === 1)
          m.figures.forEach((f) => {
            if (f.owner >= 0 && f.hp) f.hp = Math.min(f.max, f.hp + 1)
          })
        if (k === 2) {
          c.threat++
          c.traits.forEach((t) => (t.energy = Math.min(b.energy, t.energy + 1)))
        }
        s.active = first
        c.phase = 'act'
        checkParty(s, m)
        log(c, 'Meneur · ' + label)
        return label
      },
    }))
  if (c.phase === 'orders') {
    const contracts: Option[] =
      b.contracts &&
      c.contracts[a] === -1 &&
      m.tokens[a] > 0 &&
      !m.figures.some((f) => f.owner === a && f.spent)
        ? tactics.map(({ name, text }, k) => ({
            label: 'Contrat · ' + name,
            detail: '1 PC pour viser ' + tune(m, 'bonus', 2) + ' points. ' + text,
            apply() {
              c.contracts[a] = k
              m.tokens[a]--
              const result = 'J' + (a + 1) + ' annonce ' + name
              log(c, result)
              return result
            },
          }))
        : []
    return contracts.concat(
      m.figures.flatMap((f) =>
        f.hp && !f.spent && f.owner === a
          ? [
              {
                label: 'Activer ' + sheet(b, f).name,
                cell: f.cell,
                detail: square(f.cell),
                apply() {
                  c.selected = m.figures.indexOf(f)
                  c.phase = 'act'
                  return sheet(b, f).name + ' entre en jeu'
                },
              },
            ]
          : [],
      ),
    )
  }
  const i = c.selected,
    f = m.figures[i],
    stats = sheet(b, f),
    t = c.traits[i]
  if (c.phase === 'level')
    return skillNames.map((name, k) => ({
      label: '+1 ' + name,
      detail: ['Dé de combat', 'Énergie', 'Soin du groupe'][k],
      apply() {
        t.level++
        t.rank[k]++
        t.xp -= 3
        f.hp += 2
        f.max += 2
        if (k === 1) t.energy = b.energy
        if (k === 2)
          m.figures.forEach((g) => {
            if (g.owner >= 0 && g.hp) g.hp = Math.min(g.max, g.hp + 2)
          })
        c.phase = 'act'
        if (!c.left) next(s, m)
        return 'Niveau ' + t.level + ' · ' + name
      },
    }))
  if (c.phase === 'accuse')
    return b.suspects
      .map((label, k) => ({
        label,
        detail: suspect(k, b.suspects.length).join(' · '),
        apply() {
          const won = k === c.culprit
          complete(
            s,
            m,
            won,
            won
              ? 'Coupable · ' + label + '. ' + b.ending
              : 'Fausse piste. ' + b.suspects[c.culprit!] + ' disparaît dans les coulisses.',
          )
          return 'Accusation · ' + label
        },
      }))
      .concat({
        label: 'Poursuivre l’enquête',
        detail: 'Retour sur le plateau · 1 action',
        apply() {
          c.phase = 'act'
          spend(s, m, i)
          return 'Le groupe suspend son accusation.'
        },
      })
  const choices: Option[] = []
  const action = (label: string, detail: string, perform: () => string | void) => {
    choices.push({
      label,
      detail,
      apply() {
        const result = perform()
        spend(s, m, i)
        return result || label
      },
    })
  }
  const ready = () => (party ? t.energy : m.tokens[a])
  const pay = () => (party ? t.energy-- : m.tokens[a]--)
  const dormant = (g: Figure) => g.role === 5 && c.cleared.length < 3
  const foes = m.figures.filter(
    (g) => g.hp && !allied(m, g.owner, a) && (!party || g.owner < 0) && !dormant(g),
  )
  const near = (g: Figure, r: number) =>
    cellDistance(g.cell, f.cell) <= r && clearLine(m, f.cell, g.cell)
  const inReach = foes.filter((g) => near(g, stats.range))
  if (party) {
    b.sites.forEach((cell, k) => {
      if (!c.cleared.includes(k) && cellDistance(cell, f.cell) <= 1)
        choices.push(...encounter(s, m, i, k))
    })
    if (b.mode === 'masque' && c.checked && ready() && plausible(c).length > 1) {
      for (const k of c.cleared) {
        if (c.checked.includes(k) || cellDistance(f.cell, b.sites[k]) > 1) continue
        action(
          'Vérifier un alibi · ' + square(b.sites[k]),
          'Écarter un innocent · 1 énergie · +1 soupçon',
          () => {
            const options = plausible(c).filter((j) => j !== c.culprit)
            const innocent = options[die(s, options.length) - 1]
            pay()
            c.threat++
            c.checked!.push(k)
            c.alibis!.push(innocent)
            const note = 'Alibi confirmé · ' + b.suspects[innocent]
            log(c, note)
            return note
          },
        )
      }
    }
    if (b.mode === 'masque' && c.cleared.length >= 2 && cellDistance(f.cell, b.throne) <= 1)
      choices.push({
        label: 'Accuser',
        detail: 'Choix définitif',
        apply() {
          c.phase = 'accuse'
          return 'Le groupe rassemble les suspects.'
        },
      })
    if (t.items.length) {
      for (const item of new Set(t.items)) {
        const n = t.items.indexOf(item)
        if ((item === 0 && f.hp === f.max) || (item === 3 && t.energy === b.energy)) continue
        action(
          prizes[item],
          [
            '+' + tune(m, 'potion', 5) + ' PV',
            '+1 dé et +1 aux tests',
            'Sauvegarde +1',
            'Pleine énergie',
          ][item],
          () => {
            t.items.splice(n, 1)
            if (item === 0) f.hp = Math.min(f.max, f.hp + tune(m, 'potion', 5))
            else if (item === 3) t.energy = b.energy
            else {
              if (t.gear >= 0) t.items.push(t.gear)
              t.gear = item
            }
          },
        )
      }
    }
    action('Repos', '+' + tune(m, 'heal', 3) + ' PV et +1 énergie', () => {
      f.hp = Math.min(f.max, f.hp + tune(m, 'heal', 3))
      t.energy = Math.min(b.energy, t.energy + 1)
      t.slow = false
    })
    if (b.mode === 'masque' && t.energy > 0 && c.threat > 0)
      action('Diversion', '−1 soupçon · 1 énergie', () => {
        pay()
        c.threat--
      })
  } else {
    if (c.flags && ready()) {
      for (const cell of b.sites) {
        if (cellDistance(cell, f.cell) > 1 || c.flags[a] === cell) continue
        action('Planter la bannière · ' + square(cell), '+2 au contrôle si défendu · 1 PC', () => {
          pay()
          c.flags = c.flags!.map((old, j) => (j === a ? cell : old === cell ? -1 : old))
          log(c, 'Bannière · J' + (a + 1) + ' · ' + square(cell))
        })
      }
    }
    if (c.shielded && ready()) {
      if (f.cargo < 0) {
        for (const cell of m.market)
          if (cellDistance(cell, f.cell) <= 2 && clearLine(m, f.cell, cell)) {
            action('Attirer le noyau · ' + square(cell), 'Charger à distance · 1 PC', () => {
              pay()
              f.cargo = m.market.splice(m.market.indexOf(cell), 1)[0]
              return 'Noyau attiré' + collect(s, m, f)
            })
          }
      } else if (!c.shielded.includes(i))
        action('Coque de phase', 'Absorber le prochain impact · 1 PC', () => {
          pay()
          c.shielded!.push(i)
        })
    }
    if (stats.ability !== 'dash' && m.tokens[a] > 0 && !t.boost && !c.moved)
      choices.push({
        label: 'Élan',
        detail: '+1 dé et +1 pas · 1 PC',
        apply() {
          pay()
          t.boost = true
          return stats.name + ' prend de l’élan'
        },
      })
    if (m.tokens[a] > 0 && f.hp < f.max)
      action('Ralliement', '+3 PV · 1 PC', () => {
        pay()
        f.hp = Math.min(f.max, f.hp + 3)
      })
  }
  if (stats.ability === 'arc' && ready() && foes.some((g) => near(g, 3))) {
    action('Éclair', '−2 PV dans un rayon de 3 · 1 ' + (party ? 'énergie' : 'PC'), () => {
      pay()
      const targets = foes.filter((g) => near(g, 3))
      for (const g of targets) damage(s, m, m.figures.indexOf(g), 2, a)
      return 'Éclair · ' + targets.length + ' cible(s)'
    })
  }
  if (stats.ability === 'guard' && ready())
    action('Rempart', 'Protection des alliés proches · 1 ' + (party ? 'énergie' : 'PC'), () => {
      pay()
      m.figures.forEach((g, j) => {
        if (g.hp && (party ? g.owner >= 0 : allied(m, g.owner, a)) && near(g, 2))
          c.traits[j].guard = true
      })
    })
  if (stats.ability === 'dash' && ready() && !t.boost && !c.moved)
    choices.push({
      label: 'Ruée',
      detail: '+2 pas · 1 ' + (party ? 'énergie' : 'PC'),
      apply() {
        pay()
        t.boost = true
        return stats.name + ' prépare une ruée'
      },
    })
  if (!t.guard)
    action('Garde', '+1 sauvegarde' + (party ? '' : ' et contrôle'), () => {
      t.guard = true
    })
  const allies = m.figures.filter((g) => g !== f && (party ? g.owner >= 0 : allied(m, g.owner, a)))
  for (const g of allies) {
    const j = m.figures.indexOf(g),
      name = sheet(b, g).name
    if (!g.hp && party && cellDistance(f.cell, g.cell) <= 1) {
      action('Relever ' + name, '3 PV', () => {
        g.cell = free(m, g.cell)
        g.hp = Math.min(3, g.max)
        g.spent = true
      })
      continue
    }
    if (!g.hp) continue
    if (stats.ability === 'heal' && g.hp < g.max && near(g, 3) && ready())
      choices.push({
        label: 'Soigner ' + name,
        detail: '+4 PV',
        from: f.cell,
        cell: g.cell,
        kind: 'heal',
        apply() {
          pay()
          g.hp = Math.min(g.max, g.hp + 4)
          spend(s, m, i)
          return name + ' reçoit des soins'
        },
      })
    if (party && near(g, 2) && !c.traits[j].boost)
      action('Aider J' + (g.owner + 1), 'Avantage au prochain test ou combat', () => {
        c.traits[j].boost = true
      })
    if (!party && f.cargo >= 0 && g.cargo < 0 && near(g, 2))
      action('Relais à ' + name, 'Transmettre le noyau', () => {
        g.cargo = f.cargo
        f.cargo = -1
        if (c.shielded) c.shielded = c.shielded.map((k) => (k === i ? j : k))
        return 'Relais à ' + name + collect(s, m, g)
      })
  }
  for (const g of inReach)
    choices.push({
      label: 'Défier ' + sheet(b, g).name,
      detail: g.hp + ' PV',
      from: f.cell,
      cell: g.cell,
      kind: 'push',
      apply() {
        const report = strike(s, m, i, m.figures.indexOf(g))
        spend(s, m, i)
        return report
      },
    })
  if (!c.moved || party) {
    const speed = Math.max(
      1,
      stats.speed +
        Number(b.advanced && b.mode === 'briar' && c.paths[1] === 0) +
        Number(t.boost) * (stats.ability === 'dash' ? 2 : 1) -
        Number(t.slow) -
        Number(f.cargo >= 0),
    )
    for (const [cell, cost] of reach(m, f.cell, speed))
      choices.push({
        label: 'Aller en ' + square(cell),
        detail: cost + ' pas',
        from: f.cell,
        cell,
        apply() {
          f.cell = cell
          if (stats.ability === 'dash') t.boost = false
          const cargo = collect(s, m, f)
          const hazard = m.tiles[cell] === 3
          if (hazard) damage(s, m, i, 1)
          spend(s, m, i, true)
          return stats.name + ' · ' + square(cell) + cargo + (hazard ? ' · −1 PV' : '')
        },
      })
  }
  action('Fin de tour', party ? 'Récupérer 1 énergie' : 'Conserver la position', () => {
    if (party) {
      c.left = 1
      t.energy = Math.min(t.energy + 1, b.energy)
    }
  })
  return choices
}
export function redactMission(m: Match, viewer: number) {
  const c = m.mission!,
    b = c.book
  if (!b.director || viewer !== 0) b.notes = ''
  if (c.phase !== 'end') {
    delete c.culprit
    b.ending = ''
  }
  // An observer receives the public log, never future scene outcomes.
  if (isAdventure(b.mode)) {
    for (const [k, scene] of b.scenes.entries()) {
      if (c.paths[k] !== 0) scene.success = ''
      if (c.paths[k] !== 1) scene.resolution = ''
      if (!c.cleared.includes(k)) {
        if (!b.director || viewer !== 0) {
          const visited = m.figures.some(
            (f) => f.hp && f.owner >= 0 && cellDistance(f.cell, b.sites[k]) <= 1,
          )
          if (!visited) scene.text = ''
        }
      }
    }
  }
}
