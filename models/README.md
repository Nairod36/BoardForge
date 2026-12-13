# Atelier de miniatures

Le fichier [BoardForge.blend](BoardForge.blend) contient 154 maillages originaux créés pour BoardForge, répartis dans seize collections. La première matière de chaque objet correspond à sa couleur personnalisable. Les noms techniques restent disponibles dans la propriété Blender `boardforge_kind`.

Pour utiliser une figurine seule, choisir un nouveau modèle dans la bibliothèque, le sélectionner et cliquer sur « Exporter en GLB ». Dans Blender, importer le fichier au format glTF 2.0 et activer l’aperçu des matériaux. Le GLB contient la géométrie, les couleurs de sommets et l’échelle. Les coordonnées sur la table et les composants de jeu restent dans le projet JSON.

BoardForge accepte les OBJ (faces convexes, indices positifs ou relatifs), les STL (binaires ou ASCII, axe Z vers le haut), ainsi que les GLB et glTF 2 intégrés à un seul maillage statique et une seule primitive triangulée. Limites communes de 2 Mo, 4 500 sommets et 1 500 triangles après triangulation. Pour un modèle plus lourd, ouvrir une copie dans Blender, appliquer les transformations, simplifier le maillage et exporter un OBJ sans textures. Les points sont recentrés et normalisés. Les matières, couleurs de sommets et animations de fichiers externes ne sont pas reprises. Utiliser la teinte et la texture de l’inspecteur pour le personnaliser.

## Régénérer

La source procédurale est [scripts/atelier.py](../scripts/atelier.py). Depuis la racine avec Blender 4.3.2 ou une version compatible, exécuter la commande suivante. Elle reconstruit le fichier Blender et le catalogue. Conserver toute modification manuelle dans une autre copie avant de régénérer.

```sh
blender -b --factory-startup --python-exit-code 1 -P scripts/atelier.py
```

Le script triangule les formes partagées dans Blender et conserve les matrices de chaque partie dans le catalogue de rendu. La scène web assemble ces éléments en une géométrie par modèle. Le serveur de jeu utilise uniquement les identifiants du schéma. Le chargement des miniatures dans l’éditeur est différé selon la zone de défilement.

La version livrée contient 99 688 triangles au total. Les tests contrôlent la correspondance des entrées du catalogue, le nombre de triangles, les couleurs personnalisables et la lecture du GLB exporté.

## Tables du salon

Les 22 modèles dont l’identifiant commence par `club` comprennent le matériel de jeu, les paysages, les golems, les voiliers et l’aérostat. Les salons réutilisent les maillages de l’atelier. Le moteur applique les couleurs des joueurs, les valeurs et les illustrations des cartes au moment de l’affichage.

## Figurines et créatures

Dans **Objets**, les catégories **Figurines** et **Créatures** proposent respectivement 39 et 20 pièces. Les 36 miniatures ci-dessous précèdent les pièces des salons. Dans le jeu, la couleur de chaque pièce se règle indépendamment et les détails conservent leurs couleurs.

Dans **Figurines**, cherchez **azur** ou **cendre** pour isoler une escouade de science-fiction. Chacune compte trois soldats en armure et trois machines. Leurs équipements font partie du maillage. Les règles, les équipes et les capacités sont à définir dans le jeu.

![Les deux escouades, les douze aventuriers et les douze créatures](aventuriers.png)

## Collections intégrées

Dans **Objets**, choisir une catégorie ou chercher une pièce. Les huit nouvelles collections BoardForge sont Océan, Monuments, Cosmos, Ferme, Échecs, Trésors, Biomes et Voyages.

Ouvrir **Bibliothèques 3D** pour parcourir les 638 modèles de Kay Lousberg intégrés à BoardForge. Cliquer sur un aperçu pour placer le modèle sur la première case disponible près du centre. Cliquer sur le cœur pour conserver un favori dans ce navigateur. La recherche accepte le nom français ou les mots du nom de fichier anglais. Remettre la couleur à blanc pour restaurer les couleurs d’origine. Les collections incluses fonctionnent aussi hors ligne dans la version portable.

Les sept collections sources sont distribuées sous [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Les fichiers distribués ici sont des adaptations pour le plateau. Les liens pointent sur les révisions exactes utilisées.

| Collection originale de Kay Lousberg | Modèles intégrés |
| --- | ---: |
| [City Builder Bits](https://github.com/KayKit-Game-Assets/KayKit-City-Builder-Bits-1.0/tree/63976910ca04d16f0fc531b9c614244be8128713) | 33 |
| [Furniture Bits](https://github.com/KayKit-Game-Assets/KayKit-Furniture-Bits-1.0/tree/96d5930a8dbdb363409bbc2d3341718b00e17c9c) | 53 |
| [Space Base Bits](https://github.com/KayKit-Game-Assets/KayKit-Space-Base-Bits-1.0/tree/6dfbcac9927d06283752c4defd4882cfe0d29666) | 57 |
| [Dungeon Remastered](https://github.com/KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0/tree/b0ca9bd96a8072ab36a3a5464f00ed1e06a16d07) | 155 |
| [Medieval Hexagon Pack](https://github.com/KayKit-Game-Assets/KayKit-Medieval-Hexagon-Pack-1.0/tree/84fa4e91af6a88989be7c99e0891cede11f2ca38) | 137 |
| [Restaurant Bits](https://github.com/KayKit-Game-Assets/KayKit-Restaurant-Bits-1.0/tree/153c8a7535b48237854cb54ff6890679f8c574d1) | 141 |
| [Halloween Bits](https://github.com/KayKit-Game-Assets/KayKit-Halloween-Bits-1.0/tree/6dc69bf6b2fa766a985754f35ec6a0324090e6c6) | 62 |

Pour régénérer la sélection externe, utiliser Python 3 avec Pillow, Git et Blender 4.3.2. Depuis la racine, lancer la commande ci-dessous avec un dossier de cache dédié hors du dépôt.

```sh
python3 scripts/kaykit.py ../cache-kaykit
```

Le script contrôle les révisions et les licences, regroupe les éléments d’un même objet, applique la palette de l’atlas au centre de chaque triangle, puis réduit les maillages de 1 501 à 3 200 triangles dans Blender. Il ignore les modèles plus lourds. Les couleurs peuvent différer légèrement de la texture d’origine. Les données finales contiennent les positions quantifiées, les indices et une couleur par triangle. Seuls les modèles sélectionnés sont exportés en GLB depuis l’inspecteur. Les fichiers sources KayKit restent dans leurs dépôts respectifs.

## Autres bibliothèques

Dans **Bibliothèques 3D → Autres sources**, ouvrir [Kenney](https://kenney.nl/assets), [Quaternius](https://quaternius.com/), [Poly Pizza](https://poly.pizza/), [Poly Haven](https://polyhaven.com/models), [Sketchfab](https://sketchfab.com/3d-models?features=downloadable) ou [Fab](https://www.fab.com/). Télécharger un modèle autorisé, décompresser l’archive éventuelle et cliquer sur **Choisir un fichier**. Il faut vérifier les conditions propres au modèle, notamment la possibilité de le redistribuer dans un projet éditable, et conserver les crédits exigés. La licence des packs KayKit ne s’applique pas à ces autres sources.

Pour les fichiers publics sur GitHub, ouvrir le fichier sur GitHub puis copier le lien **Raw** sur le domaine `raw.githubusercontent.com`. Le coller dans le champ dédié et cliquer sur **Importer le lien**. Le navigateur charge et valide le fichier une fois. Le projet conserve sa géométrie sans connexion au compte GitHub. Les fichiers techniques annexes, archives ZIP et pages de présentation ne sont pas des modèles.

Exemple de lien direct pour un banc KayKit sous CC0, à importer comme géométrie monochrome pour comparer avec le banc en couleurs de la collection Ville.

[bench.obj](https://raw.githubusercontent.com/KayKit-Game-Assets/KayKit-City-Builder-Bits-1.0/63976910ca04d16f0fc531b9c614244be8128713/addons/kaykit_city_builder_bits/Assets/obj/bench.obj)

## Les 48 nouvelles pièces BoardForge

![Aperçu dans le moteur 3D des huit nouvelles catégories de figurines](collection.png)
