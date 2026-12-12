# Projets privés

Fastify écoute sur 127.0.0.1:3001. Vite relaie /api. Configurer la même origine dans BETTER_AUTH_URL et dans le navigateur. Les comptes par adresse et mot de passe passent par Better Auth sous /api/auth. Le secret de session reste côté serveur.

| Requête | Réponse |
| --- | --- |
| GET /api/projects | Les 100 dernières sauvegardes du compte, ordre décroissant |
| POST /api/projects | Crée une copie avec la définition JSON validée, renvoie id et createdAt |
| GET /api/projects/:id | Renvoie la définition du propriétaire ou 404 |

Les requêtes exigent une session et la création exige une origine autorisée. Le propriétaire provient de la session et ne peut pas être choisi dans la charge utile. Limite de 2 Mo et de 90 requêtes par minute par adresse IP, 20 sur les routes d'authentification. Le brouillon local appartient au profil du navigateur, reste sur l'appareil après déconnexion et ne se synchronise pas automatiquement avec la base. Chaque sauvegarde distante est une nouvelle copie privée.

En production, prévoir HTTPS, vérification d'adresse, réinitialisation de mot de passe, purge des sauvegardes, politiques de rétention, sauvegardes de la base et supervision. Les identifiants de Compose sont réservés au développement local.
