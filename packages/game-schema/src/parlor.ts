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
    summary: 'Prenez le chien et défiez la défense sur une donne de 78 cartes.',
    rules: [
      '18 cartes à quatre, 24 à trois ou 36 dans la variante à deux. Enchère unique par joueur. Si tout le monde passe, le premier prend. Prise et garde incorporent le chien de six cartes. Sans et contre attribuent le chien au preneur ou à la défense sans le montrer.',
      'Écartez six cartes sans roi ni bout. Ne mettez des atouts que si nécessaire. Fournissez la couleur, sinon coupez et surcoupez si possible. L’Excuse reste à son camp contre un demi-point, sauf au dernier pli.',
      'Avec 0, 1, 2 ou 3 bouts (1, 21, Excuse), il faut 56, 51, 41 ou 36 points. Roi et bout valent 4,5, dame 3,5, cavalier 2,5, valet 1,5 et les autres 0,5. Score simplifié sans primes, 25 plus l’écart multiplié selon le contrat (×1, 2, 4 ou 6).',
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
      'Vider la table vaut 1 point sauf à la dernière carte. La dernière prise reçoit le reste. Sur cette donne, un point par majorité de cartes, de deniers (♦), pour le 7♦ et pour la meilleure primiera.',
      'Primiera : gardez votre meilleure carte de chaque couleur. Le 7 vaut 21, le 6 vaut 18, l’as vaut 16, puis 5 à 2 valent 15 à 12 et les figures 10. Il faut les quatre couleurs. Les égalités ne rapportent rien.',
    ],
  },
  battlecards: {
    name: 'Battle Card Game',
    category: 'Cartes',
    max: 2,
    minutes: '5–10',
    accent: '#ff8869',
    summary: 'Préparez votre riposte et brisez le noyau de la forge adverse.',
    rules: [
      'Chaque forge dispose de 18 PV. Choisissez une rune face cachée par manche. Les deux effets se résolvent ensemble, puis vous piochez une rune.',
      'Les PV restants déterminent le vainqueur. En cas d’égalité, les deux forges partagent la victoire.',
      'La lame inflige 5, la garde bloque 6 et riposte pour 2, le rayon inflige 3 en ignorant la garde et la source soigne 4. La charge ajoute 4 à votre prochaine attaque. Après 15 manches ou à zéro PV, le plus de PV gagne.',
    ],
  },
  quays: {
    name: 'Monopole',
    category: 'Plateau',
    max: 4,
    minutes: '10–15',
    accent: '#5bd6bc',
    summary: 'Naviguez entre les îles et bâtissez un réseau de comptoirs.',
    rules: [
      'En huit marées, maximisez votre fortune. À chaque tour choisissez un trajet de 1 à 3 escales. Franchir le phare rapporte 5 pièces. Départ avec 12 pièces.',
      'Chaque joueur commence au phare. Le trajet indique directement le solde de votre déplacement.',
      'Un terrain libre coûte 4 et vaut 3 à la fin. Chez un rival, payez 2 par niveau. Chez vous, investissez 3 pour ajouter un niveau (maximum 3). Chaque niveau vaut 3 à la fin. Sans argent, vous pouvez toujours accoster.',
    ],
  },
  lexicon: {
    name: 'Scrab’Mots',
    category: 'Plateau',
    max: 4,
    minutes: '5–10',
    accent: '#9ecf65',
    summary: 'Tissez une chaîne de mots à partir de la dernière lettre.',
    rules: [
      'Choisissez un mot inédit du lexique qui commence par la dernière lettre du précédent. Sa longueur rapporte autant de points. Chaque lettre du tirage utilisée une fois rapporte 2 points de plus.',
      'Choisissez parmi les mots proposés. Le nombre à droite indique les points obtenus.',
      'Un tirage de trois lettres est commun à toute la manche. Sans suite possible, la chaîne reprend librement. Le meilleur score au bout de six manches gagne.',
    ],
  },
  visions: {
    name: 'Dix Rêves',
    category: 'Cartes',
    max: 6,
    minutes: '5–15',
    accent: '#e6a5ed',
    summary: 'Associez un indice poétique à une scène et déjouez les mirages.',
    rules: [
      'À tour de rôle, choisissez un indice puis une scène secrète. Chacun propose une autre scène. Un mirage supplémentaire vient de la pioche. Les autres joueurs votent sans pouvoir choisir leur propre scène.',
      'Chaque scène est une paire de symboles. Vous pouvez consulter votre main avant de choisir l’indice.',
      'Chaque bonne réponse vaut 2 points au votant et 1 au rêveur. Chaque vote attiré par un leurre rapporte 1 à son auteur. Après deux tours de table, le meilleur score gagne.',
    ],
  },
  alibis: {
    name: 'Cluéo',
    category: 'Plateau',
    max: 6,
    minutes: '5–15',
    accent: '#8abefe',
    summary: 'Croisez les témoignages pour retrouver le voleur des archives.',
    rules: [
      'Une identité, un lieu et une heure forment le dossier secret. Interrogez les témoins en proposant une combinaison. Seul le nombre de détails exacts est annoncé à tous.',
      'Un détail exact peut être le lieu, le nom ou l’heure. Comparez les résultats dans le carnet.',
      'Le carnet élimine les hypothèses incompatibles avec les témoignages. Trouvez les trois éléments en premier pour remporter l’enquête.',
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
}
export const ports = [
  'Phare',
  'Brume',
  'Corail',
  'Écume',
  'Sable',
  'Azur',
  'Nacre',
  'Algues',
  'Sel',
  'Iris',
  'Opale',
  'Dunes',
]
export const runes = ['⚔ Lame', '⛨ Garde', '☀ Rayon', '✚ Source', 'ϟ Charge']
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
  ['21 h', '22 h', '23 h', 'Minuit'][i % 4],
]
export function parlorFace(id: string, c: number) {
  if (id === 'visions') return scene(c)
  if (id === 'battlecards') return runes[c % 5]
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
