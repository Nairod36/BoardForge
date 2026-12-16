// Games that use the workshop board instead of an edition.
export const projectRules = {
  duel: [
    'Réduisez les points de vie de votre adversaire à zéro.',
    'Attaquez avec votre carte ou utilisez-la pour remplacer votre bouclier si elle est plus forte. Vous recevez une nouvelle carte, puis le tour passe.',
    'Le bouclier est la carte horizontale. Il absorbe tout le coup, même s’il se brise. Pour toucher la vie, attaquez quand le bouclier est déjà à zéro.',
    'Vous avez 2 recharges de bouclier. Les figures valent 10 et les as 11.',
  ],
  path: [
    'Atteignez le drapeau en premier. Vous pouvez dépasser la dernière case.',
    'Lancez le dé et avancez. Gardez cette avance ou relancez, jusqu’à 3 lancers par tour.',
    'Le premier lancer est sûr. Si une relance donne 1 ou 2, vous revenez au début du tour et passez la main.',
    'Arrêtez-vous sur une case violette pour gagner un cristal. Après un lancer, dépensez un cristal pour avancer de 2 cases et finir le tour.',
  ],
  kingdom: [
    'Ayez le plus de points après 9 manches. Seules les provinces reliées à votre château comptent. Chacune vaut 1 point, ou 3 avec une couronne.',
    'Choisissez une province en bordure de votre territoire. Dépensez 1 or pour annexer une province libre ou 3 pour en prendre une à votre adversaire.',
    'Fortifiez une province pour 1 or. Elle en coûtera 5 à envahir. Couper la route vers un château prive les provinces isolées de leurs points.',
    'Gagnez 1 or par tour et 1 de plus si vous avez une mine reliée. Passer rapporte 2 or. Vous pouvez garder 7 or au maximum.',
  ],
  ether: [
    'Éliminez les unités adverses ou menez au score à la fin de la manche où un camp atteint 7 points. La partie dure au plus 8 manches.',
    'Dépensez vos 2 actions pour déplacer une unité, attaquer par impulsion ou soigner une unité blessée de 1 point de vie. Un seul soin par tour.',
    'En fin de manche, gardez une unité sur un relais ou juste à côté, sans rival dans la zone. Le relais doré vaut 2 points, les autres 1. L’or change de relais à chaque manche.',
  ],
  arcane: [
    'Lancez des sorts pour réduire la vie adverse à zéro.',
    'Piochez une carte supplémentaire si vous le souhaitez. Jouez autant de cartes que votre mana le permet puis terminez votre tour. Vous pouvez garder 6 cartes en main.',
    'Vous récupérez 3 points de mana et pouvez en garder 1 du tour précédent. Jouez Étincelle puis Comète pour ajouter 3 dégâts.',
    'Dès la fin de la manche 9, la tempête retire 3 points de vie aux deux joueurs à chaque fin de manche.',
  ],
  astraMist: [
    'Éliminez toutes les figurines adverses ou menez au score après 8 manches. Chaque élimination vaut 1 point.',
    'Sélectionnez une figurine. Dépensez ses points d’action pour vous déplacer, ouvrir une porte ou attaquer une cible à portée. Terminez votre tour quand vous avez fini.',
    'Utilisez les arbres pour dissimuler un éclaireur. Les murs coupent la ligne de vue. À égalité de points, le camp qui conserve le plus de vie gagne.',
  ],
  astraBanners: [
    'Atteignez 6 points, menez après 6 manches ou éliminez toutes les figurines adverses.',
    'Sélectionnez une figurine seule ou son groupe. Choisissez un déplacement ou une attaque puis une destination ou une cible à portée.',
    'En fin de manche, chaque bannière occupée par votre seul camp vaut 1 point. Chaque élimination rapporte aussi 1 point. En cas d’égalité, la vie restante départage les camps.',
  ],
  astraBeacon: [
    'Atteignez 7 points, menez après 6 manches ou éliminez toutes les figurines adverses.',
    'Déplacez vos figurines sur les zones colorées. Seules les figurines visibles comptent au moment du décompte.',
    'En fin de manche, chaque flanc occupé par votre seul camp vaut 1 point. Le relais central vaut 2 points si vous y avez plus de contrôle que votre adversaire. Une élimination ne rapporte aucun point.',
  ],
  astraLight: [
    'Atteignez 4 points, menez après 5 manches ou éliminez toutes les figurines adverses.',
    'Avant la première manche, repositionnez vos éclaireurs. Utilisez le bosquet pour les cacher, puis envoyez-les sur les objectifs. Seules les figurines visibles marquent.',
    'En fin de manche, occupez le sanctuaire adverse pour marquer 2 points. Tenir seul le relais central vaut 1 point. Une élimination ne rapporte aucun point.',
  ],
}
export type ProjectGame = keyof typeof projectRules
export function isProjectGame(id: string): id is ProjectGame {
  return Object.hasOwn(projectRules, id)
}
