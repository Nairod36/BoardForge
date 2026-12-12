# Ordre de livraison et critères de passage

1. **Atelier local** · Démarrer sans serveur métier. Afficher une vraie table 3D. Orbiter, déplacer et zoomer la caméra. Créer un plateau et régler les grilles carrée et hexagonale. Insérer, glisser, recolorer, transformer et supprimer une figurine. Annuler un geste. Retrouver le projet après rechargement et import. Vérifier que quitter le test laisse la définition intacte.
2. **Partie** · Lancer des dés reproductibles, mélanger et piocher sans dupliquer de carte. Alterner les joueurs et refuser une intention hors tour. Tester sous Node et dans un navigateur.
3. **Réseau** · Créer une salle Colyseus et rejoindre avec un second client. Vérifier tour, mouvement, synchronisation et absence de secrets dans les messages. Prévoir ensuite reconnexion, spectateurs, présence et verrous temporaires.
4. **Règles et projets** · Composer et exécuter une règle visuelle sérialisée. Rejeter les cycles et borner le coût. Enregistrer et rouvrir un projet PostgreSQL avec contrôle du propriétaire.
5. **Exemples** · Décrire Crystal Path, Kingdom Tiles et Arcane Deck via les mêmes composants et règles. Tester victoire, ressources et confidentialité. Ne jamais commuter sur le nom d'un jeu.
6. **Produit** · Versions immuables, authentification complète, galerie, gouvernance, import sécurisé, stockage S3, tests de charge et audit. Étendre terrain, visibilité, rôles, cartes, physique et localisation. En dernier lieu ajouter les commandes IA réversibles et le scripting isolé hors processus.

À chaque étape, vérifier les types, les tests, le build et les parcours affectés. Mesurer le rendu sur une référence documentée avant toute revendication de 60 FPS.

## Itération 0.2

1. Rendre les parties récupérables. Vérifier le retour au même siège après une coupure, le refus des usurpations, le filtrage par équipe et zone, la synchronisation des spectateurs et la découverte des seules salles publiques.
2. Améliorer l’atelier. Tester la projection orthographique, la sélection de plusieurs pièces, les parcours, la gestion des cartes et les commandes structurées annulables.
3. Séparer les copies privées des publications. Tester le gel d’une version, les droits du créateur, la découverte, le profil, le signalement et le retrait.
4. Rejouer les tests de bout en bout, mesurer un scénario de charge et préciser les limites de cette livraison dans TASKS.md.
