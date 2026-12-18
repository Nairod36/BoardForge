import {
  keywordBook,
  traitMap,
  figureWords,
  groundWords,
  gearWords,
  wordRange,
  type KeywordMemory,
} from './keywordRules'
import { z } from 'zod'
import type { Entity, Board, Vec } from './index'

const key = z
  .string()
  .regex(/^[a-zA-Z0-9_-]{1,64}$/)
  .refine((v) => !(v in Object.prototype))
const title = z.string().trim().min(1).max(60)
const tag = z.string().trim().min(1).max(32)
const tags = z.array(tag).max(32)
const integer = (max = 24, min = 0) => z.int().min(min).max(max)
const positive = (max = 8) => z.number().min(0.1).max(max)
const cells = z.array(integer(575)).max(576)
export const gates = ['deploy', 'enter', 'cross', 'stop', 'interact'] as const
export const impacts = [
  'hide',
  'reveal',
  'slow',
  'inspire',
  'stun',
  'heal',
  'harm',
  'remove',
] as const
export const triggersAstra = ['enter', 'pass', 'leave', 'hit', 'miss', 'open', 'ability'] as const
export const roles = [
  'figure',
  'solid',
  'wall',
  'door',
  'bridge',
  'stairs',
  'prop',
  'building',
] as const
const phase = z.strictObject({
  name: title,
  individual: integer(),
  unit: integer(),
  squad: integer(),
  reset: z.enum(['turn', 'phase']),
  payEach: z.boolean(),
  capSingles: z.boolean(),
  move: integer(12),
  attack: integer(12),
  open: integer(12),
  ability: integer(12).optional(),
})
const rule = z.strictObject({
  name: title,
  when: z.enum(triggersAstra),
  where: z.string().max(64),
  selector: z.enum(['tag', 'profile', 'object']),
  who: z.string().max(64),
  effect: z.enum(impacts),
  duration: integer(20),
  amount: integer(12, 1),
  stack: z.boolean(),
  priority: integer(100),
})
export const unitStats = ['STA01', 'STA02', 'STA03', 'STA04', 'STA05', 'STA06'] as const
export const equipmentStats = ['STA07', 'STA08', 'STA09', 'STA10', 'STA11', 'STA12'] as const
const statId = z.enum([...unitStats, ...equipmentStats])
export type StatId = z.infer<typeof statId>
// Limits match the profile and equipment fields. Trait bounds come from the keyword engine.
export function statRange(id: StatId): [number, number, number] {
  const direct: Partial<Record<StatId, [number, number, number]>> = {
    STA01: [1, 24, 6],
    STA04: [1, 30, 5],
    STA07: [1, 12, 2],
    STA08: [1, 1000, 5],
    STA09: [1, 100, 4],
    STA12: [1, 12, 1],
  }
  return direct[id] ?? (id === 'STA11' ? [0, 12, 0] : wordRange[id]!)
}
const statDefinition = z
  .strictObject({
    id: statId,
    label: tag.optional(),
    short: z.string().trim().min(1).max(8).optional(),
    initial: z.int().optional(),
  })
  .refine(({ id, initial }) => {
    const [min, max] = statRange(id)
    return initial === undefined || (initial >= min && initial <= max)
  }, 'Invalid initial statistic')
export type StatDefinition = z.infer<typeof statDefinition>
const rules = z.strictObject({
  // Absent in older books, which displayed the entire reference.
  statistics: z
    .array(statDefinition)
    .max(12)
    .refine((list) => new Set(list.map((s) => s.id)).size === list.length, 'Duplicate statistic')
    .optional(),
  statNotes: z.partialRecord(statId, z.string().trim().max(400)).optional(),
  language: keywordBook.optional(),
  name: title,
  phases: z.array(phase).min(1).max(12),
  rules: z.array(rule).max(60),
  step: z.number().min(0).max(3),
  tolerance: z.number().min(0).max(0.15),
  reveal: integer(),
  allies: z.boolean(),
  spectators: z.enum(['public', 'all']),
  goal: integer(100),
  rounds: integer(100),
  eliminationPoints: integer(12).optional(),
  blockSight: z.boolean(),
  distance: z.enum(['cells', 'cm']),
  fromBases: z.boolean().optional(),
})
const zone = z.strictObject({
  traits: traitMap(groundWords).optional(),
  name: title,
  cells,
  tags,
  radius: integer(6),
  objective: z
    .strictObject({
      points: integer(24, 1),
      mode: z.enum(['exclusive', 'majority']),
    })
    .optional(),
  cost: integer(12, 1),
  cover: integer(6),
  seat: integer(15, -1),
  keyword: z.string().max(32),
  profile: z.string().max(64),
  phase: integer(11, -1),
  deny: z.array(z.enum(gates)).max(5),
  color: z.string().regex(/^#[\da-f]{6}$/i),
})
const scatter = z.strictObject({
  profile: key,
  count: integer(100),
  frequency: integer(100),
  spacing: integer(),
  maxHeight: z.number().min(0).max(3),
  exclude: tags,
})
const field = z.strictObject({
  // Absent on fixed scenarios. Each cell belongs to at most one starting area.
  starts: z.array(cells).max(8).optional(),
  name: title,
  zones: z.array(zone).max(48),
  generation: z.array(scatter).max(16),
  reroll: z.boolean().optional(),
  seed: integer(2147483647, 1),
})
export const AstraEquipment = z.strictObject({
  keyword: tag.optional(),
  traits: traitMap(gearWords).optional(),
  name: title,
  copies: integer(6, 1).optional(),
  dice: integer(12, 1),
  sides: integer(100, 2),
  threshold: integer(100, 1),
  range: integer(1000, 1),
  bonus: integer(12, -12),
  damage: integer(12, 1),
  color: z.string().regex(/^#[\da-f]{6}$/i),
})
const profile = z.strictObject({
  traits: traitMap([...figureWords, ...groundWords]).optional(),
  id: key,
  name: title,
  role: z.enum(roles),
  model: z.string().min(1).max(128),
  folder: title,
  tags,
  scale: positive(),
  base: positive(),
  height: positive(),
  width: positive(),
  depth: positive(),
  health: integer(30, 1),
  speed: integer(24, 1),
  points: integer(99999).optional(),
  members: integer(12, 1).optional(),
  wargear: z
    .array(
      z.strictObject({
        slot: integer(7),
        choices: z.array(key).min(1).max(100),
      }),
    )
    .max(8)
    .optional(),
  gear: z.array(AstraEquipment).max(8),
  surfaces: tags,
  support: z.boolean(),
  clear: z.number().min(0).max(6),
  under: z.boolean(),
  stop: z.boolean(),
  access: z.enum(['all', 'axis']),
})
const formationTemplate = z.strictObject({
  name: tag,
  tags,
  grid: z.enum(['hex', 'square']),
  members: z
    .array(
      z.strictObject({
        profile: key,
        q: integer(47, -47),
        r: integer(23, -23),
        yaw: z.number().min(-360).max(360),
        level: integer(1),
        unit: z.string().max(32),
        squad: z.string().max(32),
      }),
    )
    .min(1)
    .max(12),
})
export type FormationTemplate = z.infer<typeof formationTemplate>
const army = z.strictObject({
  arsenal: z
    .array(z.strictObject({ id: key, item: AstraEquipment }))
    .max(900)
    .optional(),
  formations: z.array(formationTemplate).max(32).optional(),
  name: title,
  profiles: z.array(profile).min(1).max(100),
  cohesion: integer(24, 1),
  activation: z.enum(['individual', 'unit', 'squad', 'choice']),
  minUnit: integer(12, 1).optional(),
  maxMembers: integer(12, 1),
})
export const Astra = z.strictObject({
  mapProfiles: z.array(key).max(100).optional(),
  mode: z.enum(['skirmish', 'wargame']),
  keywords: z.array(tag).max(100),
  rules,
  field,
  army,
})
export type Astra = z.infer<typeof Astra>
export type AstraProfile = z.infer<typeof profile>
export function bookStatistics(book: Astra['rules']): StatDefinition[] {
  return book.statistics ?? [...unitStats, ...equipmentStats].map((id) => ({ id }))
}
export function applyStatDefaults(book: Astra['rules'], p: AstraProfile) {
  if (p.role !== 'figure') return p
  for (const { id, initial } of book.statistics ?? []) {
    if (initial === undefined) continue
    if (id === 'STA01') p.speed = initial
    else if (id === 'STA04') p.health = initial
    else if (id === 'STA02' || id === 'STA03' || id === 'STA05' || id === 'STA06')
      (p.traits ??= {})[id] = initial
    else
      for (const g of p.gear) {
        if (id === 'STA07') g.dice = initial
        if (id === 'STA08') g.range = initial
        if (id === 'STA09') g.threshold = initial
        if (id === 'STA12') g.damage = initial
        if (id === 'STA10' || id === 'STA11') (g.traits ??= {})[id] = initial
      }
  }
  return p
}
export type AstraZone = z.infer<typeof zone>
export type AstraRule = z.infer<typeof rule>
export type AstraGear = z.infer<typeof AstraEquipment>
export type Formation = 'individual' | 'unit' | 'squad'
export const AstraPiece = z.strictObject({
  // Preserve per-object art and offsets when attaching books to a composed scene.
  layout: z
    .strictObject({
      scale: positive(),
      offset: z
        .tuple([z.number(), z.number(), z.number()])
        .refine((v) => v.every((n) => Math.abs(n) <= 20000)),
    })
    .optional(),
  traits: traitMap([...figureWords, ...groundWords]).optional(),
  profile: key,
  at: integer(575),
  level: integer(1),
  unit: z.string().max(32),
  squad: z.string().max(32),
  span: positive(48),
  open: z.boolean(),
  generated: z.boolean(),
  support: key.optional(),
  formationTags: tags.optional(),
})
export type AstraPiece = z.infer<typeof AstraPiece>
export type Status = {
  name: string
  kind: AstraRule['effect']
  left: number
  amount: number
  source: string
}
export type FigureState = {
  memory?: KeywordMemory
  status: Status[]
  abilities?: number[]
  individual: number
  unit: number
  squad: number
}
export type AstraRoll = {
  seat?: number
  name: string
  item: string
  sides: number
  color: string
  values: number[]
  threshold: number
  bonus: number
  hits: number
}
export type AstraEvent = {
  routes?: Record<string, Vec[]>
  rolls?: AstraRoll[]
  participants?: string[]
}
export const AstraAction = z.strictObject({
  type: z.literal('astra'),
  revision: integer(Number.MAX_SAFE_INTEGER),
  id: key,
  kind: z.enum(['move', 'attack', 'open', 'ability', 'advance', 'allocate']),
  ability: integer(59).optional(),
  group: z.enum(['individual', 'unit', 'squad']),
  dest: integer(1151).optional(),
  // Exact steps after the starting cell, including destination and bridge levels.
  route: z.array(integer(1151)).min(1).max(1151).optional(),
  target: key.optional(),
  gear: z.record(key, integer(7)).optional(),
})
export type AstraAction = z.infer<typeof AstraAction>

export function astraDependencies(
  a: Astra,
  b: Board,
  entities: Entity[],
  modelOK: (name: string) => boolean,
) {
  const errors: string[] = []
  const list = a.army.profiles,
    ids = new Set(list.map((p) => p.id)),
    tags = new Set(a.keywords)
  const missing = (s: string) => errors.push('Missing · ' + s)
  const check = (items: string[]) => items.filter((t) => !tags.has(t)).forEach(missing)
  if ((a.army.minUnit ?? 1) > a.army.maxMembers) errors.push('ENT10')
  if (ids.size !== list.length || tags.size !== a.keywords.length)
    errors.push('Duplicate profile or keyword')
  for (const rule of a.rules.language?.rules ?? []) {
    if (rule.by === 'tag') check([rule.who])
    if (
      (rule.by === 'profile' && !ids.has(rule.who)) ||
      (rule.by === 'object' && !entities.some((e) => e.id === rule.who))
    )
      missing(rule.who)
    check(
      [...rule.conditions, ...rule.except]
        .flat()
        .map((c) => c.key)
        .concat(rule.key)
        .filter((k) => k.startsWith('@') || k.startsWith('area@'))
        .map((k) => k.slice(k.indexOf('@') + 1)),
    )
  }
  const arsenal = a.army.arsenal ?? []
  const equipmentIds = new Set(arsenal.map((entry) => entry.id))
  if (equipmentIds.size !== arsenal.length) errors.push('Duplicate equipment ID')
  for (const { item } of arsenal) if (item.keyword) check([item.keyword])
  for (const p of list) {
    if (p.members && p.members > a.army.maxMembers) errors.push(p.name + ' · maxMembers')
    const slots = new Set<number>()
    for (const option of p.wargear ?? []) {
      if (
        !p.gear[option.slot] ||
        slots.has(option.slot) ||
        new Set(option.choices).size !== option.choices.length
      )
        errors.push(p.name + ' · wargear')
      slots.add(option.slot)
      for (const id of option.choices) if (!equipmentIds.has(id)) missing(id)
    }
    if (!modelOK(p.model)) missing(p.model)
    if (p.role === 'figure' && !p.gear.length) missing(p.name + ' · equipment')
    check([...p.tags, ...p.surfaces])
    for (const item of p.gear) if (item.keyword) check([item.keyword])
  }
  for (const template of a.army.formations ?? []) {
    check(template.tags)
    for (const m of template.members)
      if (!list.some((p) => p.id === m.profile && p.role === 'figure'))
        missing(template.name + ' · ' + m.profile)
  }
  for (const z of a.field.zones) {
    check([...z.tags, ...(z.keyword ? [z.keyword] : [])])
    if (z.profile && !ids.has(z.profile)) missing(z.profile)
    if (z.cells.some((n) => n >= b.cols * b.rows) || z.phase >= a.rules.phases.length)
      missing(z.name + ' · map / phase')
  }
  for (const g of a.field.generation) {
    if (!list.some((p) => p.id === g.profile && p.role !== 'figure')) missing(g.profile)
    check(g.exclude)
  }
  for (const r of a.rules.rules) {
    if (r.where && !tags.has(r.where)) missing(r.where)
    if (
      r.who &&
      !(r.selector === 'tag'
        ? tags.has(r.who)
        : r.selector === 'profile'
          ? ids.has(r.who)
          : entities.some((e) => e.id === r.who))
    )
      missing(r.who)
  }
  for (const e of entities) {
    const x = e.components.Astra,
      p = list.find((p) => p.id === x?.profile)
    if (!x || !p) {
      missing(x?.profile ?? e.name)
      continue
    }
    if (x.at >= b.cols * b.rows || (p.role === 'figure') !== (e.components.Ownership !== undefined))
      missing(e.name + ' · placement')
    check(x.formationTags ?? [])
    if (x.open && p.role !== 'door') errors.push('Invalid door state')
    if (x.support && p.role === 'figure') errors.push('Invalid figure support')
    if (
      x.support &&
      !entities.some(
        (o) =>
          o.id === x.support &&
          o.id !== e.id &&
          list.find((p) => p.id === o.components.Astra?.profile)?.support,
      )
    )
      missing(x.support)
    if (
      e.components.Deck ||
      e.components.Card ||
      (e.components.Dice && !(x.layout && p.role === 'prop')) ||
      e.components.Zone ||
      (e.components.Visibility && e.components.Visibility !== 'public') ||
      e.hidden
    )
      errors.push('Invalid wargame component')
  }
  const parents = new Map(entities.map((e) => [e.id, e.components.Astra?.support]))
  for (const e of entities) {
    const chain = new Set<string>()
    let id: string | undefined = e.id
    while (id) {
      if (chain.has(id)) {
        errors.push('Support cycle')
        break
      }
      chain.add(id)
      id = parents.get(id)
    }
  }
  return Array.from(new Set(errors))
}
