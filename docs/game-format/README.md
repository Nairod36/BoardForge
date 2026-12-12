# Contrat JSON v1

Un GameDefinition contient schemaVersion, metadata, board, entities, players, variables et rules. Les instances initiales ont un id unique, un nom et des components typés. Transform porte position, rotation et scale sous forme de triplets XYZ. Mesh contient le type et la couleur sRGB. Deck, Card et Dice ajoutent des capacités. Le plateau est centré en zéro. Les angles sont exprimés en degrés. Le format exporté ne contient ni session, ni historique de l'éditeur, ni état de partie.

GameState est créé depuis une copie de la définition. GameAction représente une intention non fiable. Seul le moteur produit un GameEvent après validation. GameSnapshot associe un état à sa révision et à une version de jeu. GameVersion désigne une définition figée au moment de sa publication. Les états de jeu privés ne sont jamais des documents publics.

L'import vérifie la taille, décode le JSON, applique les migrations connues puis valide avec Zod avant le remplacement transactionnel du brouillon. Une version future inconnue doit être refusée. Pour une évolution, ajouter un convertisseur pur et une fixture de régression avant de changer la version courante.

## Contraintes de l’implémentation

Le contrat exécutable est packages/game-schema/src/index.ts. Exemples complets dans apps/web/src/examples. L’éditeur limite le JSON à 2 Mo et les salles à 256 000 octets. Une définition utilise de 2 à 16 sièges, au plus 250 objets et un plateau de 2 à 24 cases par dimension. Le nom d’un objet ne sert jamais de clé.

| Champ | Signification |
| --- | --- |
| metadata | Nom et consignes de jeu |
| board | cols, rows, grid (square, hex ou none), color, thickness, cellSize et terrain par clé colonne,rangée |
| entities | id, name, group, locked, hidden et components |
| components | Transform, Mesh, Draggable et options Ownership, CustomProperties, Dice, Deck ou Card |
| players | Nom, couleur, points de vie et or de départ |
| settings | turns, seed, path de positions XYZ, bonuses par indice, claimCost et startingHand |
| variables | Dictionnaire numérique global |
| rules | Tableaux nodes et edges |

L’indice du propriétaire commence à zéro. Les composants personnalisés de cette version utilisent CustomProperties. Une nouvelle capacité typée s’ajoute au schéma et aux systèmes qui la consomment. Les modèles réseau projettent uniquement l’état de partie autorisé. Les types GameSnapshot et GameVersion préparent les futures sauvegardes et publications sans les rendre disponibles dans l’interface.

## Exemples

- Crystal Path utilise un pion par siège, un parcours ordonné, des bonus de case et une règle reliant le dé à la progression puis à la victoire. Les cases bonus du parcours ajoutent chacune trois points.
- Kingdom Tiles configure des jetons revendicables, un coût, un revenu par territoire et une comparaison du nombre de régions.
- Arcane Deck affecte un paquet à chaque siège et distribue trois cartes. Chaque carte porte son coût et son effet. Le graphe attribue les ressources et teste la vie adverse.

Les définitions ne contiennent aucun code. Les noms et les identifiants des trois jeux n’interviennent dans aucune branche du moteur.

## Ajouts compatibles de la version 0.2

Le schéma reste en version 1. Les champs facultatifs comprennent players[].team, settings.gameMaster, settings.phases, components.Visibility, Zone, PhysicsBody et Mesh.triangles ou Mesh.texture. Les paramètres de parcours et le plateau sont publics en salle. Les données privées sont portées par les composants ou les mains et filtrées avant sérialisation.

Un paquet accepte aussi l’ajout d’un fichier JSON de cartes ou d’un CSV UTF-8 de 100 ko au plus. Le total ne peut pas dépasser 100 cartes. Utiliser une ligne par carte et un séparateur virgule ou point-virgule. Le coût et la puissance sont des entiers de 0 à 100, l’effet est damage, heal ou gain.

```csv
name,cost,power,effect
"Soin, niveau 1",1,2,heal
Impulsion,2,3,damage
```
