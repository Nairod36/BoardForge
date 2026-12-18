export * from './letters'
import type { Edition } from './collection'
export const parlorIds = [
  'tarot',
  'scopa',
  'battlecards',
  'quays',
  'lexicon',
  'visions',
  'alibis',
] as const
export type ParlorId = (typeof parlorIds)[number]
export const isParlor = (id: string): id is ParlorId => parlorIds.some((x) => x === id)
export const parlorGames: Record<ParlorId, Edition> = {
  tarot: {
    name: 'Tarot français',
    category: 'Cartes',
    max: 4,
    minutes: '10–25',
    accent: '#c6a6ff',
    summary: 'Remportez votre contrat face à la défense sur une donne de 78 cartes.',
    rules: [
      '18 cartes à quatre, 24 à trois, 36 en variante à deux. Passez ou surenchérissez. Si tous passent ou si le Petit est seul sans l’Excuse, on redistribue.',
      'Prise et garde prennent le chien puis écartent six cartes sans roi ni bout. Écartez un atout seulement si nécessaire. Sans ou contre donnent le chien au preneur ou à la défense. Fournissez, coupez puis surcoupez si possible. L’Excuse revient à son camp contre un demi-point sauf au dernier pli.',
      'Avec 0 à 3 bouts, visez 56, 51, 41 ou 36 points. Le contrat multiplie la base et le Petit au bout par 1, 2, 4 ou 6. Poignées à annoncer avant sa première carte à trois ou quatre. Le preneur gagne ou perd la part de chaque défenseur.',
    ],
  },
  scopa: {
    name: 'Scopa',
    category: 'Cartes',
    max: 2,
    minutes: '5–10',
    accent: '#ffbb60',
    summary: 'Ramassez les cartes du tapis et chassez le sept de deniers.',
    rules: [
      'Trois cartes par main. Jouez une carte sur une valeur égale en priorité, sinon sur une somme exacte. Sans prise, elle reste au centre. Les figures valent 8, 9 et 10.',
      'Vider la table vaut 1 point sauf à la dernière carte. La dernière prise reçoit le reste. À 11 points en fin de donne, le meilleur gagne. En cas d’égalité, continuez. À chaque donne, un point par majorité de cartes, de deniers (♦), pour le 7♦ et pour la meilleure primiera.',
      'Primiera : gardez votre meilleure carte de chaque couleur. Le 7 vaut 21, le 6 vaut 18, l’as vaut 16, puis 5 à 2 valent 15 à 12 et les figures 10. Il faut les quatre couleurs. Les égalités ne rapportent rien.',
    ],
  },
  battlecards: {
    name: 'Bataille',
    category: 'Cartes',
    max: 2,
    minutes: '5–30',
    accent: '#ff8869',
    summary: 'Retournez les cartes et remportez les 52 cartes du paquet.',
    rules: [
      'Chaque joueur reçoit 26 cartes face cachée. Un clic retourne les deux premières cartes. Le 2 est le plus faible, l’as le plus fort. Le gagnant glisse le pli mélangé sous sa pile.',
      'À égalité, rejouez avec une carte cachée puis une visible. S’il ne reste qu’une carte à l’un des joueurs, sautez la carte cachée. La bataille continue tant que les valeurs sont égales. Deux piles vides à égalité donnent un nul.',
      'Gagnez en récupérant toutes les cartes. Les couleurs ne départagent jamais deux valeurs égales.',
    ],
  },
  quays: {
    name: 'Monopole',
    category: 'Plateau',
    max: 4,
    minutes: '15–45',
    accent: '#5bd6bc',
    summary: 'Lancez deux dés et développez vos ports pour rester le dernier armateur solvable.',
    rules: [
      'Départ à 450 ◉. Le phare rapporte 20 par passage. Un double permet de rejouer. Trois doubles ou la douane envoient au fort. Payez 40 ou tentez un double, paiement imposé après trois échecs. Accoster normalement au fort coûte 100. Le courrier réserve des surprises.',
      'Achetez un port libre ou ouvrez les enchères par pas de 10. Les deux ports entre deux escales spéciales forment une paire. Réunissez-la pour doubler le loyer et bâtir uniformément jusqu’au niveau 4. Touchez le port pour construire. En faillite, vos titres vont au créancier.',
      'Touchez votre position pour retrouver les commandes de fin de tour après une construction. Une dette supérieure à votre trésorerie provoque la faillite.',
    ],
  },
  lexicon: {
    name: 'Scrab’Mots',
    category: 'Plateau',
    max: 4,
    minutes: '10–30',
    accent: '#9ecf65',
    summary: 'Croisez librement vos mots sur une grille de 11 × 11 cases.',
    rules: [
      'Sélectionnez la première case et le sens. Composez le mot entier, lettres déjà posées comprises. Touchez le mot pour effacer. Le premier mot passe par l’étoile, les suivants rejoignent le réseau. Les joueurs vérifient le vocabulaire entre eux.',
      'L2 et L3 multiplient la lettre, M2 et M3 le mot, à la première pose seulement. Les mots croisés comptent aussi. Les sept lettres rapportent 50 de plus. Échange possible avec au moins sept lettres en réserve. Fin après deux tours de table sans pose ou un chevalet vide après pioche. Déduisez les lettres restantes.',
      'Sélectionnez une touche du chevalet à gauche pour une nouvelle lettre. Les lettres déjà présentes sont aussi proposées à droite. La prévisualisation indique les points avant de confirmer.',
    ],
  },
  visions: {
    name: 'Dix Rêves',
    category: 'Cartes',
    max: 6,
    minutes: '10–25',
    accent: '#e6a5ed',
    summary: 'Faites deviner une illustration sans que tout le monde la trouve.',
    rules: [
      'Six cartes par personne. Le rêveur donne un indice libre ou proposé et pose une scène secrète. Les autres ajoutent chacun un leurre, deux à trois joueurs. Votez après mélange, sans choisir vos cartes.',
      'Si tous ou aucun trouvent, chaque autre joueur marque 2. Sinon, le rêveur et ceux qui trouvent marquent 3. Chaque leurre rapporte 1 par vote, maximum 3 par auteur. À deux, deux cartes neutres s’ajoutent et une bonne réponse rapporte 3 au votant et 1 au rêveur, sinon 2 au rêveur. Fin à 30 ou pioche insuffisante.',
      'Le rôle de rêveur passe au joueur suivant après chaque vote. La pioche complète les mains à six cartes.',
    ],
  },
  alibis: {
    name: 'Cluéo',
    category: 'Plateau',
    max: 6,
    minutes: '10–25',
    accent: '#8abefe',
    summary: 'Résolvez le dossier secret grâce aux cartes que les autres vous montrent.',
    rules: [
      'Un suspect, un lieu et un objet sont mis sous pli. Les autres cartes sont distribuées. Choisissez un lieu, puis interrogez sur un suspect et un objet. Le premier adversaire capable de réfuter montre une seule carte en privé. Votre carnet mémorise les cartes vues.',
      'Au lieu de visiter un lieu, accusez en sélectionnant trois éléments. Une erreur vous élimine des tours, mais vous continuez à réfuter. La bonne accusation ou le dernier enquêteur encore en lice gagne.',
      'Pour réfuter, choisissez à droite la carte à montrer. Les autres joueurs apprennent uniquement qui a répondu.',
    ],
  },
}
export type ParlorState = {
  phase: string
  note: string
  secret?: number[]
  clues?: number[]
  votes?: number[]
  clue?: string
  taker?: number
  contract?: number
  compensation?: number
  lastCapture?: number
  answer?: number
  notes?: number[][]
  eliminated?: number[]
  asker?: number
  extra?: number[]
  bonus?: number
  bidder?: number
  passes?: number[]
  offer?: number
  doubles?: number
  detained?: number[]
  insolvent?: number[]
  stake?: number[]
  duel?: boolean
  last?: string
}
export const ports = [
  'Phare',
  'Brume',
  'Corail',
  'Fort',
  'Sable',
  'Azur',
  'Courrier',
  'Algues',
  'Sel',
  'Douane',
  'Opale',
  'Dunes',
]
export const portPrice = [0, 60, 60, 0, 100, 100, 0, 140, 140, 0, 180, 180]
export function portRent(owners: number[], levels: number[], i: number) {
  const pair = i % 3 === 1 ? i + 1 : i - 1
  return (
    (portPrice[i] / 10) *
    (levels[i] ? [1, 5, 12, 25, 40][levels[i]] : owners[pair] === owners[i] ? 2 : 1)
  )
}
export const dreamClues = [
  'Le dernier refuge',
  'Un matin sans bruit',
  'Le temps suspendu',
  'Un secret de famille',
  'Le premier voyage',
  'Après la tempête',
  'Une drôle de rencontre',
  'La nuit des possibles',
]
export const scene = (i: number) =>
  [
    'Renard',
    'Clé',
    'Voilier',
    'Sablier',
    'Baleine',
    'Château',
    'Mélodie',
    'Ballon',
    'Hibou',
    'Porte',
  ][i % 10] +
  ' · ' +
  [
    'Lune',
    'Aurore',
    'Arc-en-ciel',
    'Comètes',
    'Braise',
    'Océan',
    'Voie lactée',
    'Rosée',
    'Givre',
    'Orage',
    'Désert',
  ][Math.floor(i / 10)]
export const dossier = (i: number) => [
  ['Iris', 'Sacha', 'Nora', 'Milo'][Math.floor(i / 16)],
  ['Serre', 'Quai', 'Atelier', 'Tour'][Math.floor(i / 4) % 4],
  ['Corde', 'Marteau', 'Dague', 'Poison'][i % 4],
]
export function parlorFace(id: string, c: number) {
  if (id === 'visions') return scene(c)
  if (id === 'battlecards')
    return (
      ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'V', 'D', 'R', 'A'][c % 13] +
      ['♠', '♥', '♣', '♦'][Math.floor(c / 13)]
    )
  if (id === 'alibis') return dossier(c).join(' · ')
  if (id === 'quays') return ports[c]
  if (id === 'lexicon') return String.fromCharCode(65 + c)
  const symbols = ['♠', '♥', '♣', '♦']
  if (id === 'tarot')
    return c === 77
      ? 'Excuse'
      : c >= 56
        ? 'Atout ' + (c - 55)
        : ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'V', 'C', 'D', 'R'][c % 14] +
          symbols[Math.floor(c / 14)]
  return ['A', '2', '3', '4', '5', '6', '7', 'V', 'C', 'R'][c % 10] + symbols[Math.floor(c / 10)]
}
