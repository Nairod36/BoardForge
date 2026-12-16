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
    'Après 4 manches, le plus petit score gagne. Chaque cœur vaut 1 point de pénalité, la dame de pique 13.',
    'Passez 3 cartes en secret si demandé. Le 2♣ commence. Jouez la même famille (♣, ♦, ♥ ou ♠) si possible.',
    'Une carte par joueur forme un pli. La plus forte de la famille de départ remporte le pli et ses pénalités. Le gagnant ouvre le pli suivant.',
    'Évitez les pénalités au premier pli. Pour commencer un pli avec un cœur, attendez que quelqu’un en ait déjà joué un. Ces restrictions ne valent que si vous avez le choix.',
    'Si vous prenez les 26 points d’une manche, chacun de vos adversaires reçoit 26 points et vous, aucun.',
    'À 4, passez à gauche, à droite, puis en face. À 3, le 2♦ est retiré et il n’y a pas de troisième échange. À 2, chacun reçoit 26 cartes. À la quatrième manche, gardez votre main.',
  ),
  oldmaid: cards(
    'Pouilleux',
    6,
    '5–10',
    '#f1b572',
    'Tirez une carte cachée chez votre voisin. Qui gardera le valet de pique ?',
    'Videz votre main. La dernière personne avec le valet de pique, le « pouilleux », perd.',
    'Tirez une carte face cachée chez le joueur suivant qui a encore des cartes. Les paires disparaissent automatiquement.',
    'Une paire réunit deux cartes de même valeur, toutes deux rouges ou toutes deux noires. Par exemple, 7♥ et 7♦. Le valet de trèfle a été retiré.',
  ),
  gofish: cards(
    'Pêche aux cartes',
    6,
    '5–15',
    '#5ddbc7',
    'Retrouvez les quatre cartes de chaque valeur en vous souvenant des demandes adverses.',
    'Formez le plus de carrés. Un carré, c’est 4 cartes de même valeur, par exemple les quatre rois. Il rapporte 1 point.',
    'Choisissez un adversaire et demandez une valeur que vous avez en main. Il vous donne toutes ses cartes de cette valeur. S’il n’en a pas, piochez.',
    'Rejouez si vous obtenez la valeur demandée, même en piochant. La partie finit dès qu’une main ou la pioche est vide.',
  ),
  mills: board(
    'Jeu du moulin',
    '10–20',
    '#f0c47b',
    'Formez un moulin en alignant 3 de vos pions sur un même trait. Prenez alors un pion adverse.',
    'Après la pose, bloquez tous les pions adverses ou réduisez leur nombre à 2.',
    'Posez vos 9 pions, un par tour. Ensuite, glissez un pion le long d’un trait vers un point voisin libre.',
    'Un moulin, c’est 3 pions de votre couleur alignés sur un même trait horizontal ou vertical. Aucune diagonale.',
    'À chaque nouveau moulin, retirez un pion adverse hors moulin. Si tous sont dans des moulins, choisissez librement.',
    'À 3 pions, vous pouvez sauter sur n’importe quel point libre.',
    'La partie est nulle après 60 déplacements sans prise ou si la même position revient 3 fois avec le même joueur à jouer.',
  ),
  kalah: board(
    'Kalah',
    '5–15',
    '#f4ba70',
    'Semez les graines, enchaînez les tours et capturez la réserve d’en face.',
    'Accumulez plus de graines que votre adversaire dans votre grenier, le grand creux au bout de votre rangée.',
    'Videz un de vos 6 creux. Déposez une graine par creux dans le sens inverse des aiguilles d’une montre. Sautez le grenier adverse.',
    'Si la dernière graine tombe dans votre grenier, rejouez. Si elle tombe dans un creux vide de votre côté et que le creux opposé contient des graines, ramassez le tout.',
    'Dès qu’une rangée est vide, l’autre joueur verse ses graines restantes dans son grenier. Comptez les graines des deux greniers.',
  ),
  boxes: {
    ...board(
      'Pipopipette',
      '5–10',
      '#75d9ff',
      'Tracez un côté à la fois. Fermez deux carrés d’un trait et enchaînez les prises.',
      'Fermez plus de carrés que vos adversaires.',
      'Reliez deux points voisins par un trait horizontal ou vertical.',
      'Tracez le quatrième côté d’un carré pour marquer 1 point et rejouer. Fermez deux carrés d’un seul trait pour marquer 2 points. Le dernier trait termine la partie.',
    ),
    max: 4,
  },
  chess: board(
    'Échecs',
    '10–60',
    '#ffc782',
    'De l’ouverture au mat, jouez les blancs ou les noirs sur un échiquier en bois.',
    'Mettez le roi adverse échec et mat. Il est alors attaqué et aucun coup ne peut le sauver.',
    'Les blancs commencent. Sélectionnez une pièce puis une case éclairée. Si une pièce adverse s’y trouve, vous la prenez.',
    'En échec, vous devez sauver votre roi en le déplaçant, en prenant la pièce qui l’attaque ou en bloquant l’attaque.',
    'Le pion avance d’une case, ou de deux au départ. Il prend en diagonale vers l’avant. Au bout du plateau, il devient dame, tour, fou ou cavalier.',
    'La tour va tout droit, le fou en diagonale et la dame combine les deux. Le roi avance d’une case dans toutes les directions.',
    'Le cavalier fait un L, deux cases dans un sens puis une de côté. Lui seul peut sauter par-dessus les pièces.',
    'Pour roquer, déplacez le roi de deux cases vers une tour. Les deux pièces doivent être restées en place. Le chemin doit être libre et le roi ne peut ni quitter, ni traverser, ni rejoindre une case attaquée.',
    'Si un pion avance de deux cases et arrive à côté du vôtre, vous pouvez le prendre comme s’il n’avait avancé que d’une case, dès le coup suivant uniquement.',
    'Le pat est une partie nulle. Le joueur dont c’est le tour ne peut pas jouer et son roi n’est pas attaqué. La nulle s’applique aussi en cas de matériel insuffisant, de troisième répétition ou de 50 coups par camp sans prise ni mouvement de pion.',
  ),
  go: board(
    'Go · 9 × 9',
    '10–25',
    '#ffba71',
    'Encerclez des territoires et capturez des groupes sur les intersections du goban.',
    'Marquez le plus de points. Chaque pierre sur le plateau et chaque intersection vide entourée par votre seule couleur valent 1 point. Blanc reçoit 6,5 points de départ.',
    'Noir commence. Posez une pierre sur une intersection libre ou passez. Les pierres de même couleur qui se touchent horizontalement ou verticalement forment un groupe.',
    'Une liberté est un point vide juste à côté du groupe, hors diagonales. Occupez sa dernière liberté pour capturer tout le groupe.',
    'Vous ne pouvez ni laisser votre propre groupe sans liberté ni recréer une position précédente. Retirez les pierres condamnées par capture avant de passer. Deux passes de suite lancent le décompte.',
  ),
  four: board(
    'Quatre en ligne',
    '3–10',
    '#ff9166',
    'Faites tomber vos jetons et alignez-en quatre sur une grille de sept colonnes et six rangées.',
    'Alignez 4 jetons de votre couleur à l’horizontale, à la verticale ou en diagonale.',
    'Choisissez une colonne qui n’est pas pleine. Votre jeton tombe sur la case libre la plus basse.',
    'Si la grille se remplit sans alignement, la partie est nulle.',
  ),
  draughts: board(
    'Dames · 8 × 8',
    '10–25',
    '#ffd19c',
    'Jouez aux dames anglaises avec prises obligatoires et rafles.',
    'Prenez tous les pions adverses ou bloquez tous leurs déplacements.',
    'Les noirs commencent. Avancez d’une case en diagonale. Pour prendre, sautez un pion adverse vers la case libre juste derrière lui, en avançant.',
    'Toute prise possible est obligatoire. Si le même pion peut encore prendre, continuez avec lui. Cette série de sauts s’appelle une rafle.',
    'À la dernière rangée, le pion devient dame et son tour s’arrête. La dame peut aussi reculer, toujours d’une case ou d’un saut à la fois.',
    'La troisième répétition ou 40 coups par camp sans prise ni avancée de pion donnent une partie nulle.',
  ),
  reversi: board(
    'Reversi',
    '8–20',
    '#78dfb6',
    'Encadrez les disques adverses et retournez plusieurs lignes à la fois.',
    'Terminez avec plus de disques de votre couleur que votre adversaire.',
    'Noir commence. Posez un disque pour coincer au moins un disque adverse entre le vôtre et un autre de vos disques, sans espace vide.',
    'Tous les disques encadrés se retournent, même en diagonale. Sans coup possible, votre tour passe. La partie finit quand personne ne peut jouer.',
  ),
  noughts: board(
    'Morpion',
    '1–3',
    '#efa6fe',
    'Trois croix ou trois cercles, dans toutes les directions.',
    'Alignez 3 de vos symboles à l’horizontale, à la verticale ou en diagonale.',
    'À tour de rôle, placez votre croix ou votre cercle dans une case vide.',
    'Si la grille se remplit sans alignement, la partie est nulle.',
  ),
  eight: cards(
    '8 américain',
    6,
    '5–15',
    '#6ce3bf',
    'Une défausse classique de 54 cartes avec des huit et des jokers qui changent la couleur.',
    'Débarrassez-vous de vos 7 cartes avant les autres.',
    'Posez une carte de même valeur ou de même famille (♣, ♦, ♥, ♠) que celle du dessus. Sans carte possible, piochez une fois, puis jouez ou passez.',
    'Un 8 ou un joker se joue sur tout et vous laisse choisir la famille suivante.',
    'Le 2 fait piocher 2 cartes au joueur suivant, qui perd son tour. Le valet saute le joueur suivant. L’as inverse le sens.',
  ),
  president: cards(
    'Président',
    6,
    '5–20',
    '#ffbf69',
    'Cartes seules, paires, brelans ou carrés. Débarrassez-vous de vos cartes en premier.',
    'Videz votre main avant les autres.',
    'Ouvrez avec 1 à 4 cartes de même valeur. Les autres doivent jouer autant de cartes, mais d’une valeur supérieure, ou passer.',
    'Sur deux 7, jouez par exemple deux 9. Si tous les autres passent, la dernière personne à avoir joué choisit comment relancer.',
    'Du plus faible au plus fort, les cartes vont du 3 à l’as, puis viennent le 2 et le joker. Choisissez la taille du groupe puis touchez une seule carte du groupe.',
  ),
  battle: cards(
    'Bataille',
    6,
    '3–10',
    '#ff9986',
    'Retournez vos cartes et tranchez les égalités avec une bataille.',
    'Marquez le plus de points en un seul passage du paquet. Chaque carte remportée vaut 1 point.',
    'Chacun retourne une carte. La plus forte gagne toutes les cartes du tour. Le joker bat l’as, qui bat le roi.',
    'En cas d’égalité en tête, c’est la bataille. Les joueurs à égalité rejouent, une carte cachée puis une visible si possible. Si le paquet ne permet plus de trancher, partagez les points.',
  ),
  blackjack: cards(
    'Blackjack',
    5,
    '5–12',
    '#8de5c8',
    'Misez vos jetons fictifs avant la donne, doublez ou restez face à la banque.',
    'Approchez-vous de 21 plus que la banque, sans dépasser. Après 5 manches, le meilleur solde gagne.',
    'Misez avant la donne. Tirez une carte ou restez pour garder votre total. Au-delà de 21, vous perdez.',
    'Les figures valent 10, l’as 1 ou 11. Un 21 en 2 cartes (blackjack) bat un 21 en 3 cartes ou plus.',
    'La banque tire jusqu’à 17. Si elle dépasse 21, toutes les mains encore en jeu gagnent.',
    'Misez de 2 à 200 jetons par pas de 2. Doubler ajoute une mise identique et vous donne une dernière carte.',
    'Une victoire rapporte votre mise en plus du remboursement. Un blackjack gagnant rapporte 1,5 fois la mise. En cas d’égalité, vous récupérez votre mise.',
  ),
  poker: cards(
    'Poker fermé',
    6,
    '5–15',
    '#ffb5cf',
    'Cinq cartes et trois manches pour bluffer, relancer et remporter le pot en jetons fictifs.',
    'Gagnez les mises avec la meilleure main de 5 cartes ou si tous les autres se couchent. Après 3 manches, le plus gros solde gagne.',
    'Chacun mise 10 jetons. Échangez jusqu’à 3 cartes, une seule fois chacune, puis validez.',
    'Passez la parole ou misez. Si quelqu’un a misé, suivez (égalez), relancez (augmentez) ou couchez-vous (abandonnez la manche).',
    'De la plus faible à la plus forte, les mains commencent par la carte haute, puis la paire, les deux paires et le brelan (3 cartes de même valeur).',
    'Viennent ensuite la suite (5 valeurs consécutives), la couleur (5 cartes de même famille), le full (brelan et paire), le carré et la quinte flush (suite de même famille).',
    'Les cartes restantes départagent les mains de même force. Si l’égalité persiste, partagez le pot.',
    'Le tour de mises autorise 3 hausses au maximum. Le total par joueur ne peut dépasser ni 200 jetons ni le plus petit tapis de départ.',
  ),
  rummy: cards(
    'Rami · 7 cartes',
    4,
    '8–20',
    '#ffa3a1',
    'Formez des séries et des suites en choisissant entre la défausse et la pioche.',
    'Combinez vos 7 cartes en deux groupes de 3 et 4 cartes, ou en une seule suite de 7.',
    'Piochez une carte cachée ou prenez la carte visible. Défaussez ensuite une carte pour en garder 7.',
    'Un groupe réunit des cartes de même valeur ou des valeurs consécutives de même famille. Par exemple, trois rois et 4♥, 5♥, 6♥, 7♥.',
    'L’as peut précéder le 2 ou suivre le roi. Si personne ne termine en 60 tours, la main qui combine le plus de cartes gagne.',
  ),
  gale: cards(
    'Rafale',
    6,
    '6–15',
    '#52dfc0',
    'Cumulez les +2, jouez un Abri et guettez les oublis pour lancer un contre-Rafale.',
    'Videz votre main avant les autres. Quand il vous reste 2 cartes, annoncez « Rafale ! » avant d’en poser une.',
    'Posez une carte de même couleur, nombre ou symbole. Si vous ne pouvez pas jouer, piochez une fois puis jouez ou passez.',
    'Ajoutez un +2 de toute couleur, renvoyez le total avec un Abri ou piochez le total et passez. Deux +2 suivis d’un Abri renvoient 4 cartes au dernier expéditeur.',
    'Un oubli d’annonce ? Appuyez sur « Contre-Rafale ! » avant que l’adversaire ne se rattrape. Il pioche 2 cartes. La prochaine pose, pioche ou passe ferme le contre, mais pas le choix d’une couleur.',
    'L’Abri inverse le sens lors du renvoi. Un autre Abri ou un +2 peut répondre. Si l’Abri est votre dernière carte, l’adversaire pioche et vous gagnez. Sans +2 en cours, l’Abri se joue normalement.',
    'Demi-tour inverse le sens. Barrage saute le joueur suivant. Éclair fait rejouer. Boussole se pose sur tout et permet de choisir la prochaine couleur.',
  ),
  aurora: cards(
    'Chroma · Les aurores',
    6,
    '5–15',
    '#c69bff',
    'Reliez des ciels colorés et déclenchez une éclipse avec deux valeurs complémentaires.',
    'Videz votre main de 7 cartes avant les autres.',
    'Posez une carte du même ciel (couleur) ou du même nombre. Une comète se pose sur tout et change le ciel. Sans coup possible, piochez une fois puis jouez ou passez.',
    'Deux nombres différents qui font 14 créent une éclipse, même si les couleurs diffèrent. Par exemple, posez un 9 sur un 5 pour inverser le sens et rejouer.',
    'Si vous posez le même nombre dans un autre ciel, le joueur suivant pioche 1 carte et garde son tour.',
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
