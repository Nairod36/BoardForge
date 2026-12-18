import { z } from 'zod'
import type { Edition, Figure } from './collection'

export const campaignIds = ['citadels', 'rift', 'briar', 'masque'] as const
export type CampaignId = (typeof campaignIds)[number]
export const isCampaign = (id: unknown): id is CampaignId => campaignIds.some((x) => x === id)
export const isAdventure = (id: CampaignId) => id === 'briar' || id === 'masque'

export const campaignOptions = {
  briar:
    'Chaque sceau accorde un bienfait au groupe selon la voie choisie. Les deuxième et troisième sites modifient les capacités du groupe jusqu’au dénouement.',
  masque:
    'Près de chaque témoin déjà entendu, vérifiez un alibi une seule fois. Pour 1 énergie et 1 soupçon, le groupe écarte un innocent encore plausible.',
  citadels:
    'Pour 1 PC, plantez votre bannière sur un bastion proche. Elle ajoute 2 au contrôle tant que vous en défendez les abords. Une bannière par joueur, une seule par bastion. Un rival peut la remplacer.',
  rift: 'Pour 1 PC, attirez un noyau libre visible à deux cases, ou protégez une cargaison. La coque absorbe le prochain impact et empêche la perte du noyau.',
}
export const gifts = [
  [
    'Source · chaque héros debout récupère 4 PV',
    'Étoile · énergie du groupe restaurée et menace réduite de 2',
  ],
  ['Passage · +1 pas pour le groupe', 'Ramure · +1 en sauvegarde pour le groupe'],
  [
    'Mémoire · +1 dé de combat pour le groupe',
    'Voile · éclairs du gardien réduits à 1 dégât et menace réduite de 3',
  ],
]
export const campaigns: Record<CampaignId, Edition> = {
  citadels: {
    name: 'Les Bastions d’ambre',
    category: 'Wargame',
    max: 4,
    minutes: '25–45',
    accent: '#ffc27a',
    summary:
      'Composez votre légion et prenez les bastions. La couronne change de fort à chaque manche.',
    rules: [
      'Contrôlez les bastions. Le meilleur score en fin de manche gagne dès que l’objectif est atteint ou que la dernière manche s’achève.',
      'Recrutez 3 unités selon votre budget. À chaque tour, activez-en une encore disponible. Déplacez-la puis agissez, ou agissez sur place.',
      'Additionnez le contrôle de vos unités sur le bastion et ses 4 cases voisines. Le meilleur total en fin de manche vaut 2 points, 3 avec la couronne. Égalité, aucun point.',
      'La garde renforce la défense et le contrôle. Les bois protègent mais coûtent 2 pas. Les ruines bloquent le passage et la vue.',
      'Chaque réussite non bloquée retire 1 point de vie. Sous la moitié de sa vie, une unité lance un dé de moins. Éliminer une unité rapporte 1 point. Elle revient à la manche suivante.',
    ],
  },
  rift: {
    name: 'Les Passeurs du Vide',
    category: 'Wargame',
    max: 4,
    minutes: '25–40',
    accent: '#74e2ff',
    summary:
      'Traversez les failles, interceptez les noyaux et ramenez-les à votre porte avant la prochaine tempête.',
    rules: [
      'Livrez des noyaux pour marquer 4 points chacun. Le meilleur score gagne en fin de manche dès qu’un camp atteint l’objectif ou à la dernière manche.',
      'Recrutez 3 machines. Jouez-en une à tour de rôle. Déplacez-la puis agissez. Arrêtez-vous sur un noyau pour le charger.',
      'Livrez sur votre porte ou à une case de celle-ci. Le porteur perd un pas. Passez le noyau à un allié proche avant qu’une blessure ne le fasse tomber.',
      'Les vortex violets sont reliés. La tempête change de ligne à chaque manche. Mettez-vous en garde ou à couvert dans les bois pour éviter la blessure.',
      'Chaque élimination rapporte 1 point. Les machines détruites reviennent à leur porte à la manche suivante.',
    ],
  },
  briar: {
    name: 'Les Veilleurs de Roncelune',
    category: 'JDR',
    max: 4,
    minutes: '30–50',
    accent: '#96eab6',
    summary:
      'Sauvez une forêt endormie. Négociez avec ses esprits, brisez les sceaux et affrontez la Racine noire.',
    rules: [
      'Ensemble, brisez les 3 sceaux dorés puis battez la Racine noire avant la fin du temps imparti.',
      'Choisissez votre héros. À votre tour, approchez un sceau et choisissez une épreuve. Vous pouvez aussi combattre, aider un allié ou vous reposer.',
      'Pour réussir une épreuve, le résultat du dé à 20 faces augmenté de votre talent doit atteindre le seuil indiqué. Un échec augmente la menace mais facilite la prochaine tentative.',
      'Avec un avantage, lancez deux dés et gardez le meilleur. Équipez le butin trouvé pour renforcer votre héros.',
      'Les gardiens jouent après les héros. Relevez vos alliés à terre. Si tous les héros tombent ou si la menace atteint sa limite, tout le groupe perd.',
    ],
  },
  masque: {
    name: 'Le Bal des faux visages',
    category: 'JDR',
    max: 4,
    minutes: '20–40',
    accent: '#f2a3d8',
    summary:
      'Une disparition à l’opéra. Recoupez les témoignages, déjouez les fantômes et démasquez le coupable avant minuit.',
    rules: [
      'Identifiez ensemble le coupable avant la fin de l’enquête. Une seule accusation est permise.',
      'Choisissez votre rôle. Approchez un témoin doré puis interrogez-le. Le résultat du dé à 20 faces ajouté à votre talent doit atteindre le seuil indiqué.',
      'Comparez les détails de tenue aux portraits du dossier. Après 2 témoignages, rejoignez la scène centrale pour accuser ou cherchez le troisième indice pour départager les suspects.',
      'Un échec facilite la prochaine tentative mais augmente le soupçon. Évitez les spectres ou apaisez-les. Dépensez de l’énergie pour réduire le soupçon.',
      'Une fausse accusation, un soupçon maximal ou la chute de toute l’équipe met fin à l’enquête et vous fait perdre.',
    ],
  },
}
export const models = [
  'azurePaladin',
  'azureMarshal',
  'azureDrone',
  'azureWalker',
  'azureTitan',
  'ashReaver',
  'ashBreaker',
  'ashRegent',
  'ashWheel',
  'ashJuggernaut',
  'ashCrawler',
  'clubSkiff',
  'clubGalleon',
  'droid',
  'rover',
  'automaton',
  'wizard',
  'knight',
  'seer',
  'swift',
  'warden',
  'druid',
  'alchemist',
  'bard',
  'monk',
  'jester',
  'necromancer',
  'owl',
  'drake',
  'spider',
  'golem',
  'ghost',
  'moth',
  'wolf',
  'mimic',
  'stag',
  'gryphon',
  'bat',
  'cobra',
  'slime',
  'fox',
  'tinkerer',
  'ember',
  'sun',
  'lynx',
  'buccaneer',
  'samurai',
] as const
export const skillNames = ['Vigueur', 'Esprit', 'Éloquence'] as const
export const abilities = {
  guard: 'Rempart',
  heal: 'Soin',
  dash: 'Ruée',
  arc: 'Éclair',
  focus: 'Précision',
  fear: 'Entrave',
} as const
export const grounds = ['Plaine', 'Ruines', 'Bois', 'Braise', 'Source', 'Vortex'] as const
export const tactics = [
  { name: 'Incursion', text: 'Terminer à deux cases ou moins d’une porte adverse.' },
  {
    name: 'Front uni',
    text: 'Garder deux unités côte à côte en fin de manche, toutes deux en garde.',
  },
  { name: 'Éclaireurs', text: 'Terminer avec deux unités à au moins huit cases l’une de l’autre.' },
]
export const prizes = ['Potion', 'Talisman', 'Armure', 'Énergie'] as const
const cell = z.int().min(0).max(80)
const title = z.string().trim().min(1).max(42)
const skill = z.int().min(0).max(2)
const sheetSchema = z.strictObject({
  name: title,
  model: z.enum(models),
  ability: z.enum(['guard', 'heal', 'dash', 'arc', 'focus', 'fear']),
  hp: z.int().min(2).max(30),
  speed: z.int().min(1).max(5),
  range: z.int().min(1).max(6),
  dice: z.int().min(1).max(6),
  armor: z.int().min(3).max(6),
  control: z.int().min(1).max(4),
  cost: z.int().min(1).max(10),
  skills: z.array(z.int().min(0).max(8)).length(3),
})
export type Sheet = z.infer<typeof sheetSchema>
const scene = z.strictObject({
  name: title,
  text: z.string().trim().min(1).max(240),
  action: title,
  alternative: title,
  skill,
  other: skill,
  dc: z.int().min(5).max(22),
  prize: z.int().min(0).max(3),
  alternatePrize: z.int().min(0).max(3),
  resolution: z.string().trim().min(1).max(160),
  success: z.string().trim().min(1).max(160),
})
export const Campaign = z
  .strictObject({
    mode: z.enum(campaignIds),
    intro: z.string().trim().min(1).max(300),
    ending: z.string().trim().min(1).max(240),
    rounds: z.int().min(3).max(20),
    goal: z.int().min(4).max(40),
    budget: z.int().min(3).max(30),
    energy: z.int().min(1).max(6),
    actions: z.int().min(1).max(3),
    advanced: z.boolean().optional(),
    contracts: z.boolean(),
    director: z.boolean(),
    notes: z.string().max(400),
    terrain: z.array(z.int().min(0).max(5)).length(81),
    bases: z.array(cell).length(4),
    sites: z.array(cell).length(3),
    foes: z.array(cell).max(6),
    throne: cell,
    roster: z.array(sheetSchema).length(5),
    enemy: sheetSchema,
    boss: sheetSchema,
    scenes: z.array(scene).length(3),
    suspects: z.union([z.array(title).length(4), z.array(title).length(6)]),
  })
  .superRefine((c, ctx) => {
    const error = (message: string) => ctx.addIssue({ code: 'custom', message })
    const adventure = isAdventure(c.mode)
    const marks = [...c.bases, ...c.sites, ...(adventure ? [c.throne, ...c.foes] : [])]
    if (new Set(marks).size !== marks.length || marks.some((i) => c.terrain[i] !== 0))
      error('Placez chaque repère sur une plaine libre.')
    if (c.terrain.filter((n) => n === 5).length > 2) error('Deux vortex au maximum.')
    if (!adventure && !squads(c.roster, c.budget).length)
      error('Le budget doit permettre de recruter trois unités.')
    if (new Set(c.suspects.map((name) => name.toLowerCase())).size !== c.suspects.length)
      error('Donnez des noms distincts aux suspects.')
    const seen = new Set([c.bases[0]])
    for (const i of seen) for (const j of neighbours(i)) if (c.terrain[j] !== 1) seen.add(j)
    if (c.terrain.some((t, i) => t === 5 && !seen.has(i)))
      error('Placez les vortex dans la zone accessible.')
    if (marks.some((i) => !seen.has(i)) || seen.size < 24)
      error('Conservez un passage libre entre les repères et au moins 24 cases accessibles.')
  })
export type Campaign = z.infer<typeof Campaign>
export function neighbours(i: number) {
  return [i - 9, i - 1, i + 1, i + 9].filter((j) => j >= 0 && j < 81 && cellDistance(i, j) === 1)
}
export function cellDistance(i: number, j: number) {
  return Math.abs((i % 9) - (j % 9)) + Math.abs(Math.floor(i / 9) - Math.floor(j / 9))
}
export function squads(roster: Sheet[], budget: number) {
  const out: number[][] = []
  for (let i = 0; i < 3; i++)
    for (let j = i + 1; j < 4; j++)
      for (let k = j + 1; k < 5; k++)
        if (roster[i].cost + roster[j].cost + roster[k].cost <= budget) out.push([i, j, k])
  return out
}
export type Traits = {
  guard: boolean
  slow: boolean
  boost: boolean
  xp: number
  level: number
  items: number[]
  gear: number
  energy: number
  rank: number[]
}
export type Mission = {
  flags?: number[]
  alibis?: number[]
  checked?: number[]
  shielded?: number[]
  book: Campaign
  phase: 'draft' | 'orders' | 'act' | 'level' | 'director' | 'accuse' | 'end'
  selected: number
  left: number
  moved: boolean
  traits: Traits[]
  initiative: number[]
  order: number[]
  turn: number
  threat: number
  cleared: number[]
  tries: number[]
  clues: string[]
  culprit?: number
  weather: number
  contracts: number[]
  paths: number[]
  outcome?: 'lost' | 'won'
  reason?: string
  enemies?: import('./tableLayout').EnemyStep[]
  dice?: import('./tableLayout').PublicRoll[]
  rolled: string
  log: string[]
}
export const clues = ['Masque', 'Broche', 'Parfum'] as const
export function suspect(i: number, count = 6) {
  // Keep older four-person investigations consistent with their saved clues.
  if (count === 6) {
    // Six distinct three-bit patterns, omitting 000 and 111. Each value
    // fits three people. A pair of clues can narrow it to one or two.
    const pattern = i + 1
    return [
      pattern & 1 ? 'ivoire' : 'ébène',
      pattern & 2 ? 'soleil' : 'lune',
      pattern & 4 ? 'ambre' : 'iris',
    ]
  }
  return [
    i % 2 ? 'ivoire' : 'ébène',
    i < 2 ? 'lune' : 'soleil',
    ['iris', 'ambre', 'cèdre', 'rose'][i],
  ]
}
// Also used by bots and the casebook. This must depend only on public testimony.
export function plausible(c: Mission) {
  return c.book.suspects
    .map((_, i) => i)
    .filter(
      (i) =>
        !c.alibis?.includes(i) &&
        c.cleared.every(
          (k, j) =>
            !c.clues[j] || c.clues[j] === clues[k] + ' · ' + suspect(i, c.book.suspects.length)[k],
        ),
    )
}
export function sheet(book: Campaign, f: Figure) {
  return f.owner >= 0 ? book.roster[f.role] : f.role === 5 ? book.boss : book.enemy
}
