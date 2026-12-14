# Suivi de livraison

## Applications mobiles

- [x] Compiler séparément le joueur mobile et exclure l’atelier, les projets et la navigation sociale du site.
- [x] Tester les parcours tactiles, l’invitation, les salons, le jeu multijoueur, la rotation et la suppression de compte.
- [x] Produire un APK de test vérifié et valider l’Android App Bundle.
- [x] Compiler pour appareil iPhone et simulateur avec Xcode 26 et produire les artefacts depuis GitHub sur main.
- [x] Préparer les textes, visuels, aperçus et instructions des deux boutiques.
- [ ] Valider le partage natif, la modération et le vocal sur appareils physiques.
- [ ] Renseigner les secrets de distribution de l’éditeur et effectuer les tests internes Play et TestFlight.

## Validé

- [x] Ajouter les avatars Garçon et Fille aux huit animaux, avec portraits, tenues et couleurs de peau et de cheveux
- [x] Cadrer les joueurs et spectateurs au lancement de la partie et garder les portraits accessibles en gros plan
- [x] Propager les changements d’apparence aux autres tables du salon

- [x] Garder le même salon et la même scène 3D pour les classiques, les projets, les démonstrations et les publications
- [x] Adapter le plateau et la caméra au jeu et à la place du joueur, avec les coordonnées des échecs lisibles des deux côtés
- [x] Montrer les plateaux et gestes publics aux autres tables tout en filtrant les mains et zones privées
- [x] Conserver le lecteur et la file du salon pendant les parties, les changements de table et le retour au salon

- [x] Afficher le bilan des parties, les victoires de la série et les actions de sortie ou de revanche
- [x] Vérifier l’accord de chaque joueur de Rafale et redistribuer sans changer de salle
- [x] Réserver l’atelier web et les règles aux comptes connectés et isoler leurs brouillons
- [x] Déplacer les neuf titres illustrés vers Communauté et associer chaque publication à son créateur
- [x] Classer les jeux par gemmes, avec un vote réversible par compte et publication

- [x] Enrichir les avatars 3D et les portraits avec huit animaux et cinq tenues complètes
- [x] Afficher neuf émotes illustrées avec libellés, raccourcis et gestes synchronisés
- [x] Conserver les salons classiques et ajouter un salon personnel privé par défaut avec code stable
- [x] Prévisualiser et sauvegarder le décor, les matériaux, les lumières et six figurines au choix
- [x] Distinguer l’hôte de session du propriétaire, y compris après déconnexion

- [x] Examiner le dépôt et documenter l’architecture, les étapes et le format
- [x] Structurer les espaces pnpm, verrouiller les dépendances et contrôler les types
- [x] Créer une scène 3D, une caméra pilotable, un plateau et deux grilles
- [x] Construire une bibliothèque procédurale et les outils de transformation
- [x] Vérifier l’historique, l’import, l’export et l’isolation du test
- [x] Simuler des parties, des tours, des cartes et des dés sans navigateur
- [x] Vérifier deux clients avec serveur autoritaire et projections privées
- [x] Éditer un graphe visuel et exécuter la règle
- [x] Sauvegarder et restaurer des projets PostgreSQL via Fastify et Better Auth
- [x] Tester les victoires de Crystal Path à 2, 3 et 4 joueurs, Kingdom Tiles et Arcane Deck
- [x] Générer et ouvrir le fichier HTML autonome sans requête HTTP

Voir [la matrice de validation](docs/roadmap/mvp.md) pour le détail des 23 priorités.


## Itération 0.2

- [x] Reconnexion, reprise persistante, annuaire public, chat, spectateurs, verrous et interpolation
- [x] Projections par siège, équipe et zone, rôle de maître du jeu et envois différentiels
- [x] Projections orthographiques, sélection rectangulaire et tracé de parcours avec bonus
- [x] Modèles statiques glTF/GLB à données intégrées et textures PNG/JPEG/WebP
- [x] Laboratoire Rapier local, pause, relecture et avance image par image
- [x] Distribution et défausse, import CSV/JSON de cartes, phases et variables de test
- [x] Extension des règles et validation de la profondeur des graphes partagés
- [x] Publication immuable, galerie, recherche, favoris, avis, profil et modération
- [x] Sauvegarde de modèles réutilisables dans un bucket privé compatible S3
- [x] Commandes structurées, validation, annulation et relecture de scénarios
- [x] Macros JSON bornées dans un processus séparé et interface de fournisseur IA
- [x] Choix français/anglais pour les contrôles de l’atelier et les services
- [x] Scénario de charge à 16 clients, contrôle des dépendances, tests Chromium dont gestes tactiles émulés

## Préparation du serveur de test

- [x] Construire le studio pour une origine HTTPS et acheminer Colyseus sous /rooms
- [x] Tester PostgreSQL avec des rôles séparés pour les comptes et pour la lecture des jeux
- [x] Tester les modèles privés en base et la création de salles à partir des publications
- [x] Vérifier la configuration Compose et les scripts, la compression, le cache, les routes HTTP et le proxy WebSocket sur banc local
- [x] Ajouter le suivi de main par systemd, le contrôle du SHA servi et le retour aux images précédentes
- [x] Tester les changements de branche, les échecs de déploiement et la rétention sur un dépôt local isolé
- [ ] Activer le minuteur sur le VPS et comparer la révision HTTPS à main après une mise à jour réelle
- [ ] Installer sur le VPS, vérifier le certificat public, réaliser un renouvellement à blanc et tester une restauration hors site

## Paquets, mesures et règles

- [x] Ajouter six paquets intégrés, un générateur numéroté, un départ Table de cartes et un éditeur de 250 cartes
- [x] Distribuer des mains privées et synchroniser les faces des cartes neutres jouées
- [x] Mesurer en 3D, calibrer les distances, compter les unités dans un disque ou un cône et valider les obstacles opaques
- [x] Ajouter 18 modèles sous forme de graphes éditables et testables en mode simple

## Création guidée et figurines

- [x] Ajouter les modes simple et expert, cinq points de départ et la prévisualisation sans écraser le brouillon
- [x] Intégrer 132 maillages Blender, leur fichier source, le catalogue extensible et la recherche
- [x] Ajouter sept collections KayKit CC0, les favoris locaux et le chargement à la demande
- [x] Lire OBJ et STL, importer un lien brut GitHub et documenter les bibliothèques externes
- [x] Ajouter les animations de déplacement, de carte et d’impulsion, avec une commande de réduction des mouvements
- [x] Ajouter la quatrième démo, le contrôle de relais, les budgets d’actions et les tests de victoire et de synchronisation

## Travaux ouverts

- [ ] Vérifier sur appareils physiques, mesurer les performances GPU et auditer le déploiement avant exposition publique
- [ ] Vérification d’adresse et récupération de compte avec distribution de courriels, administration et modération détaillée
- [ ] Étendre le lobby, la gestion d’hôte, les rôles, le brouillard de guerre et la physique continue multijoueur
- [ ] Ajouter les formats audio et SVG assaini, les scènes glTF complexes et la gestion de gros fichiers
- [ ] Étendre la programmation visuelle, les plateaux modulaires, les règles de campagne et les outils de cartes
- [ ] Localiser les diagnostics moteur et serveur, les textes des exemples et les journaux produits en français
- [ ] Ajouter les abonnements et licences de duplication, la navigation communautaire complète et les profils enrichis
- [ ] Intégrer un fournisseur IA sur consentement explicite et isoler tout éventuel langage général dans une infrastructure dédiée

Les paiements et la marketplace ne font pas partie du MVP.
