# Déployer BoardForge sur un VPS

Cette configuration vise un serveur de test dédié à une seule instance. Elle sert le studio, Fastify et Colyseus sous une seule origine. Les comptes sont ouverts à l’inscription. La vérification par e-mail, la récupération de compte, les quotas globaux et les sauvegardes hors site restent à mettre en place avant un lancement public.

## Avant de lancer

- Utiliser Debian ou Ubuntu avec systemd, curl et un accès root. Prévoir un serveur disposant de suffisamment de mémoire pour compiler Vite et de place pour les images Docker. La charge maximale dépend des scènes et du nombre de salles.
- Créer un seul enregistrement A vers l’IPv4 publique. Retirer toute entrée AAAA qui ne rejoint pas ce serveur. Autoriser TCP 80 et 443 dans le pare-feu de l’hébergeur, conserver SSH. Le script ne modifie aucune règle SSH. Docker gère ses propres règles de publication de ports.
- Vérifier que les ports sont libres pour la première installation et que le nom de projet Compose `boardforge` est disponible. Le script ne remplace aucun serveur web existant.
- Lire le script de la révision à installer. Il utilise le dépôt Docker officiel si Docker est absent. Il demande à Certbot d’accepter les [conditions de Let’s Encrypt](https://letsencrypt.org/repository/) et de créer un compte sans adresse de notification. N’exécuter la commande que si cela convient.

## Installation ou mise à jour

Dans un clone Git de confiance sur le serveur, en tant que root, remplacer les deux valeurs d’exemple. Le script télécharge le commit exact depuis le dépôt public et contrôle son identifiant. Il est possible de le relancer après correction d’un problème de réseau ou de configuration.

```bash
bash deploy/install.sh "$(git rev-parse HEAD)" atelier.example.org 192.0.2.10
```

La première exécution génère quatre secrets aléatoires dans `/opt/boardforge/production.env`, accessibles uniquement à root. Le mot de passe SSH et le jeton DNS ne sont jamais demandés par le script. Conserver une copie sécurisée de cette configuration. Les mises à jour la réutilisent. Une seule installation peut fonctionner à la fois.

Les images sont construites successivement pour limiter le pic mémoire. Le service de migration réutilise l’image du serveur. Chaque exécution écrit un export PostgreSQL au format personnalisé dans `/opt/boardforge/backups` avant la migration. Ces exports locaux ne protègent pas d’une perte du disque. Limiter leur rétention selon la capacité du serveur. Les salles utilisent un volume séparé et peuvent subir une courte interruption lors d’une mise à jour.

Le premier démarrage de Nginx ne sert que le défi HTTP et la redirection. Après émission du certificat, le script redémarre le service web, vérifie les trois routes HTTPS depuis la machine, actualise le lien `current` et active le renouvellement automatique. Vérifier ensuite les routes depuis un autre réseau.

```bash
curl -fsS https://atelier.example.org/api/healthz
curl -fsS https://atelier.example.org/rooms/tables
```

La première route doit renvoyer `{"ok":true}`. La seconde doit renvoyer une liste JSON, vide si aucune salle publique n’est ouverte. Ouvrir l’éditeur sur deux navigateurs, créer une salle, rejoindre avec le code, lancer un dé et vérifier les deux écrans.

## Exploitation

```bash
cd /opt/boardforge/current
dc=(docker compose -p boardforge --env-file /opt/boardforge/production.env --env-file release.env -f compose.production.yaml)
"${dc[@]}" ps
"${dc[@]}" logs --tail 60 api multiplayer web
systemctl list-timers boardforge-renew.timer
journalctl -u boardforge-renew.service -n 30
"${dc[@]}" run --rm -T --no-deps certbot renew --dry-run --cert-name boardforge
```

En cas d’échec avant la première activation, se placer dans `/opt/boardforge/releases/<commit>` pour utiliser les mêmes commandes. Si l’émission du certificat échoue, corriger la résolution DNS et l’accès public au port 80 avant de relancer le script. Si une image de serveur est recréée manuellement, recharger Nginx pour actualiser les adresses du réseau Docker.

Les volumes `boardforge_data`, `boardforge_rooms` et `boardforge_certs` contiennent les données durables. Ne pas utiliser `docker compose down -v`. Pour une copie cohérente, interrompre les écritures des services API et multijoueur pendant une maintenance, exporter PostgreSQL avec `pg_dump -U postgres -d boardforge -Fc` depuis le conteneur db et copier le répertoire des salles. Chiffrer les sauvegardes et tester leur restauration sur un environnement isolé. Un retour à une révision antérieure impose de vérifier sa compatibilité avec les migrations appliquées. Aucune restauration automatique destructive.

## Choix techniques

- Nginx sert les fichiers Vite avec empreinte et précompression gzip. Le HTML est revalidé et les réponses de l’API et des salles ne sont pas stockées. Les requêtes WebSocket transitent sous `/rooms/`. Nginx masque les paramètres des liens dans son journal d’accès.
- Les processus Node sont non privilégiés, avec un système de fichiers en lecture seule et un espace temporaire borné. Seules les salles écrivent sur leur volume. La base ne publie aucun port. Le compte d’administration sert aux migrations et aux sauvegardes. Le rôle du serveur de jeu lit uniquement les colonnes nécessaires des versions jouables via une politique PostgreSQL.
- Les petits modèles privés sont stockés en base pour éviter un service objet supplémentaire sur le VPS. S3 reste disponible dans les autres configurations. Redis n’est pas requis pour une instance Colyseus.
- `BEHIND_PROXY=1` suppose un seul mandataire de confiance. Ne pas exposer directement les ports Node. Le processus de renouvellement vérifie le certificat deux fois par jour et recharge Nginx après validation.
- Le test navigateur avec `BOARDFORGE_TLS_TEST=1` utilise uniquement un banc local sur `https://127.0.0.1:8443` avec certificat de test. `TEST_DATABASE=1` écrit des comptes et publications de test et doit être réservé à une base isolée.
