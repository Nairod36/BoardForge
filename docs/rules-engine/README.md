# Graphe v1

Depuis Règles, ajouter un événement « Dé lancé », une condition « Résultat du dé ≥ 4 » et une action « Ajouter des points ». Choisir la source et la valeur dans le panneau droit. La sélection chaîne le prochain nœud. Cliquer sur un lien le supprime. Le journal d'une partie affiche le résultat du parcours.

Les nœuds possèdent un id stable et des coordonnées visuelles x et y. Les arcs contiennent source et target. Une action validée produit un déclencheur. Le moteur suit les arcs sortants dans l'ordre du tableau en profondeur. Une condition fausse arrête sa branche. Un nœud partagé est exécuté au plus une fois par événement. Les valeurs sont lues au moment du passage, donc après les mutations précédentes. Les actions de fin de tour concernent le joueur sortant.

100 nœuds, 150 arcs, profondeur 32 et budget de 128 visites par intention. Les cycles, les références absentes et les arcs vers un événement sont interdits. Une exception abandonne la copie en cours. Les effets et sources autorisés figurent dans packages/game-schema. Les règles n'exécutent ni expression utilisateur ni script.
