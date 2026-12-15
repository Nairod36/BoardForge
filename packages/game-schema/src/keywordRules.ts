import { z } from 'zod'
export { keywordNames } from './keywordNames'

// A book contains data only. IDs are independent of both the language and the editable label.
export const figureWords = [
  'PRO01',
  'PRO02',
  'PRO03',
  'PRO04',
  'PRO06',
  'ENT11',
  'STA02',
  'STA03',
  'STA05',
  'STA06',
  'CAP01',
  'CAP02',
  'CAP05',
  'CAP06',
] as const
export const gearWords = [
  'STA11',
  'STA10',
  'ARM01',
  'ARM02',
  'ARM03',
  'ARM04',
  'ARM05',
  'ARM07',
  'ARM08',
  'JET06',
] as const
export const groundWords = [
  'TER01',
  'TER02',
  'TER03',
  'TER04',
  'TER05',
  'TER06',
  'TER07',
  'TER08',
  'TER09',
  'TER10',
  'TER11',
  'TER12',
] as const
export const wordRange: Partial<Record<string, [number, number, number]>> = {
  PRO06: [1, 24, 1],
  STA02: [1, 24, 4],
  STA11: [0, 12, 1],
  STA03: [2, 7, 4],
  STA05: [2, 12, 7],
  STA06: [0, 24, 1],
  CAP01: [1, 24, 4],
  CAP05: [2, 6, 6],
  CAP06: [2, 6, 5],
  STA10: [1, 24, 4],
  ARM01: [1, 12, 1],
  TER05: [1, 12, 2],
  TER07: [1, 24, 1],
  TER11: [1, 6, 1],
  TER12: [0, 24, 1],
}
export type TraitId =
  | (typeof figureWords)[number]
  | (typeof gearWords)[number]
  | (typeof groundWords)[number]
export type KeywordTraits = Partial<Record<TraitId, number>>
export const traitMap = (ids: readonly TraitId[]) =>
  z.partialRecord(z.enum(ids), z.int()).superRefine((v, c) => {
    for (const [k, n] of Object.entries(v) as [string, number][]) {
      const [min, max] = wordRange[k] ?? [1, 1]
      if (n < min || n > max)
        c.addIssue({ code: 'custom', message: 'Invalid keyword value · ' + k })
    }
  })
export const actions = ['ACT01', 'ACT02', 'ACT05', 'ACT08', 'ability'] as const
export const wordEvents = [
  'DCL02',
  'DCL14',
  'DCL03',
  'DCL04',
  'DCL15',
  'DCL05',
  'DCL06',
  'DCL07',
  'DCL08',
  'DCL09',
  'afterMove',
  'afterShot',
  'afterOpen',
  'afterAbility',
] as const
export const checks = [
  'ACT01',
  'ACT02',
  'ACT05',
  'ACT08',
  'ability',
  'DCL05',
  'DCL07',
  'ACT09',
  'MES03',
] as const
export const numbers = [
  'STA01',
  'STA07',
  'STA08',
  'STA12',
  'STA10',
  'STA02',
  'STA03',
  'JET01',
  'JET02',
  'JET03',
  'TER05',
  'STA06',
] as const
export const rollKeys = ['JET01', 'JET02', 'JET03'] as const
export const comparisons = ['yes', 'no', '=', '!=', '<', '<=', '>', '>='] as const
export const facts = [
  'ETA01',
  'ETA02',
  'ETA03',
  'ETA06',
  'ETA07',
  'STA04',
  'STA01',
  'STA07',
  'STA08',
  'STA09',
  'STA11',
  'STA12',
  'MES01',
  'MES05',
  'half',
  'STR02',
  'STR03',
  'STR04',
  ...figureWords,
  ...gearWords,
  ...groundWords,
  ...actions.map((k) => 'done.' + k),
  ...actions.map((k) => 'phase.' + k),
] as const
const ref = z
  .string()
  .min(1)
  .max(40)
  .refine((v) => facts.some((x) => x === v) || /^(?:area)?@.{1,32}$/u.test(v), 'Unknown keyword')
const clause = z.strictObject({
  on: z.enum(['self', 'source', 'target']),
  key: ref,
  op: z.enum(comparisons),
  value: z.int().min(-999).max(999),
})
const group = z.array(z.array(clause).min(1).max(8)).max(6)
const common = {
  name: z.string().trim().min(1).max(48),
  who: z.string().max(64),
  by: z.enum(['all', 'tag', 'profile', 'object']),
  conditions: group,
  except: group,
  priority: z.int().min(0).max(100),
  enabled: z.boolean(),
}
const status = z
  .string()
  .refine(
    (k) => ['ETA06', 'ETA07', ...gearWords, ...figureWords].includes(k) || /^@.{1,32}$/u.test(k),
    'Invalid status',
  )
const lifetime = z.enum(['phase', 'turn', 'game', 'zone'])
export const verbs = [
  'EFF01',
  'EFF02',
  'EFF03',
  'EFF04',
  'EFF05',
  'EFF06',
  'EFF07',
  'EFF08',
  'EFF09',
  'EFF10',
] as const
export const fieldsByVerb = {
  EFF01: ['ETA06', 'ETA07', ...figureWords, ...gearWords],
  EFF02: ['ETA06', 'ETA07', ...figureWords, ...gearWords],
  EFF03: numbers,
  EFF04: numbers,
  EFF05: checks,
  EFF06: checks,
  EFF07: rollKeys,
  EFF08: ['TER11', 'STA11', 'STA12'] as const,
  EFF09: ['STA12'] as const,
  EFF10: ['ACT01'] as const,
}
const value = z.int().min(-24).max(24)
const mutation = {
  at: z.enum(wordEvents),
  to: z.enum(['self', 'source', 'target']),
  value,
  lifetime,
}
export const keywordRule = z
  .discriminatedUnion('verb', [
    z.strictObject({ ...common, verb: z.literal('EFF01'), ...mutation, key: status }),
    z.strictObject({ ...common, verb: z.literal('EFF02'), ...mutation, key: status }),
    z.strictObject({ ...common, verb: z.literal('EFF03'), key: z.enum(numbers), value }),
    z.strictObject({ ...common, verb: z.literal('EFF04'), key: z.enum(numbers), value }),
    z.strictObject({ ...common, verb: z.literal('EFF05'), key: z.enum(checks) }),
    z.strictObject({ ...common, verb: z.literal('EFF06'), key: z.enum(checks) }),
    z.strictObject({ ...common, verb: z.literal('EFF07'), key: z.enum(rollKeys) }),
    z.strictObject({ ...common, verb: z.literal('EFF08'), key: z.enum(fieldsByVerb.EFF08) }),
    z.strictObject({ ...common, verb: z.literal('EFF09'), ...mutation, key: z.literal('STA12') }),
    z.strictObject({ ...common, verb: z.literal('EFF10'), ...mutation, key: z.literal('ACT01') }),
  ])
  .superRefine((v, c) => {
    if ((v.verb === 'EFF09' || v.verb === 'EFF10' || v.verb === 'EFF01') && v.value < 1)
      c.addIssue({ code: 'custom', message: 'Expected a positive amount' })
    if (v.verb === 'EFF01' && wordRange[v.key]) {
      const [min, max] = wordRange[v.key]!
      if (v.value < min || v.value > max)
        c.addIssue({ code: 'custom', message: 'Invalid keyword value · ' + v.key })
    }
    if ('lifetime' in v && v.lifetime === 'zone' && v.at !== 'DCL05' && v.at !== 'DCL06')
      c.addIssue({ code: 'custom', message: 'Zone lifetime requires entry or crossing' })
    if (v.by !== 'all' && !v.who)
      c.addIssue({ code: 'custom', message: 'Missing keyword selector' })
  })
export type KeywordRule = z.infer<typeof keywordRule>
export type Clause = z.infer<typeof clause>
export const keywordBook = z.strictObject({
  combat: z.boolean(),
  hitCap: z.enum(['hit', 'all']),
  cover: z.enum(['best', 'sum']),
  saveFloor: z.enum(['two', 'auto']),
  repeat: z.int().min(0).max(12),
  rules: z.array(keywordRule).max(64),
})
export type KeywordBook = z.infer<typeof keywordBook>
export function newKeywordBook(): KeywordBook {
  return { combat: true, hitCap: 'hit', cover: 'best', saveFloor: 'two', repeat: 1, rules: [] }
}
export type KeywordMemory = {
  turn?: string[]
  phase?: string[]
  free?: number
  advance?: number
  triggered?: number[]
  flags?: {
    key: string
    value: number
    until: 'phase' | 'turn' | 'game' | 'zone'
    zone?: number
    name: string
  }[]
}
export type Allocation = {
  attacker: number
  target: string
  source: string
  pool: {
    source: string
    damage: number
    pen: number
    cover: number
    count: number
    ignore: boolean
    auto: boolean
    bonus: number
  }[]
}
