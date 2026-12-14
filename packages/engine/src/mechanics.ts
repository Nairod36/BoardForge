import { mapSkillHit, spendMapSkill, mapDamage } from './maps'
import {
  allied,
  units,
  cellDistance,
  isAdventure,
  maxCards,
  sheet,
  enabledEvents,
  galeFace,
  face,
  address,
  type GameAction,
  type GameState,
  type GameDefinition,
  type Reward,
  type Test,
  type Workshop,
  type Skill,
  type Law,
  type Stage,
  type Runtime,
  type Move,
} from '@tableverse/game-schema'
import { nearest, gridDistance } from '@tableverse/shared'
import { finish, range, take } from './editionHelpers'
import { complete, damage, spend, clearLine, checkParty } from './expedition'
import { standing } from './tactics'
import { visible } from './visibility'
import { duelCard } from './duel'

type Craft = Extract<GameAction, { type: 'craft' }>
type Context = {
  symbol?: string
  from?: number
  events: Law['on'][]
  card?: string
  cell?: number
  roll?: number
}
export const canDrawExtra = (s: GameState) =>
  !s.duel && (!s.match || ['gale', 'eight', 'aurora'].includes(s.match.id))
const free = (s: GameState) => !s.duel && !s.match
export const partner = (s: GameState, i: number, j: number) =>
  i === j ||
  (s.match
    ? allied(s.match, i, j)
    : !!s.players[i]?.team && s.players[i].team === s.players[j]?.team)
function next(s: GameState, a: number, enemy = false) {
  const n = s.players.length
  for (let k = 1; k <= n; k++) {
    const i = (a + n + k * (s.runtime?.direction ?? 1)) % n
    if (!enemy || !partner(s, a, i)) return i
  }
  return (a + 1) % n
}
function check(s: GameState, a: number, t: Test, ctx?: Context) {
  const p = s.players[a],
    j = s.runtime!.journeys[a],
    m = s.match
  const values = {
    points: p.points,
    health: p.health,
    gold: p.gold,
    cards: m ? m.hands[a].length : p.hand.length,
    turn: s.turn,
    phase: s.phase + 1,
    xp: j.xp,
    roll: ctx?.roll ?? 0,
    debt: m?.classic?.debt ?? 0,
    enemyHealth: s.players[next(s, a, true)].health,
    units: m
      ? m.figures.filter((f) => f.owner === a && f.hp > 0).length
      : s.entities.filter((e) => e.components.Ownership === a && standing(e) && visible(s, e, -1))
          .length,
    cell: ctx?.cell ?? 0,
    counter: j.counter,
  }
  const x = values[t.stat],
    y = t.value
  return { '>=': x >= y, '<=': x <= y, '>': x > y, '<': x < y, '=': x === y }[t.op]
}
export function prepareRuntime(s: GameState, w: Workshop) {
  s.runtime = {
    journeys: s.players.map(() => ({
      xp: 0,
      counter: 0,
      learned: [],
      ready: [],
      tick: 0,
      story: 0,
      done: [],
    })),
    direction: 1,
    spent: 0,
    effects: [],
  }
  updateMenu(s, w)
}
function updateMenu(s: GameState, w: Workshop) {
  const r = s.runtime!,
    a = r.pending?.seat ?? s.active,
    j = r.journeys[a]
  if (!j || s.winner !== null) {
    delete r.menu
    return
  }
  const dialogue = w.stories[j.story]
  // Only the active seat receives its current page. Never serialize future branches.
  const allowed =
    dialogue?.choices.flatMap((c, i) => (c.tests.every((t) => check(s, a, t)) ? [i] : [])) ?? []
  r.menu = {
    roles: w.roles,
    skills: w.skills,
    phase: w.steps[s.phase],
    canEnd: !w.steps.slice(s.phase, s.phases.length - 1).some((step) => step.required),
    ...(dialogue
      ? {
          dialogue: {
            ...dialogue,
            choices: dialogue.choices.map((c) => ({
              title: c.title,
              tests: [],
              reward: { kind: 'score', target: 'self', amount: 0 },
            })),
          },
        }
      : {}),
    allowed,
    reaction: w.react,
  }
}
export function projectRuntime(s: GameState, seat: number) {
  const r = s.runtime
  if (!r) return
  if ((r.pending?.seat ?? s.active) !== seat) delete r.menu
  if (r.pending && s.match) s.match.choices = []
  r.journeys.forEach((j, i) => {
    j.done = []
    if (i !== seat) {
      j.story = 0
      j.ready = []
      j.learned = []
    }
  })
  r.effects = []
}
function draw(s: GameState, i: number, n: number) {
  const m = s.match
  if (!canDrawExtra(s)) return 0
  let actual = 0
  if (m) {
    while (actual < n && take(s, m, i)) actual++
    if (m.classic?.exposed === i && m.hands[i].length !== 1) delete m.classic!.exposed
  } else {
    const hand = s.players[i].hand
    for (const e of s.entities) {
      if (
        !e.components.Deck ||
        e.locked ||
        !visible(s, e, i) ||
        (e.components.Ownership !== undefined && e.components.Ownership !== i)
      )
        continue
      const cards = e.components.Deck.cards.splice(0, Math.min(n - actual, maxCards - hand.length))
      hand.push(...cards)
      actual += cards.length
      if (actual >= n) break
    }
  }
  return actual
}
function end(s: GameState, i: number, win: boolean) {
  const m = s.match
  if (m?.mission && isAdventure(m.mission.book.mode)) {
    complete(s, m, win, win ? 'Objectif du groupe atteint' : 'Condition de défaite atteinte')
  } else if (m) {
    const winners = win ? [i] : range(s.players.length).filter((j) => !partner(s, i, j))
    finish(s, winners)
  } else s.winner = win ? i : next(s, i, true)
}
function apply(s: GameState, a: number, r: Reward) {
  const other = next(s, a, true),
    m = s.match
  if (r.kind === 'reverse') {
    if (free(s)) {
      s.runtime!.direction *= -1
      if (s.active !== a) s.active = next(s, a)
    } else if (m?.classic?.direction && !m.classic.debt) {
      m.classic.direction *= -1
      if (s.active !== a) s.active = (a + m.classic.direction + s.players.length) % s.players.length
    }
    return
  }
  for (const [i, p] of s.players.entries()) {
    const same = partner(s, a, i)
    if (
      r.target === 'self'
        ? i !== a
        : r.target === 'opponent'
          ? i !== other
          : r.target === 'allies'
            ? !same
            : r.target === 'others'
              ? same
              : false
    )
      continue
    const j = s.runtime!.journeys[i],
      amount = r.amount
    switch (r.kind) {
      case 'win':
      case 'defeat':
        end(s, i, r.kind === 'win')
        return
      case 'score':
        p.points += amount
        if (m) {
          const scores = (m.rulePoints ??= s.players.map(() => 0))
          scores[i] += amount
        }
        break
      case 'gain':
        p.gold = Math.max(0, p.gold + amount)
        break
      case 'counter':
        j.counter += amount
        break
      case 'xp':
        j.xp = Math.max(0, j.xp + amount)
        break
      case 'heal':
        if (free(s)) p.health += amount
        else if (s.duel) {
          p.health = Math.max(0, Math.min(100, p.health + amount))
          duelCard(s, i, 'life').data.power = p.health
          if (!p.health) {
            end(s, i, false)
            return
          }
        }
        break
      case 'draw':
        draw(s, i, amount)
        break
    }
  }
}
function stageKey(a: GameAction) {
  return a.type === 'craft' ? a.kind : a.type
}
export function checkStage(prev: GameState, w: Workshop, a: GameAction, actor: number) {
  const r = prev.runtime!
  if (r.pending) {
    if (a.type !== 'craft' || a.kind !== 'reply' || r.pending.seat !== actor)
      throw Error('Réponse attendue du joueur visé')
    return
  }
  if (a.type === 'craft' && (actor !== prev.active || prev.winner !== null))
    throw Error('Action indisponible')
  const stage = w.steps[prev.phase]
  if (!stage || actor !== prev.active) return
  if (a.type === 'end' && !r.menu?.canEnd) throw Error('Terminez les phases obligatoires')
  const key = stageKey(a)
  if (['end', 'phase', 'reveal', 'role', 'learn'].includes(key)) return
  if (!stage.allow.includes(key as Stage['allow'][number]))
    throw Error('Action interdite pendant cette phase')
  if (stage.limit && r.spent >= stage.limit) throw Error('Passez à la phase suivante')
}
export function configureCard(
  s: GameState,
  a: number,
  card: GameState['players'][number]['hand'][number],
  matches: number,
  w: Workshop,
) {
  const mod = card.ability,
    r = s.runtime!,
    p = s.players[a],
    other = next(s, a, true)
  if (mod) {
    const top = s.played?.[0]
    if (['counter', 'shield', 'retaliate'].includes(mod.kind))
      throw Error('Cette carte se joue en réaction')
    if (
      top &&
      mod.kind !== 'wild' &&
      ((mod.match === 'either' && !matches) ||
        (mod.match === 'family' && (!card.family || top.family !== card.family)) ||
        (mod.match === 'rank' && (!card.rank || top.rank !== card.rank)))
    )
      throw Error('Carte incompatible avec la défausse')
    if (mod.kind === 'reverse') r.direction *= -1
    if (mod.kind === 'score') p.points += mod.amount
    if (mod.kind === 'xp') r.journeys[a].xp += mod.amount
    if (mod.kind === 'penalty') {
      if (w.react) r.pending = { source: a, seat: other, value: mod.amount, kind: 'draw' }
      else draw(s, other, mod.amount)
    }
  }
  if (card.effect === 'damage') {
    if (w.react && card.power && !r.pending)
      r.pending = { source: a, seat: other, value: card.power, kind: 'damage' }
    else s.players[other].health -= card.power
  }
}
function reply(s: GameState, actor: number, index: number) {
  const r = s.runtime!,
    hit = r.pending,
    p = s.players[actor]
  if (!hit || hit.seat !== actor) throw Error('Aucune réaction possible')
  if (hit.kind === 'riposte') {
    if (index !== 0 && index !== -1) throw Error('Riposte invalide')
    delete r.pending
    if (index === -1) return 'Laisse passer'
    const m = s.match
    if (m?.mission) {
      damage(s, m, Number(hit.unit), hit.value, actor)
      const survivors = m.figures.filter((f) => f.hp > 0)
      if (survivors.length && survivors.every((f) => partner(s, f.owner, actor))) finish(s, [actor])
    } else if (m) mapSkillHit(s, m, Number(hit.unit), hit.value, actor)
    else {
      const unit = s.entities.find((e) => e.id === hit.unit)?.components.Unit
      if (!unit) throw Error('Cible absente')
      unit.health = Math.max(0, unit.health - hit.value)
    }
    return 'Riposte · −' + hit.value + ' PV'
  }
  let seat = actor,
    n = hit.value,
    kind = hit.kind,
    label = 'Encaisse'
  if (index !== -1) {
    const card = p.hand[index],
      ability = card?.ability
    if (
      !ability ||
      !['counter', 'shield', 'retaliate'].includes(ability.kind) ||
      p.gold < card.cost
    )
      throw Error('Réaction invalide')
    p.hand.splice(index, 1)
    p.gold -= card.cost
    label = card.name
    if (ability.kind === 'shield') n = 0
    else if (ability.kind === 'counter') {
      seat = hit.source
      n = Math.min(maxCards, n * ability.amount)
    } else {
      seat = hit.source
      kind = 'damage'
      n = ability.amount
    }
  }
  if (kind === 'damage') s.players[seat].health -= n
  else n = draw(s, seat, n)
  delete r.pending
  return label + ' · J' + (seat + 1) + ' · ' + n + (kind === 'damage' ? ' dégâts' : ' cartes')
}

type Target = { id: string; owner: number; name: string; x: number; y: number }
function figures(s: GameState, b: GameDefinition['board']) {
  const m = s.match
  if (m) {
    if (m.id === 'basalt' || m.id === 'armada') {
      const names = units[m.id]
      return m.figures.flatMap((f, i) =>
        f.hp
          ? [
              {
                id: String(i),
                owner: f.owner,
                name: names[f.role] + ' · ' + address(f.cell, 7),
                x: f.cell % 7,
                y: Math.floor(f.cell / 7),
              },
            ]
          : [],
      )
    }
    const c = m.mission
    if (!c || c.phase !== 'act') return []
    return m.figures.flatMap((f, i) =>
      !f.hp || (isAdventure(c.book.mode) && f.role === 5 && c.cleared.length < 3)
        ? []
        : [
            {
              id: String(i),
              owner: f.owner,
              name: sheet(c.book, f).name + ' · ' + address(f.cell, 9),
              x: f.cell % 9,
              y: Math.floor(f.cell / 9),
            },
          ],
    )
  }
  return s.entities.flatMap((e) => {
    if (e.locked || !standing(e) || !visible(s, e, -1)) return []
    const [x, , z] = e.components.Transform.position,
      at = nearest(b, x, z)
    return [{ id: e.id, owner: e.components.Ownership!, name: e.name, x: at.i, y: at.j }]
  })
}
function distance(s: GameState, b: GameDefinition['board'], u: Target, t: Target) {
  return s.match
    ? Math.abs(u.x - t.x) + Math.abs(u.y - t.y)
    : gridDistance(b, { i: u.x, j: u.y }, { i: t.x, j: t.y })
}
export function skillChoices(
  s: GameState,
  b: GameDefinition['board'],
  a: number,
  skill: Skill,
  source?: string,
  target?: string,
) {
  const all = figures(s, b),
    m = s.match,
    party = m?.mission && isAdventure(m.mission.book.mode)
  const valid = (u: Target) =>
    (source === undefined || u.id === source) &&
    u.owner === a &&
    (!m || (m.mission ? m.mission.selected === Number(u.id) : !m.figures[Number(u.id)].spent))
  const same = (t: Target) => (party ? t.owner >= 0 : partner(s, a, t.owner))
  const targets = all.filter(
    (t) => (target === undefined || t.id === target) && same(t) === (skill.effect === 'restore'),
  )
  // Several casters can reach the same target. Compute its area only once.
  const areas = new Map<string, string[]>()
  function area(t: Target) {
    let cells = areas.get(t.id)
    if (!cells) {
      cells = all
        .filter((x) => same(x) === same(t) && distance(s, b, x, t) <= skill.radius)
        .map((x) => x.id)
      areas.set(t.id, cells)
    }
    return cells
  }
  return all.filter(valid).flatMap((u) =>
    targets
      .filter(
        (t) =>
          distance(s, b, u, t) <= skill.range &&
          (!m?.mission || clearLine(m, u.x + u.y * 9, t.x + t.y * 9)),
      )
      .map((t) => ({
        source: u.id,
        target: t.id,
        label: u.name + ' → ' + t.name,
        area: area(t),
      })),
  )
}
function affectUnit(s: GameState, id: string, skill: Skill, a: number) {
  const m = s.match
  if (m) {
    const i = Number(id),
      f = m.figures[i]
    if (!f?.hp) return
    if (skill.effect === 'restore') f.hp = Math.min(f.max, f.hp + skill.power)
    else if (m.mission) damage(s, m, i, skill.power, a)
    else mapSkillHit(s, m, i, skill.power, a)
  } else {
    const e = s.entities.find((e) => e.id === id)
    if (!e || !standing(e) || !visible(s, e, -1)) return
    const u = e.components.Unit!
    u.health = Math.min(
      30,
      Math.max(0, u.health + (skill.effect === 'restore' ? skill.power : -skill.power)),
    )
  }
}
function useSkill(s: GameState, b: GameDefinition['board'], w: Workshop, a: number, action: Craft) {
  const r = s.runtime!,
    j = r.journeys[a],
    skill = w.skills[action.index],
    p = s.players[a],
    m = s.match
  if (
    !skill ||
    !j.learned.includes(skill.id) ||
    p.gold < skill.cost ||
    (j.ready[action.index] ?? 0) > j.tick
  )
    throw Error('Compétence indisponible')
  const area = skill.effect === 'restore' || skill.effect === 'blast'
  const targets = area
    ? action.source !== undefined && action.target !== undefined
      ? skillChoices(s, b, a, skill, action.source, action.target)[0]?.area
      : undefined
    : [undefined]
  if (!targets?.length) throw Error('Choisissez une cible à portée')
  if (skill.turns > 1 && r.effects.length + targets.length > 128)
    throw Error('Trop d’effets simultanés')
  if (s.actions && s.actions.remaining-- <= 0) throw Error('Plus d’action disponible')
  p.gold -= skill.cost
  j.ready[action.index] = j.tick + 1 + skill.cooldown
  for (const unit of targets) {
    if (unit !== undefined) affectUnit(s, unit, skill, a)
    else apply(s, a, { kind: skill.effect as Reward['kind'], target: 'self', amount: skill.power })
    if (skill.turns > 1)
      r.effects.push({ seat: a, skill: action.index, source: a, unit, left: skill.turns - 1 })
  }
  if (area && m?.mission) spend(s, m, m.mission.selected)
  else if (area && m) spendMapSkill(s, m, Number(action.source))
  return skill.name + (area ? ' · ' + targets.length + ' cible(s)' : '') + ' · ' + skill.power
}
export function useCraft(d: GameDefinition, prev: GameState, actor: number, action: Craft) {
  const s = structuredClone(prev),
    w = d.settings.workshop!,
    r = s.runtime!,
    a = actor,
    j = r.journeys[a],
    i = action.index
  let message = ''
  if (action.kind === 'reply') message = reply(s, a, i)
  if (action.kind === 'role') {
    const role = w.roles[i]
    if (!role || j.role) throw Error('Classe indisponible')
    j.role = role.id
    j.xp += role.xp
    s.players[a].gold += role.gold
    message = 'Classe · ' + role.name
  }
  if (action.kind === 'learn') {
    const skill = w.skills[i]
    if (
      !skill ||
      j.learned.includes(skill.id) ||
      j.xp < skill.xp ||
      (skill.role && skill.role !== j.role) ||
      (skill.parent && !j.learned.includes(skill.parent))
    )
      throw Error('Prérequis manquants')
    j.xp -= skill.xp
    j.learned.push(skill.id)
    message = 'Talent appris · ' + skill.name
  }
  if (action.kind === 'skill') message = useSkill(s, d.board, w, a, action)
  if (action.kind === 'dialogue') {
    const story = w.stories[j.story],
      answer = story?.choices[i]
    if (!answer || !answer.tests.every((t) => check(s, a, t))) throw Error('Réponse indisponible')
    j.story = answer.next ? w.stories.findIndex((x) => x.id === answer.next) : w.stories.length
    apply(s, a, answer.reward)
    message = story.speaker + ' · ' + answer.title
  }
  s.events = [
    { type: 'craft', message, revision: ++s.revision, player: a, trace: [] },
    ...s.events.slice(0, 39),
  ]
  return s
}
export function context(a: GameAction, prev: GameState, actor: number, move?: Move): Context {
  const ctx: Context = { events: [] }
  if (a.type === 'craft') {
    if (a.kind !== 'role') ctx.events.push(a.kind)
  } else if (a.type === 'choose' && move) {
    const m = prev.match!
    if (move.card !== undefined && enabledEvents(m.id).includes('card')) {
      ctx.events.push('play')
      ctx.card = face(m.id, move.card, m.variant)
      if (m.id === 'gale') ctx.symbol = galeFace(move.card, m.variant).symbol
    }
    if (move.kind === 'push') ctx.events.push('pulse')
    if (move.kind === 'drop' || m.id === 'garden') ctx.events.push('drop')
    if (!move.kind && move.from !== undefined && move.cell !== undefined) ctx.events.push('move')
    if (move.cell !== undefined) ctx.cell = move.cell + 1
    ctx.from = move.from
    if (move.label === 'Piocher') ctx.events.push('draw')
  } else if (a.type === 'duel') {
    if (a.choice === 'strike') ctx.events.push('pulse')
  } else if (a.type === 'gale') ctx.events.push('reply')
  else if (a.type !== 'choose') {
    if (['move', 'roll', 'draw', 'play', 'claim', 'phase', 'pulse', 'end'].includes(a.type))
      ctx.events.push(a.type as Law['on'])
    if (a.type === 'play') ctx.card = prev.players[actor].hand[a.index]?.name
  }
  return ctx
}
export function advanceWorkshop(
  d: GameDefinition,
  prev: GameState,
  s: GameState,
  actor: number,
  a: GameAction,
  ctx: Context,
) {
  const w = d.settings.workshop!,
    r = s.runtime!,
    j = r.journeys[actor],
    m = s.match
  if (a.type === 'duel' && a.choice === 'again') {
    updateMenu(s, w)
    return s
  }
  if (a.type === 'roll') ctx.roll = s.entities.find((e) => e.id === a.id)?.components.Dice?.value
  if (a.type === 'move') {
    const [x, , z] = s.entities.find((e) => e.id === a.id)!.components.Transform.position
    const pos = nearest(d.board, x, z)
    ctx.cell = pos.i + pos.j * d.board.cols + 1
  }
  if (m && m.round > prev.match!.round) ctx.events.push('round')
  const auto = a.type === 'play' && prev.players[actor].hand[a.index]?.ability?.end
  if (auto && r.menu?.canEnd) {
    s.turn++
    s.phase = 0
    s.used = []
    if (s.actions) s.actions.remaining = s.actions.limit
  }
  if (a.type === 'end' || (auto && s.turn > prev.turn)) s.active = next(s, actor)
  if (s.phase !== prev.phase || s.turn !== prev.turn) r.spent = 0
  else if (!['reply', 'role', 'learn'].includes(stageKey(a))) r.spent++
  if (a.type !== 'craft' || a.kind === 'skill' || a.kind === 'dialogue' || a.kind === 'reply')
    ctx.events.push('action')
  if (s.active !== prev.active || a.type === 'end') {
    j.xp += w.experience
    const active = r.journeys[s.active]
    if (active) active.tick++
    if (!ctx.events.includes('end')) ctx.events.push('end')
    if (s.winner === null) {
      for (const e of r.effects) {
        if (e.seat !== s.active) continue
        const skill = w.skills[e.skill]
        if (e.unit !== undefined) affectUnit(s, e.unit, skill, e.source)
        else
          apply(s, e.seat, {
            kind: skill.effect as Reward['kind'],
            amount: skill.power,
            target: 'self',
          })
        e.left--
      }
      r.effects = r.effects.filter((e) => e.left > 0)
      if (m?.mission && isAdventure(m.mission.book.mode)) checkParty(s, m)
    }
  }
  // Only public, surviving units can retaliate. A reply never opens another window.
  if (
    w.riposte &&
    s.winner === null &&
    !s.events[0]?.audience &&
    ctx.events.includes('pulse') &&
    !r.pending
  ) {
    const { power, range } = w.riposte
    if (a.type === 'pulse') {
      const list = figures(s, d.board)
      const from = list.find((f) => f.id === a.id),
        target = list.find((f) => f.id === a.target)
      if (
        from &&
        target &&
        !partner(s, target.owner, actor) &&
        distance(s, d.board, from, target) <= range
      )
        r.pending = {
          source: actor,
          seat: target.owner,
          kind: 'riposte',
          value: power,
          unit: from.id,
        }
    } else if (
      m &&
      (m.id === 'basalt' || m.id === 'armada') &&
      ctx.from !== undefined &&
      ctx.cell !== undefined &&
      m.round === prev.match?.round
    ) {
      const from = prev.match.figures.findIndex(
        (f) => f.hp && f.cell === ctx.from && f.owner === actor,
      )
      const to = prev.match.figures.findIndex((f) => f.hp && f.cell === ctx.cell! - 1)
      const u = m.figures[from],
        t = m.figures[to]
      if (
        u?.hp &&
        t?.hp &&
        prev.match.figures[to].hp > mapDamage(prev.match, ctx.cell - 1) &&
        !partner(s, t.owner, actor) &&
        Math.abs((u.cell % 7) - (t.cell % 7)) +
          Math.abs(Math.floor(u.cell / 7) - Math.floor(t.cell / 7)) <=
          range
      )
        r.pending = {
          source: actor,
          seat: t.owner,
          kind: 'riposte',
          value: power,
          unit: String(from),
        }
    } else if (
      m?.mission &&
      !isAdventure(m.mission.book.mode) &&
      ctx.from !== undefined &&
      ctx.cell !== undefined &&
      m.round === prev.match?.round
    ) {
      const i = prev.match.figures.findIndex(
        (f) => f.hp > 0 && f.cell === ctx.from && f.owner === actor,
      )
      const k = prev.match.figures.findIndex((f) => f.hp > 0 && f.cell === ctx.cell! - 1)
      const from = m.figures[i],
        target = m.figures[k]
      if (
        from?.hp &&
        target?.hp &&
        target.owner >= 0 &&
        !partner(s, target.owner, actor) &&
        cellDistance(from.cell, target.cell) <= range &&
        clearLine(m, from.cell, target.cell)
      )
        r.pending = {
          source: actor,
          seat: target.owner,
          kind: 'riposte',
          value: power,
          unit: String(i),
        }
    }
  }
  const hits: string[] = []
  if (!s.events[0]?.audience)
    for (const [i, law] of w.laws.entries()) {
      if (s.winner !== null) break
      if (
        !ctx.events.includes(law.on) ||
        (law.card && law.card !== ctx.card && law.card !== ctx.symbol) ||
        (law.once && j.done.includes(i))
      )
        continue
      const pass = (t: Test) => check(s, actor, t, ctx)
      if (law.tests.length && !(law.mode === 'all' ? law.tests.every(pass) : law.tests.some(pass)))
        continue
      if (law.once) j.done.push(i)
      hits.push(law.name)
      for (const reward of law.then) {
        apply(s, actor, reward)
        if (s.winner !== null) break
      }
    }
  if (hits.length) s.events[0].message += ' · ' + hits.slice(0, 3).join(' · ')
  if (s.winner !== null) delete r.pending
  updateMenu(s, w)
  return s
}
