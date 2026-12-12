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
