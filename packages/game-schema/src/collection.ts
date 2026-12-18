import { parlorGames, parlorIds, isParlor, parlorFace, type ParlorState } from './parlor'
export * from './parlor'
import { socialIds, socialGames, isSocialGame, partyCards, type SocialState } from './socialGames'
export * from './socialGames'
import type { Variant } from './variant'
import {
  galeFace,
  classics,
  classicIds,
  isClassic,
  standardFace,
  type ClassicState,
} from './classics'
export * from './classics'
import { campaignIds, campaigns, type Mission } from './campaign'
export * from './campaign'
export const communityEditions = [
  'tides',
  'masks',
  'elixir',
  'fireflies',
  'garden',
  'courier',
  'prism',
  'basalt',
  'armada',
] as const
export const isCommunityEdition = (id: string) => communityEditions.some((x) => x === id)
export const titles = [
  ...communityEditions,
  ...classicIds,
  ...campaignIds,
  ...socialIds,
  ...parlorIds,
] as const
export type Title = (typeof titles)[number]
export const teamNames = ['Azur', 'Corail', 'Or'] as const
export type Team = (typeof teamNames)[number]
export const supportsTeams = (id: Title, seats: number) =>
  (seats === 4 || seats === 6) &&
  seats <= collection[id].max &&
  !isParlor(id) &&
  !partyCards(id) &&
  !['hearts', 'oldmaid', 'gofish'].includes(id) &&
  collection[id].category !== 'JDR'
export function balancedTeams(teams: Team[], seats: number) {
  const sides = new Set(teams)
  return (
    (seats === 4 || seats === 6) &&
    teams.length === seats &&
    sides.size >= 2 &&
    [...sides].every((team) => teams.filter((t) => t === team).length === seats / sides.size)
  )
}
export function allied(m: Match, i: number, j: number) {
  return i === j || (!!m.teams?.[i] && m.teams[i] === m.teams[j])
}
export function teamWin(m: Match) {
  return !!m.teams && m.victors.length > 0 && m.victors.every((i) => allied(m, i, m.victors[0]))
}
export function totals(m: Match, players: { points: number }[]) {
  return players.map((_, i) => players.reduce((v, p, j) => v + (allied(m, i, j) ? p.points : 0), 0))
}
export type Edition = {
  name: string
  category: 'Cartes' | 'Plateau' | 'Wargame' | 'JDR'
  max: number
  minutes: string
  accent: string
  summary: string
  rules: string[]
}
export const collection: Record<Title, Edition> = {
  ...parlorGames,
  ...classics,
  ...campaigns,
  ...socialGames,
  tides: {
    name: 'Marées de jade',
    category: 'Cartes',
    max: 6,
    minutes: '10–20',
    accent: '#73e6d5',
    summary: 'Annoncez vos plis et surprenez vos rivaux avec un atout qui change à chaque marée.',
    rules: [
      'Trois manches de cinq plis. Regardez vos cartes et annoncez combien de plis vous pensez remporter.',
      'Jouez la famille demandée si vous en avez. Sinon, défaussez une autre carte ou coupez avec un atout. Le plus grand atout gagne, à défaut la plus forte carte de la famille demandée. Le gagnant ouvre le pli suivant.',
      'Chaque pli vaut 1 point. Une annonce exacte rapporte 5 points supplémentaires. Sinon, perdez 1 point par pli d’écart. L’atout change à chaque manche.',
    ],
  },
  masks: {
    name: 'Masques de minuit',
    category: 'Cartes',
    max: 6,
    minutes: '5–10',
    accent: '#ff9d99',
    summary: 'Sept enchères secrètes. Les offres identiques s’annulent, même les plus hautes.',
    rules: [
      'Chaque joueur dispose des mises 1 à 7, utilisables une fois. Une nouvelle relique est proposée à chaque tour. Les mises restent secrètes jusqu’à la dernière offre.',
      'La mise la plus haute sans doublon remporte tout le lot. Sans mise unique, le lot reste en jeu. Tout lot non attribué à la dernière enchère est perdu.',
      'Chaque relique vaut sa valeur. À chaque paire de la même famille, ajoutez 4 points. Gardez vos fortes mises pour les lots décisifs.',
    ],
  },
  elixir: {
    name: 'Alambics',
    category: 'Cartes',
    max: 6,
    minutes: '8–15',
    accent: '#7bedaf',
    summary: 'Poussez votre chance, distillez des essences et protégez vos mélanges des doublons.',
    rules: [
      'À votre tour, piochez autant de cartes que vous osez. Les six essences existent en valeurs 1 à 4. Un doublon de famille fait exploser le mélange et termine le tour sans gain.',
      'Distillez pour encaisser la somme des cartes. Quatre essences différentes ou plus valent 5 points de bonus. Un antidote, disponible deux fois par partie, neutralise le prochain doublon de ce tour.',
      'Dès que quelqu’un atteint 30 points, terminez la manche. Le meilleur total gagne. La pioche se renouvelle quand elle est épuisée.',
    ],
  },
  fireflies: {
    name: 'La ronde des lucioles',
    category: 'Cartes',
    max: 6,
    minutes: '8–15',
    accent: '#facc64',
    summary:
      'Gardez une carte et passez votre main. Composez des constellations avant vos voisins.',
    rules: [
      'Trois manches de cinq choix. Choisissez une carte en secret. Quand tout le monde a choisi, les collections se dévoilent et les mains passent au voisin. Le sens change à chaque manche.',
      'Une paire de lunes rapporte 6 points et un trio d’étoiles en vaut 12. Les fleurs valent ensemble 1, 3, 6, 10 ou 15 points selon leur nombre. Chaque lanterne vaut 2 points. Si vous en avez le plus, sans égalité, ajoutez 3 points.',
      'Les collections sont d’abord comptées puis remises à zéro en fin de manche. Surveillez les besoins des autres avant de passer vos cartes.',
    ],
  },
  garden: {
    name: 'Jardins suspendus',
    category: 'Plateau',
    max: 4,
    minutes: '12–20',
    accent: '#f7a2cd',
    summary: 'Assemblez un jardin en commun. Rivalisez pour les terrasses et complétez des allées.',
    rules: [
      'Choisissez un paysage du marché, puis posez-le sur une case libre. Le marché se renouvelle après chaque pose.',
      'Gagnez 1 point, plus 2 par paysage identique adjacent, même adverse. Une terrasse dorée double ce gain. Chaque ligne ou colonne terminée rapporte encore 3 points. Les diagonales ne comptent pas.',
      'Le plateau rempli, chaque plus grand groupe continu d’une même famille rapporte 2 points à la personne qui y possède la majorité absolue. Les groupes isolés ne comptent pas.',
    ],
  },
  courier: {
    name: 'Poste céleste',
    category: 'Plateau',
    max: 4,
    minutes: '10–20',
    accent: '#ffc278',
    summary:
      'Pilotez votre ballon de port en port. Exploitez le vent pour livrer avant les autres.',
    rules: [
      'Cliquez sur une destination en ligne droite. Chaque trajet va de 1 à 2 cases, jusqu’à 4 dans le sens du vent. Les nuages gris bloquent les trajets. Les ballons peuvent se croiser, sans finir sur la même case.',
      'Arrêtez-vous sur un colis pour le charger, puis sur le port de la même couleur pour le livrer. Une seule cargaison à bord. Une livraison vaut 5 points et fait apparaître un nouveau colis.',
      'Une étoile donne un souffle pour franchir une case supplémentaire, y compris au-dessus des nuages. Le vent tourne chaque manche. Fin de partie après la manche des 15 points ou la 18ᵉ.',
    ],
  },
  prism: {
    name: 'Prisme',
    category: 'Plateau',
    max: 4,
    minutes: '5–12',
    accent: '#f7a8ff',
    summary: 'Alignez quatre cristaux. Déplacez la base des colonnes pour renverser le plateau.',
    rules: [
      'Déposez un cristal en bas d’une colonne. Formez une ligne de quatre, horizontale, verticale ou diagonale.',
      'Deux fois par partie, vous pouvez retirer un de vos cristaux placé tout en bas. Le reste de la colonne descend. Vous pouvez aussi offrir une ligne à un adversaire.',
      'La première ligne gagne. Si plusieurs joueurs y parviennent en même temps, priorité à la personne qui vient de jouer, sinon victoire partagée. Si le plateau est plein sans ligne, la partie est nulle.',
    ],
  },
  basalt: {
    name: 'Gardiens de basalte',
    category: 'Wargame',
    max: 4,
    minutes: '15–30',
    accent: '#ffa761',
    summary:
      'Commandez trois golems aux talents différents et défendez les sanctuaires de la montagne.',
    rules: [
      'Deux activations par tour. Chaque golem agit une fois. Sélectionnez une figurine puis une case. Le Colosse résiste mieux, le Coureur avance jusqu’à trois cases et le Sage soigne ses alliés voisins.',
      'Un déplacement suit les cases libres sans diagonale. Une impulsion au contact retire 2 cœurs à un golem adverse. Le couvert des bois réduit la perte de 1. Un golem épuisé revient près de sa base à votre prochain tour.',
      'Sur un sanctuaire, dépensez une activation et une charge pour marquer 1 point et récupérer 1 cœur. Deux charges par joueur. Vous pouvez ensuite perdre la case avant le décompte.',
      'À la fin de chaque manche, chaque sanctuaire occupé vaut 2 points. Repousser un golem à sa base vaut 1 point. Le premier à 12 après la manche, ou le mieux classé après 10 manches, l’emporte.',
    ],
  },
  armada: {
    name: 'Armadas d’éther',
    category: 'Wargame',
    max: 4,
    minutes: '15–30',
    accent: '#7ccfff',
    summary: 'Escortez les cristaux à bord de vaisseaux volants et détournez les courants du ciel.',
    rules: [
      'Deux vaisseaux par flotte, une action par vaisseau à chaque tour. Le Sillage se déplace de trois cases, la Nef de deux. Le vent offre une case supplémentaire en ligne droite. Les navires survolent la tempête mais ne peuvent s’y arrêter.',
      'Sur un cristal libre, le navire le charge. Rejoignez votre port pour gagner 5 points. Un navire chargé perd une case de portée. Une onde à deux cases ou moins repousse un rival, lui fait lâcher son cristal et lui retire 1 cœur.',
      'Deux fois par partie, tournez le vent avant de partir. Le changement profite aussi aux flottes suivantes. Transmettez un cristal à un allié à deux cases ou moins pour accélérer une livraison.',
      'La Nef peut réparer son propre équipage. Un navire sans cœurs repart du port au prochain tour. Une livraison fait réapparaître un cristal. Meilleur score après la manche des 10 points ou après 12 manches.',
    ],
  },
}
export type Move = {
  port?: number
  caseId?: number
  word?: string
  label: string
  amount?: number
  detail?: string
  card?: number
  cell?: number
  from?: number
  slot?: number
  kind?: 'push' | 'heal' | 'drop' | 'remove'
}
export type Figure = {
  owner: number
  role: number
  cell: number
  hp: number
  max: number
  spent: boolean
  cargo: number
}
export type Match = {
  id: Title
  teams?: Team[]
  variant?: Variant
  rulePoints?: number[]
  parlor?: ParlorState
  classic?: ClassicState
  social?: SocialState
  mission?: Mission
  stakes?: {
    phase: 'wager' | 'draw' | 'bet' | 'settled'
    opening: number[]
    paid: number[]
    folded: boolean[]
    queue: number[]
    raises: number
    ceiling: number
    net?: number[]
  }
  round: number
  limit: number
  step: number
  lead: number
  hands: number[][]
  deck: number[]
  sealed: number[]
  stock: number
  handSizes: number[]
  choices: Move[]
  table: number[]
  history: number[]
  bids: number[]
  tricks: number[]
  sets: number[][]
  tokens: number[]
  guard: boolean
  lastCell?: number
  width: number
  tiles: number[]
  owners: number[]
  figures: Figure[]
  wind: number
  market: number[]
  winning: number[]
  victors: number[]
}
export const symbols = ['Vague', 'Corail', 'Perle', 'Lotus']
export const essences = ['Menthe', 'Ambre', 'Iris', 'Rosée', 'Braise', 'Givre']
export const flora = ['Cascade', 'Verger', 'Roseraie', 'Temple']
export const insects = ['Lune', 'Étoile', 'Fleur', 'Lanterne']
export const treasures = ['Couronne', 'Sceau', 'Masque']
export const routes = ['Azur', 'Safran', 'Rose', 'Jade']
export const winds = ['Est', 'Sud', 'Ouest', 'Nord']
export const units = {
  basalt: ['Colosse', 'Coureur', 'Sage'],
  armada: ['Nef', 'Sillage'],
  courier: ['Ballon'],
}
export const homeCell = (i: number, w: number) => [0, w * w - 1, w - 1, w * (w - 1)][i]
export const address = (i: number, w: number) =>
  String.fromCharCode(65 + (i % w)) + (1 + Math.floor(i / w))
export const face = (id: Title, c: number, variant?: Variant) => {
  if (isParlor(id)) return parlorFace(id, c)
  if (id === 'gale' && variant) return galeFace(c, variant).label
  if (isClassic(id) || isSocialGame(id)) return standardFace(id, c)
  if (id === 'fireflies') return insects[c]
  if (id === 'garden') return flora[c]
  const family = id === 'tides' ? symbols : id === 'masks' ? treasures : essences
  return family[Math.floor(c / 10)] + ' ' + (c % 10)
}

// Local felt coordinates, shared by seated players and spectators. A preview
// intentionally carries no hand index, card value, bid or upcoming move.
export type Lift = {
  kind: 'card' | 'deck' | 'unit' | 'tile' | 'jewel'
  source?: number
  x: number
  z: number
}
export type MotionOnTable = {
  grip?: { id: string; position: [number, number, number] }
  table: number
  revision: number
  seat: number
  lift: Lift | null
}
export type TableSurface = { match: Match; revision: number; active: number; colors: string[] }
