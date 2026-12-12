# Versions et galerie

Après `pnpm db:deploy` et `pnpm db:generate`, lancer l’API et le multijoueur avec la même base. L’API vérifie l’origine exacte des mutations et la session Better Auth. La galerie reste consultable sans compte. Les copies de travail dans Project restent privées.

| Route sous /api | Droit et résultat |
| --- | --- |
| GET et POST /profile | Lire son propre profil ou changer le pseudonyme et la présentation publics. Aucun champ de rôle modifiable. |
| POST /releases | Créer un nouvel identifiant à partir du JSON validé, 256 000 octets maximum pour le lancement réseau. Fournir summary, tags, duration en minutes, manual, credits et visibility. |
| GET /releases | Douze fiches par page, tri par date. Paramètres q, page à partir de 0, tab parmi public, favorites, mine et reports. |
| GET /releases/:id | Fiche, avis, moyenne, profil public. L’adresse électronique, les identifiants des comptes et les définitions ne sont pas exposés. |
| GET /releases/:id/source | Réservé à l’auteur, y compris après retrait. |
| POST /releases/:id/review | Met à jour son propre favori, commentaire et sa note facultative de 1 à 5. Un auteur ne peut pas se noter. |
| POST /releases/:id/report | Enregistre le motif, visible uniquement par la modération. |
| POST /releases/:id/withdraw | Retrait par l’auteur ou la modération. Les parties déjà commencées continuent sur leur copie figée. |

Le serveur lit les identifiants Better Auth des modérateurs dans MODERATOR_USER_IDS, séparés par des virgules. Par défaut personne n’a ce rôle. Un déclencheur PostgreSQL interdit toute modification de version sauf le booléen de retrait. Une révision crée toujours une ligne.

Une version private reste accessible à son auteur pour restauration. Une version unlisted permet de jouer par lien dans une salle privée. Une version public peut aussi figurer dans l’annuaire. Colyseus charge le JSON depuis PostgreSQL au démarrage de la salle. Le client ne définit jamais le contenu d’une version identifiée. Les parties de brouillon envoient leur propre définition sans identifiant de publication.
