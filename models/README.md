# Atelier de miniatures

Le fichier [BoardForge.blend](BoardForge.blend) contient 48 maillages originaux créés pour BoardForge, répartis dans sept collections. La première matière de chaque objet correspond à sa couleur personnalisable. Les noms techniques restent disponibles dans la propriété Blender `boardforge_kind`.

Pour utiliser une figurine seule, choisir un nouveau modèle dans la bibliothèque, le sélectionner et cliquer sur « Exporter en GLB ». Dans Blender, importer le fichier au format glTF 2.0 et activer l’aperçu des matériaux. Le GLB contient la géométrie, les couleurs de sommets et l’échelle. Les coordonnées sur la table et les composants de jeu restent dans le projet JSON.

L’import dans BoardForge accepte un GLB ou glTF intégré de 2 Mo au maximum avec un seul maillage statique et une primitive triangulée de 1 500 triangles au maximum. Les points sont recentrés et normalisés. Les matières, couleurs de sommets et animations de fichiers externes ne sont pas reprises. Utiliser la teinte et la texture de l’inspecteur pour le personnaliser.

## Régénérer

La source procédurale est [scripts/atelier.py](../scripts/atelier.py). Depuis la racine avec Blender 4.3.2 ou une version compatible, exécuter la commande suivante. Elle reconstruit le fichier Blender et le catalogue. Conserver toute modification manuelle dans une autre copie avant de régénérer.

```sh
blender -b --factory-startup --python-exit-code 1 -P scripts/atelier.py
```

Le script triangule les formes partagées dans Blender et conserve les matrices de chaque partie dans le catalogue de rendu. La scène web assemble ces éléments en une géométrie par modèle. Le serveur de jeu utilise uniquement les identifiants du schéma. Le chargement des miniatures dans l’éditeur est différé selon la zone de défilement.

La version livrée contient 23 330 triangles au total. Les tests contrôlent la correspondance des entrées du catalogue, le nombre de triangles, les couleurs personnalisables et la lecture du GLB exporté.
