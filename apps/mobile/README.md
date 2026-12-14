# BoardForge mobile

La version mobile partage les salons et les comptes de BoardForge avec le site. Le code du jeu et les styles sont empaquetés à la compilation de chaque application. Les projets, l'éditeur de campagnes et les règles visuelles restent sur le web. Le navigateur intégré utilise l'origine HTTPS de BoardForge afin de conserver les cookies de session sécurisés et les connexions Colyseus. Aucun jeton de siège ne figure dans un lien partagé.

## Critères de validation

- Ouvrir les salons et le catalogue sans permettre l'accès à l'atelier, même via un lien ou un compte connecté.
- Rejoindre un salon par code, retrouver son salon personnel, ouvrir une table et jouer à deux depuis un téléphone.
- Conserver l'interface utilisable en portrait, en paysage et avec le clavier. Ne pas démarrer de scène 3D sur l'accueil mobile.
- Produire un APK de test, un Android App Bundle, un simulateur iPhone et les variantes de distribution signées si les identifiants sont configurés.
- Séparer la compilation de toute publication publique.

## Installation et développement

Utiliser Node 24, pnpm 11.25.0 et les dépendances du dépôt depuis sa racine.

```sh
pnpm install --frozen-lockfile
pnpm db:generate
pnpm exec playwright install chromium
pnpm mobile:client
```

Pour les tests, utiliser une base PostgreSQL **de test** isolée et appliquer les migrations avec `pnpm db:deploy`. Définir `DATABASE_URL`, `BETTER_AUTH_URL=http://127.0.0.1:4173`, un `BETTER_AUTH_SECRET` aléatoire de 32 caractères au minimum et `MODEL_STORAGE=database`. Libérer les ports 3001, 2567 et 4173. Lancer `pnpm mobile:test`. Les tests créent puis suppriment un compte de test. Pour les captures de travail, répéter avec `CAPTURE_STORE=android pnpm mobile:test` puis `CAPTURE_STORE=iphone pnpm mobile:test`. Les fichiers sont écrits dans `apps/mobile/build/captures`.

Le point d’entrée `apps/web/src/player.tsx` utilise une navigation en mémoire et les mêmes API, tables, jeux et salons que le navigateur. La compilation Vite `player` écarte les outils de création, les projets et le fil social. Le client n’obtient aucun droit serveur supplémentaire. Le partage transmet une invitation HTTPS standard qui s’ouvre sur le Web. Sur téléphone, **Rejoindre** accepte le code ou le lien collé. Pas d’association automatique de domaine nécessaire.

Android utilise WebView avec les ressources embarquées sur l’origine BoardForge. iPhone utilise WKWebView, limité au domaine BoardForge et à `/mobile.html`. Le document de démarrage doit être disponible sur le serveur. Le code du joueur est embarqué dans les deux applications. La navigation principale est filtrée et les deux liens juridiques s’ouvrent dans le navigateur externe. Les dépendances de jeu partagées ne sont jamais une autorisation d’ouvrir l’atelier.

## Compilation locale

- Android 9 et ultérieur, WebView moderne et WebGL 2. Installer Java 21, SDK Platform 36, Build Tools 36.0.0, curl, zip, unzip et shasum. Définir `ANDROID_HOME` et `JAVA_HOME`, puis lancer `pnpm mobile:android`. Le script vérifie l’empreinte de bundletool. La clé locale de test reste dans le cache ignoré par Git.
- iPhone sous iOS 16 et ultérieur. Sur Mac, installer Xcode 26 et XcodeGen puis lancer `pnpm mobile:ios`. Le projet Xcode est généré depuis `apps/mobile/ios/project.yml`. Pour lancer le simulateur, décompresser le zip, démarrer un iPhone dans Simulator et y glisser BoardForge.app. Pour exporter un IPA, installer le profil et le certificat de distribution sur le Mac et définir `IOS_TEAM_ID` et `IOS_PROFILE_NAME`.
- Après `pnpm mobile:client`, les commandes `bash apps/mobile/android/build.sh` et `bash apps/mobile/ios/build.sh` réutilisent le même client. Les fichiers produits se trouvent sous `apps/mobile/build/android` et `apps/mobile/build/ios`. `BUILD_NUMBER` est un entier positif et `MARKETING_VERSION` suit le format 1.0.0.

## Compilation GitHub et signature

Le [workflow mobile](https://github.com/Nairod36/BoardForge/actions/workflows/mobile.yml) démarre sur chaque push de `main` ou manuellement depuis cette branche. Il vérifie les types et les parcours tactiles avec PostgreSQL et Colyseus avant de lancer Android et iPhone en parallèle. Télécharger les artefacts de l’exécution validée. Le numéro de build utilise `github.run_number`. Utiliser une nouvelle exécution pour incrémenter ce numéro. Augmenter `MARKETING_VERSION` dans le workflow pour chaque nouvelle version commerciale.

Dans **Settings → Secrets and variables → Actions**, enregistrer les secrets de dépôt ci-dessous. Restreindre les écritures sur `main` aux responsables de confiance. Ne jamais enregistrer un certificat privé, un mot de passe ou une clé d’envoi dans Git. Les jeux de secrets sont indépendants. Un jeu incomplet provoque un échec de signature.

| Secret | Valeur à fournir |
| --- | --- |
| ANDROID_KEYSTORE_BASE64 | Fichier PKCS#12 de la clé d’envoi encodé en base64 |
| ANDROID_STORE_PASSWORD | Mot de passe du conteneur |
| ANDROID_KEY_ALIAS | Alias de la clé d’envoi |
| ANDROID_KEY_PASSWORD | Mot de passe de la clé, généralement identique pour PKCS#12 |
| IOS_TEAM_ID | Identifiant de l’équipe Apple Developer |
| IOS_CERTIFICATE_BASE64 | Certificat Apple Distribution et clé privée exportés en .p12, encodés en base64 |
| IOS_CERTIFICATE_PASSWORD | Mot de passe de cet export |
| IOS_PROFILE_BASE64 | Profil App Store Connect .mobileprovision encodé en base64 |

Pour créer une première clé d’envoi Android si aucune n’existe, exécuter dans un dossier privé hors dépôt et conserver une sauvegarde chiffrée.

```sh
keytool -genkeypair -keystore boardforge-upload.p12 -storetype PKCS12 -alias upload -keyalg RSA -keysize 4096 -validity 10000
```

Pour encoder un fichier, utiliser `openssl base64 -A -in fichier -out fichier.b64` et transférer le contenu dans le champ de secret approprié. Le base64 n’apporte aucune protection. Pour Android en local, définir `ANDROID_KEYSTORE` avec le chemin absolu du fichier non encodé et les trois autres variables Android.

Sans ces secrets, Android génère un APK signé pour test et un AAB non signé. La clé de test change entre les machines de compilation. Une désinstallation peut alors être nécessaire avant de réinstaller, ce qui efface les données locales de l’invité. Sur iPhone, la compilation sans certificat produit le zip de simulateur et vérifie le binaire pour appareil sans exporter d’IPA. Aucune clé de test ne convient à la distribution publique.

## Dossier pour les boutiques

Chaque compilation réussie produit aussi l’artefact BoardForge-Stores-N avec les deux dossiers et les dernières captures tactiles. Le guide se trouve dans [store/README.md](store/README.md). Pour réunir les deux jeux de captures et les fichiers compilés sous `apps/mobile/build`, lancer `python3 apps/mobile/tools/store.py 1` en remplaçant 1 par le numéro de build. Pour utiliser les artefacts GitHub, décompresser les artefacts de la même exécution dans les répertoires respectifs `android` et `ios`. Le script contrôle les dimensions PNG, joint les seuls binaires correspondants disponibles et fournit leurs empreintes SHA-256. Ne pas transmettre de clé privée avec ce dossier.
