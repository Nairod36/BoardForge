# Tableverse · BoardForge

Atelier de création et de simulation de jeux de plateau 3D. Première livraison locale avec services facultatifs pour les salles privées et les projets en base. Le dépôt initial était vide. Le code est en TypeScript strict, avec un moteur sans DOM.

## Ouvrir l’éditeur

Le fichier autonome Tableverse.html s’ouvre directement dans Chrome, Edge ou Firefox avec WebGL 2. Téléchargez-le et ouvrez-le dans le navigateur. La prévisualisation d’un fichier dans une messagerie peut bloquer le JavaScript. Le fichier contient les polices, les modèles procéduraux et les exemples. Aucune connexion n’est nécessaire. Les comptes et les salles utilisent la version avec serveurs ci-dessous.

1. Dans « Les Îles d’Astral », faites glisser le mage ou un modèle de la bibliothèque. Clic droit maintenu pour tourner, molette pour zoomer, bouton central pour décaler. Le menu Perspective donne accès aux vues prédéfinies.
2. Le bouton + de la scène crée un nouveau plateau. Choisissez les dimensions et la grille. Cliquez sur Plateau pour modifier un plateau existant. Le pinceau modifie la couleur et la hauteur des cases.
3. Sélectionnez une pièce et ajustez ses axes, son matériau, sa couleur ou ses permissions. Le menu contextuel et le bouton Raccourcis complètent les outils. W déplace, E tourne et R change l’échelle en glissant. Maj + clic sélectionne plusieurs objets pour les dupliquer ou les supprimer.
4. « Enregistrer » écrit le brouillon local. Chaque modification valide déclenche aussi une sauvegarde. Pour conserver plusieurs projets, utilisez la flèche de téléchargement ou le menu du nom de projet, puis « Importer un JSON ». Le stockage local dépend du navigateur et du chemin du fichier. Exportez une copie avant de le déplacer.
5. Ouvrez « Règles » pour relier un événement à une condition ou à une action. « Tester » crée une partie temporaire et donne accès au journal. Les déplacements et les mains du test ne sont pas enregistrés dans le projet.
6. Le menu du projet contient « Jeux de démonstration ». Chargez un jeu et cliquez sur « Tester ». Le test local simule les joueurs sur un seul écran. Utilisez des postes séparés en salle pour garder les mains confidentielles.

## Développement

Node.js 24 LTS et pnpm 11.25.0. Lancez les commandes à la racine. Le fichier pnpm-lock.yaml fixe les versions.

```sh
pnpm install --frozen-lockfile
pnpm db:generate
pnpm dev
```

Ouvrir http://127.0.0.1:5173. La commande dev lance Vite et Colyseus. La commande pnpm web démarre seulement Vite. Pour jouer à deux en local, ouvrez deux fenêtres, cliquez sur Multijoueur dans la première puis sur « Créer une salle ». Saisissez le code dans la seconde. La salle démarre une fois le nombre de joueurs atteint. Un départ met la salle en attente. Le même navigateur peut reprendre le siège depuis Multijoueur pendant sept jours. Le serveur conserve la partie dans son répertoire .tableverse.

Par défaut, Colyseus écoute sur 127.0.0.1:2567. Pour un essai sur un réseau privé de confiance, lancez le serveur avec HOST défini sur son adresse LAN et Vite avec --host sur la même adresse. Le client cible le nom d’hôte courant et le port 2567. VITE_ROOM_URL permet de préciser une autre URL à la compilation. Ces services de développement ne doivent pas être exposés tels quels à Internet.

## Comptes et sauvegardes PostgreSQL

Dans un deuxième terminal, configurez le service facultatif. Les exemples de commandes utilisent un shell POSIX. Le fichier .env doit rester privé. Ne remplacez pas un fichier existant.

```sh
cp -n .env.example .env
node -p "crypto.randomBytes(32).toString('hex')"
```

Copiez la valeur générée dans BETTER_AUTH_SECRET de .env. Utilisez la même origine pour BETTER_AUTH_URL et l’éditeur, port compris. Avec Docker Compose, lancez la base, appliquez la migration, puis démarrez Fastify.

```sh
docker compose up -d --wait db
pnpm db:deploy
pnpm api
```

Dans le menu du projet, « Mes projets en ligne » permet l’inscription, la connexion et l’enregistrement de copies privées. La commande pnpm api charge le fichier .env racine. Avec un PostgreSQL existant, adaptez DATABASE_URL et omettez Compose. Le profil Compose assets prépare MinIO pour une phase ultérieure.

## Vérifier et reconstruire

```sh
pnpm typecheck
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm e2e
pnpm portable
```

Le build vérifie tous les espaces TypeScript, puis Vite génère apps/web/dist. Les deux services Node utilisent tsx. La commande portable crée apps/web/portable/index.html qui peut être renommé. E2E utilise le build de production sur le port 4173 et génère la version autonome. La variable CHROMIUM permet de choisir un exécutable existant.

Pour inclure les tests de base de données, exportez DATABASE_URL, BETTER_AUTH_URL, BETTER_AUTH_SECRET et TEST_DATABASE=1 dans le terminal avant les tests. Utilisez une base distincte et migrée, les tests y créent des comptes et des copies. Libérez les ports 2567, 26573, 3001 et 4173. Pour reconstruire les définitions de démonstration, lancez node --import tsx scripts/examples.ts.

## Documentation

- [Architecture](ARCHITECTURE.md) et [rendu](docs/architecture/rendering.md)
- [Format JSON](docs/game-format/README.md) et [règles](docs/rules-engine/README.md)
- [Salles](docs/api/rooms.md) et [projets privés](docs/api/projects.md)
- [Feuille de route](ROADMAP.md) et [état de livraison](TASKS.md)

Si l’archive comprend BoardForge.bundle, elle contient également l’historique Git complet de cette livraison. Pour le récupérer dans un dossier de travail, exécutez git clone -b main BoardForge.bundle Tableverse depuis le dossier contenant le bundle.
