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
      'Avant le premier pli, le preneur peut annoncer un chelem et prendre la main. Réussir tous les plis rapporte 400 si annoncé, sinon 200. Échouer après annonce coûte 200. Pour réussir avec l’Excuse, gardez-la pour le dernier pli. Le Petit peut alors être au bout à l’avant-dernier pli.',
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
      'Départ à 1 000 ◉. Lancez deux dés et suivez les 28 cases. Passer le départ rapporte 65. Un double donne un nouveau lancer, trois doubles ou la douane envoient au fort. Sortez contre 40 ou par un double, paiement obligatoire après trois échecs.',
      'Sur un terrain libre, achetez ou passez. Si vous passez, la banque ouvre les enchères à tous, vous compris. Sans offre, le terrain reste libre. Ouvrez Banque pour voir vos billets et les opérations. Deux titres de même couleur doublent le loyer. Construisez uniformément quatre maisons puis un hôtel. Taxe de 150, événements sur Courrier et Marée.',
      'Touchez un titre pour le gérer. En cas de dette, revendez des bâtiments puis hypothéquez les terrains sans construction dans leur quartier. Un terrain hypothéqué ne rapporte rien. Le dernier joueur solvable gagne.',
      'Saisissez une offre supérieure à la précédente sans dépasser votre solde. Le bouton du plateau propose une hausse rapide de 10 ou le reste de votre solde. Passer pendant la vente vous retire de cette enchère.',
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
      'Choisissez une case et le sens, puis posez uniquement les nouvelles lettres. Les lettres du plateau sont reprises automatiquement. Le premier mot passe par l’étoile, les suivants rejoignent le réseau. Les joueurs vérifient le vocabulaire entre eux.',
      'L2 et L3 multiplient la lettre, M2 et M3 le mot, à la première pose seulement. Les mots croisés comptent aussi. Les sept lettres rapportent 50 de plus. Échange possible avec au moins sept lettres en réserve. Fin après deux tours de table sans pose ou un chevalet vide après pioche. Déduisez les lettres restantes.',
      'Touchez le joker pour choisir sa lettre. Il vaut toujours zéro. Vérifiez le score avant de poser ou retirez la dernière lettre. Pour échanger, sélectionnez les tuiles à remplacer puis confirmez.',
      'Avant la pioche, le joueur suivant accepte ou conteste la pose. En cas de doute, consultez ensemble le dictionnaire convenu. L’auteur confirme les mots admis ou retire la pose entière et perd son tour.',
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
      'Quand tous les votes sont enregistrés, ouvrez le détail pour retrouver les auteurs des scènes et les votes reçus.',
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
      'Un suspect, une pièce et un objet sont cachés. Les autres cartes sont distribuées. Lancez deux dés puis choisissez une destination en vert. Les pions bloquent les couloirs. Un passage secret relie les pièces des coins opposés sans lancer.',
      'Entrez dans une pièce et désignez un suspect et un objet. Le premier adversaire qui peut réfuter montre une carte en privé. Le carnet conserve les cartes connues.',
      'Vous pouvez accuser avant le lancer ou après votre interrogatoire, même après une réfutation. Une erreur vous élimine des tours, mais vous continuez à réfuter. Trouvez la solution ou restez seul en lice pour gagner.',
    ],
  },
}
// Seat -1 is the bank. Values are integer units of the game currency.
export type Payment = { from: number; to: number; value: number; reason: string }
export function banknotes(amount: number) {
  return [500, 100, 50, 20, 10, 5, 1].flatMap((value) => {
    const count = Math.floor(amount / value)
    amount %= value
    return count ? [{ value, count }] : []
  })
}
export type ParlorState = {
  slam?: boolean
  lastPetit?: boolean
  pendingWord?: {
    seat: number
    cells: number[]
    score: number
    words: string[]
    challenged?: boolean
  }
  reveal?: { seat: number; card: number; votes: number[] }[]
  payments?: Payment[]
  summoned?: number[]
  roundScores?: number[]
  sweeps?: number[]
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
  cast?: number[]
  steps?: number
  mortgage?: number[]
  debt?: { sum: number; owner: number }
  journey?: { seat: number; path: number[]; roll: boolean; turn: number }
  shown?: number[]
}
export const ports = [
  'Départ',
  'Brume',
  'Corail',
  'Courrier',
  'Écume',
  'Sable',
  'Taxe',
  'Fort',
  'Azur',
  'Nacre',
  'Marée',
  'Algues',
  'Sel',
  'Courrier',
  'Repos',
  'Iris',
  'Opale',
  'Taxe',
  'Dunes',
  'Récif',
  'Marée',
  'Douane',
  'Ambre',
  'Jade',
  'Courrier',
  'Perle',
  'Lagon',
  'Marée',
]
export const portPrice = [
  0, 60, 80, 0, 100, 100, 0, 0, 120, 140, 0, 150, 160, 0, 0, 180, 200, 0, 210, 220, 0, 0, 240, 260,
  0, 280, 300, 0,
]
export const districts = [
  [1, 2],
  [4, 5],
  [8, 9],
  [11, 12],
  [15, 16],
  [18, 19],
  [22, 23],
  [25, 26],
]
export const district = (i: number) => districts.findIndex((pair) => pair.includes(i))
export function portRent(owners: number[], levels: number[], i: number, mortgage: number[] = []) {
  if (!portPrice[i] || owners[i] < 0 || mortgage.includes(i)) return 0
  const complete = districts[district(i)].every(
    (j) => owners[j] === owners[i] && !mortgage.includes(j),
  )
  return Math.round(
    (portPrice[i] / 10) * (levels[i] ? [1, 5, 11, 19, 29, 40][levels[i]] : complete ? 2 : 1),
  )
}
export const suspects = ['Iris', 'Sacha', 'Nora', 'Milo', 'Rose', 'Eli']
export const rooms = [
  'Serre',
  'Galerie',
  'Studio',
  'Salon',
  'Atelier',
  'Archives',
  'Cuisine',
  'Bibliothèque',
]
export const items = ['Corde', 'Marteau', 'Dague', 'Poison', 'Canne', 'Fiole']
export const evidenceNames = [...suspects, ...rooms, ...items]
export const caseEvidence = (k: number) => [
  Math.floor(k / 48),
  6 + (Math.floor(k / 6) % 8),
  14 + (k % 6),
]
// A ring of sixteen hallway squares, eight doors and four spokes into the atrium.
export function hallLinks(i: number) {
  if (i < 8) return [8 + 2 * i]
  if (i < 24) {
    const j = i - 8
    return [
      8 + ((j + 15) % 16),
      8 + ((j + 1) % 16),
      ...(j % 2 === 0 ? [j / 2] : []),
      ...(j % 4 === 2 ? [24 + Math.floor(j / 4)] : []),
    ]
  }
  return i === 28 ? [24, 25, 26, 27] : [10 + 4 * (i - 24), 28]
}
export function hallPaths(start: number, steps: number, occupied: number[]) {
  const paths = new Map<number, number[]>([[start, [start]]])
  for (const [i, path] of paths) {
    if (path.length > steps || (i < 8 && i !== start)) continue
    for (const k of hallLinks(i))
      if (!paths.has(k) && (k < 8 || !occupied.includes(k))) paths.set(k, [...path, k])
  }
  paths.delete(start)
  return paths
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
export const dossier = (i: number) => caseEvidence(i).map((k) => evidenceNames[k])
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
