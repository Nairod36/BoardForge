# Salons, avatars et voix

![Un joueur propose un duel. Sa bulle apparaît au-dessus du renard et le message reste dans la discussion du salon.](salon.png)

## Accès et durée

Le site hébergé ouvre les salons à la racine. Les routes `/#/games` et `/#/studio` ouvrent les jeux et la création. La version portable conserve son atelier local. Les anciens liens de partie, les liens de publication et les salles directes de l’atelier restent disponibles.

Un salon Colyseus garde son identifiant entre les parties. Il accueille jusqu’à 16 joueurs en attente et 8 spectateurs. La liste publique affiche uniquement les salons publics occupés. Toute personne qui reçoit le code d’un salon privé peut demander à le rejoindre. Une invitation contient uniquement le paramètre `room`. Le secret de reprise d’un joueur reste sur son navigateur. Le serveur conserve son empreinte dans la sauvegarde pendant sept jours après la dernière écriture.

L’hôte est un joueur connecté. S’il part, le premier joueur encore présent prend la main. Seul l’hôte peut lancer un projet, charger une publication autorisée ou terminer la partie. Le serveur valide la révision et la capacité, enregistre le changement puis diffuse à chaque personne sa propre vue. En partie, un siège laissé vide reste réservé pour éviter de transmettre des cartes secrètes. Entre deux jeux, les places sont réattribuées aux joueurs présents. Les positions, les flux audio et les messages de chat restent temporaires.

En attendant la partie, les joueurs indiquent qu’ils sont prêts et proposent un jeu intégré ou une revanche. Le serveur valide les identifiants de vote et efface les choix au changement de partie ou de rôle. Le vote reste consultatif. Le salon en mémoire conserve la définition initiale du dernier jeu pour la revanche. Une publication est rechargée et ses droits de visibilité sont revérifiés. La partie repart avec une nouvelle graine et sans les cartes de la manche précédente.

Les bulles de texte correspondent uniquement aux nouveaux messages effectivement reçus. Elles restent visibles de cinq à dix secondes, se remplacent par auteur, et disparaissent au changement de rôle. Le canal des joueurs n’est jamais transmis aux spectateurs. La discussion commune reste accessible pendant la session.

## Salons personnels

Chaque compte web peut ouvrir son salon par **Mon salon**. Le serveur crée le décor à la première ouverture et le recharge par identifiant stable. Seule la personne ayant présenté un justificatif à usage unique peut le modifier, même si le rôle d’hôte change. La connexion limitée aux avatars depuis Discord ne donne pas accès au salon personnel. Voir le [protocole des salons personnels](../api/rooms.md#salons-personnels).

## Apparence et compte

Dans **Mon avatar → Visage**, les huit animaux sont rejoints par **Garçon** et **Fille**. Le champ historique `animal` conserve ses identifiants et accepte aussi `boy` et `girl`. Les teintes facultatives `look.skin` et `look.hair` sont des couleurs hexadécimales à six chiffres. Le portrait et le modèle 3D utilisent la même palette. Les anciens profils restent valides. Le changement de profil se propage aux joueurs et spectateurs de chaque table du salon.

La migration Prisma `0004_avatar` ajoute un champ JSON facultatif. `GET /api/avatar` charge le profil de la session. `POST /api/avatar` valide le profil et écrit uniquement sur le compte de la session. Le salon reçoit le pseudo et l’apparence, sans adresse électronique ni identifiant de compte. Un identifiant aléatoire temporaire permet de garder les réglages de sourdine quand les sièges changent.

Les éléments du catalogue actuel sont gratuits. Le client peut proposer une apparence et le salon valide sa structure. Avant de proposer des achats, ajouter un inventaire côté serveur, des droits vérifiés à l’enregistrement et une preuve de profil vérifiable à la connexion et à chaque changement en salon. Le schéma de tenue seul ne garantit aucune propriété.

## Déplacements et audio

Un clic envoie une destination bornée avec `walk`. Le serveur calcule un chemin autour des tables. Au clavier, `drive` transmet la direction à chaque changement de touche, puis `null` à l’arrêt. Le serveur normalise les diagonales, limite la vitesse à 0,4 unité toutes les 50 ms et fait glisser le personnage le long des obstacles. Tant que la touche reste enfoncée, le client renvoie sa direction toutes les 240 ms. Sans ce signal, le déplacement s’arrête au bout d’une seconde puis reprend dès la prochaine direction reçue. L’affichage utilise la vitesse reçue pour anticiper au maximum 130 ms, en respectant les mêmes collisions et les préférences de réduction des animations.

Le micro est coupé à l’entrée. Le canal vocal est réservé aux joueurs ayant choisi de l’activer. Les spectateurs ont accès au texte commun et peuvent prendre une place dans le salon si elle est libre. Chaque auditeur ajuste le gain Web Audio de chaque voix en fonction des positions, avec un lissage de 75 ms. Le volume relatif est maximal jusqu’à trois unités, puis décroît jusqu’au bord du salon. Cette atténuation locale ne protège pas la confidentialité. Les joueurs qui veulent empêcher toute transmission doivent couper leur micro. Les joueurs peuvent aussi quitter le vocal ou couper individuellement un interlocuteur.

## Plusieurs tables

Un salon Colyseus conserve le placement dans la pièce et une session par partie. La première personne à une table peut lancer un jeu. Le serveur associe les connexions aux sièges de la partie et filtre les vues avec les mêmes règles que sur une table unique. Une personne en observation reçoit la projection publique. Chaque table diffuse aussi sa surface publique à tout le salon, y compris aux autres tables et aux personnes qui arrivent en cours de partie. Seule la table du joueur superpose sa projection privée. La caméra se déplace dans la scène existante du salon.

Les classiques et les jeux de la collection utilisent `TableSurface`. Les projets de l’atelier, les démonstrations comme Arcane Deck et les publications utilisent `ProjectSurface` lorsqu’ils sont joués dans un salon. Le serveur construit cette dernière à partir de la vue d’un spectateur, conserve les composants nécessaires au dessin et remplace chaque pioche par son nombre de cartes. Les autres tables ne reçoivent ni main, ni variables, ni journal privé. Un déplacement provisoire n’est transmis au salon que si son origine et sa destination sont publiques.

Le composant `BoardLayer` dessine le même plateau dans l’atelier et dans le salon. Le facteur d’échelle est uniforme et tient compte de la grille hexagonale, de la bordure et de l’épaisseur. Le serveur détermine les places à partir de la disposition publique initiale. Les mains occupent des emplacements distincts sur les bords opposés. Aux échecs les blancs voient la première rangée devant eux, les noirs la huitième. Les gestes sont reconvertis dans les coordonnées de la table. Un changement de tour ne retourne jamais le plateau.

La vue **Joueurs** (touche **1**) cadre le plateau, les joueurs et les spectateurs de la table. Le calcul tient compte de la place prise par les commandes et les cartes en main. La vue **Plateau** (touche **2**) rapproche la caméra pour manipuler les pièces. Les personnages peuvent alors sortir du cadre. Le bandeau des portraits reste accessible dans les deux vues et défile horizontalement si nécessaire. La vue **Salon** permet de voir les autres tables. La simulation locale de l’atelier reste indépendante.

Le serveur vérifie le siège actif, la révision et les gestes possibles avant de relayer un déplacement temporaire. Il masque l’origine des cartes dans la main et filtre la pioche, les mains, les choix et les mises. Un geste expire au relâchement, au changement de révision ou après 1,5 seconde de silence. Seule une action de jeu validée modifie la partie.

Les sauvegardes web contiennent les parties actives sous leur numéro de table et les empreintes des clés de reprise. Les votes, les déplacements, la diffusion audio et les fichiers partagés restent temporaires. Le serveur recalcule le trajet à chaque destination en évitant les rectangles occupés, puis avance toutes les 50 ms. Le client interpole les déplacements et les gestes.

Le lecteur demeure monté du choix du jeu au retour dans le salon. Le bouton **Musique et vidéo** reste accessible à table. La lecture, les commandes, la durée et les changements de titre suivent l’horloge du salon même pendant une partie. Le responsable d’une autre table ne reçoit aucun droit de modération sur cette file. L’ouverture de YouTube reste volontaire et son lecteur reste visible à côté du plateau. Les réglages de volume et de coupure du son restent personnels. L’atténuation liée à la distance reprend lorsque le joueur se relève.

Chaque salon garde une file en mémoire de 24 titres en attente. Les joueurs et les spectateurs peuvent ajouter YouTube, une ambiance ou un fichier audio. Le serveur déduit le nom de la présence et vérifie les droits de l’hôte actuel pour toute suppression, commande de lecture et vidéo directe. Les identifiants des entrées protègent contre les retraits du mauvais doublon. La durée des ambiances est calculée par le serveur. Pour les autres titres, la durée provient du lecteur de l’hôte et doit correspondre à l’entrée active. Les commandes de lecture restent disponibles sans durée.

Chaque membre peut charger un fichier autorisé avec un ticket individuel à usage unique valable 90 secondes. Le serveur contrôle la taille, les premiers octets et les droits lors du transfert. Les fichiers sont accessibles par une URL aléatoire tant que la diffusion reste active. Toute personne possédant cette URL peut lire le fichier. La limite globale est de 128 Mio, transferts compris. Un arrêt, le passage au titre suivant, un retrait ou la fermeture du salon supprime le fichier de la mémoire du serveur. Le serveur transmet un temps de lecture relatif que les clients recalent toutes les cinq secondes.

Le canapé et la télévision utilisent les coordonnées du salon, quel que soit son plan. Le navigateur lit les fichiers vidéo et projette le lecteur sur les coins de la télévision calculés avec la caméra. La vidéo continue même lorsque le moteur 3D ne redessine plus la pièce. Image, son, volume et atténuation avec la distance sont des choix locaux. Le canapé permet d’agrandir le lecteur. Les liens externes sont chargés sur demande depuis tout le salon. Le serveur conserve les entrées et la position de lecture en mémoire. Les clients web lisent les vidéos depuis leur hébergeur. Le lecteur YouTube utilise un document dédié `/cinema.html` et l’API IFrame officielle, avec ses règles de chargement propres. Le navigateur transmet seulement l’origine comme référent.

## Activité Discord

L’application `1581695510073315471` utilise une correspondance racine `/` vers `boardforge.duckdns.org/activity`. Nginx sert la page intégrable, les ressources, le catalogue public et la passerelle HTTP et WebSocket sous ce chemin. La page principale conserve ses protections contre l’intégration. Le profil renvoyé par le point d’entrée de l’activité est un profil invité.

Le SDK chargé sur le domaine de l’activité attend le signal READY. L’empreinte SHA-256 de l’identifiant d’application et de l’instance sert à regrouper les connexions. Elle ne prouve aucune identité Discord et ne donne aucun privilège de compte. Les salons de l’activité sont exclus de l’annuaire web. Ils disparaissent au départ de la dernière personne. Le bouton de connexion ouvre la page web `/#/discord-profile` via le SDK. Une session BoardForge authentifiée peut demander un code à usage unique de trois minutes avec `POST /api/avatar/discord-code`. L’activité échange le code via `POST /api/activity-profile` contre une autorisation temporaire de lire et enregistrer le pseudo et l’avatar. Seul ce point d’entrée de profil est exposé au relais. L’activité garde son autorisation en mémoire pour huit heures au maximum. Chaque accès vérifie la session web d’origine. Une déconnexion, un autre échange pour la même session ou un redémarrage de l’API rend l’autorisation inutilisable. Aucun lien permanent avec l’identité Discord n’est créé.

Quand le micro est bloqué dans l’activité, un joueur en écoute peut demander un lien à usage unique. Un second lien distinct est réservé au lecteur de vidéos externes dans le salon. Le SDK ouvre un onglet via `openExternalLink`. Le jeton aléatoire de 192 bits expire au bout de 90 secondes et est retiré du fragment d’URL dès l’ouverture. Une connexion Colyseus dédiée n’obtient aucun siège ni état de jeu. Le serveur attache le flux audio au profil qui a demandé le lien, avec les mêmes contrôles de taille et de débit que dans le jeu. Couper le micro ou quitter le vocal déconnecte le micro externe. Deux vidéos YouTube consécutives utilisent la même connexion. Quitter le salon, arrêter la diffusion ou changer de fournisseur termine la connexion du lecteur.

Ouvrez [BoardForge dans Discord](https://discord.com/activities/1581695510073315471) ou lancez l’activité depuis un canal vocal. Les amis qui rejoignent la même instance peuvent s’asseoir à la même table. Le salon remplit la surface fournie par Discord. Les commandes de la fenêtre Discord restent sous le contrôle du client.

[Accès des testeurs](https://support-dev.discord.com/hc/en-us/articles/21204493235991-How-Can-Users-Discover-and-Play-My-Activity) · [Réseau de l’activité](https://docs.discord.com/developers/activities/development-guides/networking)

### Documents destinés aux joueurs

Le site et l’activité utilisent les mêmes pages `/conditions.html` et `/confidentialite.html`. Leur source se trouve dans `docs/discord`. Le pied de page de l’accueil les ouvre dans un nouvel onglet. Dans le club Discord, le bouton en forme de bouclier utilise la commande `openExternalLink` du SDK pour que le joueur reste connecté.

Pour relire les textes dans le contexte du jeu, lancer `pnpm --filter @tableverse/web exec vite --mode legal-preview`. La version en ligne exclut les deux pages et leurs liens tant qu’un document contient un passage marqué par `<mark>` ou la mention « Brouillon à valider ». Le mode portable les exclut toujours.

Avant la publication, vérifier les coordonnées de l’éditeur et de l’hébergeur, les modalités de suppression et de conservation, les destinataires, les bases légales et les éventuels transferts internationaux. Indiquer la date d’entrée en vigueur, retirer les marqueurs de brouillon et vérifier le contenu des deux adresses publiées sans session avant de les renseigner dans Discord.
