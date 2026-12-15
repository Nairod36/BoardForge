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
      'Choisissez trois unités dans votre budget. Activez-en une à la fois en alternant avec vos adversaires. Chaque figurine peut se déplacer une fois puis agir, ou agir sur place.',
      'Les ruines bloquent le passage et la vue. Les bois coûtent deux pas et protègent. Chaque succès au dé inflige une blessure sauf si la sauvegarde adverse réussit. En dessous de la moitié des PV, une unité lance un dé de moins.',
      'À la fin d’une manche, additionnez le contrôle des unités sur chaque bastion et ses quatre cases voisines. Une majorité stricte sur chaque rival vaut 2 points, plus 1 sur le bastion couronné. Une mise hors jeu vaut 1 point.',
      'La garde renforce sauvegarde et contrôle. Le commandement permet un élan ou un ralliement. Les unités vaincues reviennent à la manche suivante. Atteignez le seuil de victoire ou dominez au décompte final.',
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
      'Choisissez trois machines dans votre budget. Chaque activation permet un déplacement et une action. Les escadrons alternent jusqu’à ce que toutes les unités aient joué.',
      'Les cristaux sont ramassés en terminant un déplacement dessus. Un porteur perd un pas. Rejoignez votre porte ou une case adjacente pour marquer 4 points. Un allié proche peut prendre le relais.',
      'Les deux vortex violets sont reliés. À chaque manche la tempête change de ligne et blesse les unités exposées. Les bois protègent. Les ruines coupent la vue.',
      'Un tir réussi fait lâcher le noyau. Chaque réussite non sauvegardée retire un PV. Les unités reviennent à leur porte à la prochaine manche. Chaque élimination vaut 1 point. Le score départage les flottes à la limite de manches.',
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
      'Victoire collective. Chacun choisit une classe, puis le groupe agit dans l’ordre d’initiative. Les actions se renouvellent à chaque tour. Explorez, assistez un allié, lancez un sort ou reposez-vous.',
      'Approchez des trois sceaux dorés pour choisir une voie. Lancez un d20 et ajoutez le talent indiqué. Un avantage conserve le meilleur des deux dés. Un échec augmente la menace et facilite la prochaine tentative.',
      'Les gardiens agissent après les héros. Soignez les alliés à terre ou aidez-les à se relever. Les rencontres donnent du butin et de l’expérience. Équipez vos trouvailles et développez vos talents.',
      'Le dernier sceau réveille le gardien. Battez-le avant que la menace ou la limite de manches soit atteinte. Si tous les héros tombent, la forêt est perdue.',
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
      'Enquête coopérative. Choisissez vos rôles. Approchez un témoin doré puis choisissez comment l’interroger. Le d20 et votre talent doivent atteindre le seuil.',
      'Le coupable varie à chaque partie. Un témoignage révèle un détail de sa tenue. Comparez les indices avec les suspects du dossier. Un même détail peut correspondre à plusieurs personnes.',
      'Évitez les spectres. Leur contact augmente le soupçon. Vous pouvez les apaiser ou dépenser votre énergie pour détourner l’attention. Les échecs rendent les témoins plus accessibles mais font monter le soupçon.',
      'Après deux témoignages, rejoignez la scène au centre pour accuser. Vous pouvez chercher le dernier indice pour plus de certitude. Une erreur, une équipe à terre ou un soupçon maximal fait perdre tout le groupe.',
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
