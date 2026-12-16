import type { Edition } from './collection'
export const socialIds = ['pyramid', 'palm', 'thirteen', 'atolls'] as const
export const isSocialGame = (id: string): id is (typeof socialIds)[number] =>
  (socialIds as readonly string[]).includes(id)
export const partyCards = (id: string) => id === 'palm' || id === 'pyramid'
export const partyRules =
  'Défis facultatifs, avec ou sans boisson. Passez librement. Les points ne correspondent jamais à des quantités à boire.'
export const palmTasks = [
  'Donnez une rime. Chacun en ajoute une.',
  'Mimez un métier pour le faire deviner.',
  'Inventez un mot interdit pour un tour de table.',
  'Choisissez un thème. Chacun cite un exemple différent.',
  'Racontez deux vérités et un mensonge. Qui devinera ?',
  'Lancez une phrase. Chacun la prolonge de trois mots.',
  'Jouez une scène au ralenti avec un volontaire.',
  'Parlez uniquement en questions jusqu’à votre prochain tour.',
  'Trouvez un point commun avec un autre joueur.',
  'Inventez un toast de cinq mots.',
  'Faites deviner un titre en trois indices.',
  'Donnez un surnom à la pile. Les autres votent.',
  'Choisissez un geste que tout le monde peut imiter.',
]
export type SocialState = {
  phase: 'memory' | 'claim' | 'answer' | 'proof' | 'refresh' | 'draw' | 'task' | 'balance'
  target: number
  pile: { card: number; x: number; z: number; direction: number }[]
}
export const socialGames: Record<(typeof socialIds)[number], Edition> = {
  pyramid: {
    name: 'Pyramide',
    category: 'Cartes',
    max: 6,
    minutes: '8–15',
    accent: '#ffac63',
    summary:
      'Mémorisez quatre cartes, puis faites croire à un rival que vous possédez la valeur retournée.',
    rules: [
      'Marquez le plus de points. Chaque rangée vaut son numéro, de 1 à la base jusqu’au sommet.',
      'Mémorisez vos 4 cartes. À chaque révélation, passez ou défiez un joueur en prétendant avoir la même valeur. Bluff autorisé.',
      'S’il accepte, vous marquez les points. S’il conteste, retournez une de vos cartes. Bonne valeur ? Vous marquez le double. Sinon, il marque le double. Mémorisez la nouvelle carte.',
      partyRules,
    ],
  },
  palm: {
    name: 'Palmier',
    category: 'Cartes',
    max: 6,
    minutes: '8–15',
    accent: '#4ae2bf',
    summary: 'Tirez une carte, découvrez un défi et gardez le palmier en équilibre sur le goulot.',
    rules: [
      'Marquez le plus de points en 4 tours de table en empilant des cartes sur le goulot.',
      'Tirez une carte du cercle. Relevez le défi ou passez sans pénalité. Choisissez ensuite une flèche pour poser la carte.',
      'Une pose courte vaut 1 point et une longue 3. Si la pile penche à gauche, compensez vers la droite. Une chute vaut 0 et la prochaine carte repart du centre.',
      partyRules,
    ],
  },
  thirteen: {
    name: 'Cap treize',
    category: 'Cartes',
    max: 6,
    minutes: '6–12',
    accent: '#b895ff',
    summary: 'Visez treize au bon moment. Dépassez et votre voisin empoche la prime.',
    rules: [
      'Marquez le plus de points en 3 manches de 5 cartes. Atteindre exactement 13 rapporte 4 points et remet le compteur à zéro.',
      'Jouez une carte pour ajouter sa valeur au compteur. L’as vaut 1, le valet 11, la dame 12 et le roi 13.',
      'Au-dessus de 13, le joueur précédent gagne 2 points. À 15, par exemple, le compteur repart à 2. La prime double si les deux dernières cartes portent le même symbole (♣, ♦, ♥ ou ♠).',
    ],
  },
  atolls: {
    name: 'Archipel',
    category: 'Plateau',
    max: 4,
    minutes: '8–15',
    accent: '#60c9ff',
    summary:
      'Reliez vos îlots, bloquez les détroits et disputez-vous les perles sur un nouvel archipel à chaque partie.',
    rules: [
      'Marquez le plus de points en reliant vos îlots. À la fin, chaque îlot de votre plus grand groupe rapporte 2 points de plus.',
      'Placez un îlot sur une case libre. Il vaut 1 point, plus 2 par côté qui touche votre couleur et 3 de plus sur une perle.',
      'Relier deux groupes distincts rapporte 4 points de plus, trois groupes 8. Les diagonales ne comptent pas. La partie finit quand la grille est pleine.',
    ],
  },
}
