# Graphe v1

Depuis Règles, ajouter un événement « Dé lancé », une condition « Résultat du dé ≥ 4 » et une action « Ajouter des points ». Choisir la source et la valeur dans le panneau droit. La sélection chaîne le prochain nœud. Cliquer sur un lien le supprime. Le journal d'une partie affiche le résultat du parcours.

Les nœuds possèdent un id stable et des coordonnées visuelles x et y. Les arcs contiennent source et target. Une action validée produit un déclencheur. Le moteur suit les arcs sortants dans l'ordre du tableau en profondeur. Une condition fausse arrête sa branche. Un nœud partagé est exécuté au plus une fois par événement. Les valeurs sont lues au moment du passage, donc après les mutations précédentes. Les actions de fin de tour concernent le joueur sortant.

100 nœuds, 150 arcs, profondeur 32 et budget de 128 visites par intention. Les cycles, les références absentes et les arcs vers un événement sont interdits. Une exception abandonne la copie en cours. Les effets et sources autorisés figurent dans packages/game-schema. Les règles n'exécutent ni expression utilisateur ni script.

## Modèles de règles

Choisir un modèle, régler le seuil si proposé, puis cliquer sur **Ajouter la règle**. Une seule annulation retire toute la branche. Les pièces, paquets, relais et régions correspondants doivent exister dans le jeu. Chaque branche est composée de nœuds ordinaires et peut être modifiée après insertion, exportée, puis exécutée sans interface depuis Node.js.

| Usage | Modèles |
| --- | --- |
| Cartes et tours | Famille ou valeur, Correspondance avec pioche, Jouer ou piocher, Pioche unique, Distribution initiale uniquement, Une carte par tour, Sans défausse |
| Effets et victoire aux cartes | Dernière carte, Course aux cartes, Soin à la pioche, Duel de cartes |
| Figurines et régions | Contrôle de zone, Dernier camp, Conquête |
| Dés et économie | Dé gagnant, Course au dé, Revenu par tour, Fortune |

Le modèle Table de cartes combine six branches. Le joueur peut jouer ou piocher une fois. La distribution manuelle et la défausse sont bloquées. Un joker sans famille accepte toute carte. La condition de famille ou de valeur disparaît quand il ne reste aucune carte à piocher. Jouer la dernière carte déclenche la victoire.

Les sources `matches`, `repeated` et `cardUsed` valent 0 ou 1. Elles indiquent la compatibilité de la carte neutre, la répétition de cette intention dans le tour et l’existence d’une pioche ou d’un jeu de carte antérieur dans ce tour. `stock` compte les cartes à piocher dans les paquets visibles, déverrouillés et accessibles. L’effet `reject` abandonne l’intégralité de l’intention, y compris les effets déjà appliqués à la copie de travail. Son champ texte donne le motif du refus.
