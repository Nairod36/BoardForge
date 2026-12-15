# Jeux de figurines dans BoardForge

Le scénario **Première lueur** présente les [mots-clés de la vague 1](mots-cles.md), les mouvements avant le premier tour, les jets de blessure et d’armure et le choix du défenseur. Les règles classiques ci-dessous restent les valeurs par défaut pour les projets sans la vague 1.

## Ouvrir les livres depuis son plateau

1. Dans l’atelier, ouvrez **Livre de règles**, **Livre de plateau** ou **Livre d’armée** sous la barre du projet. En anglais, les outils de préparation sont dans **Build → Armies**. Les trois livres sont **Rule Book**, **Board Book** et **Army Book**. Le sélecteur **FR / EN** se trouve à droite.
2. À la première ouverture, choisissez **Escarmouche** ou **Jeu de guerre**. Si le plateau est libre, choisissez une grille. Contrôlez l’aperçu, puis cliquez sur **Activer et ouvrir**. L’activation se fait en une seule modification annulable et laisse un plateau vide sans figurines de démonstration.
3. Dans **Construire**, sélectionnez une figurine pour modifier son camp ou ouvrir son profil. Les figurines sans propriétaire sont réparties automatiquement. **Construire → Armées** permet de placer les figurines de chaque camp sur cette même grille. Ajoutez des adversaires avant de tester la partie.
4. Ouvrez **Mots-clés** pour composer des règles ou **Livres** pour réutiliser une création. Un changement de langue conserve les données saisies.

Si des règles classiques, un parcours, des zones, des unités spécifiques, des cartes ou des objets privés empêchent l’activation, l’atelier indique les incompatibilités et laisse votre projet intact. Les dés déjà placés restent décoratifs. Les jets de la partie se règlent depuis les livres.

## Laisser chacun placer son armée

1. Dans **Construire → Objets 3D**, attribuez un camp à chaque figurine dans l’inspecteur. En mode **Jeu de guerre**, sélectionnez plusieurs figurines du même camp avec **Maj + clic** pour enregistrer leur disposition comme formation.
2. Dans **Construire → Armées**, activez **Placement par les joueurs**. L’atelier propose une zone autour des figurines de chaque camp. Sélectionnez un camp, puis cliquez ou faites glisser la souris pour lui attribuer des cases. Une case change ainsi de camp. La gomme retire les cases du camp sélectionné. **Recalculer autour des figurines** remplace les zones peintes.
3. Gardez les positions initiales dans les zones de leurs camps. Elles restent disponibles pour le placement par défaut et les robots. Cliquez sur **Tester** pour vérifier les positions. En cas d’erreur, l’atelier indique le problème sur le même plateau.
4. Chaque joueur choisit une figurine puis une case dorée. Il peut reprendre une pièce, la déplacer ou rétablir le placement par défaut jusqu’à ce qu’il clique sur **Valider mon déploiement**. La validation exige une armée complète et passe la main au camp suivant.
5. Les positions sont privées jusqu’à la dernière validation. Les effets de terrain, la visibilité, les éventuels mouvements d’éclaireurs puis le premier tour s’appliquent aux positions finales. Le placement ne consomme aucune action.

Les projets existants gardent leurs positions fixes tant que cette option reste désactivée. Désactiver l’option supprime les zones de départ personnalisées. **Annuler** les restaure.

## Jouer à deux

Pour les quatre jeux de figurines intégrés, choisissez **Positions fixes** ou **Placement par les joueurs** à la création du salon ou au lancement depuis la table. Les brouillons et les versions publiées utilisent le réglage de leur créateur.

Dans un salon, asseyez-vous à la même table et choisissez l’un des jeux de la catégorie **Jeu de guerre**. Pour le modifier, ouvrez **Atelier → Créer un jeu** et choisissez le préréglage correspondant. **Tester** démarre une simulation locale. **Reculer** revient sur la dernière action de cette simulation. **Multijoueur** ouvre une salle avec le projet actuel.

| Préréglage | Jeu | Premier essai |
| --- | --- | --- |
| Escarmouche | Traversée des brumes | Chaque camp dispose d’un éclaireur et d’un Gardien à 150 %. Comparez leurs passages possibles au centre de la carte. Amenez l’Éclaireur dans le bosquet pour déclencher Camouflage. |
| Jeu de guerre | Bannières jumelles | Chaque camp dispose aussi d’un Oracle. Sélectionnez l’Éclaireur, puis **Unité** pour déplacer le binôme. **Escadron** inclut le Gardien. Avant le jet, vérifiez la portée de chaque membre. |
| Scénario de wargame | Course aux balises | Tenez les balises ouest et est sans opposition pour un point chacune. Le relais au sud rapporte deux points au camp qui y a le plus de figurines. Activez Résonance sur une unité pour améliorer ses jets pendant le tour. |

Dans **Traversée des brumes** et **Bannières jumelles**, chaque figurine a deux actions au début de son tour. Éliminer une figurine rapporte un point. Éliminer tous les adversaires donne la victoire. À la fin de la huitième manche, les points puis les points de vie restants départagent les joueurs encore en lice. Une égalité complète donne une partie nulle. Le nombre de manches, l’objectif de points et les profils sont modifiables. Les deux jeux partagent volontairement la même carte initiale pour comparer l’activation individuelle et les formations.

Dans **Course aux balises**, la première alliance ou le premier joueur à cinq points gagne. À défaut, la partie s’arrête après six manches. Les éliminations ne rapportent pas de points mais éliminer tous les adversaires donne toujours la victoire. Les trois cartes se modifient dans l’atelier.

## Personnaliser sans code

- **Livre de règles** règle les phases, les quotas, le coût des actions, la réinitialisation, le relief franchissable, la portée, la visibilité et les effets. Un coût d’action nul désactive cette action dans la phase. Choisissez si chaque participant paie l’action collective et si le plafond de groupe s’applique aussi aux actions individuelles.
- **Livre de plateau** contient la grille, le relief, les décors placés, les zones et le générateur. Une zone peut interdire séparément déploiement, entrée, traversée, arrêt ou interaction. Les filtres limitent son application selon le camp, la phase, le profil ou un mot-clé. Le rayon étend la zone autour de chaque case peinte.
- **Livre d’armée** contient les profils de figurines et de décors. Dupliquez un profil pour réutiliser le même modèle avec une autre taille, un autre socle ou un autre équipement. Classez les profils par dossier et retrouvez les modèles par recherche ou catégorie. Pour composer une formation, donnez le même nom d’unité ou d’escadron aux figurines d’un même joueur dans **Déployer**. Le livre définit les limites et le mode d’activation. Les positions initiales appartiennent au projet. Les dispositions enregistrées sont incluses dans le Livre d’armée.
- **Livres** permet de nommer, enregistrer, dupliquer, exporter et importer chaque livre. Partez d’un livre fourni, modifiez-le et enregistrez une copie. **Utiliser** copie les données dans le brouillon. La copie d’origine et les autres jeux restent indépendants. Les modèles enregistrés sont locaux au navigateur, séparés par compte. Exportez un fichier `.boardforge.json` pour les transférer. Le projet entier contient ses trois livres et reste compatible avec les brouillons, versions et exports JSON de BoardForge.

Une importation fusionne les mots-clés, vérifie les références et signale les dépendances manquantes avant de remplacer le brouillon. Importez d’abord les profils dont les décors dépendent. Augmenter le nombre de colonnes conserve les coordonnées des objets et des zones. Une réduction qui supprimerait un élément ou une case de terrain renseignée est refusée.

### Réutiliser une formation

1. Dans **Construire → Armées → Inspecter**, sélectionnez une figurine d’une unité ou d’un escadron existant. Cliquez sur **Enregistrer l’unité** ou **Enregistrer l’escadron**. Cette figurine devient le point d’ancrage.
2. Dans **Livre d’armée → Formations enregistrées**, nommez la formation, remplacez les profils si besoin et choisissez les mots-clés hérités par ses membres. Les filtres de zone et les règles peuvent cibler ces mots-clés.
3. Dans **Construire → Armées → Formations**, sélectionnez le modèle, le camp et l’orientation. Le survol matérialise la disposition. Le clic valide l’ensemble, y compris les limites de carte, les socles, les niveaux, les zones et la cohésion autour de l’ancre. Si un membre est bloqué, aucune pièce n’est ajoutée. **Annuler** retire tout le déploiement.
4. Chaque nouvelle formation garde ses sous-groupes et reçoit des noms disponibles. Ses quotas sont donc indépendants des exemplaires précédents. Une grille hexagonale tourne par pas de 60°, une grille carrée par pas de 90°. Un modèle reste lié à sa géométrie de grille. Un livre peut contenir jusqu’à 32 modèles.

### Proposer un objectif de contrôle

Dans **Livre de plateau**, choisissez ou peignez une zone puis activez **Objectif de contrôle**. Indiquez les points par manche et le mode de contrôle. **Seul sur zone** exige un unique camp présent. **Supériorité numérique** récompense le camp qui compte le plus de figurines. Les alliés comptent ensemble, un ex æquo ne marque rien. La première case peinte porte le drapeau. Le rayon et toutes les cases peintes participent au décompte.

Le serveur attribue les points une fois à la fin de chaque manche, au passage du dernier siège au premier, y compris si un siège éliminé est sauté. Les restrictions de la zone sont évaluées dans la phase où la manche se termine. Chaque figurine vivante compte une fois par son centre. Une figurine masquée ne compte pas, même si un allié ou un adversaire proche la distingue. Un effet de révélation publique la rend de nouveau éligible. Cela empêche le score public de dévoiler une présence secrète. Le journal indique les points attribués. En alliance, un seul membre présent reçoit les points de la zone, le score est additionné pour toute l’alliance et tous ses joueurs reçoivent la victoire.

Dans **Livre de règles → Terrain, visibilité et victoire**, réglez le nombre de points par élimination, le seuil et les manches. La portée est mesurée de centre à centre par défaut. **Mesurer la portée entre les socles** utilise les cases occupées les plus proches, ou la distance entre bords des socles si la portée est exprimée en centimètres.

### Créer une capacité et vérifier le brouillard de guerre

**Livre de règles → Créer une capacité** crée un soin modifiable. Choisissez les profils éligibles, une éventuelle zone, l’effet et sa durée. Réglez son coût dans **Phases et actions**. Chaque participant applique l’effet à lui-même une fois par tour et par capacité. Le passage à la phase suivante ne réactive pas une capacité consommée. Les membres exclus sont indiqués avant l’activation. Un soin à pleine santé ne consomme aucun point.

Pendant **Tester**, utilisez **Vue de** pour observer la carte depuis un camp ou comme spectateur. Cette vue locale en lecture seule utilise le même filtrage des figurines, statuts et événements qu’en salon. **Reprendre la partie** restaure les commandes du joueur actif. Aucun changement de point de vue n’est offert aux joueurs en ligne.

### Exemple de règle

Dans **Livre de règles**, ouvrez **Camouflage**. Quand une figurine entre dans une zone marquée **Forêt**, si son profil possède le mot-clé **Éclaireur**, elle reçoit l’effet de masquage. La durée zéro d’un effet d’entrée ou de passage le lie à la zone jusqu’à sa sortie. Sur les autres événements, zéro donne un effet sans échéance. Les durées positives diminuent à la fin du tour du propriétaire. L’option de cumul additionne les valeurs d’un même effet de même source. La révélation prévaut sur le masquage.

Les règles s’exécutent dans l’ordre décroissant de priorité, puis dans l’ordre de création. Un avertissement indique les superpositions possibles. L’entrée, le passage intérieur et la sortie sont évalués sur le chemin validé, une fois par traversée continue. Les images de l’animation ne déclenchent aucun effet.

### Construire le plateau

1. Dans **Construire → Relief**, choisissez **Case**, **Bloc** ou **Zone libre**. En zone libre, chaque passage ajoute des cases. Réglez la hauteur puis cliquez sur **Monter**, **Abaisser** ou **Aplanir**. **Colline** fixe toute la sélection à la hauteur choisie. La pente automatique divise cette hauteur par le rayon en cases. Pour une hauteur de 2 et un rayon de 6, le terrain descend d’un tiers par case et atteint zéro à la sixième case. L’outil recalcule le relief dans ce rayon. Les cases au-delà restent intactes. Le relief fonctionne dès que le plateau a une grille.
2. Dans **Construire → Objets 3D**, cliquez sur une pièce, même importée. Dans l’inspecteur, choisissez **Assembler**, puis **Répéter** ou **Étirer**. Choisissez l’axe X ou Z et tirez une poignée violette. **Raccord automatique** rapproche les extrémités pendant le déplacement. Ces commandes sont disponibles dès le premier objet, avec ou sans livres.
3. Pour empiler des décors, sélectionnez celui du dessous et cochez **Assembler → Utiliser comme support**. Sélectionnez ensuite celui du dessus, choisissez **Assembler → Empiler** et cliquez sur le support.
4. Pour répartir des copies sur le plateau, sélectionnez une pièce et cliquez sur **Générer**. **Ajouter un objet** permet de combiner plusieurs modèles. Réglez la quantité, la fréquence par case, la distance minimale et la hauteur maximale. **Aperçu** et **Relancer** laissent le plateau intact jusqu’à **Appliquer**. La graine reproduit le résultat à paramètres identiques. L’original reste en place. Déplacez une copie ou cliquez sur **Conserver aux prochaines générations** pour la garder. Les réglages de génération par profil restent accessibles dans le **Livre de plateau**.

### Manipuler plusieurs pièces

Sélectionnez des pièces avec **Maj + clic** sur le plateau ou dans la scène. Sans clavier, activez **Sélection multiple** dans la barre du plateau et touchez les pièces voulues. Vous pouvez aussi tracer un rectangle en partant d’un espace vide. Faites glisser une des pièces ou modifiez les coordonnées du centre dans l’inspecteur. Leur espacement reste identique, y compris sur une grille hexagonale. Appuyez sur **F** ou cliquez sur **Cadrer la sélection** pour voir les pièces de près. **Grouper** enregistre le lien dans le projet. Un clic sur un membre sélectionne ensuite tout le groupe. **Dégrouper** rend chaque pièce indépendante sans la déplacer. Les numéros dans la scène permettent de repérer les pièces liées. Les raccourcis sont **Ctrl + G** pour grouper et **Ctrl + Maj + G** pour dégrouper. Sur Mac, remplacez **Ctrl** par **⌘**.

Sur téléphone, le bouton en bas à gauche bascule entre la bibliothèque et les propriétés sous le plateau.

Pour régler la taille d’une pièce, saisissez une valeur ou faites glisser le curseur sous le champ. L’option **Lier les axes** conserve les proportions. Désactivez-la pour régler les axes séparément. Un seul **Ctrl + Z** ou **⌘ + Z** annule tout le geste.

Utilisez la molette, le pincement à deux doigts ou les touches **+** et **−** pour zoomer sur le plateau. La touche **0** rétablit le cadrage. Si le navigateur avait déjà agrandi la page, **⌘ + 0** sur Mac ou **Ctrl + 0** sur PC rétablit également son zoom.

### Collections et profils des modèles

Dans **Construire → Objets 3D**, utilisez les catégories de la barre du bas ou ouvrez **Bibliothèques 3D** et choisissez un **Type de modèle**. Le bouton marque-page sur une vignette permet d’ajouter un modèle à plusieurs collections. Le bouton **Collections** permet de filtrer, renommer et supprimer ces listes. Elles sont partagées entre les deux bibliothèques pour un même compte sur ce navigateur. Supprimer une collection retire ses versions enregistrées. Les pièces placées et leurs profils restent dans les projets.

Pour une figurine ou un décor, ouvrez ce même marque-page puis **Créer un profil**. Vous pouvez aussi choisir un profil existant, le **Placer** ou le modifier. Dans le **Livre d’armée**, utilisez **Dupliquer le profil** pour changer sa taille, ses statistiques ou ses mots-clés indépendamment. Ces profils sont enregistrés dans le projet. Toutes les pièces d’un même profil partagent ses réglages. Les cartes, paquets et dés gardent leurs outils dédiés.

Pour conserver une version précise, sélectionnez la pièce puis **Enregistrer dans une collection** dans l’inspecteur. Vous pouvez également enregistrer un profil depuis le **Livre d’armée**. Choisissez une collection existante ou créez-en une et donnez un nom à la version. Un nom différent permet de conserver plusieurs variantes du même modèle. Le remplacement d’une version demande confirmation.

Dans **Collections**, choisissez la liste puis la vignette de la version et **Placer sur le plateau**. Vous pouvez choisir le camp. Sur un plateau sans livres, l’atelier demande confirmation avant d’activer les livres nécessaires à un profil d’armée. La copie garde ses dimensions, son apparence et ses statistiques. Elle reçoit une nouvelle position et reste indépendante du modèle enregistré. Les règles globales dépendent du jeu d’accueil. Les collections sont locales à ce navigateur et à ce compte. Une pièce placée est intégrée à la sauvegarde du jeu.

### Varier le décor à chaque partie

Dans **Construire → Objets 3D**, sélectionnez un décor, ouvrez **Générer** puis cochez **Régénérer à chaque partie**. Combinez les modèles avec **Ajouter un objet**. Testez avec **Aperçu** ou **Relancer**, puis cliquez sur **Appliquer** et enregistrez le projet. La quantité est un maximum. La fréquence par case, la distance minimale, la hauteur maximale et l’espace disponible peuvent réduire le nombre de copies.

L’original et les copies retouchées restent en place. Le serveur tire une seule disposition pour toute la table avant le déploiement. Les cases de départ et du parcours sont réservées. Une reconnexion ou un retour dans l’historique conserve la carte. Une nouvelle partie relance le tirage. Des contraintes très strictes peuvent donner le même résultat.

Sélectionnez le plateau pour retrouver les originaux ou **Figer ces copies**. Le générateur par profil du **Livre de plateau** possède aussi sa propre option **Régénérer à chaque partie**. Ses exclusions de zones et les surfaces autorisées s’appliquent avant la répartition des copies de l’inspecteur. Les deux réglages sont désactivés par défaut.

## Comprendre une action

**cm** mesure à plat selon les centimètres par case. **Cases** compte les transitions, avec zéro au départ, six voisins sur les hexagones et quatre sur une grille carrée. **Trajet** utilise la figurine sélectionnée. En partie, sélectionnez la figurine, survolez une destination puis cliquez sur une case autorisée. Le panneau affiche distance, pas, coût, surcoût, solde et motif de refus. La vitesse fixe le budget d’un déplacement. Les points d’action contrôlent le nombre de déplacements.

Le moteur recherche un trajet de coût minimal par l’algorithme de Dijkstra. Un pas coûte le maximum des coûts de terrain applicables. Une formation garde ses décalages sur la grille, utilise le plus petit budget des membres et paie le plus grand coût de chaque pas. Le moteur vérifie le socle et la hauteur de chaque membre, y compris le volume balayé entre cases. La tolérance concerne les bords et le relief. Un obstacle solide reste bloquant.

Un pont a un tablier, une largeur, une hauteur libre et des accès. Sur un pont axial, le tablier suit l’axe local X et le passage inférieur se fait en travers. L’option d’arrêt peut être désactivée indépendamment. Basculez entre dessus et dessous quand les deux sont disponibles. Un escalier relie deux niveaux par une case intermédiaire à mi-hauteur. Une porte s’ouvre depuis une case voisine et libère le passage dans le nouvel état.

Choisissez une cible par clic ou dans **Cibles et portes**. Chaque membre peut choisir son équipement. La prévisualisation indique les membres exclus, les dés regroupés par nombre de faces, les bonus, le couvert, les seuils et les effets. Chaque dé dont la valeur modifiée atteint le seuil compte une réussite. Le moteur applique les dégâts puis les règles de réussite ou d’échec par participant. La table de dés utilise une scène séparée, par pages de dix dés. Le journal permet de rouvrir un jet sans modifier la partie.

## Architecture et visibilité

- Le schéma optionnel `settings.astra` et les composants `Astra` sont définis dans `packages/game-schema/src/astra.ts`. Les anciens projets n’ont aucune migration à effectuer. Les modèles initiaux sont dans `packages/asset-library/src/astra.ts`.
- `packages/editor/src/astra.ts` gère les copies et la construction. `apps/web/src/astra` fournit les panneaux. Le studio, la table du salon et le serveur partagent les calculs de `packages/engine/src/astra`. Le rendu réutilise les points de passage validés dans `Scene.tsx` et `ProjectTable.tsx`.
- Le client propose une action avec une révision. Le serveur vérifie le joueur, les quotas et les conditions, puis produit les valeurs et avance la révision une fois. Les dés animés illustrent ce résultat. La reconnexion restaure l’état autorisé et une révision périmée est refusée.
- Le serveur filtre figurines, statuts et historique avant de calculer les différences réseau. Une figurine masquée reste visible pour son propriétaire. Les alliés, la proximité et les effets de révélation sont configurables. Les spectateurs voient par défaut la table publique. Le mode intégral donne accès aux figurines masquées. Un trajet qui active le camouflage réserve ses points de passage au joueur qui déplace la figurine.
- Le calcul présenté au joueur ignore les unités invisibles. Si une collision cachée empêche le trajet choisi, le serveur refuse l’action sans en donner la position ni proposer un détour. Les livres, dont les profils, les zones et les conditions de règles, sont publics. Ils ne doivent pas contenir de secrets de scénario.

## Validation

Les scénarios de `tests/astra.test.ts` vérifient les six voisins, le détour de cinq pas pour une distance de trois et un coût de six, le refus avec cinq points, les tailles de socle, le passage sur et sous le pont, les escaliers, le relief, la continuité des barrières Donjon après rotation, les formations, les quotas, les portes, les déclenchements de proximité, la durée des statuts, la dissimulation, le jet mixte 2d6 et 1d8 avec exclusion du troisième membre, la copie des livres, le redimensionnement et la génération reproductible. Les deux préréglages et Course aux balises sont joués jusqu’à leur terme par des bots.

`tests/astraRoom.test.ts` connecte deux joueurs et un spectateur à un serveur Colyseus local. Il vérifie les reconnexions des deux camps, les demandes en double et l’identité des jets. `tests/astra.spec.ts` couvre dans Chromium la création, l’import local, le brouillon, la pose et l’annulation, un déplacement de groupe, le retour arrière et les dés dans l’atelier et le salon.

Les tests `astraScenario` couvrent la réutilisation de groupes, la portée entre socles, les objectifs contestés, les capacités, les vues et les résultats. Une partie réseau à trois joueurs et un spectateur contrôle le double envoi d’une capacité et le crédit d’une victoire à deux alliés.

```sh
pnpm typecheck
pnpm exec vitest run tests/deployment.test.ts tests/workshopBooks.test.ts tests/astra.test.ts tests/astraScenario.test.ts tests/astraRoom.test.ts
pnpm --filter @tableverse/web build
pnpm exec playwright test tests/deployment.spec.ts tests/workshopBooks.spec.ts tests/language.spec.ts tests/astra.spec.ts tests/astraScenario.spec.ts tests/dice.spec.ts tests/projectInteraction.spec.ts
```

## Limites à connaître

- La carte accepte jusqu’à 24 × 24 cases, 250 objets, huit joueurs dans l’interface et douze membres par formation. La limite réseau de 256 000 octets pour une table peut être atteinte avant la limite du fichier de projet de 2 Mo.
- Il existe deux niveaux de circulation par case au maximum. Les socles sont circulaires et les obstacles utilisent des volumes orientés. Les collisions ne suivent pas chaque triangle d’un modèle. Les formations se déplacent en bloc, sans éclatement ni réorganisation automatique.
- Les rôles physiques sont prédéfinis. Les mots-clés et profils sont libres. Les règles classiques combinent sept déclencheurs et huit effets fournis. La vague 1 propose en complément dix verbes et des conditions composées. Ajouter un nouveau type de déclencheur ou un effet inédit demande encore une extension du moteur. Les conditions de fin disponibles sont l’élimination, le score cible et la limite de manches.
- La bibliothèque de livres indépendants ne se synchronise pas entre appareils. La langue de l’interface ne modifie ni le fichier du projet ni les identifiants de ses règles. Le journal conserve les trente derniers événements avant filtrage. Le retour en arrière est réservé au test local.
- Les tests locaux ne couvrent pas tous les assemblages de modèles, les performances aux limites de taille, une longue session en production, les appareils physiques ou le client Discord.
