# Tableverse · architecture de BoardForge

## État de départ
Le dépôt GitHub était vide au démarrage. Aucun historique, contrat, outillage ou branche à préserver. La première livraison est un monorepo pnpm et Turborepo, en TypeScript strict. Le parcours local doit fonctionner même sans serveur et sans compte.

## Frontières et dépendances

- apps/web assemble l'espace de travail React, le stockage local et les services facultatifs. Le navigateur garde le brouillon et permet son téléchargement.
- packages/game-schema définit les contrats et la validation Zod. packages/shared porte les utilitaires communs. packages/asset-library construit des entités sérialisables, sans charger de modèle distant.
- packages/editor gère les commandes, la sélection, les instantanés d'annulation et l'état d'essai via Zustand. Un geste produit une seule entrée d'historique. Sortir du test jette la copie.
- packages/renderer dessine des primitives et figurines procédurales Three.js avec React Three Fiber et Drei. Il convertit les coordonnées écran en points du plan XZ. packages/ui regroupe les contrôles. Les composants graphiques ne décident jamais du résultat d'une action.
- packages/engine transforme une intention validée et un état en nouvel état et événements. packages/rules-engine interprète des graphes bornés indépendamment de React Flow. Ils fonctionnent sous Node sans GPU. packages/physics isole les simulations Rapier du calcul des résultats.
- apps/multiplayer héberge les salles Colyseus. packages/networking définit les messages. La session détermine le joueur. L'hôte transmet une définition validée à la création. Le serveur conserve le paquet, la graine et les mains, applique les tours et construit une projection par destinataire.
- apps/api fournit les routes Fastify. packages/database isole PostgreSQL et Prisma. Une sauvegarde réseau exige une identité vérifiée et une requête limitée à son propriétaire. Rien de privé ne doit être placé dans une définition publique.

## Choix
Une définition est un document portable. Une entité possède une table de composants indexée par type, sans classe par jeu. Les transformations utilisent des mètres, des degrés et l'axe Y vertical. Le moteur et le rendu partagent les mêmes fonctions de grille. Les prototypes sont matérialisés avant sauvegarde. Les extensions de composants sont des données validées et inertes par défaut. Le moteur n’exécute aucun code utilisateur. Une grammaire de macros JSON distincte produit des commandes sous limites strictes.

Les sources de vérité sont séparées. Le projet en édition fait autorité localement. Une partie en ligne s'exécute exclusivement sur le serveur. Les versions publiées sont figées dans PostgreSQL par un déclencheur et référencées par identifiant dans les sauvegardes des parties. Les maillages et textures importés sont convertis localement en données bornées. La bibliothèque privée S3 enregistre des entités validées sans URI externe. Redis deviendra utile au passage à plusieurs processus. Aucun paiement dans le MVP.

Voir TASKS.md pour distinguer les éléments livrés des objectifs.

## Réalisation de la première version

Le monorepo contient trois applications et onze paquets. Le format et le moteur sont testés par Vitest hors navigateur. Le renderer utilise un canevas R3F à la demande. React Router gère la vue des règles, React Flow édite les graphes et TanStack Query charge les projets. Les contrôles suivent la composition shadcn/ui avec Radix Slot, CVA et Tailwind. Les icônes sont issues de Lucide et les primitives 3D sont construites localement.

Le paquet physics utilise Rapier pour calculer une trajectoire de rebond verticale qu’il met en cache. Le renderer anime ensuite la pièce et présente le résultat. Aucune décision de jeu ne dépend d’une simulation graphique. Les dés au-delà de six faces utilisent un indicateur numérique dans le panneau de partie, sans modèle polyédrique dédié.

Deux variantes du client sont générées. La version autonome embarque toutes ses dépendances et désactive les commandes nécessitant des services. La version servie utilise Colyseus et les routes Fastify. PostgreSQL conserve des copies privées créées explicitement par le titulaire de la session. La liste locale d’annulation contient au plus 60 modifications. Le journal de partie conserve les 50 événements les plus récents.


## Services en version 0.2

L’API expose les projets, profils, publications, avis et signalements. Le propriétaire provient de Better Auth. La fiche d’un jeu contient les métadonnées publiques et les avis. Les données du jeu sont relues côté serveur par Colyseus. Les salles privées et publiques utilisent des sièges invités indépendants du compte créateur. Les projections éliminent les objets inaccessibles, les cartes secrètes et les événements privés avant le calcul des différences réseau.

La persistance de salle repose sur un fichier privé par partie et un seul processus. Une mise en production horizontale devra remplacer le registre en mémoire et garantir un écrivain unique par partie. Le bucket S3 optionnel conserve les modèles personnels. L’API utilise le SDK S3 avec adressage par chemin pour les services compatibles, dont MinIO. Les macros sont compilées dans un processus restreint. Seul un lot validé peut atteindre l’historique de l’atelier.

La configuration du rendu reste indépendante du moteur. Le laboratoire Rapier calcule des trajectoires temporaires pour le test local. Les parties réseau conservent les règles de placement du moteur autoritaire. Le catalogue anglais traduit les commandes de l’interface. La définition et le texte de ses auteurs ne sont pas traduits automatiquement.
