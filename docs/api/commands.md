# Plans de création

« Commandes du projet » accepte un tableau JSON de 1 à 64 commandes, 100 ko maximum dans l’interface. Les opérations s’exécutent dans l’ordre sur une copie. Toute référence invalide ou incohérence au contrôle final rejette le lot. L’application passe par une seule entrée d’historique. Les noms d’identifiants utilisent lettres ASCII, chiffres, tirets ou soulignés, sans clé héritée de Object.

```json
[
  {"op":"createEntity","kind":"die","name":"Dé","id":"d1","position":[0,0,0]},
  {"op":"createTeam","name":"Sable","seats":[0]},
  {"op":"createVariable","key":"reserve","value":4},
  {"op":"createVictoryCondition","id":"arrivee","source":"die","trigger":"roll","opTest":">=","value":5},
  {"op":"validateGame"},
  {"op":"simulateGame","seed":98,"actions":[{"type":"roll","id":"d1"}]}
]
```

Le schéma Command dans packages/game-schema/src/index.ts décrit également createBoard, updateEntity, createComponent, createRule, createDeck, createCard, createPhase et createTerrain. Le budget de simulation couvre 128 intentions dans une simulation. Plusieurs simulations se partagent ce budget. Aucun résultat simulé ne modifie le plateau.

L’interface CreationProvider de packages/editor/src/commands.ts accepte une consigne, une copie du projet et un signal d’annulation. La réponse du fournisseur passe obligatoirement par prepare. Aucun fournisseur ni envoi vers un modèle distant ne sont activés dans cette version.

## Relecture

En test local, la section Scénario permet de revenir en arrière et de rejouer les intentions depuis la graine initiale. Une nouvelle action remplace la suite du scénario. Le fichier exporté contient une commande simulateGame et exige la même définition. Une modification directe de variable ou une lecture physique arrête l’enregistrement des intentions. Redémarrer le test pour enregistrer à nouveau.

## Macros déclaratives

Dans la version avec API, connecter un compte puis ouvrir Commandes du projet → Macros en ligne. L’utilisateur choisit explicitement d’envoyer le seul lot de texte à POST /api/compile. La réponse est validée et prévisualisée localement. Seul le clic sur Appliquer change le projet.

```json
[
  {"op":"repeat","count":3,"commands":[
    {"op":"createEntity","id":"pin_${i}","kind":"tree","name":"Pin ${i}","position":[{"$axis":[-1,1]},0,0]}
  ]}
]
```

Le compteur part de zéro. La chaîne `$i` devient un entier. Le marqueur `${i}` insère son texte. L’expression `$axis` calcule la position initiale plus le compteur multiplié par le pas. Les répétitions imbriquées et tout langage externe sont refusés.

Chaque requête lance un processus Node dédié avec un environnement vide, droits restreints, entrée et sortie bornées, limite de 32 Mio de vieux tas V8 et délai maximal de 1,5 seconde. Le compilateur n’interprète que des valeurs JSON. Son budget est de 6 000 visites et de 64 commandes produites. L’API admet deux traitements simultanés par instance et dix demandes par minute par adresse. Ces bornes ne sont pas une isolation système pour du JavaScript arbitraire. Tout langage général nécessiterait un exécuteur distinct, une limite mémoire système, une politique réseau et un audit.
