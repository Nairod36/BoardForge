# Publier BoardForge 1.0.0

L’application regroupe les salons publics, la création et l’invitation, le salon privé du compte et les tables de jeu. Elle se connecte à [BoardForge](https://boardforge.duckdns.org/) et nécessite Internet. Son identifiant proposé sur les deux boutiques est `org.boardforge.play`. Le nom interne peut être `BoardForge` et le SKU Apple `BOARDFORGE-PLAY-001`. Confirmer leur disponibilité avant l’inscription. Tout changement d’identifiant impose de synchroniser les sources natives et les profils de signature puis de recompiler.

## Contenu du dossier de livraison

- **fr-FR.md** et **en-US.md** fournissent titre, sous-titre, résumé, description longue, mots-clés et notes de version.
- **Examen.md** contient le scénario de validation, les points à contrôler pour les données et les obligations de modération.
- **Google-Play** contient l’icône PNG de 512 px, le visuel de 1 024 × 500 px, les aperçus tactiles de 1 080 × 1 920 px et les fichiers de compilation disponibles.
- **App-Store** contient l’icône opaque de 1 024 px, les aperçus tactiles de 1 320 × 2 868 px et le manifeste de confidentialité. Le zip simulateur fourni par GitHub s’ouvre sur Mac. Seul un IPA de distribution signé peut être remis à Apple.
- **Compilation.md** explique les prérequis, la génération locale et le paramétrage des signatures. **SHA256SUMS** permet de contrôler les fichiers depuis le dossier décompressé avec `shasum -a 256 -c SHA256SUMS`.

## URL à renseigner

| Champ | URL |
| --- | --- |
| Site | https://boardforge.duckdns.org/ |
| Assistance et signalement | https://boardforge.duckdns.org/conditions.html#signalement |
| Confidentialité | https://boardforge.duckdns.org/confidentialite.html |
| Conditions | https://boardforge.duckdns.org/conditions.html |
| Demande de suppression | https://boardforge.duckdns.org/confidentialite.html#mobile |
| Accès au compte | https://boardforge.duckdns.org/?account=1 |

Le titulaire peut se connecter, rouvrir **Mon compte**, sélectionner **Supprimer mon compte** et confirmer son mot de passe. La suppression concerne également ses créations web. Vérifier l’adresse d’assistance publique indiquée sur la page de signalement avant de la communiquer aux boutiques.

## Google Play

1. Créer l’application dans [Play Console](https://play.google.com/console/), sélectionner le français, la catégorie Jeux de société et la diffusion gratuite si c’est le modèle choisi.
2. Vérifier l’identité de l’éditeur. Configurer Play App Signing et conserver une sauvegarde hors ligne de la clé d’envoi. Renseigner les quatre secrets Android décrits dans le guide de compilation.
3. Dans [GitHub Actions](https://github.com/Nairod36/BoardForge/actions/workflows/mobile.yml), lancer **Run workflow** sur `main` et ouvrir l’artefact Android. Utiliser le fichier signé `BoardForge-N.aab`. Un APK de test sert à l’installation directe. Ne pas envoyer le fichier portant la mention `unsigned`.
4. Ajouter la fiche, les visuels et les captures actualisées. Compléter l’accès pour l’examinateur, le public visé, les données, les droits sur les contenus et la classification. Ouvrir une piste de test interne, puis satisfaire les étapes de test et d’accès à la production affichées pour ce compte.
5. Contrôler le rapport de prélancement, sélectionner les pays et soumettre la version à l’examen.

## App Store

1. Avec le compte [Apple Developer](https://developer.apple.com/account/), enregistrer l’App ID explicite, le certificat **Apple Distribution** et un profil de distribution App Store Connect correspondant.
2. Créer la fiche iPhone dans [App Store Connect](https://appstoreconnect.apple.com/) et renseigner l’identifiant, la langue, le SKU et les contacts. Ajouter les quatre secrets Apple au dépôt puis lancer le workflow.
3. Récupérer le fichier `BoardForge-N.ipa` dans l’artefact iPhone. Utiliser Transporter sur un Mac pour l’envoyer. Attendre le traitement, contrôler les informations de chiffrement et tester via TestFlight.
4. Ajouter textes, captures, assistance, URL de confidentialité, classification, données et accès de validation. Associer le build traité à la version, choisir le mode de diffusion et envoyer à l’examen.

Les mises à jour du dépôt recompilent les applications. Le dossier complet est régénéré sous le nom BoardForge-Stores-N. Les versions installées sont mises à jour via les boutiques après dépôt, validation et diffusion. La compilation ne publie aucune version automatiquement.
