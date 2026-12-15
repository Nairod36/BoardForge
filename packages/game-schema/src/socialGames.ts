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
      'Retenez les quatre positions de votre main. La pyramide se révèle de bas en haut. À tour de rôle, passez ou défiez un joueur en prétendant avoir une carte du même rang.',
      'Si la cible accepte, gagnez la valeur de la rangée. Si elle conteste, désignez de mémoire une carte cachée. Le vainqueur du duel gagne le double. Mémorisez la carte de remplacement.',
      'Chaque rangée vaut un point de plus que la précédente. Le perdant peut relever un défi proposé par la table. Le meilleur score au sommet gagne.',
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
      'Prenez une carte du cercle. Son rang propose un défi à partager. Jouez-le ou passez sans perdre de points.',
      'Posez la carte vers une des quatre flèches. Une pose courte vaut 1 point, une pose longue 3 points. Compensez le décalage du sommet. Si le centre de gravité dépasse un appui, la pile tombe et la pose vaut zéro.',
      'Après une chute, la prochaine carte repart du centre. Le meilleur score après quatre tours de table gagne.',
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
      'Jouez une carte pour faire monter le compteur. As 1, valet 11, dame 12, roi 13. À 13 exactement, marquez 4 points et repartez à zéro.',
      'Au-delà de 13, le joueur précédent gagne 2 points. Seul le dépassement reste au compteur. Même famille que la carte précédente ? La prime est doublée, même en cas de dépassement.',
      'Cinq cartes par personne et trois manches. La première main tourne à chaque donne. Le meilleur total gagne.',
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
      'Choisissez une case libre. Un îlot rapporte 1 point, plus 2 par côté en contact avec votre couleur. Les perles dorées valent 3 points de plus.',
      'Relier plusieurs groupes distincts de votre couleur rapporte 4 points par jonction supplémentaire. Les diagonales ne comptent pas.',
      'Quand le plateau est plein, chaque joueur gagne 2 points par îlot de son plus grand groupe. Le meilleur total gagne.',
    ],
  },
}
