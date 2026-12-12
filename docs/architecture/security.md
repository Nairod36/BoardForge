# Contrôles de sécurité de la version 0.2

## Portée

Tests de régression et analyse du fichier de verrouillage le 13 décembre 2026. Le service de test utilise PostgreSQL 17, un serveur compatible S3 sur la boucle locale et des sessions Better Auth. Ces contrôles ne certifient pas une infrastructure de production.

| Surface | Contrôle automatisé |
| --- | --- |
| Projets, versions, modèles | Deux comptes distincts, refus de lecture croisée des sources, origine de mutation, création et retrait, rejet des modifications SQL d’une publication |
| Modération | Vérification de la liste d’identifiants côté API, lecture restreinte des motifs |
| Salles | Actions périmées, place réservée, refus de l’usurpation, verrou, déconnexion, observation et reprise |
| Informations cachées | Filtrage des mains, des équipes, des zones et du journal avant création des différences par siège |
| Fichiers | Contrats Zod, contrôle de taille, bornes des buffers et refus des références de maillage externes |
| Commandes | Budget des graphes, limite de profondeur y compris pour les sous-graphes partagés, limites des macros et validation de la sortie du processus |
| Dépendances | Exécuter `pnpm install --frozen-lockfile` puis `pnpm audit` à la racine |

Le contrôle initial de production remontait 69 avis, dont trois critiques. Les mises à jour incluent Better Auth, Fastify, React Router, Zod, Vite, Vitest et Turborepo. Le client de stockage utilise maintenant le SDK S3. Le fichier patches/colyseus-core-nanoid.patch adapte les deux points d’entrée de Colyseus 0.16.26 à l’export nommé de nanoid 3. Le correctif est appliqué et contrôlé par pnpm. Réexaminer le correctif et les résolutions forcées à la prochaine mise à jour de ces paquets.

Le contrôle complet après mise à niveau indique zéro avis connu dans les 462 dépendances analysées. Ce constat est daté. Il ne garantit ni l’absence de failles inconnues ni la sûreté du déploiement.

## Avant un pilote exposé

- Déployer en HTTPS et WSS. Restreindre les origines, filtrer la création de salles au niveau du frontal et limiter les connexions par utilisateur.
- Isoler les services, stocker les secrets hors du dépôt et limiter les permissions S3. Tester le rétablissement hors machine de la base et des fichiers de salle.
- Utiliser une configuration de courriel vérifiée pour la récupération de compte. Les clés de siège sont indépendantes du compte et résident dans le stockage du navigateur.
- Faire examiner les protections de données, la journalisation, la modération, les quotas et les politiques de rétention. Ne pas exposer Vite ou les identifiants de développement au public.
