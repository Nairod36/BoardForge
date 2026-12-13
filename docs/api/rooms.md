# Salles, reprise et confidentialité

L’hôte crée une salle avec Colyseus. L’option open rend la salle visible dans GET /tables. L’annuaire expose seulement le code, le nom, la capacité, les sièges libres et les nombres de joueurs et de spectateurs connectés. Le lien d’invitation ouvre le formulaire de participation.

Avec `spectate: true`, le serveur attribue un emplacement libre de −1 à −8, sans clé de siège. Ces identifiants distinguent les avatars debout et leurs gestes. Chaque emplacement est libéré au départ de son occupant. Les spectateurs partagent la même vue publique de la partie. Seuls les joueurs comptent pour le démarrage, peuvent réserver un objet avec `hold` et agir avec `intent`.

![Deux joueurs assis et huit spectateurs debout en vue Table](spectator-gallery.jpg)

Le premier message view transmet une clé de siège aléatoire de 32 octets au seul titulaire. La clé ne figure ni dans un lien, ni dans l’annuaire. Le serveur conserve son empreinte SHA-256. Le navigateur conserve localement les vingt dernières clés, indépendamment du compte de projets. Utiliser des profils de navigateur distincts sur un appareil partagé. La perte de la clé empêche de récupérer le siège. Le client tente une reconnexion après une coupure. Une sortie volontaire laisse les autres joueurs en attente. Pour reprendre, ouvrir Multijoueur et choisir une partie. Un retour valide réutilise le même siège et la même main. Une nouvelle connexion ne peut pas prendre une place réservée.

La sauvegarde serveur est un instantané privé de la définition, de l’état complet et des empreintes de sièges. Le processus écrit un fichier temporaire puis le renomme avant d’accepter l’action. Le répertoire .tableverse du serveur peut être déplacé via ROOM_DIRECTORY. Le conserver sur un disque persistant, hors du contenu servi par le Web. Les fichiers expirent après sept jours sans écriture et sont purgés au démarrage. La restauration exige une clé valide. Une salle tourne dans un seul processus. Ne pas partager son répertoire entre plusieurs processus. Chat et verrous sont éphémères.

Le serveur fixe le siège depuis la connexion. Chaque intention contient action et revision. Chaque destinataire reçoit une projection après suppression des objets masqués ou interdits, des mains adverses, des secrets de cartes, de la graine et des événements hors de son audience. La vue complète est envoyée à l’arrivée, aux changements de présence et sur resynchronisation. En mode patches, le serveur compare uniquement des projections déjà filtrées et envoie les pièces modifiées ou retirées, joueurs modifiés, dernier événement et compteurs. Un écart de révision provoque resync. Les verrous de manipulation expirent après huit secondes. Le navigateur anime les mouvements validés si les animations sont activées.

Les zones sont des rectangles XZ centrés sur l’entité. Leurs restrictions s’additionnent. Un propriétaire reste le seul à pouvoir manipuler son objet, même si ses équipiers le voient. Le premier siège peut recevoir le rôle de maître du jeu. Il peut déplacer et révéler les objets accessibles non verrouillés. Les mains restent privées. Les informations publiques telles que les variables globales, textes et scores ne doivent pas servir de stockage de secrets.

Limites de développement par processus : 100 salles, 2 à 16 joueurs, 8 spectateurs, définition de 256 000 octets, messages WebSocket de 8 Kio, 20 messages applicatifs par seconde et par connexion. Avant exposition Internet, configurer TLS, restrictions d’origine, limites en amont pour le matchmaking HTTP et quotas de disque. La conservation locale ne remplace pas une sauvegarde distribuée.


## Présence, messages et gestes

Le champ `presence` associe chaque participant à son avatar, son pseudo facultatif et son mode vocal. Le serveur déduit le siège de la connexion pour chaque message. Le profil est modifiable par `profile`. Le pseudo est limité à 20 caractères et ne remplace ni le nom du joueur dans la définition du jeu ni la clé de reprise. Le choix enregistré sur le navigateur est proposé à la prochaine connexion.

Les deux canaux de discussion acceptent 400 caractères par message. Chacun conserve ses 40 derniers messages en mémoire, avec une numérotation indépendante.

- **Joueurs** utilise `chat`. Le serveur ignore les envois des spectateurs et limite la diffusion aux joueurs. Dans chaque message `view` envoyé à un spectateur, y compris après une resynchronisation, `chat` est un tableau vide.
- **Spectateurs** utilise `spectatorChat`. Tous les participants peuvent y écrire et lire son historique dans `view.spectatorChat`.

![Les deux canaux vus par un joueur dans la discussion partagée](spectator-chat.jpg)

Le bouton de salut envoie 👋 dans le canal partagé. Le texte 👋 déclenche un salut pendant 1,8 seconde. Les messages déjà présents à la connexion ne rejouent pas les saluts.

La roue envoie un message `emote` contenant uniquement l’identifiant du geste (`wave`, `clap`, `laugh`, `cheer`, `heart`, `think`, `no` ou `yes`). Le serveur accepte un geste par participant toutes les 1,8 seconde. Il diffuse `{ seat, kind }` à toute la salle, spectateurs compris, indépendamment du tour et du vocal. Le geste ne modifie ni la partie ni le chat. Il expire localement et ne se rejoue pas à la reconnexion. La manipulation des pièces est prioritaire. Si les animations sont coupées, le symbole reste visible.

![La roue des huit émotes en vue Plateau](emotes.png)

Pendant un glisser, `hold` peut inclure une position temporaire. Le client espace ces envois de 120 ms au minimum. Le serveur vérifie la prise, les limites du plateau et la visibilité de la pièce au départ et au survol pour chaque destinataire de `grip`. Il ne diffuse pas la position des zones en cours de manipulation. La prévisualisation n’écrit rien dans la partie. Le geste final utilise le champ `pieceId` de l’événement filtré par audience. Seule une intention validée déplace la pièce.

## Vocal

Chaque joueur rejoint en mode `off`. Le mode `listen` reçoit le son sans demander le micro. Le mode `speak` active aussi la transmission. Les spectateurs n’ont pas accès au son. Le serveur relaie les trames aux autres joueurs de la même salle qui ont rejoint le vocal. Il fixe lui-même l’octet de siège et ne sauvegarde aucune trame. La liaison de production utilise WSS jusqu’au serveur, qui a accès à l’audio en clair. Les participants peuvent entendre et enregistrer ce qui leur est transmis.

Le navigateur capture en mono à 16 kHz avec un AudioWorklet et compresse chaque échantillon sur un octet par loi μ. Une trame binaire `audio` contient 640 échantillons, soit 40 ms. Le client coupe les silences et limite la file de lecture séparément pour chaque voix. Le quota audio distinct accepte 32 trames par seconde. Prévoir environ 128 kbit/s hors en-têtes par personne qui parle et par destinataire, avec une charge sortante proportionnelle au nombre de couples locuteur-auditeur. Aucun port supplémentaire ni service tiers n’est nécessaire.
