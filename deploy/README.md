# Déployer BoardForge sur un VPS

Cette configuration vise un serveur de test dédié à une seule instance. Elle sert le studio, Fastify et Colyseus sous une seule origine. Les comptes sont ouverts à l’inscription. La vérification par e-mail, la récupération de compte, les quotas globaux et les sauvegardes hors site restent à mettre en place avant un lancement public.

## Avant de lancer

- Utiliser Debian ou Ubuntu avec systemd, curl et un accès root. Prévoir un serveur disposant de suffisamment de mémoire pour compiler Vite et de place pour les images Docker. La charge maximale dépend des scènes et du nombre de salles.
- Créer un seul enregistrement A vers l’IPv4 publique. Retirer toute entrée AAAA qui ne rejoint pas ce serveur. Autoriser TCP 80 et 443 dans le pare-feu de l’hébergeur, conserver SSH. Le script ne modifie aucune règle SSH. Docker gère ses propres règles de publication de ports.
- Vérifier que les ports sont libres pour la première installation et que le nom de projet Compose `boardforge` est disponible. Le script ne remplace aucun serveur web existant.
- Lire le script de la révision à installer. Il utilise le dépôt Docker officiel si Docker est absent. Il demande à Certbot d’accepter les [conditions de Let’s Encrypt](https://letsencrypt.org/repository/) et de créer un compte sans adresse de notification. N’exécuter la commande que si cela convient.

## Suivre automatiquement main

Sur un VPS déjà installé avec une ancienne version du script, récupérer **le nouvel installateur**. L’exécuter une fois en root avec le nom du site et son IPv4. La même commande convient à une première installation. Dans cet exemple, remplacer le domaine et l’IP.

```bash
installer=$(mktemp)
curl -fsSL https://raw.githubusercontent.com/Nairod36/BoardForge/main/deploy/install.sh -o "$installer" &&
  bash "$installer" main atelier.example.org 192.0.2.10
rm -f "$installer"
```

Cette commande installe la tête de `main`, conserve la configuration existante, enregistre l’IPv4 attendue dans `/opt/boardforge/public-ipv4` et active `boardforge-update.timer`. Le service utilise uniquement des connexions sortantes vers le dépôt public et les registres de construction. Aucun jeton GitHub, accès SSH depuis GitHub ou port de déploiement supplémentaire n’est nécessaire.

**Limiter les droits d’écriture sur main.** Toute personne capable d’y faire accepter du code peut modifier le déploiement exécuté en root sur le VPS. Protéger cette branche et relire les changements de scripts, de configuration Docker et de migrations avant fusion. Le serveur ne vérifie pas les résultats de la CI.

### Fonctionnement

- Le minuteur démarre automatiquement après chaque redémarrage. Il vérifie la branche une minute après son activation, puis environ deux minutes après chaque exécution. Si plusieurs commits arrivent entre deux contrôles, seul le dernier est sélectionné. Le temps de construction s’ajoute à ce délai.
- Le service lit uniquement `refs/heads/main`. Si le SHA est identique à celui de `current`, il ne lance aucune commande Docker. Une panne GitHub, un verrou occupé ou une erreur DNS reporte le déploiement. Le verrou est partagé avec le renouvellement TLS et les installations manuelles.
- Le serveur télécharge le commit exact et construit les images pendant que les joueurs continuent à jouer. Le processus multijoueur actif annonce la mise à jour aux clients et suspend les nouvelles parties et revanches. Chaque partie privée, publique ou Discord compte dès que ses sièges sont attribués et qu’au moins un joueur est connecté. Un salon en attente, une partie terminée ou une table désertée ne bloque pas le déploiement.
- Après la dernière partie, les clients voient un compte à rebours de 30 secondes. La reprise d’une partie interrompt ce décompte. Si le feu vert tarde plus de 20 minutes, la pause est levée et le déploiement est reporté au prochain contrôle, sans expulsion forcée. L’installateur utilise la commande interne `drain.mjs` du conteneur en cours et son répertoire temporaire privé. Une perte du dialogue avant validation annule la pause après 30 secondes.
- Une fois le feu vert obtenu, le serveur exporte PostgreSQL, applique les migrations puis contrôle à nouveau l’accord du processus avant de basculer. La première installation depuis une version dépourvue de cette commande suit encore l’ancien mécanisme. Les contrôles HTTPS vérifient le studio, l’API, les salles et le SHA servi par Nginx. Le lien `/opt/boardforge/current` change après validation. Les joueurs peuvent subir une brève déconnexion.
- Si la bascule échoue, le script tente de réactiver les images précédentes et contrôle à nouveau le site. Après un échec de préparation ou de déploiement, le même SHA attend 30 minutes avant une nouvelle tentative. Un autre commit est pris en compte dès le contrôle suivant.
- Au démarrage de Nginx, une négociation TLS interrompue sur la page d’accueil (code curl 35) déclenche jusqu’à quatre nouveaux essais à une seconde d’intervalle. La vérification du certificat reste obligatoire. Cette règle vaut aussi lors du retour à la version précédente.
- Les migrations doivent rester compatibles avec la version précédente. Le retour arrière ne restaure ni la base ni les fichiers des salles. Une migration partiellement appliquée peut nécessiter une intervention. En cas d’erreur persistante, suspendre le minuteur et examiner le journal.
- Le serveur garde les sept derniers exports automatiques dans `/opt/boardforge/backups/automatic`. Après une mise à jour réussie, il conserve la révision active et la précédente, et retire les anciennes copies automatiques non modifiées et leurs étiquettes d’images. Les installations et exports manuels sont conservés. Surveiller aussi la place prise par le cache de construction de Docker.

### Version affichée sur le site

L’accueil et l’administration affichent la version intégrée au site pendant la compilation. Sur chaque VPS, le premier déploiement utilise la version du `package.json` racine, par exemple `0.3.1`. À chaque nouvelle révision activée, le numéro de correctif augmente d’une unité (`0.3.2`, puis `0.3.3`). Plusieurs commits déployés ensemble comptent pour une seule mise à jour. Une réinstallation du même commit, un report ou un échec ne consomment aucun numéro.

La valeur active se lit avec `grep '^BOARDFORGE_VERSION=' /opt/boardforge/current/release.env`. Si l’ancien installateur a effectué la première mise à jour, cette ligne apparaîtra à la suivante. Pour passer à une autre série, modifier la version racine, par exemple en `0.4.0`. Les compilations locales et autonomes utilisent cette version de base. Le fichier `/version.txt` conserve le SHA Git complet.

### Contrôle, pause et reprise

```bash
systemctl list-timers boardforge-update.timer
journalctl -u boardforge-update.service -n 50 --no-pager
git -C /opt/boardforge/current rev-parse HEAD
curl -fsS https://atelier.example.org/version.txt
git ls-remote --refs https://github.com/Nairod36/BoardForge.git refs/heads/main
```

Après le déploiement, les trois dernières commandes doivent indiquer le même SHA. Pour déclencher un contrôle immédiat, lancer `systemctl start boardforge-update.service`. Le délai de 30 minutes reste applicable après un échec.

Pour suspendre les contrôles, utiliser `systemctl disable --now boardforge-update.timer` et attendre la fin d’un éventuel déploiement en cours. Pour reprendre, utiliser `systemctl enable --now boardforge-update.timer`. Si la version installée est antérieure à l’ajout du suivi automatique, relancer le nouvel installateur avec `main`.

### Test du déploiement sans VPS

Depuis la racine du dépôt, lancer `bash deploy/test-update.sh`. Le test crée un dépôt Git temporaire, publie plusieurs commits et vérifie l’activation, l’absence de redémarrage inutile, le verrouillage, les échecs et la rétention. Les services Docker, systemd, DNS et HTTPS sont simulés. Pour valider aussi le modèle Compose à chaque mise à jour, définir `COMPOSE_CLI` avec le chemin absolu du binaire autonome Docker Compose.

## Installation manuelle à un commit précis

Si le suivi automatique est actif, le suspendre avant de fixer une révision. Cette commande ne le réactive pas.

Dans un clone Git de confiance sur le serveur, en tant que root, remplacer les deux valeurs d’exemple. Le script télécharge le commit exact depuis le dépôt public et contrôle son identifiant. Il est possible de le relancer après correction d’un problème de réseau ou de configuration.

```bash
bash deploy/install.sh "$(git rev-parse HEAD)" atelier.example.org 192.0.2.10
```

La première exécution génère quatre secrets aléatoires dans `/opt/boardforge/production.env`, accessibles uniquement à root. Le mot de passe SSH et le jeton DNS ne sont jamais demandés par le script. Conserver une copie sécurisée de cette configuration. Les mises à jour la réutilisent. Une seule installation peut fonctionner à la fois.

Les images sont construites successivement pour limiter le pic mémoire. Le service de migration réutilise l’image du serveur. Chaque installation manuelle écrit un export PostgreSQL au format personnalisé dans `/opt/boardforge/backups` avant la migration. Ces exports locaux ne protègent pas d’une perte du disque. Limiter leur rétention selon la capacité du serveur. Les salles utilisent un volume séparé et peuvent subir une courte interruption lors d’une mise à jour.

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

### Ancienne adresse DuckDNS

Pour `DOMAIN=boardforge.fr`, conserver `boardforge.duckdns.org` sur la même IPv4 et le port 80 ouvert pour ACME. Nginx redirige les requêtes vers `https://boardforge.fr` avec un code 308 et conserve le chemin et les paramètres. Le navigateur conserve le fragment. Les autres installations n’activent pas cet alias.

Le premier contrôle automatique sans nouvelle révision déclenche le service de renouvellement une fois. Il émet le certificat distinct `boardforge-duckdns` avec le compte Certbot existant. Le minuteur vérifie ensuite les deux certificats deux fois par jour. Un échec DuckDNS est signalé dans le journal et ne déclenche pas de retour arrière du site principal. En mode épinglé ou pour réessayer après une correction DNS, lancer `systemctl start boardforge-renew.service`.

```bash
journalctl -u boardforge-renew.service -n 30 --no-pager
curl -sSI 'https://boardforge.duckdns.org/?room=TEST&table=2'
```

Configurer la cible Discord de la racine `/` sur `boardforge.fr/activity` et distribuer les nouvelles versions mobiles. Les clients qui limitent leur origine ou ouvrent un WebSocket doivent utiliser directement le nouveau domaine.

## Choix techniques

- Nginx sert les fichiers Vite avec empreinte et précompression gzip. Le HTML est revalidé et les réponses de l’API et des salles ne sont pas stockées. Les requêtes WebSocket transitent sous `/rooms/`. Nginx masque les paramètres des liens dans son journal d’accès.
- Les processus Node sont non privilégiés, avec un système de fichiers en lecture seule et un espace temporaire borné. Seules les salles écrivent sur leur volume. La base ne publie aucun port. Le compte d’administration sert aux migrations et aux sauvegardes. Le rôle du serveur de jeu lit uniquement les colonnes nécessaires des versions jouables via une politique PostgreSQL.
- Les petits modèles privés sont stockés en base pour éviter un service objet supplémentaire sur le VPS. S3 reste disponible dans les autres configurations. Redis n’est pas requis pour une instance Colyseus.
- `BEHIND_PROXY=1` suppose un seul mandataire de confiance. Ne pas exposer directement les ports Node. Le processus de renouvellement vérifie le certificat deux fois par jour et recharge Nginx après validation.
- Le test navigateur avec `BOARDFORGE_TLS_TEST=1` utilise uniquement un banc local sur `https://127.0.0.1:8443` avec certificat de test. `TEST_DATABASE=1` écrit des comptes et publications de test et doit être réservé à une base isolée.

## Administration

Le panneau d’administration est servi sur `https://<domaine>/#/admin`. Un bouton « Administration » apparaît aussi dans « Mon compte » pour les administrateurs. Il donne accès aux statistiques, aux comptes (rôle, déconnexion forcée, suppression), aux jeux publiés (masquer ou réafficher) et aux signalements.

Le rôle est stocké dans la colonne `User.role` (`user` ou `admin`). La migration `0008_admin` promeut le plus ancien compte nommé `DODO`. Pour promouvoir un autre compte depuis le serveur :

```bash
cd /opt/boardforge/current
docker compose -p boardforge --env-file /opt/boardforge/production.env --env-file release.env -f compose.production.yaml \
  exec -T db psql -U postgres -d boardforge -c "UPDATE \"User\" SET role='admin' WHERE email='adresse@example.org';"
```

`ADMIN_USER_IDS` (identifiants séparés par des virgules) reste disponible comme accès de secours. Un administrateur est aussi modérateur.

## Boutique, grades et points

Tout se gère depuis `/#/admin` : onglets Boutique, Grades et Skins, et fiche de chaque joueur (clic sur son nom) pour créditer ou débiter des points, attribuer un grade et offrir des skins. La boutique est fermée par défaut ; les administrateurs la voient en aperçu sur `/#/shop`.

- Dans **Mon avatar**, les filtres Gratuits et Premium indiquent le mode d’accès. Acquis regroupe les achats, les cadeaux et les articles inclus dans le grade actif. Un article verrouillé proposé à zéro point doit être obtenu avant de pouvoir l’enregistrer.
- La migration `0012_wardrobe` réserve six nouveaux articles en points. Le tigre coûte 500 points, l’auréole 250, les lunettes pilote 180, le haut Orbite 300, le cristal 150 et les chaussures ailées 200. La migration conserve les réglages d’ouverture et les anciens articles. Modifier les prix dans **Boutique** et les droits dans **Skins**. Rendre un article libre empêche de le facturer même si l’offre reste active.
- Chaque mouvement de points est journalisé (`PointsEntry`) avec son motif et l’administrateur à l’origine.
- Un skin verrouillé (`LockedCosmetic`) ne peut être enregistré sur un compte que s’il est possédé, inclus dans le grade actif du joueur, ou porté par un administrateur. Les invités sans compte ne sont pas contrôlés dans les salles.
- Les packs de points en argent réel sont prêts dans le catalogue mais restent « Bientôt » : aucun prestataire de paiement n’est branché (`paymentsEnabled()` dans `apps/api/src/shop.ts`).
- Les points et l’expérience gagnés en jouant sont décrits ci-dessous.

## Niveaux et récompenses de partie

Chaque compte a un niveau global (`User.xp`) et un niveau par jeu (`GameProgress`). Un niveau coûte 100 XP, puis 50 XP de plus à chaque niveau. Les gains se règlent dans l’onglet Progression de l’admin, qui affiche aussi les classements.

- À la connexion à une salle, un joueur connecté à son compte demande un ticket à usage unique (`/api/play-ticket`, valable deux minutes). Le serveur de jeu l’échange via la fonction SQL `claim_play_ticket` : son rôle `room_reader` ne lit toujours pas les comptes.
- À la fin d’une partie, le serveur appelle `record_play` pour chaque compte assis. La base vérifie que le jeu est publié publiquement, qu’assez de joueurs sont connectés et que la limite quotidienne n’est pas atteinte, puis crédite XP, niveau du jeu et points (avec le bonus de grade) en une transaction.
- Les brouillons, jeux non listés et parties en solo ne rapportent rien, pour éviter qu’un jeu fabriqué pour se terminer en un coup serve à accumuler des points.
- Les joueurs de l’activité Discord et de l’application mobile ne sont pas encore reliés à leur compte et ne gagnent rien pour l’instant.

## Robots

Quand une table attend des joueurs, un joueur assis peut compléter les places vides avec des robots de niveau Facile, Moyen ou Difficile. Cela fonctionne pour tous les jeux : catalogue, duel et jeux de la communauté joués au tour par tour.

- Les robots jouent uniquement via `act()`, exactement comme une personne au même siège : ils ne peuvent rien faire d’interdit.
- Facile joue au hasard. Moyen prend une victoire immédiate, évite d’offrir une victoire à l’adversaire et choisit le meilleur coup selon le score ou le matériel. Difficile simule des parties (Monte-Carlo) en remélangeant les cartes cachées : il ne lit ni les mains adverses ni l’ordre de la pioche.
- La réflexion tourne dans un fil séparé (`botWorker.mjs`) pour ne jamais ralentir les autres tables. Difficile réfléchit environ 1,2 s par coup.
- Une table reprise après un redémarrage retrouve ses robots. Une table où il ne reste que des robots ne bloque pas les mises à jour.
- Les parties avec robots rapportent une part réglable des gains (onglet Progression, 50 % par défaut, 0 pour désactiver). Le nombre minimum de joueurs compte alors les robots.
- Les tables enfants des salons (hall avec plusieurs tables) ne proposent pas encore de robots.
