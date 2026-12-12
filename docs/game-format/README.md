# Contrat JSON v1

Un GameDefinition contient schemaVersion, metadata, board, entities, players, variables et rules. Les instances initiales ont un id unique, un nom et des components typés. Transform porte position, rotation et scale sous forme de triplets XYZ. Mesh contient le type et la couleur sRGB. Deck, Card et Dice ajoutent des capacités. Le plateau est centré en zéro. Les angles sont exprimés en degrés. Le format exporté ne contient ni session, ni historique de l'éditeur, ni état de partie.

GameState est créé depuis une copie de la définition. GameAction représente une intention non fiable. Seul le moteur produit un GameEvent après validation. GameSnapshot associe un état à sa révision et à une version de jeu. GameVersion désigne une définition figée au moment de sa publication. Les états de jeu privés ne sont jamais des documents publics.

L'import vérifie la taille, décode le JSON, applique les migrations connues puis valide avec Zod avant le remplacement transactionnel du brouillon. Une version future inconnue doit être refusée. Pour une évolution, ajouter un convertisseur pur et une fixture de régression avant de changer la version courante.
