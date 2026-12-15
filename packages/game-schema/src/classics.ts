import type { Edition } from './collection'
export const traditionalIds = ['hearts', 'oldmaid', 'gofish', 'mills', 'kalah', 'boxes'] as const
export const isTraditional = (id: string): id is (typeof traditionalIds)[number] =>
  traditionalIds.some((t) => t === id)
// Clockwise from each square’s top-left corner on the seven-by-seven layout.
export const millRings = [
  [0, 3, 6, 27, 48, 45, 42, 21],
  [8, 10, 12, 26, 40, 38, 36, 22],
  [16, 17, 18, 25, 32, 31, 30, 23],
]
export const millLines = [
  ...millRings.flatMap((r) => [0, 2, 4, 6].map((i) => [r[i], r[i + 1], r[(i + 2) % 8]])),
  ...[1, 3, 5, 7].map((i) => millRings.map((r) => r[i])),
]
export const classicIds = [
  'chess',
  'go',
  'four',
  'draughts',
  'reversi',
  'noughts',
  'eight',
  'president',
  'battle',
  'blackjack',
  'poker',
  'rummy',
  'aurora',
  'gale',
  ...traditionalIds,
] as const
export type Classic = (typeof classicIds)[number]
export const isClassic = (id: string): id is Classic =>
  (classicIds as readonly string[]).includes(id)
export const suits = ['♠', '♥', '♣', '♦']
export const ranks = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'V', 'D', 'R', 'A']
export const skies = ['Aube', 'Midi', 'Crépuscule', 'Nuit']
export const skyInk = ['#ff8e6e', '#ffda69', '#bb94ff', '#50dccc']
export const galeColors = ['Corail', 'Azur', 'Menthe', 'Or']
export const galeInk = ['#ff6859', '#65bdff', '#4de3ae', '#ffcc50']
export const galeMarks = ['◆', '●', '▲', '✦']
export const galeSymbols = [
  '1',
  '2',
  '3',
  '4',
  '5',
  '+2',
  'Demi-tour',
  'Barrage',
  'Abri',
  'Éclair',
  'Boussole',
]
// Two copies of each number and +2 per wind, four unique powers per wind,
// plus four neutral compasses.
export const galeSuit = (card: number) => Math.floor(card / 16)
export const galeRank = (card: number) =>
  card >= 64 ? 10 : card % 16 < 12 ? Math.floor((card % 16) / 2) : (card % 16) - 6
export function standardFace(id: string, card: number) {
  if (id === 'gale')
    return (card < 64 ? galeColors[galeSuit(card)] + ' ' : '') + galeSymbols[galeRank(card)]
  if (id === 'aurora')
    return card >= 52 ? 'Comète' : skies[Math.floor(card / 13)] + ' ' + ((card % 13) + 1)
  return card >= 52 ? 'Joker' : ranks[card % 13] + suits[Math.floor(card / 13)]
}
export const chessNames = ['', 'Pion', 'Cavalier', 'Fou', 'Tour', 'Dame', 'Roi']
export type ClassicState = {
  outgoing?: number[][]
  target?: number
  broken?: boolean
  positions?: string[]
  castle?: number
  ep?: number
  quiet?: number
  promote?: number
  chain?: number
  check?: boolean
  passes?: number
  direction?: number
  pending?: boolean
  drawn?: boolean
  waste?: number[]
  stockTurn?: number
  result?: string
  debt?: number
  sender?: number
  called?: boolean
  /** Seat that just went down to one card without calling. Zero is a valid seat. */
  exposed?: number
}
function board(
  name: string,
  minutes: string,
  accent: string,
  summary: string,
  ...rules: string[]
): Edition {
  return { name, category: 'Plateau', max: 2, minutes, accent, summary, rules }
}
function cards(
  name: string,
  max: number,
  minutes: string,
  accent: string,
  summary: string,
  ...rules: string[]
): Edition {
  return { name, category: 'Cartes', max, minutes, accent, summary, rules }
}
export const classics: Record<Classic, Edition> = {
  hearts: cards(
    'Dame de pique',
    4,
    '15–30',
    '#ff8fb3',
    'Évitez les cœurs et la dame de pique, ou tentez de tout prendre en une manche.',
    'Passez trois cartes en secret à gauche, à droite, puis en face à quatre joueurs. Gardez votre main à la quatrième donne. À trois, retirez le 2♦. À deux, chacun reçoit 26 cartes.',
    'Le 2♣ ouvre. Suivez la couleur si possible. La plus forte carte de cette couleur remporte le pli et ouvre le suivant. Évitez les pénalités au premier pli et attendez qu’un cœur soit tombé pour ouvrir à cœur, sauf si vous êtes bloqué.',
    'Chaque cœur vaut 1, la dame de pique 13. Prenez les 26 pour les donner à chaque adversaire. Le plus petit total après quatre manches gagne.',
  ),
  oldmaid: cards(
    'Pouilleux',
    6,
    '5–10',
    '#f1b572',
    'Tirez une carte cachée chez votre voisin. Qui gardera le valet de pique ?',
    'Le valet de trèfle est retiré. Les paires de même valeur et même couleur rouge ou noire sont écartées automatiquement.',
    'Choisissez un dos de carte chez le prochain joueur encore en jeu. Votre main est mélangée après le tirage. Les mains vides sortent. Le dernier à garder le valet de pique perd.',
  ),
  gofish: cards(
    'Pêche aux cartes',
    6,
    '5–15',
    '#5ddbc7',
    'Retrouvez les quatre cartes de chaque valeur en vous souvenant des demandes adverses.',
    'Choisissez un adversaire puis une valeur présente dans votre main. Il vous donne toutes ses cartes de cette valeur. Sinon, piochez une carte.',
    'Rejouez après une demande réussie ou une bonne pêche. Posez chaque carré pour un point. La partie se termine quand une main est vide ou la pioche épuisée. Le plus de carrés gagne.',
  ),
  mills: board(
    'Jeu du moulin',
    '10–20',
    '#f0c47b',
    'Alignez trois pions pour prendre un pion adverse. Bloquez les dernières issues.',
    'Posez vos neuf pions à tour de rôle. Ensuite, déplacez un pion vers un point voisin relié et libre. Avec trois pions, vous pouvez sauter sur tout point libre.',
    'Chaque moulin formé permet de prendre un pion adverse hors moulin, sauf si tous sont protégés. Avec moins de trois pions ou aucun coup possible, vous perdez.',
    'La troisième répétition ou 60 déplacements sans prise donnent une partie nulle.',
  ),
  kalah: board(
    'Kalah',
    '5–15',
    '#f4ba70',
    'Semez les graines, enchaînez les tours et capturez la réserve d’en face.',
    'J1 joue en bas vers la droite, J2 en haut vers la gauche. Videz un de vos six creux et semez dans le sens inverse des aiguilles d’une montre en sautant le grenier adverse.',
    'Terminez dans votre grenier pour rejouer. Terminez dans un creux vide de votre camp pour capturer la dernière graine et celles du creux opposé s’il en contient.',
    'Dès qu’un côté est vide, chacun récolte ses graines restantes. Le grenier le plus rempli gagne.',
  ),
  boxes: {
    ...board(
      'Pipopipette',
      '5–10',
      '#75d9ff',
      'Tracez un côté à la fois. Fermez deux carrés d’un trait et enchaînez les prises.',
      'Reliez deux points voisins horizontalement ou verticalement. Chaque carré fermé rapporte un point et vous fait rejouer.',
      'Quand la grille est pleine, le meilleur score gagne. À quatre, vous pouvez jouer en équipes.',
    ),
    max: 4,
  },
  chess: board(
    'Échecs',
    '10–60',
    '#ffc782',
    'De l’ouverture au mat, jouez les blancs ou les noirs sur un échiquier en bois.',
    'Les blancs commencent. Touchez une pièce pour voir ses coups légaux. Mettez le roi adverse en échec et mat.',
    'Le roque, la prise en passant et les quatre promotions sont disponibles. Un roi ne peut pas traverser une case attaquée en roquant.',
    'La partie est déclarée nulle au pat, en cas de matériel insuffisant usuel, à la troisième répétition ou après 50 coups de chaque camp sans prise ni mouvement de pion.',
  ),
  go: board(
    'Go · 9 × 9',
    '10–25',
    '#ffba71',
    'Encerclez des territoires et capturez des groupes sur les intersections du goban.',
    'Noir commence. Les pierres de même couleur reliées horizontalement ou verticalement forment un groupe. Sa dernière liberté perdue, le groupe est capturé.',
    'Le suicide et la répétition d’une position sont interdits. Capturez les pierres mortes avant de passer. Deux passes de suite terminent la partie.',
    'Score de surface, une unité par pierre et par intersection vide entourée uniquement par votre couleur. Blanc reçoit 6,5 points de compensation.',
  ),
  four: board(
    'Quatre en ligne',
    '3–10',
    '#ff9166',
    'Faites tomber vos jetons et alignez-en quatre sur une grille de sept colonnes et six rangées.',
    'Choisissez une colonne non pleine. Votre jeton tombe sur le premier emplacement libre. Quatre jetons de votre couleur alignés en ligne, colonne ou diagonale gagnent la partie. Grille pleine sans ligne, match nul.',
  ),
  draughts: board(
    'Dames · 8 × 8',
    '10–25',
    '#ffd19c',
    'Jouez aux dames anglaises avec prises obligatoires et rafles.',
    'Les noirs commencent. Avancez en diagonale sur les cases foncées. Pour prendre, sautez par-dessus un pion adverse. Continuez la rafle avec le même pion si possible.',
    'En atteignant la dernière rangée, un pion devient dame et finit son tour. Les dames se déplacent et prennent dans les deux sens, à courte portée.',
    'Vous gagnez si votre adversaire ne peut plus jouer. Trois positions identiques ou 40 coups par camp sans prise ni avance de pion donnent la nulle.',
  ),
  reversi: board(
    'Reversi',
    '8–20',
    '#78dfb6',
    'Encadrez les disques adverses et retournez plusieurs lignes à la fois.',
    'Noir commence. Posez un disque pour encadrer une ligne adverse entre deux de vos disques, diagonales comprises. Toutes les lignes ainsi encadrées se retournent.',
    'Le tour passe automatiquement en l’absence de coup. Quand plus personne ne peut jouer, la majorité l’emporte.',
  ),
  noughts: board(
    'Morpion',
    '1–3',
    '#efa6fe',
    'Trois croix ou trois cercles, dans toutes les directions.',
    'Posez un symbole sur une case vide. Alignez trois symboles avant votre adversaire. Une grille pleine sans gagnant donne la nulle.',
  ),
  eight: cards(
    '8 américain',
    6,
    '5–15',
    '#6ce3bf',
    'Une défausse classique de 54 cartes avec des huit et des jokers qui changent la couleur.',
    'Sept cartes chacun. Posez une carte de même valeur ou de même enseigne. Les huit et les deux jokers permettent de choisir la prochaine enseigne.',
    'Le 2 fait piocher deux cartes au suivant et passe son tour. Le valet saute un tour. L’as inverse le sens. Si vous êtes bloqué, piochez une fois, puis jouez ou passez. Videz votre main pour gagner.',
  ),
  president: cards(
    'Président',
    6,
    '5–20',
    '#ffbf69',
    'Cartes seules, paires, brelans ou carrés. Débarrassez-vous de vos cartes en premier.',
    '54 cartes distribuées. Le 3 est le plus faible, puis viennent les valeurs jusqu’à l’as, le 2 et les jokers. Pour ouvrir, choisissez la taille du groupe puis glissez une des cartes. Les autres cartes identiques suivent.',
    'Montez à valeur strictement supérieure en conservant la taille du groupe, ou passez. Si tout le monde passe, la dernière personne à avoir joué relance. La première main vide gagne cette manche.',
  ),
  battle: cards(
    'Bataille',
    6,
    '3–10',
    '#ff9986',
    'Retournez vos cartes et tranchez les égalités avec une bataille.',
    'Variante en un passage du paquet de 54 cartes. Le surplus de la distribution est écarté. Tout le monde retourne une carte à tour de rôle. Le joker bat l’as. Une égalité en tête déclenche une bataille entre les ex æquo, avec une carte cachée puis une visible si le stock le permet.',
    'Le vainqueur du pli marque un point par carte engagée. Un dernier pli à égalité se partage. Le meilleur total gagne.',
  ),
  blackjack: cards(
    'Blackjack',
    5,
    '5–12',
    '#8de5c8',
    'Misez vos jetons fictifs avant la donne, doublez ou restez face à la banque.',
    '52 cartes, jokers retirés. Les figures valent 10 et les as 1 ou 11. Tirez des cartes ou restez. Dépasser 21 fait perdre la manche.',
    'La banque tire jusqu’à 17. Misez de 2 à 200 par pas de 2 avant la donne. Doubler ajoute la même mise et impose une dernière carte. Une victoire rapporte la mise, un blackjack naturel rapporte une fois et demie la mise. Égalité remboursée. Le meilleur solde gagne. Sans jetons, une victoire vaut 2 points, une égalité 1 et un blackjack gagnant 3.',
  ),
  poker: cards(
    'Poker fermé',
    6,
    '5–15',
    '#ffb5cf',
    'Cinq cartes et trois manches pour bluffer, relancer et remporter le pot en jetons fictifs.',
    'Paquet de 52 cartes sans les jokers. Glissez jusqu’à trois cartes au centre pour les échanger face cachée. Chaque remplacement est immédiat, une carte reçue ne peut pas être rééchangée. Validez votre main pour passer au suivant.',
    'Par force croissante, hauteur, paire, deux paires, brelan, suite, couleur, full, carré, quinte flush. Les cartes restantes départagent les égalités. Chaque joueur engage 10 jetons avant la donne. Après les échanges, passez sans miser ou ouvrez. Face à une mise, suivez, relancez ou couchez-vous. Trois hausses maximum, jusqu’à 200 au total par joueur ou le plus petit tapis. Les meilleures mains se partagent le pot. Le meilleur solde gagne. Sans jetons, chaque gagnant reçoit un point.',
  ),
  rummy: cards(
    'Rami · 7 cartes',
    4,
    '8–20',
    '#ffa3a1',
    'Formez des séries et des suites en choisissant entre la défausse et la pioche.',
    'Distribution de sept cartes sur 52, sans jokers. Piochez à couvert ou prenez la défausse. Glissez ensuite une carte au centre pour en garder sept.',
    'Réunissez une combinaison de trois et une de quatre, ou une suite de sept. Une série rassemble des valeurs identiques. Une suite rassemble des valeurs consécutives de même enseigne, as haut ou bas. Après 60 tours, le plus de cartes combinées gagne.',
  ),
  gale: cards(
    'Rafale',
    6,
    '6–15',
    '#52dfc0',
    'Cumulez les +2, jouez un Abri et guettez les oublis pour lancer un contre-Rafale.',
    'Six cartes par joueur. Glissez sur le tapis une carte de même couleur, de même nombre ou de même action. La Boussole se joue sur toute couleur et permet de choisir la suivante.',
    'Un +2 déclenche une rafale. Le joueur suivant peut ajouter un autre +2, quelle que soit sa couleur, renvoyer tout le cumul au dernier expéditeur avec un Abri en inversant le sens, ou piocher la totalité et perdre son tour.',
    'Demi-tour inverse le sens. Barrage fait sauter le prochain joueur. Éclair permet de rejouer. Un renvoi peut être contré par un autre Abri ou un +2. Sur un Abri final, le destinataire pioche et la partie se termine. Un Abri joué hors rafale suit les règles de couleur ou de symbole et termine le tour.',
    'Si rien ne passe, piochez une fois. Jouez si possible, sinon passez. Avec deux cartes en main, annoncez « Rafale ! » avant de poser l’avant-dernière. La première main vide gagne.',
    'En cas d’oubli, tout adversaire peut lancer « Contre-Rafale ! » pour faire piocher deux cartes au joueur distrait, même hors de son tour. Celui-ci peut encore dire « Rafale ! » en premier pour se sauver.',
    'La première réaction compte. Si personne ne réagit avant la prochaine carte jouée, pioche ou passe, l’oubli est pardonné. Choisir la couleur d’une Boussole laisse le contre ouvert. Le contre ne change ni le tour ni les +2 en cours.',
  ),
  aurora: cards(
    'Chroma · Les aurores',
    6,
    '5–15',
    '#c69bff',
    'Reliez des ciels colorés et déclenchez une éclipse avec deux valeurs complémentaires.',
    'Sept cartes chacun, quatre ciels numérotés de 1 à 13 et deux comètes. Suivez le ciel ou le nombre. Une comète permet de choisir le ciel suivant.',
    'Deux nombres différents dont la somme vaut 14 forment une éclipse, même entre ciels différents. Le sens change et vous rejouez. Un même nombre sur un autre ciel fait piocher une carte au voisin. Sans lien, piochez puis jouez ou passez. La première main vide gagne.',
  ),
}

export function galeFace(card: number, v?: import('./variant').Variant) {
  const slot = galeRank(card)
  const custom = v?.specials?.find((c) => c.slot === slot)
  const rank = custom
    ? { plain: 0, penalty: 5, reverse: 6, skip: 7, shield: 8, again: 9, wild: 10 }[custom.kind]
    : slot
  const amount = custom?.amount ?? v?.values.burden ?? 2
  const symbol = custom?.name ?? (rank === 5 ? '+' + amount : galeSymbols[rank])
  return {
    slot,
    rank,
    amount,
    symbol,
    custom: !!custom,
    label: (card < 64 ? galeColors[galeSuit(card)] + ' ' : '') + symbol,
  }
}
