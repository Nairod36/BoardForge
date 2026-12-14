# Créer un scénario jouable à plusieurs

Dans **Atelier → Créer un jeu → JDR & Wargames**, ouvrez une copie de l’un des quatre modèles. Le bouton **Annuler** rétablit le projet précédent tant que l’historique est ouvert. Exportez en JSON ou sauvegardez dans **Mes projets** pour conserver plusieurs versions. Le brouillon du compte est enregistré sur l’appareil.

## Pourquoi ces choix de jeu

Dans les [règles de base de Donjons & Dragons](https://www.dndbeyond.com/sources/dnd/free-rules/playing-the-game), la description d’une situation, le choix du joueur et la résolution d’une incertitude se répondent. Pour que la fiche serve aussi en dehors du combat, chaque rencontre propose deux approches. Vous choisissez les talents sollicités, le seuil commun, deux dénouements et leurs récompenses. L’aide, le risque de l’échec et le temps restant donnent une raison de discuter avant le jet. Le premier joueur peut assurer la narration tout en jouant son héros.

Dans [les explications du studio Warhammer sur Spearhead](https://www.warhammer-community.com/en-gb/articles/UEz03s9C/warhammer-studio-interview-fine-tuning-the-nail-biting-finishes-of-spearhead/), les objectifs temporaires et les usages concurrents d’une ressource renouvellent la décision du joueur. Dans BoardForge, un contrat dépense un point de commandement qui aurait aussi pu soutenir une figurine. Le déplacement de la couronne et la tempête obligent à revoir le plan. Les activations alternées limitent l’attente entre deux décisions.

Ces quatre jeux originaux utilisent les figurines de l’atelier et la table existante dans le salon.

| Modèle | Décision centrale | Victoire |
| --- | --- | --- |
| Les Bastions d’ambre | Tenir plusieurs forts ou concentrer ses forces autour de la couronne | 2 points par majorité locale, 3 au bastion couronné |
| Les Passeurs du Vide | Choisir entre transport direct, relais et interception | 4 points par noyau livré à sa porte ou sur une case voisine |
| Les Veilleurs de Roncelune | Séparer le groupe pour ouvrir les sceaux ou rester ensemble pour se protéger | Lever les trois sceaux et vaincre le gardien |
| Le Bal des faux visages | Revenir à la scène après deux témoignages ou chercher un troisième indice | Identifier le coupable avant la fin du temps ou la limite de soupçon |

## Composer une variante

1. Dans **Carte**, sélectionnez un pinceau et touchez les cases. Le plateau comprend neuf lignes et neuf colonnes. Placez les quatre départs, même pour un test à deux. Les trois sites, les départs et les rencontres finales doivent être distincts et reliés. Utilisez Plaine pour effacer un obstacle. Le pinceau Adversaire ajoute ou retire une figurine.
2. Dans **Règles**, donnez un nom au jeu et choisissez entre deux et quatre places. Fixez la durée en manches, le seuil et les ressources. En wargame, réglez le budget et activez éventuellement les contrats. En JDR, prévoyez une à trois actions par héros et choisissez si J1 mène le récit. Ses notes sont masquées aux autres participants pendant la partie. Elles font partie du fichier exporté et de la définition du projet.
3. Dans **Figurines**, réglez les profils, les modèles, la mobilité, les dés, la sauvegarde et les talents. Les cinq profils permettent de recruter trois unités distinctes en wargame ou de sélectionner un héros en JDR. Les PNJ suivent une routine automatique. En mode enquête, vous pouvez supprimer tous les adversaires pour privilégier la déduction.
4. Dans **Récit**, écrivez les deux choix de chaque rencontre. Une approche alternative coûte une énergie pour lancer deux d20 et garder le meilleur. Son seuil augmente de un. Sans énergie, l’échec augmente la menace de deux. Chaque tentative manquée réduit le seuil suivant de deux. Les héros gagnent ensemble de l’expérience. À trois points, le héros actif choisit une amélioration.
5. **Tester** fait jouer chaque rôle localement. Les flèches permettent de rejouer une décision dans la limite de l’historique. Pour jouer à plusieurs, utilisez **En ligne** ou, depuis une table du salon, **Choisir un jeu → Mon projet** sur le même appareil. Pour les jeux fournis, les catégories **Wargame** et **JDR** sont accessibles directement dans **Jeux intégrés**.

## Recouper les témoignages

Dans **Le Bal des faux visages**, les six invités partagent les mêmes signes distinctifs. Une couleur de masque, un motif de broche ou un parfum désigne trois personnes. Deux indices laissent un ou deux suspects possibles. Ouvrez le dossier pour comparer les signes et rayer des hypothèses sur votre écran. Ces marques disparaissent à la fermeture du dossier. Sur la scène, le groupe peut renoncer à accuser et retourner enquêter au prix d’une action. Les variantes enregistrées avec quatre suspects gardent leurs indices d’origine.

## Lire le plateau

Les points turquoise marquent les destinations. Les cercles rouges signalent les adversaires à portée et les verts les alliés à soigner. Sélectionnez une figurine puis touchez une case, ou faites glisser la figurine active. Le menu de caméra permet de passer de la vue de groupe aux figurines. **Dossier** indique les positions, la progression, les pouvoirs, les indices et le détail des jets. **Actions** permet notamment de se reposer, d’employer son équipement ou de prendre un contrat. Les contrats coûtent un point de commandement et rapportent deux points en fin de manche si leur condition est remplie.

La distance est orthogonale. Vous pouvez traverser les cases occupées par des alliés, mais la destination doit rester libre. Une ruine coupe la vue. Les bois ralentissent et protègent. Un vortex s’emploie avec son jumeau, pour un pas supplémentaire. Une source soigne au début de la manche. La braise enlève un point de vie quand on s’y arrête. En combat, chaque d6 atteint sa cible sur 4+ sauf talent particulier. Chaque réussite provoque une sauvegarde et deux six ajoutent une blessure directe.

## Contrat technique

La définition JSON v1 porte le mode dans `settings.edition` et les paramètres dans `settings.campaign`. Les quatre modes sont `citadels`, `rift`, `briar` et `masque`. Le format de scénario impose un plateau, cinq profils, trois sites et une condition finale propre au modèle. Un scénario ne combine pas ces règles avec un graphe libre. La progression reste attachée à la partie en cours.

Le serveur tire une nouvelle graine à chaque lancement en ligne. Une intention désigne un choix légal de la révision actuelle. Le serveur résout coûts, dés, cibles et conditions finales. La projection retire les choix des autres joueurs, les notes du meneur, les branches inconnues et l’identité du coupable avant la fin. Les spectateurs reçoivent la position publique. Une victoire collective crédite chaque joueur, une défaite collective ne crédite personne. La série traite séparément une égalité compétitive.
