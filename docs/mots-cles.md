# Mots-clés de la vague 1 dans BoardForge

## Commencer par un jeu

Sur un plateau libre, ouvrez **Mots-clés** dans la barre de l’atelier, choisissez le mode de figurines et confirmez l’activation. Les trois livres se rattachent à ce plateau.

Dans **Atelier → Créer un jeu → Première lueur**, ouvrez **Mots-clés**. Deux règles sont déjà assemblées. **Voile du bosquet** rend un éclaireur discret tant qu’il reste dans la forêt. **Pas lourd** interdit aux figurines marquées Lourd d’avancer à moins de voler. Modifiez les conditions ou désactivez une règle puis choisissez **Tester**. Une copie prête à jouer est disponible dans la catégorie **Jeu de guerre** du salon.

Chaque camp peut déplacer gratuitement ses éclaireurs de deux cases ou passer. Le premier tour commence ensuite. Tenez les balises latérales sans opposition pour un point chacune ou le relais en supériorité pour deux points. Le Gardien vaut deux points de contrôle. La victoire se joue à cinq points, à l’élimination ou après six manches.

Pour ajouter ces fonctionnalités à un jeu de figurines existant, utilisez **Mots-clés → Composer → Activer dans ce jeu**. Le Livre de règles reçoit les réglages de la vague. Les autres projets conservent leurs jets et quotas. Les jeux de cartes et les autres moteurs ne changent pas.

## Lire et composer

Le lexique se recherche par nom français ou anglais, identifiant et liens. Les **138 fiches** reprennent les identifiants du classeur. Le filtre **Test v1** montre les **86 lignes** cochées dans le document. Cette coche indique une priorité de conception. La fiche précise quel formulaire utiliser ou si la prise en charge est partielle. Les définitions du document restent en français.

| Où aller | Ce qu’on y règle |
| --- | --- |
| Mots-clés → Composer | Nom affiché, porteur, priorité, verbe, cible de l’effet, déclencheur et durée si le verbe les utilise, conditions et exceptions |
| Mots-clés → Réglages | Quota de répétition, résolution à trois jets, limites et cumul des modificateurs |
| Livre de règles | Phases, autorisations et points d’action, registre des étiquettes personnalisées, règles et pouvoirs classiques |
| Livre d’armée | Taille des groupes, chef, profils, gabarit, statistiques, capacités, nombre d’exemplaires et propriétés des équipements |
| Livre de plateau → Zone | Cases, rayon, restrictions et mots-clés de terrain |
| Construire → Armées → Inspecter | Valeurs propres à un seul objet, prioritaires sur son profil |

Les règles s’enregistrent dans le Livre de règles. Les valeurs des profils suivent le Livre d’armée et les zones suivent le Livre de plateau. Les trois livres se copient et s’importent indépendamment. Une règle attachée à un objet précis exige que cet identifiant existe dans le jeu de destination.

### Interdire un mouvement après un tir

1. Choisissez **Exemple · après un tir**, puis nommez la règle **Ancrage**.
2. Conservez **EMPÊCHE** sur **DÉPLACEMENT** avec la condition **A FAIT [TIR]**.
3. Ajoutez **SAUF SI** puis choisissez **VOLANT** sur le porteur. Le résumé présente la règle complète.
4. Testez avec une figurine disposant de deux points d’action. Après un tir, le déplacement indique **Ancrage**. Les volants gardent cette possibilité si leurs autres règles et budgets l’autorisent.

**A FAIT** couvre le tour entier. **ACTION RÉALISÉE** couvre la phase. **A BOUGÉ** reste vrai après un changement de phase. Les conditions d’un bloc sont reliées par **ET**. Un bloc **OU** crée une alternative. Une exception satisfaite désactive la règle. **SOURCE** lit la figurine qui agit et son équipement sélectionné. **CIBLE** lit la figurine visée lorsque l’action en a une. Les phases sont numérotées à partir de 1.

### Créer un effet réutilisable

Dans le registre du Livre de règles, ajoutez une étiquette. Créez une règle **DONNE** cette étiquette à l’entrée dans une zone, condition **DEDANS · Forêt**, durée **Sortie de zone**. Créez ensuite une règle **MODIFIE** le jet de touche de −1 si la cible porte cette étiquette. Vous pouvez aussi utiliser directement **DISCRET**. Les durées de phase et de tour expirent à la fin de la phase ou du tour du porteur. La traversée se déclenche une seule fois par zone et par mouvement, même avec plusieurs entrées.

## Ce que résout le moteur

- **DONNE** et **RETIRE** changent les états et étiquettes disponibles. **MODIFIE** ajoute une valeur et **FIXE** remplace la valeur calculée. **AUTORISE** et **EMPÊCHE** arbitrent les refus de la règle concernée. **RÉUSSIT** évite le jet correspondant. **ANNULE** cible le couvert, la pénétration ou les dégâts. **INFLIGE** applique des dégâts directs. **DÉCLENCHE** accorde un déplacement gratuit, au plus une fois par règle et par phase. Les autres actions et jets ne sont pas librement enchaînables.
- Un objet précis passe avant un profil ou une étiquette, puis vient la règle générale. Au même niveau, la priorité la plus haute l’emporte. À égalité, le refus l’emporte sur la permission. Une permission ne contourne ni le contrôle du joueur, ni les collisions, ni le budget. Les volumes solides restent infranchissables au sol.
- Le coût d’une case est le plus élevé sous le socle. Gabarit, obstacle bas, lien vertical, passage étroit, arrêt interdit, survol et danger sont pris en compte. Le gabarit déclaré sert aux passages étroits. Les collisions utilisent les dimensions 3D du socle. Les propriétés d’un décor sont rattachées à sa case d’ancrage. Peignez une zone pour couvrir plusieurs cases.
- **AVANCE** prépare un bonus de 1D6 pour le prochain déplacement de la phase. Le résultat est unique et la figurine est considérée comme ayant avancé dès le lancer. Le déplacement consomme les points habituels. Un tir antérieur interdit cette avance. **ASSAUT** permet de tirer après une avance. **LOURDE** impose −1 après un déplacement. **TIR RAPIDE** ajoute des attaques à demi-portée.
- En mode trois jets, les dés sont des D6. Le moteur compare la force à l’endurance majoritaire pour les seuils 2+, 3+, 4+, 5+ ou 6+. En cas d’égalité de fréquence, l’endurance la plus élevée départage les profils. Le défenseur choisit parmi les figurines admissibles avant la sauvegarde. Les figurines ordinaires passent avant le chef et les blessés sont prioritaires dans leur groupe. Les dégâts excédentaires sont perdus. Une seule figurine admissible est choisie automatiquement.
- Le serveur vérifie le siège, la révision, les cibles et les coûts. Seul le défenseur reçoit le détail d’une allocation en attente. Un spectateur public ne reçoit ni la figurine masquée ni son historique privé. Une attaque depuis une zone **DISSIMULATION** ou un adversaire arrivant à sa distance de révélation rend la figurine visible.

## Arbitrages et limites

Les réglages initiaux plafonnent la touche à ±1, retiennent le meilleur couvert et maintiennent une sauvegarde minimale de 2+. Le créateur peut plafonner aussi les autres jets, additionner les couverts ou autoriser la sauvegarde automatique à 1+. Le moral reste hors de la résolution automatique. Ces choix sont propres au jeu.

Le formulaire compose des opérations structurées. Il ne lit pas des phrases libres ni des formules Excel. Les dix verbes proposent des cibles précises. Les valeurs de modification sont entières, les durées et événements proviennent de listes, et une règle porte un effet. Pour plusieurs effets, combinez plusieurs règles. Le classeur décrit aussi des mécaniques sans séquence dédiée dans cette version, notamment la charge, la retraite, la mêlée, les renforts, l’infiltration, les tests de moral et les catégories anti-profil. La sélection d’équipement se fait par participant sur une cible commune. La porte classique s’ouvre. Les objectifs sont comptés en fin de manche.

Le moteur de jeux de figurines et ses règles classiques coexistent avec cette couche. Les autres moteurs de BoardForge n’ont pas été convertis. Les limites de taille, de grille et de sauvegarde du [guide des jeux de figurines](astra.md) s’appliquent.

## Vérifier les changements

```sh
pnpm typecheck
pnpm exec vitest run tests/astraKeywords.test.ts tests/astraRoom.test.ts tests/astra.test.ts tests/astraScenario.test.ts
pnpm exec playwright test tests/astraKeywords.spec.ts tests/astra.spec.ts tests/astraScenario.spec.ts tests/projectInteraction.spec.ts
```
