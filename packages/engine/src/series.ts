import type {
  Board,
  Entity,
  GameAction,
  GameDefinition,
  GameEvent,
  GameState,
} from '@tableverse/game-schema'
import { gridDistance, nearest } from '@tableverse/shared'
import { controller, options, standing } from './tactics'

export const round = (s: GameState) => Math.ceil(s.turn / s.players.length)
export const relays = (s: GameState) => s.entities.filter((e) => e.components.Objective)
export const book = (s: GameState, i = s.active) =>
  s.entities.find((e) => e.components.Deck && e.components.Ownership === i)
const invalid = (): never => {
  throw Error('Action indisponible')
}
const seat = (e: Entity) => e.components.Ownership
const props = (e: Entity) => e.components.CustomProperties
export function coordinate(b: Board, e: Entity) {
  const [x, , z] = e.components.Transform.position
  return nearest(b, x, z)
}

// A severed province keeps its owner but neither scores nor supplies further expansion.
export function provinces(b: Board, s: GameState, i = s.active) {
  const tiles = s.entities.filter((e) => props(e)?.claimable)
  const at = tiles.map((e) => coordinate(b, e))
  const linked = new Set(tiles.filter((e) => seat(e) === i && e.components.Mesh.kind === 'castle'))
  const border = new Set<Entity>()
  for (const e of linked) {
    const start = at[tiles.indexOf(e)]
    tiles.forEach((q, j) => {
      if (gridDistance(b, start, at[j]) === 1) {
        if (seat(q) === i) linked.add(q)
        else border.add(q)
      }
    })
  }
  let score = 0,
    mines = 0
  const regions = tiles.flatMap((e) => {
    if (e.components.Mesh.kind === 'castle') return []
    const own = seat(e) === i,
      neutral = seat(e) === undefined
    const fort = !!props(e)?.fort
    const points = props(e)?.crown ? 3 : 1
    const mine = !!props(e)?.mine
    if (linked.has(e)) {
      score += points
      if (mine) mines++
    }
    const cost = own ? 1 : neutral ? 1 : fort ? 5 : 3
    const accessible = own ? linked.has(e) && !fort : border.has(e)
    const { i: x, j: y } = at[tiles.indexOf(e)]
    return [
      {
        e,
        points,
        mine,
        fort,
        cost,
        accessible,
        own,
        neutral,
        connected: linked.has(e),
        name: String.fromCharCode(65 + x) + (y + 1),
      },
    ]
  })
  return { score, income: 1 + Math.min(1, mines), regions }
}

export function moves(b: Board, s: GameState): GameAction[] {
  const list: GameAction[] = [],
    p = s.players[s.active]
  if (s.winner !== null) return list
  const v = s.variables
  switch (s.series) {
    case 'path':
      if (v.rolls < 3)
        list.push({ type: 'roll', id: s.entities.find((e) => e.components.Dice?.sides === 6)!.id })
      if (v.rolls) {
        list.push({ type: 'end' })
        if (p.gold > 0) list.push({ type: 'choose', index: 0 })
      }
      return list
    case 'kingdom':
      for (const r of provinces(b, s).regions)
        if (r.accessible && r.cost <= p.gold) list.push({ type: 'claim', id: r.e.id })
      break
    case 'arcane': {
      const deck = book(s)!
      if (!s.used.includes('draw') && deck.components.Deck!.cards.length && p.hand.length < 6)
        list.push({ type: 'draw', id: deck.id })
      p.hand.forEach((c, index) => {
        if (c.cost <= p.gold) list.push({ type: 'play', index })
      })
      break
    }
    case 'ether':
      if (s.actions!.remaining)
        for (const e of s.entities)
          if (standing(e) && seat(e) === s.active) {
            const { points, targets } = options(b, s.entities, e)
            for (const position of points) list.push({ type: 'move', id: e.id, position })
            for (const target of targets) list.push({ type: 'pulse', id: e.id, target: target.id })
            if (!s.used.includes('claim') && e.components.Unit!.health < Number(props(e)?.maxHp))
              list.push({ type: 'claim', id: e.id })
          }
      break
  }
  list.push({ type: 'end' })
  return list
}
function lightRelay(s: GameState) {
  relays(s).forEach((e, k) => {
    const hot = k === s.variables.hot
    e.components.Mesh.color = hot ? '#ffca45' : '#73d6dd'
    e.components.Transform.scale = hot ? [1.18, 1.18, 1.18] : [0.9, 0.9, 0.9]
  })
}

export function setupSeries(d: GameDefinition, s: GameState) {
  switch (s.series) {
    case 'path':
      s.variables = { rolls: 0, origin: 0, finish: d.settings.path.length - 1 }
      break
    case 'arcane':
      s.variables = { ward0: 0, ward1: 0, mark0: 0, mark1: 0 }
      break
    case 'ether':
      s.variables = { hot: 1 }
      lightRelay(s)
      break
  }
}
function finishTurn(s: GameState) {
  s.turn++
  s.active = (s.active + 1) % s.players.length
  s.used = []
  if (s.actions) s.actions.remaining = s.actions.limit
}
function leader(s: GameState) {
  const margin = s.players[0].points - s.players[1].points
  s.winner = margin > 0 ? 0 : margin < 0 ? 1 : -1
}

function race(
  d: GameDefinition,
  s: GameState,
  a: GameAction,
  event: GameEvent,
  random: (s: GameState) => number,
) {
  const i = s.active,
    p = s.players[i],
    v = s.variables
  const runner = s.entities.find((e) => seat(e) === i && props(e)?.runner)!
  const { path, bonuses } = d.settings
  event.pieceId = runner.id
  let bust = false
  if (a.type === 'roll') {
    const die = s.entities.find((e) => e.id === a.id)!.components.Dice!
    const face = (die.value = 1 + Math.floor(random(s) * 6))
    event.dieId = a.id
    event.dice = [{ seat: i, sides: die.sides, values: [face] }]
    if (!v.rolls) v.origin = p.progress
    else bust = face <= 2
    p.progress = bust ? v.origin : Math.min(path.length - 1, p.progress + face)
    event.message = 'D6 → ' + face + (bust ? ' · Retour au départ du tour' : '')
    v.rolls++
  } else if (a.type === 'choose') {
    p.gold--
    p.progress = Math.min(path.length - 1, p.progress + 2)
    event.message = 'Sprint · +2'
  } else event.message = 'Avance assurée'
  const [x, y, z] = path[p.progress]
  const { dx, dz } = props(runner)!
  runner.components.Transform.position = [
    x + (typeof dx === 'number' ? dx : 0),
    y,
    z + (typeof dz === 'number' ? dz : 0),
  ]
  p.points = p.progress
  if (p.progress === path.length - 1) s.winner = i
  else if (bust || a.type !== 'roll') {
    if (!bust && bonuses[p.progress]) {
      p.gold++
      event.message += ' · +1 ◆'
    }
    v.rolls = 0
    finishTurn(s)
  }
}

function realms(b: Board, s: GameState, a: GameAction, event: GameEvent) {
  const p = s.players[s.active]
  if (a.type === 'claim') {
    const r = provinces(b, s).regions.find((r) => r.e.id === a.id)!
    const c = r.e.components
    p.gold -= r.cost
    c.Ownership = s.active
    c.Mesh.color = p.color
    c.CustomProperties!.fort = r.own
    c.Transform.scale = r.own ? [0.88, 2, 0.88] : [0.69, 1, 0.69]
    event.pieceId = a.id
    event.message = (r.own ? 'Rempart' : r.neutral ? 'Expansion' : 'Raid') + ' · ' + r.name
  } else {
    p.gold = Math.min(7, p.gold + 2)
    event.message = 'Réserve · +2'
  }
  s.players.forEach((q, i) => (q.points = provinces(b, s, i).score))
  if (s.active === 1 && round(s) >= 9) return leader(s)
  finishTurn(s)
  const next = s.players[s.active]
  next.gold = Math.min(7, next.gold + provinces(b, s).income)
}

function spell(s: GameState, a: GameAction, event: GameEvent) {
  const i = s.active,
    j = 1 - i,
    p = s.players[i],
    enemy = s.players[j],
    v = s.variables
  const take = (seat: number) => {
    const cards = book(s, seat)!.components.Deck!.cards,
      hand = s.players[seat].hand
    if (cards.length && hand.length < 6) hand.push(cards.shift()!)
  }
  if (a.type === 'end') {
    // Both players have the same number of turns before the storm.
    if (i === 1 && round(s) >= 9) {
      s.players.forEach((q) => (q.health = Math.max(0, q.health - 3)))
      event.message = 'Tempête · −3 PV'
      if (s.players.some((q) => !q.health)) {
        s.winner = p.health === enemy.health ? -1 : p.health ? i : j
        return
      }
    } else event.message = 'Fin du tour'
    finishTurn(s)
    enemy.gold = 3 + Math.min(1, enemy.gold)
    take(j)
  } else if (a.type === 'draw') {
    take(i)
    s.used.push('draw')
    event.pieceId = a.id
    event.message = 'Pioche une carte'
  } else if (a.type === 'play') {
    const [card] = p.hand.splice(a.index, 1)
    const f = card.family
    p.gold -= card.cost
    let power = card.power
    if (f === 'mark') v['mark' + j] = 1
    if (f === 'burst' && v['mark' + j]) {
      power += 3
      v['mark' + j] = 0
    }
    if (f === 'ward') v['ward' + i] = 4
    if (f === 'echo') take(i)
    if (f === 'pierce') v['ward' + j] = 0
    const absorbed = Math.min(power, v['ward' + j])
    const damage = f === 'ward' ? 0 : Math.min(enemy.health, power - absorbed)
    if (f !== 'ward') v['ward' + j] -= absorbed
    enemy.health -= damage
    if (f === 'drain') p.health = Math.min(16, p.health + damage)
    if (!enemy.health) s.winner = i
    s.played = [{ player: i, name: card.name, family: f }]
    // The room and its spectators see the last spell, using language-independent symbols.
    const slot = s.entities.find((e) => props(e)?.spellSlot === i)?.components.Card
    if (slot) {
      const glyph: Record<string, string> = {
        mark: '◎',
        burst: '☄',
        ward: '◇',
        drain: '♥',
        echo: '↻',
        pierce: '✧',
      }
      slot.faceUp = true
      slot.data = {
        ...card,
        name: card.cost + ' ✦',
        rank: glyph[f ?? ''] ?? '✦',
        family: f === 'ward' ? '+4 ◇' : '−' + damage + ' ♥',
      }
    }
    event.message = card.name + ' · ' + (f === 'ward' ? '+4 ◇' : '−' + damage + ' PV')
    const heroes = s.entities.filter((e) => ['wizard', 'knight'].includes(e.components.Mesh.kind))
    if (heroes.length === 2) {
      event.pieceId = heroes[i].id
      if (f !== 'ward')
        event.pulse = {
          from: heroes[i].components.Transform.position,
          to: heroes[j].components.Transform.position,
          target: heroes[j].id,
          damage,
        }
    }
  }
}
function watch(b: Board, s: GameState, a: GameAction, event: GameEvent) {
  if (a.type === 'end') {
    if (s.active === 1) {
      relays(s).forEach((e, n) => {
        const owner = controller(b, s.entities, e)
        if (owner !== undefined) s.players[owner].points += n === s.variables.hot ? 2 : 1
      })
      event.message = 'Relais · ' + s.players[0].points + ' – ' + s.players[1].points
      if (round(s) >= 8 || s.players.some((p) => p.points >= 7)) return leader(s)
      s.variables.hot = (s.variables.hot + 1) % 3
      lightRelay(s)
    } else event.message = 'Fin du tour'
    return finishTurn(s)
  }
  if (!('id' in a)) return invalid()
  const e = s.entities.find((e) => e.id === a.id)!,
    c = e.components
  event.pieceId = e.id
  s.actions!.remaining--
  if (a.type === 'move') {
    c.Transform.position = a.position
    event.message = 'Déplacement'
  } else if (a.type === 'pulse') {
    const target = s.entities.find((e) => e.id === a.target)!.components
    const damage = Math.min(target.Unit!.health, c.Unit!.power)
    target.Unit!.health -= damage
    event.pulse = {
      from: c.Transform.position,
      to: target.Transform.position,
      damage,
      target: a.target,
    }
    event.message = 'Impulsion · −' + damage + ' PV'
    if (!s.entities.some((q) => seat(q) !== s.active && standing(q))) s.winner = s.active
  } else {
    c.Unit!.health++
    s.used.push('claim')
    event.message = 'Soin · +1 PV'
  }
}

// Only the active seat may resolve one of the options shown at this table.
// Never trust a supplied height, amount of damage, card effect or province price.
export function playSeries(
  d: GameDefinition,
  prev: GameState,
  input: GameAction,
  actor: number,
  random: (s: GameState) => number,
) {
  if (prev.series !== d.settings.series || prev.active !== actor || prev.winner !== null)
    return invalid()
  const a = moves(d.board, prev).find((q) => {
    if (q.type !== input.type) return false
    if ('index' in q && (!('index' in input) || q.index !== input.index)) return false
    if ('id' in q && (!('id' in input) || q.id !== input.id)) return false
    if (q.type === 'pulse') return input.type === 'pulse' && q.target === input.target
    if (q.type === 'move' && input.type === 'move') {
      const [x, , z] = input.position
      return Math.hypot(x - q.position[0], z - q.position[2]) <= d.board.cellSize * 0.5
    }
    return true
  })
  if (!a) return invalid()
  const s = structuredClone(prev)
  const event: GameEvent = {
    revision: ++s.revision,
    player: actor,
    type: a.type,
    message: '',
    trace: [],
  }
  switch (s.series) {
    case 'path':
      race(d, s, a, event, random)
      break
    case 'kingdom':
      realms(d.board, s, a, event)
      break
    case 'arcane':
      spell(s, a, event)
      break
    case 'ether':
      watch(d.board, s, a, event)
      break
  }
  s.events = [event, ...s.events.slice(0, 49)]
  return s
}
