# Salons, avatars et voix

![Un joueur propose un duel. Sa bulle apparaît au-dessus du renard et le message reste dans la discussion du salon.](salon.png)

## Accès et durée

Le site hébergé ouvre les salons à la racine. Les routes `/#/games` et `/#/studio` ouvrent les jeux et la création. La version portable conserve son atelier local. Les anciens liens de partie, les liens de publication et les salles directes de l’atelier restent disponibles.

Un salon Colyseus garde son identifiant entre les parties. Il accueille jusqu’à 16 joueurs en attente et 8 spectateurs. La liste publique affiche uniquement les salons publics occupés. Toute personne qui reçoit le code d’un salon privé peut demander à le rejoindre. Une invitation contient uniquement le paramètre `room`. Le secret de reprise d’un joueur reste sur son navigateur. Le serveur conserve son empreinte dans la sauvegarde pendant sept jours après la dernière écriture.

L’hôte est un joueur connecté. S’il part, le premier joueur encore présent prend la main. Seul l’hôte peut lancer un projet, charger une publication autorisée ou terminer la partie. Le serveur valide la révision et la capacité, enregistre le changement puis diffuse à chaque personne sa propre vue. En partie, un siège laissé vide reste réservé pour éviter de transmettre des cartes secrètes. Entre deux jeux, les places sont réattribuées aux joueurs présents. Les positions, les flux audio et les messages de chat restent temporaires.

En attendant la partie, les joueurs indiquent qu’ils sont prêts et proposent un jeu intégré ou une revanche. Le serveur valide les identifiants de vote et efface les choix au changement de partie ou de rôle. Le vote reste consultatif. Le salon en mémoire conserve la définition initiale du dernier jeu pour la revanche. Une publication est rechargée et ses droits de visibilité sont revérifiés. La partie repart avec une nouvelle graine et sans les cartes de la manche précédente.

Les bulles de texte correspondent uniquement aux nouveaux messages effectivement reçus. Elles restent visibles de cinq à dix secondes, se remplacent par auteur, et disparaissent au changement de rôle. Le canal des joueurs n’est jamais transmis aux spectateurs. La discussion commune reste accessible pendant la session.

## Apparence et compte

La migration Prisma `0004_avatar` ajoute un champ JSON facultatif. `GET /api/avatar` charge le profil de la session. `POST /api/avatar` valide le profil et écrit uniquement sur le compte de la session. Le salon reçoit le pseudo et l’apparence, sans adresse électronique ni identifiant de compte. Un identifiant aléatoire temporaire permet de garder les réglages de sourdine quand les sièges changent.

Les éléments du catalogue actuel sont gratuits. Le client peut proposer une apparence et le salon valide sa structure. Avant de proposer des achats, ajouter un inventaire côté serveur, des droits vérifiés à l’enregistrement et une preuve de profil vérifiable à la connexion et à chaque changement en salon. Le schéma de tenue seul ne garantit aucune propriété.

## Déplacements et audio

Le client envoie une destination bornée. Le serveur détermine le chemin autour du plateau et avance d’au plus 0,48 unité toutes les 100 ms. Les positions sont diffusées pendant les déplacements. L’interface interpole les mouvements et applique les préférences de réduction des animations.

Le micro est coupé à l’entrée. Le canal vocal est réservé aux joueurs ayant choisi de l’activer. Les spectateurs ont accès au texte commun et peuvent prendre une place dans le salon si elle est libre. Chaque auditeur ajuste le gain Web Audio de chaque voix en fonction des positions, avec un lissage de 75 ms. Le volume relatif est maximal jusqu’à trois unités, puis décroît jusqu’au bord du salon. Cette atténuation locale ne protège pas la confidentialité. Les joueurs qui veulent empêcher toute transmission doivent couper leur micro. Les joueurs peuvent aussi quitter le vocal ou couper individuellement un interlocuteur.

## Extension Discord envisagée

Le bouton Discord copie déjà une invitation web au salon. Pour permettre ensuite une partie intégrée dans Discord, créer une application avec une activité et un point d’entrée dédié. Les préparatifs suivants restent à réaliser.

1. Configurer les correspondances d’URL du proxy pour le client, l’API et le WebSocket. Garder les restrictions d’encadrement du site principal. Définir une politique d’intégration limitée à l’origine de l’activité.
2. Charger le SDK dans cette entrée uniquement, attendre `ready()`, puis échanger le code d’autorisation sur le serveur. Recueillir l’accord du joueur avant de lier un compte Discord au compte BoardForge. Garder les secrets sur le serveur.
3. Associer une instance Discord à un salon privé après vérification des participants. Réutiliser la sélection de jeu, les avatars et la session de salon. Éviter de doubler le vocal Discord en laissant le micro BoardForge désactivé par défaut.
4. Tester les sessions intégrées, la reprise, les invitations et le routage WebSocket sur ordinateur et mobile avec une application de développement avant diffusion.

Documentation de référence [Discord Activities](https://docs.discord.com/developers/activities/overview) et [Embedded App SDK](https://docs.discord.com/developers/developer-tools/embedded-app-sdk).
