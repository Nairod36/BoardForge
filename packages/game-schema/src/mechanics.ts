import { z } from 'zod'

const text = z.string().trim().min(1).max(48)
const key = z
  .string()
  .regex(/^[A-Za-z0-9_-]{1,48}$/)
  .refine((v) => !(v in Object.prototype))
const count = (n: number) => z.int().min(0).max(n)
const list = <T extends Record<string, string>>(labels: T) =>
  z.enum(Object.keys(labels) as [keyof T & string, ...(keyof T & string)[]])
export const moments = {
  action: 'Après une action',
  play: 'Carte jouée',
  draw: 'Pioche',
  move: 'Déplacement',
  pulse: 'Attaque',
  drop: 'Pose sur une case',
  roll: 'Lancer de dé',
  claim: 'Conquête',
  phase: 'Changement de phase',
  end: 'Fin du tour',
  round: 'Nouvelle manche',
  skill: 'Compétence utilisée',
  reply: 'Réaction',
  dialogue: 'Réponse au dialogue',
  learn: 'Talent appris',
}
export const metrics = {
  points: 'Points',
  health: 'Vie',
  gold: 'Ressources',
  cards: 'Cartes en main',
  turn: 'Tour',
  phase: 'Phase',
  xp: 'Expérience',
  roll: 'Valeur du dé',
  debt: 'Cumul à piocher',
  enemyHealth: 'Vie adverse',
  units: 'Figurines en vie',
  cell: 'Case d’arrivée',
  counter: 'Compteur personnel',
}
export const operations = {
  score: 'Modifier les points',
  heal: 'Modifier la vie',
  gain: 'Modifier les ressources',
  xp: 'Gagner de l’expérience',
  counter: 'Modifier le compteur',
  draw: 'Piocher',
  reverse: 'Inverser le tour',
  win: 'Gagner la partie',
  defeat: 'Perdre la partie',
}
export const signs = {
  '>=': 'au moins',
  '<=': 'au plus',
  '=': 'exactement',
  '>': 'plus de',
  '<': 'moins de',
}
export const where = {
  self: 'Joueur concerné',
  opponent: 'Prochain adversaire',
  allies: 'Son équipe',
  others: 'Tous les adversaires',
  all: 'Tout le monde',
}
export const testSchema = z.strictObject({
  stat: list(metrics),
  op: list(signs),
  value: z.int().min(-9999).max(9999),
})
export type Test = z.infer<typeof testSchema>
export const rewardSchema = z.strictObject({
  kind: list(operations),
  amount: z.int().min(-100).max(100),
  target: list(where),
})
export type Reward = z.infer<typeof rewardSchema>
export const ruleSchema = z.strictObject({
  name: text,
  on: list(moments),
  tests: z.array(testSchema).max(6),
  mode: z.enum(['all', 'any']),
  then: z.array(rewardSchema).min(1).max(6),
  once: z.boolean(),
  card: z.string().trim().max(70),
})
export type Law = z.infer<typeof ruleSchema>
export const patternsSchema = z
  .array(count(48).refine((v) => v !== 24))
  .min(1)
  .max(48)
  .refine((xs) => new Set(xs).size === xs.length)
export const offsets = (pattern: number[]) =>
  pattern.map((k) => [(k % 7) - 3, Math.floor(k / 7) - 3])
export const skillTypes = {
  blast: 'Dégâts de zone',
  restore: 'Soin de zone',
  score: 'Points',
  heal: 'Vie',
  gain: 'Ressources',
  draw: 'Pioche',
}
export const skillSchema = z.strictObject({
  id: key,
  name: text,
  role: key.optional(),
  parent: key.optional(),
  xp: count(999),
  cost: count(99),
  range: count(12),
  radius: count(5),
  power: z.int().min(1).max(30),
  turns: z.int().min(1).max(6),
  cooldown: count(20),
  effect: list(skillTypes),
})
export type Skill = z.infer<typeof skillSchema>
const branchSchema = z.strictObject({
  title: text,
  tests: z.array(testSchema).max(4),
  next: key.optional(),
  reward: rewardSchema,
})
const storySchema = z.strictObject({
  id: key,
  speaker: text,
  line: z.string().trim().min(1).max(400),
  choices: z.array(branchSchema).min(1).max(6),
})
export type Story = z.infer<typeof storySchema>
export const phaseActions = {
  roll: 'Dés',
  draw: 'Pioche',
  play: 'Jouer une carte',
  discard: 'Défausse',
  shuffle: 'Mélange',
  deal: 'Distribution',
  flip: 'Retourner',
  move: 'Déplacement',
  pulse: 'Attaque',
  claim: 'Conquête',
  skill: 'Compétences',
  dialogue: 'Dialogue',
}
export const phaseSchema = z.strictObject({
  allow: z.array(list(phaseActions)).max(12),
  limit: count(50),
  required: z.boolean(),
})
export type Stage = z.infer<typeof phaseSchema>
export const defaultStage = (): Stage => ({
  allow: Object.keys(phaseActions) as Stage['allow'],
  limit: 0,
  required: true,
})
export const initialTest: Test = { stat: 'points', op: '>=', value: 10 }
export const initialReward: Reward = { kind: 'score', amount: 1, target: 'self' }
export const initialLaw: Law = {
  name: 'Objectif de points',
  on: 'action',
  mode: 'all',
  once: false,
  tests: [initialTest],
  then: [{ ...initialReward, kind: 'win' }],
  card: '',
}
export const workshopSchema = z
  .strictObject({
    laws: z.array(ruleSchema).max(24),
    skills: z.array(skillSchema).max(24),
    roles: z
      .array(z.strictObject({ id: key, name: text, gold: count(100), xp: count(999) }))
      .max(12),
    stories: z.array(storySchema).max(32),
    steps: z.array(phaseSchema).max(20),
    experience: count(100),
    react: z.boolean(),
    riposte: z
      .strictObject({ power: z.int().min(1).max(10), range: z.int().min(1).max(12) })
      .optional(),
  })
  .superRefine((w, ctx) => {
    const unique = (list: { id: string }[]) => new Set(list.map((x) => x.id)).size === list.length
    if (
      !unique(w.skills) ||
      !unique(w.roles) ||
      !unique(w.stories) ||
      w.skills.some(
        (s, i) =>
          (s.role && !w.roles.some((r) => r.id === s.role)) ||
          (s.parent &&
            !w.skills.slice(0, i).some((p) => p.id === s.parent && (!p.role || p.role === s.role))),
      ) ||
      w.stories.some((s, i) =>
        s.choices.some((c) => c.next && !w.stories.slice(i + 1).some((t) => t.id === c.next)),
      )
    )
      ctx.addIssue({
        code: 'custom',
        message: 'La progression doit avancer vers une étape existante, sans boucle.',
      })
  })
export type Workshop = z.infer<typeof workshopSchema>
export const workshop = (): Workshop => ({
  laws: [],
  roles: [],
  skills: [],
  stories: [],
  steps: [],
  experience: 0,
  react: false,
})
export type Journey = {
  xp: number
  counter: number
  role?: string
  learned: string[]
  ready: number[]
  tick: number
  story: number
  done: number[]
}
export type Runtime = {
  journeys: Journey[]
  direction: number
  spent: number
  effects: { seat: number; skill: number; source: number; unit?: string; left: number }[]
  pending?: {
    source: number
    seat: number
    value: number
    kind: 'damage' | 'draw' | 'riposte'
    unit?: string
  }
  menu?: {
    roles: Workshop['roles']
    skills: Skill[]
    dialogue?: Story
    allowed: number[]
    phase?: Stage
    reaction?: boolean
    canEnd: boolean
  }
}
export const cardPowers = {
  none: 'Aucun',
  score: 'Marquer des points',
  xp: 'Gagner de l’expérience',
  penalty: 'Faire piocher',
  reverse: 'Inverser le sens',
  counter: 'Renvoyer une pénalité',
  shield: 'Annuler une pénalité',
  retaliate: 'Contre-attaquer',
  wild: 'Joker',
}
export const powerSchema = z.strictObject({
  kind: list(cardPowers),
  amount: z.int().min(1).max(20),
  match: z.enum(['free', 'either', 'family', 'rank']),
  end: z.boolean(),
})
export type CardPower = z.infer<typeof powerSchema>
export const galePowers = {
  plain: 'Nombre',
  penalty: 'Cumul',
  reverse: 'Demi-tour',
  skip: 'Barrage',
  shield: 'Abri',
  again: 'Éclair',
  wild: 'Boussole',
}
export const specialCard = z.strictObject({
  slot: count(9),
  name: text,
  kind: list(galePowers),
  amount: z.int().min(1).max(12),
})
export type SpecialCard = z.infer<typeof specialCard>
export const comboKinds = {
  rank: 'Cartes de même valeur',
  suit: 'Cartes de même famille',
  run: 'Suite',
  pairs: 'Paires distinctes',
  sum: 'Somme exacte',
  aces: 'Nombre d’as',
  distinct: 'Familles distinctes',
}
export const comboSchema = z.strictObject({
  name: text,
  kind: list(comboKinds),
  threshold: z.int().min(1).max(75),
  priority: count(100),
})
export type Combo = z.infer<typeof comboSchema>
export const chessPiece = z.strictObject({
  name: text,
  pattern: patternsSchema,
  replace: z.enum(['2', '3', '4', '5']),
  capture: z.enum(['same', 'orthogonal', 'diagonal', 'none']),
})
export type ChessPiece = z.infer<typeof chessPiece>

export function landings(pattern: number[], cell: number, width: number) {
  return offsets(pattern).flatMap(([dx, dy]) => {
    const x = (cell % width) + dx,
      y = Math.floor(cell / width) + dy
    return x >= 0 && y >= 0 && x < width && y < width ? [x + width * y] : []
  })
}
export function phaseAllows(runtime: Runtime | undefined, action: Stage['allow'][number]) {
  if (runtime?.pending) return false
  const step = runtime?.menu?.phase
  return !step || (step.allow.includes(action) && (!step.limit || runtime.spent < step.limit))
}
