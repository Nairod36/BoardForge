# Fiche de contrôle avant dépôt

## Notes pour l’équipe de validation

BoardForge is a real-time multiplayer board game client. The Android and iPhone apps include a bundled player, native room invitations and optional voice chat. They connect to the same service as the web client. There is no game authoring, checkout or subscription in this app.

1. Open the app. Switch language with the globe. Tap the avatar to select an appearance.
2. As a guest, create a room and choose a game. To see both seats, use Invite and open the resulting URL on a second device in a web browser. You may also paste the code into Join on another device. Choose Chess and take turns. The microphone can be declined.
3. For a personal room, sign in with the dedicated review account provided in the private review fields. Tap My room, change the decor and return to it. To test deletion, create a separate account, open the account menu, choose Delete my account and confirm the password.

## À fournir dans les champs privés des consoles

- Un compte réservé à la validation, actif et sans données personnelles. Vérifier le parcours en anglais. Ne pas mettre de mot de passe dans ce fichier, dans Git ni dans les textes publics.
- Nom, téléphone et courriel du contact de validation. Confirmer les pays, l’identité de l’éditeur, le copyright et les droits sur la marque, les jeux, les musiques et les visuels. Vérifier la disponibilité du nom et de l’identifiant.
- Choisir la catégorie Jeux de société. Remplir les questionnaires de classification pour chaque boutique. Prendre en compte le chat, les salons publics, les jeux communautaires, les médias externes, la compétition, les émotes et les éventuels gestes grossiers. Éviter de déclarer une audience enfant sans audit spécifique.

## Données à vérifier dans les consoles

Le tableau ci-dessous décrit les flux à examiner. Le responsable de la publication doit vérifier le traitement réel du serveur, de ses sauvegardes et des fournisseurs avant de valider les formulaires.

| Données | Usage | Point de contrôle |
| --- | --- | --- |
| Courriel, nom, identifiant et session | Connexion, profil et accès au salon personnel | Compte facultatif pour rejoindre, requis pour le salon personnel |
| Pseudo, avatar, préférences, places | Personnalisation et reprise | Profil en ligne pour un membre, stockage local pour un invité |
| Partie, actions, texte, réactions | Jeu en temps réel avec les autres participants | Vérifier les limites de diffusion et de conservation par canal |
| Micro et médias choisis | Audio de proximité et file de lecture | Micro facultatif, flux en direct, pas de permission générale sur les fichiers |
| Liens et adresses réseau | Chargement des services et médias, sécurité | Vérifier les traitements de l’hébergeur et des lecteurs externes |
| Signalements | Assistance et modération | Vérifier les responsabilités, les durées et le traitement des abus |

Pas de régie publicitaire, d’achat ou de SDK de suivi ajouté au client mobile. Contrôler séparément les services externes, les transferts internationaux, la déclaration de chiffrement et les déclarations de collecte. Le manifeste iOS est une base technique à confronter au service effectivement exploité.

## Critères avant lancement public

- Tester sur appareils physiques modestes et récents. Vérifier rotation, encoches, clavier, partage natif, perte du réseau, reprise, audio refusé et autorisé, suppression avec mot de passe incorrect et correct.
- Ouvrir les pages d’aide, de confidentialité et de suppression en navigation privée. Vérifier que le service et la version déployée répondent pendant l’examen.
- Vérifier la prévention des contenus abusifs, le signalement des publications et des joueurs, le blocage, la modération et les délais de réponse. Le bouton de coupure audio n’est pas un blocage de compte. Compléter les protections en salon avant une publication publique si elles sont insuffisantes.
- Vérifier l’autorisation de diffusion des contenus proposés par les membres. Les captures du dossier sont issues du client tactile en Chromium avec des profils de test et, si visible, un code de salon masqué. Les renouveler depuis les builds sur les appareils ou simulateurs de soumission. Les captures destinées à la Console Play et à App Store Connect doivent refléter le produit soumis.
- Tester en piste interne Google Play et dans TestFlight, puis corriger les éventuels avertissements. La décision de diffusion appartient à l’éditeur.

## Références de validation

- [Règles de validation Apple](https://developer.apple.com/app-store/review/guidelines/)
- [Spécifications des captures Apple](https://developer.apple.com/help/app-store-connect/reference/screenshot-specifications/)
- [Confidentialité Apple](https://developer.apple.com/app-store/app-privacy-details/)
- [Éléments graphiques Google Play](https://support.google.com/googleplay/android-developer/answer/9866151)
- [Contenu généré par les utilisateurs sur Google Play](https://support.google.com/googleplay/android-developer/answer/9876937)
- [Sécurité des données Google Play](https://support.google.com/googleplay/android-developer/answer/10787469)
