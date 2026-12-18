import { isCampaign } from './campaign'
import { specialCard, chessPiece, comboSchema, patternsSchema } from './mechanics'
export const goSizes = [5, 7, 9, 13, 19]
export const pokerNames = [
  'Hauteur',
  'Paire',
  'Deux paires',
  'Brelan',
  'Suite',
  'Couleur',
  'Full',
  'Carré',
  'Quinte flush',
]
import { z } from 'zod'
import type { Title } from './collection'

type Field = {
  label: string
  min: number
  max: number
  initial: number
  options?: string[]
  step?: number
}
const num = (label: string, initial: number, min: number, max: number, step = 1): Field => ({
  label,
  initial,
  min,
  max,
  step,
})
const choice = (label: string, initial: number, ...options: string[]): Field => ({
  label,
  initial,
  min: 0,
  max: options.length - 1,
  options,
})
const flag = (label: string, initial = 1) => choice(label, initial, 'Non', 'Oui')
const rounds = (n: number) => num('Manches', n, 1, 30)
const hand = (n: number, max: number) => num('Cartes par main', n, 2, max)
const target = (n: number) => num('Objectif de points', n, 1, 100)
const repeat = num('Répétitions avant la nulle', 3, 2, 6)
const campaign = {
  bonus: num('Points par contrat', 2, 0, 10),
  cover: num('Bonus de couvert', 1, 0, 3),
}
const adventure = {
  heal: num('Points de vie au repos', 3, 1, 12),
  potion: num('Soin du remède', 5, 1, 20),
}
export const knobs: Record<Title | 'duel', Record<string, Field>> = {
  tarot: {},
  scopa: {},
  battlecards: {},
  quays: {},
  lexicon: {},
  visions: {},
  alibis: {},
  gale: {
    burden: num('Cartes par rafale', 2, 1, 12),
    multiplier: num('Multiplicateur du renvoi', 1, 1, 4),
    flip: flag('Inverser le sens au renvoi'),
    matching: choice('Condition de pose', 0, 'Couleur ou symbole', 'Couleur', 'Symbole', 'Libre'),
    hand: hand(6, 10),
    reflect: choice('Abri sous une rafale', 1, 'Annuler et rejouer', 'Renvoyer le cumul'),
    stack: flag('Cumuler les +2'),
    counter: num('Cartes de pénalité au contre', 2, 0, 8),
    extra: flag('Éclair fait rejouer'),
    barrier: flag('Barrage saute une place'),
    reverse: flag('Demi-tour inverse le sens'),
  },
  eight: {
    hand: hand(7, 8),
    draw: num('Cartes à piocher sur un 2', 2, 0, 8),
    reverse: flag('As inverse le sens'),
    barrier: flag('Valet saute une place'),
    jokers: flag('Inclure les jokers'),
  },
  aurora: {
    hand: hand(7, 8),
    draw: num('Cartes à piocher sur un double', 1, 0, 6),
    eclipse: flag('Éclipse sur somme complémentaire'),
    jokers: flag('Inclure les comètes'),
  },
  president: {
    group: num('Taille maximale des groupes', 4, 1, 4),
    jokers: flag('Inclure les jokers'),
  },
  pyramid: { rows: num('Rangées de cartes', 5, 3, 5) },
  palm: { rounds: num('Tours de table', 4, 2, 8) },
  thirteen: { rounds: rounds(3), hand: hand(5, 8) },
  atolls: {
    pearls: num('Perles sur le plateau', 6, 0, 12),
    bridge: num('Bonus de jonction', 4, 1, 8),
  },
  poker: {
    buyIn: num('Jetons fictifs au départ (0 pour jouer au score)', 0, 0, 1000, 10),
    rounds: rounds(3),
    changes: num('Échanges par joueur', 3, 0, 3),
    reward: num('Points du gagnant', 1, 1, 10),
  },
  blackjack: {
    buyIn: num('Jetons fictifs au départ (0 pour jouer au score)', 0, 0, 1000, 10),
    rounds: rounds(5),
    dealer: num('Seuil de la banque', 17, 12, 20),
    natural: num('Points du blackjack', 3, 1, 10),
    reward: num('Points de victoire', 2, 1, 10),
  },
  rummy: { turns: num('Tour limite', 60, 1, 200), meld: num('Cartes combinées requises', 7, 3, 7) },
  battle: {
    jokers: flag('Inclure les jokers'),
    duels: flag('Bataille en cas d’égalité'),
    hidden: flag('Engager une carte cachée'),
  },
  tides: {
    hand: hand(5, 6),
    rounds: rounds(3),
    exact: num('Prime de prédiction exacte', 5, 0, 20),
    follow: flag('Fournir la famille'),
  },
  masks: { pair: num('Prime de paire', 4, 0, 15), unique: flag('Annulation des mises égales') },
  fireflies: {
    hand: hand(5, 6),
    rounds: rounds(3),
    pair: num('Paire de lunes', 6, 0, 20),
    triple: num('Trio d’étoiles', 12, 0, 30),
    light: num('Valeur des lanternes', 2, 0, 10),
    majority: num('Majorité de lanternes', 3, 0, 20),
  },
  elixir: {
    target: target(30),
    tokens: num('Antidotes', 2, 0, 10),
    bonus: num('Prime de quatre essences', 5, 0, 16),
  },
  hearts: { rounds: num('Manches', 4, 1, 6), exchange: flag('Passer trois cartes') },
  oldmaid: { first: flag('Victoire dès la première main vide', 0) },
  gofish: { hand: num('Cartes par joueur', 5, 5, 7) },
  mills: { fly: flag('Saut avec trois pions') },
  kalah: { seeds: num('Graines par creux', 4, 3, 6), replay: flag('Rejouer au grenier') },
  boxes: { side: num('Carrés par côté', 4, 3, 5) },
  chess: {
    repeat,
    castle: flag('Autoriser le roque'),
    ep: flag('Prise en passant'),
    quiet: num('Demi-coups sans prise ni pion', 100, 4, 200),
  },
  draughts: {
    repeat,
    forced: flag('Prise obligatoire'),
    chain: flag('Rafles multiples'),
    quiet: num('Demi-coups sans progression', 80, 4, 200),
  },
  go: {
    size: choice('Dimensions', 2, ...goSizes.map((n) => n + ' × ' + n)),
    scoring: choice('Décompte', 0, 'Surface', 'Territoire et captures', 'Pierres seules'),
    capture: choice(
      'Capture',
      0,
      'Retirer le groupe',
      'Interdire la prise',
      'Première prise gagnante',
    ),
    komi: num('Komi des blancs', 6.5, 0, 20, 0.5),
    passes: num('Passes consécutives pour compter', 2, 1, 4),
  },
  four: { line: num('Jetons à aligner', 4, 3, 6), diagonal: flag('Diagonales autorisées') },
  noughts: { line: num('Symboles à aligner', 3, 2, 3), diagonal: flag('Diagonales autorisées') },
  reversi: {
    target: num('Disques pour gagner avant la fin · 0 pour désactiver', 0, 0, 64),
    corners: num('Bonus par coin', 0, 0, 10),
  },
  garden: {
    neighbor: num('Points de voisinage', 2, 0, 12),
    row: num('Bonus de ligne', 3, 0, 12),
    terrace: num('Multiplicateur de terrasse', 2, 1, 5),
    majority: num('Bonus de majorité', 2, 0, 12),
  },
  prism: { line: num('Cristaux à aligner', 4, 3, 6), tokens: num('Retraits par joueur', 2, 0, 8) },
  courier: {
    target: target(15),
    rounds: rounds(18),
    delivery: num('Valeur du colis', 5, 1, 20),
    tokens: num('Souffles initiaux', 2, 0, 10),
  },
  basalt: {
    tokens: num('Charges de sanctuaire', 2, 0, 6),
    target: target(12),
    rounds: rounds(10),
    heal: num('Soin du sage', 2, 1, 6),
    shrine: num('Points par sanctuaire', 2, 1, 10),
    power: num('Dégâts hors forêt', 2, 1, 6),
    speed: num('Déplacement du coureur', 3, 1, 5),
  },
  armada: {
    tokens: num('Changements de vent', 2, 0, 6),
    target: target(10),
    rounds: rounds(12),
    delivery: num('Valeur du cristal', 5, 1, 20),
    reach: num('Portée de l’onde', 2, 1, 5),
    power: num('Dégâts de l’onde', 1, 1, 4),
  },
  citadels: { ...campaign, site: num('Points par bastion', 2, 1, 8) },
  rift: { ...campaign },
  briar: adventure,
  masque: adventure,
  duel: {
    life: num('Points de vie', 20, 5, 30),
    shield: num('Bouclier initial', 6, 0, 12),
    recharges: num('Recharges', 2, 0, 3),
    ace: num('Force des as', 11, 1, 12),
    face: num('Force des figures', 10, 2, 12),
  },
}
export const events = {
  action: 'Chaque action',
  card: 'Carte jouée',
  drop: 'Pose sur la grille',
  move: 'Déplacement',
  push: 'Attaque ou prise',
  heal: 'Soin',
  gain: 'Gain de points',
  round: 'Nouvelle manche',
  draw: 'Pioche',
  pass: 'Passe',
  last: 'Dernière carte en main',
  strike: 'Attaque',
  guard: 'Recharge du bouclier',
}
export const goals = {
  points: 'Ajouter des points',
  lose: 'Retirer des points',
  win: 'Gagner la partie',
  draw: 'Faire piocher',
  again: 'Rejouer',
  reverse: 'Inverser le sens',
}
export const audiences = {
  actor: 'Joueur actif',
  next: 'Joueur suivant',
  allies: 'Tout son camp',
  rivals: 'Adversaires',
}
const eventKeys = Object.keys(events) as [keyof typeof events, ...(keyof typeof events)[]]
const goalKeys = Object.keys(goals) as [keyof typeof goals, ...(keyof typeof goals)[]]
const audienceKeys = Object.keys(audiences) as [
  keyof typeof audiences,
  ...(keyof typeof audiences)[],
]
export const ExtraRule = z.strictObject({
  event: z.enum(eventKeys),
  effect: z.enum(goalKeys),
  target: z.enum(audienceKeys),
  amount: z.int().min(1).max(50),
  every: z.int().min(1).max(100),
  minPoints: z.int().min(0).max(999),
  cell: z.int().min(-1).max(360),
  card: z.int().min(-1).max(67),
})
export type ExtraRule = z.infer<typeof ExtraRule>
export const Variant = z.strictObject({
  movement: z
    .array(z.strictObject({ role: z.int().min(0).max(4), pattern: patternsSchema }))
    .max(5)
    .refine((x) => new Set(x.map((t) => t.role)).size === x.length)
    .optional(),
  specials: z
    .array(specialCard)
    .max(10)
    .refine((a) => new Set(a.map((x) => x.slot)).size === a.length)
    .optional(),
  piece: chessPiece.optional(),
  combos: z.array(comboSchema).max(12).optional(),
  ranking: z
    .array(z.int().min(0).max(8))
    .length(9)
    .refine((a) => new Set(a).size === 9)
    .optional(),
  values: z.record(z.string().regex(/^[a-zA-Z]{1,18}$/), z.number().finite()),
  rules: z.array(ExtraRule).max(16),
  guide: z.string().max(1800),
})
export type Variant = z.infer<typeof Variant>
export const initialRule: ExtraRule = {
  event: 'action',
  effect: 'points',
  target: 'actor',
  amount: 1,
  every: 1,
  minPoints: 0,
  cell: -1,
  card: -1,
}
export const value = (m: { variant?: Variant }, key: string, fallback: number) =>
  m.variant?.values[key] ?? fallback
export function enabledEvents(id: Title | 'duel') {
  const res: (keyof typeof events)[] = ['action', 'gain']
  if (id === 'duel') return ['action', 'strike', 'guard'] as (keyof typeof events)[]
  if (['gale', 'eight', 'aurora', 'president', 'tides', 'thirteen', 'rummy'].includes(id))
    res.push('card')
  if (['gale', 'eight', 'aurora', 'president'].includes(id)) res.push('last')
  if (['gale', 'eight', 'aurora', 'elixir', 'rummy', 'blackjack'].includes(id)) res.push('draw')
  if (['gale', 'eight', 'aurora', 'president', 'go'].includes(id)) res.push('pass')
  if (
    ['four', 'noughts', 'mills', 'boxes', 'go', 'reversi', 'prism', 'atolls', 'garden'].includes(id)
  )
    res.push('drop')
  if (
    [
      'mills',
      'chess',
      'draughts',
      'armada',
      'basalt',
      'courier',
      'briar',
      'masque',
      'citadels',
      'rift',
    ].includes(id)
  )
    res.push('move')
  if (['chess', 'draughts', 'basalt', 'armada', 'briar', 'masque', 'citadels', 'rift'].includes(id))
    res.push('push')
  if (['basalt', 'armada', 'briar', 'masque', 'citadels', 'rift'].includes(id)) res.push('heal')
  if (
    [
      'hearts',
      'tides',
      'thirteen',
      'palm',
      'pyramid',
      'masks',
      'fireflies',
      'blackjack',
      'poker',
      'rummy',
      'elixir',
      'battle',
      'armada',
      'courier',
      'basalt',
      'briar',
      'masque',
      'citadels',
      'rift',
    ].includes(id)
  )
    res.push('round')
  return res
}
export function enabledEffects(id: Title | 'duel') {
  const res: (keyof typeof goals)[] = ['points', 'lose', 'win']
  if (['gale', 'eight', 'aurora'].includes(id)) res.push('draw', 'again', 'reverse')
  return res
}
export const cellCount = (id: Title | 'duel') =>
  id === 'boxes'
    ? 121
    : id === 'mills'
      ? 49
      : id === 'four'
        ? 42
        : id === 'noughts'
          ? 9
          : id === 'garden' || id === 'atolls'
            ? 36
            : ['prism', 'armada', 'basalt', 'courier'].includes(id)
              ? 49
              : ['chess', 'draughts', 'reversi'].includes(id)
                ? 64
                : 81
export function cardIds(id: Title | 'duel') {
  const count =
    id === 'gale' ? 68 : id === 'tides' ? 40 : id === 'rummy' || id === 'thirteen' ? 52 : 54
  return Array.from({ length: count }, (_, i) => i).filter((c) => id !== 'tides' || c % 10 > 0)
}
export function validVariant(id: Title | 'duel', v: Variant) {
  return (
    (!v.values.buyIn || !v.rules.length) &&
    (!v.movement ||
      v.movement.every(
        (x) =>
          x.role <
          ((
            {
              basalt: 3,
              armada: 2,
              courier: 1,
              briar: 5,
              masque: 5,
              citadels: 5,
              rift: 5,
            } as Record<string, number>
          )[id] ?? 0),
      )) &&
    (!v.specials || id === 'gale') &&
    (!v.piece || id === 'chess') &&
    ((!v.combos && !v.ranking) || id === 'poker') &&
    Object.entries(v.values).every(([key, val]) => {
      const f = knobs[id][key]
      return !!f && val >= f.min && val <= f.max && Number.isInteger(val / (f.step ?? 1))
    }) &&
    v.rules.every(
      (r) =>
        enabledEvents(id).includes(r.event) &&
        enabledEffects(id).includes(r.effect) &&
        (!['win', 'reverse', 'again'].includes(r.effect) || r.target === 'actor') &&
        (r.card === -1 || (r.event === 'card' && cardIds(id).includes(r.card))) &&
        (r.cell === -1 ||
          (['drop', 'move', 'push', 'heal'].includes(r.event) &&
            r.cell < (id === 'go' ? goSizes[v.values.size ?? 2] ** 2 : cellCount(id)))),
    )
  )
}
export function describeRule(r: ExtraRule) {
  return [
    events[r.event],
    r.cell >= 0 ? 'case ' + (r.cell + 1) : '',
    r.card >= 0 ? 'carte ' + (r.card + 1) : '',
    r.every > 1 ? 'tous les ' + r.every + ' déclenchements' : '',
    r.minPoints ? 'dès ' + r.minPoints + ' pts' : '',
    goals[r.effect] + (['points', 'lose', 'draw'].includes(r.effect) ? ' × ' + r.amount : ''),
    ['again', 'reverse', 'win'].includes(r.effect) ? '' : audiences[r.target],
  ]
    .filter(Boolean)
    .join(' · ')
}

export function mechanicOptions(d: { settings: { edition?: Title; duel?: boolean } }) {
  const id = d.settings.edition,
    free = !id && !d.settings.duel
  const draw = free || ['gale', 'eight', 'aurora'].includes(id ?? '')
  const area = free || isCampaign(id) || id === 'armada' || id === 'basalt'
  const active = enabledEvents(id ?? 'duel')
  const events = ['action', 'end', 'learn', 'skill', 'dialogue']
  if (['citadels', 'rift', 'basalt', 'armada'].includes(id ?? '')) events.push('reply')
  if (free) events.push('move', 'pulse', 'play', 'draw', 'claim', 'phase', 'roll', 'reply')
  if (id) {
    for (const e of active) events.push(e === 'push' ? 'pulse' : e === 'card' ? 'play' : e)
    if (id === 'gale') events.push('reply')
  } else if (!free) events.push('pulse')
  const effects = ['score', 'gain', 'counter', 'xp', 'win', 'defeat']
  if (draw) effects.push('draw', 'reverse')
  if (!id) effects.push('heal')
  const stats = ['turn', 'points', 'xp', 'gold', 'counter']
  if (free) stats.push('units', 'phase', 'roll', 'cell')
  if (!id) stats.push('health', 'enemyHealth')
  if (id === 'gale') stats.push('debt')
  if (id && active.some((e) => ['move', 'drop', 'push', 'heal'].includes(e))) stats.push('cell')
  if (area && !free) stats.push('units')
  if (free || active.includes('card')) stats.push('cards')
  return { events, effects, stats, area, draw, free }
}
